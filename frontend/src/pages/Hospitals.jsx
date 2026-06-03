import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';

const loadBadge = { low: 'badge-green', medium: 'badge-blue', high: 'badge-amber', critical: 'badge-red' };

export default function Hospitals() {
  const { user } = useAuth();
  const [hospitals, setHospitals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [toast, setToast] = useState(null);
  const [form, setForm] = useState({
    name: '', address: '', phone: '', latitude: '', longitude: '',
    total_beds: '', available_beds: '', icu_beds: '', available_icu: '',
    emergency_load: 'low', specialties: '', rating: '4.5', status: 'active'
  });

  useEffect(() => { fetchHospitals(); }, []);

  const fetchHospitals = async () => {
    try {
      const { data } = await api.get('/hospitals');
      setHospitals(data);
    } catch {}
    setLoading(false);
  };

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ name: '', address: '', phone: '', latitude: '', longitude: '', total_beds: '', available_beds: '', icu_beds: '', available_icu: '', emergency_load: 'low', specialties: '', rating: '4.5', status: 'active' });
    setModal(true);
  };

  const openEdit = (h) => {
    setEditing(h);
    setForm({ ...h, specialties: Array.isArray(h.specialties) ? h.specialties.join(', ') : h.specialties });
    setModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const payload = {
      ...form,
      latitude: parseFloat(form.latitude),
      longitude: parseFloat(form.longitude),
      total_beds: parseInt(form.total_beds),
      available_beds: parseInt(form.available_beds),
      icu_beds: parseInt(form.icu_beds),
      available_icu: parseInt(form.available_icu),
      rating: parseFloat(form.rating),
      specialties: form.specialties.split(',').map(s => s.trim()).filter(Boolean),
    };
    try {
      if (editing) {
        await api.put(`/hospitals/${editing.id}`, payload);
        showToast('Hospital updated successfully');
      } else {
        await api.post('/hospitals', payload);
        showToast('Hospital added successfully');
      }
      fetchHospitals();
      setModal(false);
    } catch (err) {
      showToast(err.response?.data?.error || 'Error', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Delete this hospital?')) return;
    try {
      await api.delete(`/hospitals/${id}`);
      showToast('Hospital deleted');
      fetchHospitals();
    } catch (err) {
      showToast(err.response?.data?.error || 'Error', 'error');
    }
  };

  const filtered = hospitals.filter(h => {
    const matchSearch = h.name.toLowerCase().includes(search.toLowerCase()) || h.address.toLowerCase().includes(search.toLowerCase());
    const matchFilter = filter === 'all' || h.emergency_load === filter;
    return matchSearch && matchFilter;
  });

  return (
    <div className="fade-in">
      <div className="page-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h1 className="page-title">🏥 Hospitals</h1>
            <p className="page-subtitle">Manage and monitor the hospital network — {hospitals.length} hospitals registered</p>
          </div>
          {user?.role === 'system_admin' && (
            <button className="btn btn-primary" onClick={openAdd} id="add-hospital-btn">
              + Add Hospital
            </button>
          )}
        </div>
      </div>

      <div className="page-body">
        {/* Filters */}
        <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
          <div className="search-bar">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2">
              <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
            </svg>
            <input placeholder="Search hospitals..." value={search} onChange={e => setSearch(e.target.value)} id="hospital-search" />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {['all', 'low', 'medium', 'high', 'critical'].map(f => (
              <button key={f} className={`btn btn-sm ${filter === f ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFilter(f)} id={`filter-${f}`}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: 60 }}>
            <div className="loading-spinner" />
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 16 }}>
            {filtered.map(h => (
              <div key={h.id} className="hospital-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
                  <div style={{ flex: 1 }}>
                    <div className="hospital-name">{h.name}</div>
                    <div className="hospital-address">📍 {h.address}</div>
                  </div>
                  <span className={`badge ${loadBadge[h.emergency_load]}`}>{h.emergency_load}</span>
                </div>

                <div className="hospital-stats">
                  <div className="hosp-stat">
                    <div className="hosp-stat-val" style={{ color: h.available_beds > 50 ? '#00c896' : '#f59e0b' }}>{h.available_beds}</div>
                    <div className="hosp-stat-lbl">Beds Free</div>
                  </div>
                  <div className="hosp-stat">
                    <div className="hosp-stat-val">{h.total_beds}</div>
                    <div className="hosp-stat-lbl">Total Beds</div>
                  </div>
                  <div className="hosp-stat">
                    <div className="hosp-stat-val" style={{ color: h.available_icu > 5 ? '#00c896' : '#f43f5e' }}>{h.available_icu}</div>
                    <div className="hosp-stat-lbl">ICU Free</div>
                  </div>
                  <div className="hosp-stat">
                    <div className="hosp-stat-val">⭐{h.rating}</div>
                    <div className="hosp-stat-lbl">Rating</div>
                  </div>
                </div>

                <div style={{ marginBottom: 10 }}>
                  <div className="progress-bar">
                    <div className="progress-fill green" style={{ width: `${Math.round(h.available_beds / h.total_beds * 100)}%` }} />
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    {Math.round(h.available_beds / h.total_beds * 100)}% beds available
                  </div>
                </div>

                <div className="specialties-list">
                  {(Array.isArray(h.specialties) ? h.specialties : []).slice(0, 4).map(s => (
                    <span key={s} className="specialty-tag">{s}</span>
                  ))}
                  {(Array.isArray(h.specialties) ? h.specialties : []).length > 4 && (
                    <span className="specialty-tag">+{h.specialties.length - 4}</span>
                  )}
                </div>

                {h.phone && (
                  <div style={{ marginTop: 10, fontSize: 12, color: 'var(--text-muted)' }}>📞 {h.phone}</div>
                )}

                {(user?.role === 'system_admin' || (user?.role === 'hospital_admin' && h.admin_user_id === user?.id)) && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                    <button className="btn btn-ghost btn-sm" onClick={() => openEdit(h)} style={{ flex: 1 }} id={`edit-hosp-${h.id}`}>
                      ✏️ Edit
                    </button>
                    {user?.role === 'system_admin' && (
                      <button className="btn btn-sm" style={{ background: 'rgba(244,63,94,0.1)', color: '#f87171', border: '1px solid rgba(244,63,94,0.2)' }}
                        onClick={() => handleDelete(h.id)} id={`del-hosp-${h.id}`}>
                        🗑️
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal */}
      {modal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">{editing ? '✏️ Edit Hospital' : '+ Add Hospital'}</span>
              <button className="close-btn" onClick={() => setModal(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Hospital Name</label>
                  <input className="form-input" value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Phone</label>
                  <input className="form-input" value={form.phone} onChange={e => setForm(f => ({...f, phone: e.target.value}))} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Address</label>
                <input className="form-input" value={form.address} onChange={e => setForm(f => ({...f, address: e.target.value}))} required />
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Latitude</label>
                  <input className="form-input" type="number" step="any" value={form.latitude} onChange={e => setForm(f => ({...f, latitude: e.target.value}))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Longitude</label>
                  <input className="form-input" type="number" step="any" value={form.longitude} onChange={e => setForm(f => ({...f, longitude: e.target.value}))} required />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Total Beds</label>
                  <input className="form-input" type="number" value={form.total_beds} onChange={e => setForm(f => ({...f, total_beds: e.target.value}))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Available Beds</label>
                  <input className="form-input" type="number" value={form.available_beds} onChange={e => setForm(f => ({...f, available_beds: e.target.value}))} required />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">ICU Beds</label>
                  <input className="form-input" type="number" value={form.icu_beds} onChange={e => setForm(f => ({...f, icu_beds: e.target.value}))} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Available ICU</label>
                  <input className="form-input" type="number" value={form.available_icu} onChange={e => setForm(f => ({...f, available_icu: e.target.value}))} required />
                </div>
              </div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Emergency Load</label>
                  <select className="form-select" value={form.emergency_load} onChange={e => setForm(f => ({...f, emergency_load: e.target.value}))}>
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Rating (1-5)</label>
                  <input className="form-input" type="number" step="0.1" min="1" max="5" value={form.rating} onChange={e => setForm(f => ({...f, rating: e.target.value}))} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Specialties (comma-separated)</label>
                <input className="form-input" value={form.specialties} onChange={e => setForm(f => ({...f, specialties: e.target.value}))} placeholder="Cardiology, Neurology, Trauma..." />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" id="hospital-submit">{editing ? 'Update' : 'Add Hospital'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && (
        <div className={`toast ${toast.type}`}>
          {toast.type === 'success' ? '✅' : '❌'} {toast.msg}
        </div>
      )}
    </div>
  );
}
