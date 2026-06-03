import { useState, useEffect, useRef, useCallback } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import api from '../api';

// Fix leaflet icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const loadColors = { low: '#00c896', medium: '#6366f1', high: '#f59e0b', critical: '#f43f5e' };

function createHospitalIcon(load) {
  const color = loadColors[load] || '#00c896';
  return L.divIcon({
    className: '',
    html: `<div style="width:38px;height:38px;border-radius:50%;background:${color};border:3px solid white;box-shadow:0 2px 12px rgba(0,0,0,0.5),0 0 0 5px ${color}33;display:flex;align-items:center;justify-content:center;font-size:17px;">🏥</div>`,
    iconSize: [38, 38], iconAnchor: [19, 19], popupAnchor: [0, -22],
  });
}

function createAmbulanceIcon(pulsing) {
  return L.divIcon({
    className: '',
    html: `<div style="position:relative;width:44px;height:44px;">
      ${pulsing ? `<div style="position:absolute;inset:-8px;border-radius:50%;background:rgba(244,63,94,0.3);animation:pulse-ring 1.5s ease infinite;"></div>` : ''}
      <div style="width:44px;height:44px;border-radius:50%;background:linear-gradient(135deg,#f43f5e,#f59e0b);border:3px solid white;box-shadow:0 2px 12px rgba(244,63,94,0.6);display:flex;align-items:center;justify-content:center;font-size:20px;">🚑</div>
    </div>`,
    iconSize: [44, 44], iconAnchor: [22, 22], popupAnchor: [0, -25],
  });
}

function FlyToBounds({ bounds }) {
  const map = useMap();
  useEffect(() => {
    if (bounds) map.fitBounds(bounds, { padding: [60, 60] });
  }, [bounds, map]);
  return null;
}

function ETACountdown({ eta }) {
  const [seconds, setSeconds] = useState(eta * 60);
  useEffect(() => {
    const t = setInterval(() => setSeconds(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  const pct = Math.max(0, (seconds / (eta * 60)) * 100);
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 36, fontWeight: 800, fontFamily: 'Outfit', color: seconds < 120 ? '#f43f5e' : '#00c896', lineHeight: 1 }}>
        {mins}:{secs.toString().padStart(2, '0')}
      </div>
      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 8 }}>ETA Remaining</div>
      <div style={{ height: 4, background: 'rgba(255,255,255,0.08)', borderRadius: 2 }}>
        <div style={{ height: '100%', width: `${pct}%`, background: seconds < 120 ? '#f43f5e' : '#00c896', borderRadius: 2, transition: 'width 1s linear' }} />
      </div>
    </div>
  );
}

const STATUS_STEPS = ['pending', 'assigned', 'en_route', 'arrived', 'completed'];
const STATUS_ICONS = { pending: '⏳', assigned: '✅', en_route: '🚑', arrived: '🏥', completed: '🎉' };
const STATUS_LABELS = { pending: 'Pending', assigned: 'Assigned', en_route: 'En Route', arrived: 'Arrived', completed: 'Completed' };

