import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { showGlobalToast } from '../components/UIComponents';

const severityColors = { critical: '#f43f5e', high: '#f59e0b', medium: '#6366f1', low: '#00c896' };
const statusBadge = { pending: 'badge-amber', assigned: 'badge-blue', en_route: 'badge-green', arrived: 'badge-green', completed: 'badge-gray', cancelled: 'badge-gray' };

const TIMELINE_STEPS = ['pending', 'assigned', 'en_route', 'arrived', 'completed'];
const TIMELINE_LABELS = { pending: 'Pending', assigned: 'Assigned', en_route: 'En Route', arrived: 'Arrived', completed: 'Completed' };
const TIMELINE_ICONS = { pending: '⏳', assigned: '✅', en_route: '🚑', arrived: '🏥', completed: '🎉' };

function EmergencyTimeline({ status }) {
  const currentIdx = TIMELINE_STEPS.indexOf(status);
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 0, padding: '10px 0' }}>
      {TIMELINE_STEPS.map((step, i) => {
        const done = i < currentIdx;
        const active = i === currentIdx;
        const pending = i > currentIdx;
        return (
          <div key={step} style={{ display: 'flex', alignItems: 'center', flex: i < TIMELINE_STEPS.length - 1 ? 1 : 'none' }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <div style={{
                width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 14, border: `2px solid ${done || active ? (done ? '#00c896' : '#6366f1') : 'rgba(255,255,255,0.15)'}`,
                background: done ? 'rgba(0,200,150,0.15)' : active ? 'rgba(99,102,241,0.15)' : 'transparent',
                transition: 'all 0.3s'
              }}>
                {TIMELINE_ICONS[step]}
              </div>
              <div style={{ fontSize: 9, color: active ? '#818cf8' : done ? '#00c896' : 'var(--text-muted)', fontWeight: active ? 700 : 400, textTransform: 'uppercase', letterSpacing: 0.3 }}>
                {TIMELINE_LABELS[step]}
              </div>
            </div>
            {i < TIMELINE_STEPS.length - 1 && (
              <div style={{ flex: 1, height: 2, background: done ? '#00c896' : 'rgba(255,255,255,0.1)', margin: '0 4px', marginBottom: 16, transition: 'background 0.3s' }} />
            )}
          </div>
        );
      })}
    </div>
  );
}