export default function MapView() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const emergencyId = searchParams.get('emergency');

  const [hospitals, setHospitals] = useState([]);
  const [emergency, setEmergency] = useState(null);
  const [assignedHospital, setAssignedHospital] = useState(null);
  const [routeCoords, setRouteCoords] = useState(null);
  const [routeInfo, setRouteInfo] = useState(null);
  const [filterLoad, setFilterLoad] = useState('all');
  const [loading, setLoading] = useState(true);
  const [navLoading, setNavLoading] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchRoute = useCallback(async (fromLat, fromLng, toLat, toLng) => {
    setNavLoading(true);
    try {
      const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.routes && data.routes[0]) {
        const route = data.routes[0];
        const coords = route.geometry.coordinates.map(([lng, lat]) => [lat, lng]);
        setRouteCoords(coords);
        setRouteInfo({
          distance: (route.distance / 1000).toFixed(1),
          duration: Math.ceil(route.duration / 60),
        });
      }
    } catch {
      // Fallback: straight line
      setRouteCoords([[fromLat, fromLng], [toLat, toLng]]);
    }
    setNavLoading(false);
  }, []);

  useEffect(() => {
    const load = async () => {
      const hospsRes = await api.get('/hospitals');
      setHospitals(hospsRes.data);

      if (emergencyId) {
        const emgRes = await api.get('/emergency');
        const req = emgRes.data.find(r => r.id === emergencyId);
        if (req) {
          setEmergency(req);
          const hosp = hospsRes.data.find(h => h.id === req.assigned_hospital_id);
          if (hosp) {
            setAssignedHospital(hosp);
            await fetchRoute(req.latitude, req.longitude, hosp.latitude, hosp.longitude);
          }
        }
      }
      setLoading(false);
    };
    load();
  }, [emergencyId, fetchRoute]);

  // Auto-refresh emergency status every 15s
  useEffect(() => {
    if (!emergencyId) return;
    const interval = setInterval(async () => {
      const res = await api.get('/emergency');
      const req = res.data.find(r => r.id === emergencyId);
      if (req) setEmergency(req);
    }, 15000);
    return () => clearInterval(interval);
  }, [emergencyId]);

  const updateStatus = async (status) => {
    setStatusUpdating(true);
    await api.put(`/emergency/${emergencyId}`, { status });
    setEmergency(e => ({ ...e, status }));
    showToast(`Status updated: ${STATUS_LABELS[status]}`);
    setStatusUpdating(false);
  };

  const sevColor = { critical: '#f43f5e', high: '#f59e0b', medium: '#6366f1', low: '#00c896' };

  const filteredHospitals = filterLoad === 'all' ? hospitals : hospitals.filter(h => h.emergency_load === filterLoad);

  const mapBounds = emergency && assignedHospital
    ? [[emergency.latitude, emergency.longitude], [assignedHospital.latitude, assignedHospital.longitude]]
    : null;

  const currentStepIdx = emergency ? STATUS_STEPS.indexOf(emergency.status) : -1;

  return (
    <div className="fade-in" style={{ height: '100vh', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

      {/* Header */}
      <div className="page-header" style={{ paddingBottom: 12, flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h1 className="page-title" style={{ marginBottom: 2 }}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2">
                <polygon points="1,6 1,22 8,18 16,22 23,18 23,2 16,6 8,2"/>
              </svg>
              {emergency ? '🚑 Live Navigation' : 'Hospital Network Map'}
            </h1>
            {emergency ? (
              <p className="page-subtitle">
                AMB: <strong>{emergency.ambulance_id}</strong>&nbsp;·&nbsp;
                Severity: <strong style={{ color: sevColor[emergency.severity] }}>{emergency.severity.toUpperCase()}</strong>&nbsp;·&nbsp;
                {navLoading ? 'Calculating route...' : routeInfo ? `${routeInfo.distance} km · ~${routeInfo.duration} min` : 'Route ready'}
              </p>
            ) : (
              <p className="page-subtitle">Real-time visualization of {hospitals.length} hospitals across Chennai</p>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {emergency && (
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/map')} id="exit-nav-btn">
                ✕ Exit Navigation
              </button>
            )}
            {!emergency && ['all', 'low', 'medium', 'high', 'critical'].map(f => (
              <button key={f} className={`btn btn-sm ${filterLoad === f ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setFilterLoad(f)} id={`map-filter-${f}`}>
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Body */}
      <div style={{ flex: 1, display: 'flex', gap: 0, overflow: 'hidden', position: 'relative' }}>

        {/* Navigation Panel (left side when in nav mode) */}
        {emergency && assignedHospital && (
          <div style={{
            width: 320, flexShrink: 0, background: 'var(--bg-surface)', borderRight: '1px solid var(--border)',
            display: 'flex', flexDirection: 'column', overflowY: 'auto', zIndex: 10
          }}>
            {/* Status Timeline */}
            <div style={{ padding: '18px 18px 14px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 12, letterSpacing: 0.5 }}>JOURNEY STATUS</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                {STATUS_STEPS.map((step, i) => {
                  const done = i < currentStepIdx;
                  const active = i === currentStepIdx;
                  return (
                    <div key={step} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, position: 'relative' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <div style={{
                          width: 30, height: 30, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 13, flexShrink: 0, zIndex: 1,
                          border: `2px solid ${done ? '#00c896' : active ? '#6366f1' : 'rgba(255,255,255,0.1)'}`,
                          background: done ? 'rgba(0,200,150,0.15)' : active ? 'rgba(99,102,241,0.15)' : 'transparent',
                          animation: active ? 'pulse-glow 2s infinite' : 'none',
                          boxShadow: active ? '0 0 12px rgba(99,102,241,0.5)' : 'none'
                        }}>
                          {STATUS_ICONS[step]}
                        </div>
                        {i < STATUS_STEPS.length - 1 && (
                          <div style={{ width: 2, height: 20, background: done ? '#00c896' : 'rgba(255,255,255,0.07)', margin: '2px 0' }} />
                        )}
                      </div>
                      <div style={{ paddingTop: 4, paddingBottom: i < STATUS_STEPS.length - 1 ? 8 : 0 }}>
                        <div style={{ fontSize: 12, fontWeight: active ? 700 : 500, color: active ? '#818cf8' : done ? '#00c896' : 'var(--text-muted)' }}>
                          {STATUS_LABELS[step]}
                        </div>
                        {active && <div style={{ fontSize: 10, color: '#818cf8', marginTop: 2 }}>● Current Stage</div>}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Next action button */}
              {!['completed', 'cancelled'].includes(emergency.status) && (
                <div style={{ marginTop: 14 }}>
                  {emergency.status === 'assigned' && (
                    <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}
                      onClick={() => updateStatus('en_route')} disabled={statusUpdating} id="nav-en-route-btn">
                      🚑 Start Journey (En Route)
                    </button>
                  )}
                  {emergency.status === 'en_route' && (
                    <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', background: 'linear-gradient(135deg, #f59e0b, #f43f5e)' }}
                      onClick={() => updateStatus('arrived')} disabled={statusUpdating} id="nav-arrived-btn">
                      🏥 Mark as Arrived
                    </button>
                  )}
                  {emergency.status === 'arrived' && (
                    <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', background: 'linear-gradient(135deg, #00c896, #6366f1)' }}
                      onClick={() => updateStatus('completed')} disabled={statusUpdating} id="nav-complete-btn">
                      ✅ Complete & Handover
                    </button>
                  )}
                </div>
              )}
              {emergency.status === 'completed' && (
                <div style={{ marginTop: 12, padding: '12px', background: 'rgba(0,200,150,0.1)', border: '1px solid rgba(0,200,150,0.2)', borderRadius: 8, textAlign: 'center' }}>
                  <div style={{ fontSize: 24, marginBottom: 4 }}>🎉</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#00c896' }}>Mission Complete!</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>Patient successfully handed over</div>
                </div>
              )}
            </div>

            {/* ETA */}
            {routeInfo && emergency.status === 'en_route' && (
              <div style={{ padding: '18px', borderBottom: '1px solid var(--border)', background: 'rgba(99,102,241,0.07)' }}>
                <ETACountdown eta={routeInfo.duration} />
              </div>
            )}

            {/* Route Info */}
            {routeInfo && (
              <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 10, letterSpacing: 0.5 }}>ROUTE DETAILS</div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {[
                    ['📍 Distance', `${routeInfo.distance} km`],
                    ['⏱️ Drive Time', `~${routeInfo.duration} min`],
                    ['🚑 Speed', '~40 km/h avg'],
                    ['🛣️ Traffic', emergency.severity === 'critical' ? '🚨 Clear (Emergency)' : 'Normal'],
                  ].map(([label, val]) => (
                    <div key={label} style={{ padding: '8px 10px', background: 'rgba(255,255,255,0.03)', borderRadius: 8 }}>
                      <div style={{ fontSize: 10, color: 'var(--text-muted)', marginBottom: 2 }}>{label}</div>
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{val}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Hospital Info */}
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 10, letterSpacing: 0.5 }}>DESTINATION HOSPITAL</div>
              <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--text-primary)', marginBottom: 4 }}>{assignedHospital.name}</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12, lineHeight: 1.5 }}>📍 {assignedHospital.address}</div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                {[
                  { icon: '🛏️', label: 'Beds Free', val: assignedHospital.available_beds, color: assignedHospital.available_beds > 50 ? '#00c896' : '#f59e0b' },
                  { icon: '🏥', label: 'ICU Beds', val: assignedHospital.available_icu, color: assignedHospital.available_icu > 5 ? '#6366f1' : '#f43f5e' },
                  { icon: '⚡', label: 'Load', val: assignedHospital.emergency_load.toUpperCase(), color: loadColors[assignedHospital.emergency_load] },
                  { icon: '⭐', label: 'Rating', val: assignedHospital.rating, color: '#f59e0b' },
                ].map(s => (
                  <div key={s.label} style={{ padding: '8px 10px', background: 'rgba(255,255,255,0.03)', borderRadius: 8, textAlign: 'center' }}>
                    <div style={{ fontSize: 16, marginBottom: 2 }}>{s.icon}</div>
                    <div style={{ fontSize: 14, fontWeight: 800, color: s.color, fontFamily: 'Outfit' }}>{s.val}</div>
                    <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{s.label}</div>
                  </div>
                ))}
              </div>

              {assignedHospital.phone && (
                <a href={`tel:${assignedHospital.phone}`} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', background: 'rgba(0,200,150,0.1)', border: '1px solid rgba(0,200,150,0.2)', borderRadius: 8, textDecoration: 'none', color: '#00c896', fontSize: 13, fontWeight: 600 }}>
                  📞 {assignedHospital.phone}
                </a>
              )}
            </div>

            {/* Doctors / Specialties */}
            <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 10, letterSpacing: 0.5 }}>AVAILABLE SPECIALTIES</div>
              <div className="specialties-list" style={{ padding: 0 }}>
                {(Array.isArray(assignedHospital.specialties) ? assignedHospital.specialties : []).map(s => (
                  <span key={s} className="specialty-tag" style={{ fontSize: 11 }}>👨‍⚕️ {s}</span>
                ))}
              </div>
            </div>

            {/* Patient info */}
            <div style={{ padding: '14px 18px' }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-muted)', marginBottom: 10, letterSpacing: 0.5 }}>PATIENT INFO</div>
              <div style={{ padding: '10px 12px', background: `${sevColor[emergency.severity]}10`, border: `1px solid ${sevColor[emergency.severity]}33`, borderRadius: 8 }}>
                <div style={{ fontSize: 11, color: sevColor[emergency.severity], fontWeight: 700, marginBottom: 4 }}>
                  ⚠️ {emergency.severity.toUpperCase()} SEVERITY
                </div>
                <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--text-secondary)' }}>{emergency.patient_condition}</div>
                {emergency.required_specialty && (
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
                    🏥 Required: <strong>{emergency.required_specialty}</strong>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Sidebar list for non-nav mode */}
        {!emergency && (
          <div style={{ width: 260, flexShrink: 0, display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', padding: '4px 8px', background: 'var(--bg-surface)', borderRight: '1px solid var(--border)' }}>
            {filteredHospitals.map(h => (
              <div key={h.id} style={{ padding: '10px 12px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: loadColors[h.emergency_load], flexShrink: 0 }} />
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{h.name}</span>
                </div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 5 }}>{h.address.split(',').slice(0, 2).join(',')}</div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <span style={{ fontSize: 11, background: 'rgba(0,200,150,0.1)', color: '#00c896', padding: '1px 6px', borderRadius: 4 }}>🛏️ {h.available_beds}</span>
                  <span style={{ fontSize: 11, background: 'rgba(99,102,241,0.1)', color: '#818cf8', padding: '1px 6px', borderRadius: 4 }}>ICU:{h.available_icu}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* MAP */}
        <div style={{ flex: 1, position: 'relative' }}>
          {!loading && (
            <MapContainer
              center={emergency ? [emergency.latitude, emergency.longitude] : [13.0, 80.2]}
              zoom={emergency ? 13 : 11}
              style={{ height: '100%', width: '100%' }}
            >
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='© <a href="https://www.openstreetmap.org/">OpenStreetMap</a>'
              />
              {mapBounds && <FlyToBounds bounds={mapBounds} />}

              {/* Ambulance marker */}
              {emergency && (
                <Marker position={[emergency.latitude, emergency.longitude]} icon={createAmbulanceIcon(emergency.status === 'en_route')}>
                  <Popup maxWidth={220}>
                    <div style={{ fontFamily: 'Inter, sans-serif' }}>
                      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>🚑 {emergency.ambulance_id}</div>
                      <div style={{ fontSize: 11, color: '#666' }}>{emergency.patient_condition.slice(0, 80)}</div>
                      <div style={{ marginTop: 6, fontSize: 11, fontWeight: 700, color: { critical: '#f43f5e', high: '#f59e0b', medium: '#6366f1', low: '#00c896' }[emergency.severity] }}>
                        {emergency.severity.toUpperCase()} severity
                      </div>
                    </div>
                  </Popup>
                </Marker>
              )}

              {/* Assigned hospital highlighted marker */}
              {assignedHospital && (
                <Marker position={[assignedHospital.latitude, assignedHospital.longitude]} icon={createHospitalIcon(assignedHospital.emergency_load)}>
                  <Popup maxWidth={260}>
                    <div style={{ fontFamily: 'Inter, sans-serif' }}>
                      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 6, color: '#00c896' }}>✅ Assigned Destination</div>
                      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{assignedHospital.name}</div>
                      <div style={{ fontSize: 11, color: '#666', marginBottom: 6 }}>{assignedHospital.address}</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                        <div style={{ background: '#f0fdf4', padding: '4px 8px', borderRadius: 6, textAlign: 'center' }}>
                          <div style={{ fontWeight: 800, color: '#00c896' }}>{assignedHospital.available_beds}</div>
                          <div style={{ fontSize: 10, color: '#666' }}>Beds</div>
                        </div>
                        <div style={{ background: '#eff6ff', padding: '4px 8px', borderRadius: 6, textAlign: 'center' }}>
                          <div style={{ fontWeight: 800, color: '#6366f1' }}>{assignedHospital.available_icu}</div>
                          <div style={{ fontSize: 10, color: '#666' }}>ICU</div>
                        </div>
                      </div>
                    </div>
                  </Popup>
                </Marker>
              )}

              {/* Route line */}
              {routeCoords && (
                <>
                  {/* Shadow/glow line */}
                  <Polyline positions={routeCoords} color="#f43f5e" weight={8} opacity={0.15} />
                  {/* Dashed white outline */}
                  <Polyline positions={routeCoords} color="white" weight={4} opacity={0.6} dashArray="12, 8" />
                  {/* Main route */}
                  <Polyline positions={routeCoords} color="#f43f5e" weight={4} opacity={0.95} />
                </>
              )}

              {/* Other hospitals (not in nav mode) */}
              {filteredHospitals.filter(h => !assignedHospital || h.id !== assignedHospital.id).map(h => (
                <Marker key={h.id} position={[h.latitude, h.longitude]} icon={createHospitalIcon(h.emergency_load)}>
                  <Popup maxWidth={260}>
                    <div style={{ fontFamily: 'Inter, sans-serif' }}>
                      <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{h.name}</div>
                      <div style={{ fontSize: 11, color: '#666', marginBottom: 6 }}>{h.address}</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                        <div style={{ background: '#f0fdf4', padding: '4px 8px', borderRadius: 6, textAlign: 'center' }}>
                          <div style={{ fontWeight: 800, color: '#00c896', fontSize: 16 }}>{h.available_beds}</div>
                          <div style={{ fontSize: 10, color: '#666' }}>Beds Free</div>
                        </div>
                        <div style={{ background: '#eff6ff', padding: '4px 8px', borderRadius: 6, textAlign: 'center' }}>
                          <div style={{ fontWeight: 800, color: '#6366f1', fontSize: 16 }}>{h.available_icu}</div>
                          <div style={{ fontSize: 10, color: '#666' }}>ICU Free</div>
                        </div>
                      </div>
                      {h.phone && <div style={{ fontSize: 11, color: '#666', marginTop: 6 }}>📞 {h.phone}</div>}
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          )}

          {/* Loading overlay */}
          {navLoading && (
            <div style={{ position: 'absolute', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 1000, background: 'rgba(13,18,37,0.95)', border: '1px solid var(--border)', borderRadius: 10, padding: '8px 16px', display: 'flex', alignItems: 'center', gap: 8, backdropFilter: 'blur(10px)' }}>
              <div className="loading-spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>Calculating route...</span>
            </div>
          )}

          {/* Map legend */}
          <div style={{
            position: 'absolute', bottom: 20, right: 20, zIndex: 1000,
            background: 'rgba(13,18,37,0.95)', border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 10, padding: '12px 16px', backdropFilter: 'blur(10px)'
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', marginBottom: 8 }}>
              {emergency ? 'LEGEND' : 'EMERGENCY LOAD'}
            </div>
            {emergency && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                  <div style={{ fontSize: 14 }}>🚑</div>
                  <span style={{ fontSize: 12, color: '#e2e8f0' }}>Your Ambulance</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <div style={{ width: 24, height: 3, background: '#f43f5e', borderRadius: 2 }} />
                  <span style={{ fontSize: 12, color: '#e2e8f0' }}>Route</span>
                </div>
              </>
            )}
            {Object.entries(loadColors).map(([load, color]) => (
              <div key={load} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                <div style={{ width: 10, height: 10, borderRadius: '50%', background: color }} />
                <span style={{ fontSize: 12, color: '#e2e8f0', textTransform: 'capitalize' }}>{load}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {toast && <div className={`toast ${toast.type}`}>{toast.type === 'success' ? '✅' : '❌'} {toast.msg}</div>}
    </div>
  );
}