function EmergencyDetail({ req, hospitals, onClose, onStatusUpdate }) {
  if (!req) return null;
  const hospital = hospitals.find(h => h.id === req.assigned_hospital_id);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 600 }}>
        <div className="modal-header">
          <span className="modal-title">🚨 Emergency Detail</span>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>

        <div style={{ marginBottom: 20 }}>
          <EmergencyTimeline status={req.status === 'cancelled' ? 'pending' : req.status} />
        </div>

        <div className="grid-2" style={{ marginBottom: 16 }}>
          {[
            ['Ambulance ID', req.ambulance_id],
            ['Severity', <span style={{ color: severityColors[req.severity], fontWeight: 700, textTransform: 'uppercase' }}>{req.severity}</span>],
            ['Status', <span className={`badge ${statusBadge[req.status]}`}>{req.status}</span>],
            ['Specialty', req.required_specialty || 'Not specified'],
            ['Latitude', req.latitude],
            ['Longitude', req.longitude],
          ].map(([label, val]) => (
            <div key={label} style={{ padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>{label}</div>
              <div style={{ fontSize: 13, fontWeight: 500 }}>{val}</div>
            </div>
          ))}
        </div>

        <div className="card" style={{ marginBottom: 16, padding: 14 }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Patient Condition</div>
          <div style={{ fontSize: 14, lineHeight: 1.5 }}>{req.patient_condition}</div>
        </div>

        {hospital && (
          <div style={{ background: 'var(--primary-glow)', border: '1px solid var(--border-bright)', borderRadius: 10, padding: 14, marginBottom: 16 }}>
            <div style={{ fontSize: 11, color: 'var(--primary)', fontWeight: 700, marginBottom: 6 }}>🏥 ASSIGNED HOSPITAL</div>
            <div style={{ fontSize: 15, fontWeight: 700 }}>{hospital.name}</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{hospital.address}</div>
            <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
              <span style={{ fontSize: 12 }}>🛏️ {hospital.available_beds} beds</span>
              <span style={{ fontSize: 12 }}>🏥 ICU: {hospital.available_icu}</span>
              <span style={{ fontSize: 12 }}>📞 {hospital.phone}</span>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          {req.status === 'assigned' && <button className="btn btn-primary btn-sm" onClick={() => onStatusUpdate(req.id, 'en_route')}>🚑 Mark En Route</button>}
          {req.status === 'en_route' && <button className="btn btn-primary btn-sm" onClick={() => onStatusUpdate(req.id, 'arrived')}>🏥 Mark Arrived</button>}
          {req.status === 'arrived' && <button className="btn btn-primary btn-sm" onClick={() => onStatusUpdate(req.id, 'completed')}>✅ Complete</button>}
          {!['completed', 'cancelled'].includes(req.status) && <button className="btn btn-sm" style={{ background: 'rgba(244,63,94,0.1)', color: '#f87171', border: '1px solid rgba(244,63,94,0.2)' }} onClick={() => onStatusUpdate(req.id, 'cancelled')}>✕ Cancel</button>}
          <button className="btn btn-ghost btn-sm" onClick={onClose}>Close</button>
        </div>
      </div>
    </div>
  );
}

export default function Emergency() {
  const navigate = useNavigate();
  const [requests, setRequests] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [form, setForm] = useState({
    ambulance_id: `AMB-${Math.random().toString(36).slice(2,7).toUpperCase()}`,
    patient_condition: '', severity: 'medium', required_specialty: '',
    latitude: '13.0827', longitude: '80.2707'
  });
  const { user } = useAuth();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState(user?.role === 'hospital_admin' ? 'list' : 'create');
  const [selected, setSelected] = useState(null);
  const [filterSev, setFilterSev] = useState('all');
  const [navCountdown, setNavCountdown] = useState(null);
  const navTimerRef = useRef(null);

  useEffect(() => {
    fetchAll();
  }, []);

  const fetchAll = async () => {
    const [emg, hosp] = await Promise.all([api.get('/emergency'), api.get('/hospitals')]);
    setRequests(emg.data);
    setHospitals(hosp.data);
  };

  const useCurrentLocation = () => {
    navigator.geolocation?.getCurrentPosition(
      pos => setForm(f => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) })),
      () => showGlobalToast('Location access denied', 'error')
    );
  };

  // Cleanup nav timer on unmount
  useEffect(() => () => clearInterval(navTimerRef.current), []);

  const handleSubmit = async e => {
    e.preventDefault();
    setLoading(true);
    setResult(null);
    try {
      const { data } = await api.post('/emergency', { ...form, latitude: parseFloat(form.latitude), longitude: parseFloat(form.longitude) });
      setResult(data);
      fetchAll();
      showGlobalToast('Emergency request created & routed!');

      // Auto-navigate to map if hospital was assigned
      if (data.recommended_hospital && data.request?.id) {
        let count = 5;
        setNavCountdown(count);
        navTimerRef.current = setInterval(() => {
          count--;
          if (count <= 0) {
            clearInterval(navTimerRef.current);
            navigate(`/map?emergency=${data.request.id}`);
          } else {
            setNavCountdown(count);
          }
        }, 1000);
      }
    } catch (err) {
      showGlobalToast(err.response?.data?.error || 'Error creating request', 'error');
    }
    setLoading(false);
  };

  const cancelNavigation = () => {
    clearInterval(navTimerRef.current);
    setNavCountdown(null);
  };

  const updateStatus = async (id, status) => {
    await api.put(`/emergency/${id}`, { status });
    fetchAll();
    if (selected?.id === id) setSelected(s => s ? { ...s, status } : null);
    showGlobalToast(`Status updated to ${status}`);
  };

  const exportCSV = () => {
    const token = localStorage.getItem('medroute_token');
    const a = document.createElement('a');
    a.href = `/api/emergency/export/csv`;
    a.download = 'emergency_report.csv';
    // Fetch with auth header
    fetch('/api/emergency/export/csv', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.blob())
      .then(b => {
        const url = URL.createObjectURL(b);
        a.href = url;
        a.click();
        URL.revokeObjectURL(url);
      });
    showGlobalToast('Downloading CSV report...');
  };

  const filtered = filterSev === 'all' ? requests : requests.filter(r => r.severity === filterSev);

  const activeSevMap = { critical: 0, high: 0, medium: 0, low: 0 };
  requests.filter(r => !['completed','cancelled'].includes(r.status)).forEach(r => { if (activeSevMap[r.severity] !== undefined) activeSevMap[r.severity]++; });

  return (
    <div className="fade-in">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 className="page-title">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#f43f5e" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
              Emergency Dispatch
            </h1>
            <p className="page-subtitle">AI-powered hospital routing for emergency requests</p>
          </div>
          <button className="btn btn-secondary btn-sm" onClick={exportCSV} id="export-csv-btn" style={{ alignSelf: 'flex-start', marginTop: 8 }}>
            📥 Export CSV
          </button>
        </div>
      </div>

      <div className="page-body">
        {/* Mini stat row */}
        <div style={{ display: 'flex', gap: 10, marginBottom: 20, flexWrap: 'wrap' }}>
          {Object.entries(activeSevMap).map(([sev, count]) => (
            <div key={sev} style={{
              padding: '8px 14px', borderRadius: 8, border: `1px solid ${severityColors[sev]}33`,
              background: `${severityColors[sev]}10`, display: 'flex', alignItems: 'center', gap: 8
            }}>
              <div style={{ width: 8, height: 8, borderRadius: '50%', background: severityColors[sev] }} />
              <span style={{ fontSize: 12, color: severityColors[sev], fontWeight: 700, textTransform: 'uppercase' }}>{sev}</span>
              <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', fontFamily: 'Outfit' }}>{count}</span>
            </div>
          ))}
        </div>

        {user?.role !== 'hospital_admin' && (
          <div className="tab-switcher" style={{ maxWidth: 340, marginBottom: 20 }}>
            <button className={`tab-btn${tab === 'create' ? ' active' : ''}`} onClick={() => setTab('create')}>🚨 Create Request</button>
            <button className={`tab-btn${tab === 'list' ? ' active' : ''}`} onClick={() => setTab('list')}>
              📋 All ({requests.length})
            </button>
          </div>
        )}

        {tab === 'create' && user?.role !== 'hospital_admin' && (
          <div className="grid-2" style={{ gap: 24 }}>
            {/* Form */}
            <div className="card">
              <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>🚨 Emergency Details</div>
              <form onSubmit={handleSubmit}>
                <div className="form-group">
                  <label className="form-label">Ambulance ID</label>
                  <input className="form-input" value={form.ambulance_id} onChange={e => setForm(f => ({...f, ambulance_id: e.target.value}))} required id="amb-id" />
                </div>
                <div className="form-group">
                  <label className="form-label">Patient Condition</label>
                  <textarea className="form-textarea" placeholder="Describe the patient's condition in detail..." value={form.patient_condition} onChange={e => setForm(f => ({...f, patient_condition: e.target.value}))} required id="patient-condition" />
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Severity Level</label>
                    <select className="form-select" value={form.severity} onChange={e => setForm(f => ({...f, severity: e.target.value}))} id="severity-select"
                      style={{ borderColor: severityColors[form.severity], borderWidth: 2 }}>
                      <option value="low">🟢 Low</option>
                      <option value="medium">🔵 Medium</option>
                      <option value="high">🟡 High</option>
                      <option value="critical">🔴 Critical</option>
                    </select>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Required Specialty</label>
                    <input className="form-input" list="specialty-list" placeholder="e.g., Cardiology, Trauma..." value={form.required_specialty} onChange={e => setForm(f => ({...f, required_specialty: e.target.value}))} id="req-specialty" />
                    <datalist id="specialty-list">
                      {['Cardiology','Neurology','Trauma','Orthopedics','Oncology','Pediatrics','General Surgery','Nephrology','Gastroenterology','ENT'].map(s => <option key={s} value={s} />)}
                    </datalist>
                  </div>
                </div>
                <div className="grid-2">
                  <div className="form-group">
                    <label className="form-label">Latitude</label>
                    <input className="form-input" type="number" step="any" value={form.latitude} onChange={e => setForm(f => ({...f, latitude: e.target.value}))} required id="emergency-lat" />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Longitude</label>
                    <input className="form-input" type="number" step="any" value={form.longitude} onChange={e => setForm(f => ({...f, longitude: e.target.value}))} required id="emergency-lng" />
                  </div>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={useCurrentLocation} style={{ marginBottom: 14 }} id="use-location-btn">
                  📍 Use Current Location
                </button>
                <button className="btn btn-danger" type="submit" disabled={loading} id="create-emergency-btn"
                  style={{ width: '100%', justifyContent: 'center', padding: '13px', fontSize: '15px' }}>
                  {loading ? '⏳ Finding Best Hospital...' : `🚨 Create ${form.severity.toUpperCase()} Emergency`}
                </button>
              </form>
            </div>

            {/* Result */}
            <div>
              {/* Auto-navigate countdown banner */}
              {navCountdown !== null && (
                <div style={{
                  marginBottom: 16, padding: '14px 18px',
                  background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(244,63,94,0.1))',
                  border: '1px solid rgba(99,102,241,0.3)', borderRadius: 12,
                  display: 'flex', alignItems: 'center', gap: 14
                }}>
                  <div style={{
                    width: 48, height: 48, borderRadius: '50%', flexShrink: 0,
                    background: 'rgba(99,102,241,0.2)', border: '2px solid #6366f1',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontSize: 22, fontWeight: 900, fontFamily: 'Outfit', color: '#818cf8',
                    animation: 'pulse-glow 1s infinite'
                  }}>
                    {navCountdown}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--text-primary)', marginBottom: 2 }}>
                      🗺️ Launching Navigation Mode...
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Redirecting to live map with route & hospital details in {navCountdown}s
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                    <button className="btn btn-primary btn-sm" onClick={() => { clearInterval(navTimerRef.current); navigate(`/map?emergency=${result.request?.id}`); }} id="nav-now-btn">
                      🚀 Now
                    </button>
                    <button className="btn btn-ghost btn-sm" onClick={cancelNavigation} id="nav-cancel-btn">
                      ✕ Stay
                    </button>
                  </div>
                </div>
              )}

              {result ? (
                <div>
                  <div className="recommendation-card" style={{ marginBottom: 16 }}>
                    <div className="rec-header">
                      <span style={{ fontSize: 28 }}>✅</span>
                      <div>
                        <div className="rec-title">Hospital AI-Routed Successfully!</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Best match based on distance, load & specialty</div>
                      </div>
                    </div>
                    {result.recommended_hospital ? (
                      <>
                        <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 12 }}>
                          🏥 {result.recommended_hospital.name}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
                          {[
                            ['📍 Distance', `${result.recommended_hospital.distance} km`],
                            ['⏱️ ETA', `~${result.recommended_hospital.eta} min`],
                            ['🛏️ Available Beds', result.recommended_hospital.available_beds],
                            ['🏥 ICU Free', result.recommended_hospital.available_icu],
                            ['⚡ Load', result.recommended_hospital.emergency_load?.toUpperCase()],
                            ['🎯 AI Score', `${Math.round((result.recommended_hospital.score || 0) * 100)}%`],
                          ].map(([label, val]) => (
                            <div key={label} style={{ padding: '8px 10px', background: 'rgba(255,255,255,0.04)', borderRadius: 8 }}>
                              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>{label}</div>
                              <div style={{ fontSize: 13, fontWeight: 600 }}>{val}</div>
                            </div>
                          ))}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>📞 {result.recommended_hospital.phone}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>📍 {result.recommended_hospital.address}</div>
                        <div className="specialties-list" style={{ marginTop: 10 }}>
                          {result.recommended_hospital.specialties?.map(s => (
                            <span key={s} className="specialty-tag">{s}</span>
                          ))}
                        </div>
                      </>
                    ) : (
                      <p style={{ color: 'var(--text-muted)' }}>No hospitals available. Request created as pending.</p>
                    )}
                  </div>

                  {/* Timeline of new request */}
                  <div className="card">
                    <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 10 }}>📍 Route Status Timeline</div>
                    <EmergencyTimeline status={result.request?.status || 'assigned'} />
                  </div>
                </div>
              ) : (
                <div className="card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 340, color: 'var(--text-muted)', textAlign:'center' }}>
                  <div style={{ fontSize: 56, marginBottom: 16 }}>🏥</div>
                  <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 8 }}>AI Hospital Routing</div>
                  <p style={{ fontSize: 13, maxWidth: 260, lineHeight: 1.5 }}>
                    Fill the emergency details and get instant recommendations based on:
                  </p>
                  <ul style={{ listStyle: 'none', marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                    <li>📍 <strong>Distance</strong> — closest available hospital</li>
                    <li>🛏️ <strong>Bed Availability</strong> — current capacity</li>
                    <li>⚡ <strong>Emergency Load</strong> — hospital workload</li>
                    <li>🏥 <strong>Specialty Match</strong> — required specialization</li>
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'list' && (
          <div>
            {/* Filter */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
              {['all', 'critical', 'high', 'medium', 'low'].map(f => (
                <button key={f} className={`btn btn-sm ${filterSev === f ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={() => setFilterSev(f)} id={`filter-sev-${f}`}>
                  {f === 'all' ? 'All' : `${f.toUpperCase()} (${activeSevMap[f] || 0})`}
                </button>
              ))}
            </div>

            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Ambulance</th>
                    <th>Condition</th>
                    <th>Severity</th>
                    <th>Status</th>
                    <th>Hospital</th>
                    <th>Time</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(r => (
                    <tr key={r.id} style={{ cursor: 'pointer' }} onClick={() => setSelected(r)}>
                      <td style={{ fontWeight: 700 }}>{r.ambulance_id}</td>
                      <td style={{ maxWidth: 180 }}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 13 }}>{r.patient_condition}</div>
                      </td>
                      <td>
                        <span style={{ color: severityColors[r.severity], fontWeight: 700, fontSize: 11, textTransform: 'uppercase' }}>
                          {r.severity}
                        </span>
                      </td>
                      <td><span className={`badge ${statusBadge[r.status] || 'badge-gray'}`}>{r.status}</span></td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.hospital_name || '—'}</td>
                      <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>{new Date(r.created_at).toLocaleString('en-IN')}</td>
                      <td onClick={e => e.stopPropagation()}>
                        <button className="btn btn-ghost btn-sm" onClick={() => setSelected(r)} id={`detail-${r.id}`}>
                          🔍 Detail
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {selected && (
        <EmergencyDetail req={selected} hospitals={hospitals} onClose={() => setSelected(null)} onStatusUpdate={updateStatus} />
      )}
    </div>
  );
}
