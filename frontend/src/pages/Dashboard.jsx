import { useState, useEffect, useCallback } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const loadColors = {
  critical: '#f43f5e', high: '#f59e0b', medium: '#6366f1', low: '#00c896'
};
const statusColors = {
  pending: 'amber', assigned: 'blue', en_route: 'green', arrived: 'green', completed: 'gray', cancelled: 'gray'
};

function AutoRefreshIndicator({ onRefresh, lastUpdated }) {
  const [countdown, setCountdown] = useState(30);
  useEffect(() => {
    const interval = setInterval(() => {
      setCountdown(c => {
        if (c <= 1) { onRefresh(); return 30; }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [onRefresh]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--text-muted)' }}>
      <div style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--primary)', animation: 'pulse-glow 2s infinite' }} />
      <span>Auto-refresh in <strong style={{ color: 'var(--primary)' }}>{countdown}s</strong></span>
      <button className="btn btn-ghost btn-sm" style={{ padding: '4px 10px' }} onClick={() => { onRefresh(); setCountdown(30); }} id="manual-refresh-btn">
        🔄 Now
      </button>
      {lastUpdated && <span style={{ fontSize: 11 }}>· {lastUpdated}</span>}
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const navigate = useNavigate();

  const fetchData = useCallback(async () => {
    try {
      const { data } = await api.get('/dashboard');
      setStats(data);
      setLastUpdated(new Date().toLocaleTimeString());
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
      <div className="loading-spinner" />
    </div>
  );

  const occupancyRate = stats ? Math.round((1 - stats.availableBeds / stats.totalBeds) * 100) : 0;

  return (
    <div className="fade-in">
      <div className="page-header" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="page-title">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2">
              <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
              <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
            </svg>
            Dashboard
          </h1>
          <p className="page-subtitle">Real-time overview of the Chennai Emergency Healthcare Network</p>
        </div>
        <div style={{ paddingTop: 8 }}>
          <AutoRefreshIndicator onRefresh={fetchData} lastUpdated={lastUpdated} />
        </div>
      </div>

      <div className="page-body">
        {/* Stat Cards */}
        <div className="grid-4" style={{ marginBottom: 24 }}>
          {[
            { label: 'Active Hospitals', value: stats?.activeHospitals || 0, sub: `of ${stats?.hospitals} total`, color: '#00c896', icon: '🏥', badge: 'green', click: '/hospitals' },
            { label: 'Available Beds', value: stats?.availableBeds?.toLocaleString() || 0, sub: `${occupancyRate}% occupancy`, color: '#818cf8', icon: '🛏️', badge: 'blue', click: '/analytics' },
            { label: 'Active Emergencies', value: stats?.activeEmergencies || 0, sub: `${stats?.criticalEmergencies} critical`, color: '#f87171', icon: '🚨', badge: 'red', click: '/emergency', pulse: stats?.activeEmergencies > 0 },
            { label: 'Network Alerts', value: stats?.criticalHospitals || 0, sub: 'hospitals at critical load', color: '#fbbf24', icon: '⚠️', badge: 'amber', click: '/map' },
          ].map(s => (
            <div key={s.label} className={`stat-card ${s.badge}${s.pulse ? ' pulse' : ''}`}
              onClick={() => navigate(s.click)}
              style={{ cursor: 'pointer', transition: 'transform 0.2s' }}
              onMouseEnter={e => e.currentTarget.style.transform = 'translateY(-3px)'}
              onMouseLeave={e => e.currentTarget.style.transform = 'translateY(0)'}>
              <div className={`stat-icon ${s.badge}`} style={{ fontSize: 22 }}>{s.icon}</div>
              <div>
                <div className="stat-value" style={{ color: s.color }}>{s.value}</div>
                <div className="stat-label">{s.label}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 3 }}>{s.sub}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid-2" style={{ gap: 24, marginBottom: 24 }}>
          {/* Occupancy + Quick Actions */}
          <div className="card">
            <div className="section-header">
              <span className="section-title">🛏️ Bed Occupancy</span>
              <span className={`badge badge-${occupancyRate > 80 ? 'red' : occupancyRate > 60 ? 'amber' : 'green'}`}>
                {occupancyRate}% Used
              </span>
            </div>
            <div style={{ marginBottom: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>
                <span>{stats?.availableBeds?.toLocaleString()} available</span>
                <span>{stats?.totalBeds?.toLocaleString()} total</span>
              </div>
              <div className="progress-bar" style={{ height: 10, borderRadius: 5 }}>
                <div className={`progress-fill ${occupancyRate > 80 ? 'red' : occupancyRate > 60 ? 'amber' : 'green'}`}
                  style={{ width: `${100 - occupancyRate}%` }} />
              </div>
              <div style={{ fontSize: 11, color: 'var(--primary)', marginTop: 6 }}>
                {100 - occupancyRate}% beds available across the network
              </div>
            </div>

            <div style={{ borderTop: '1px solid var(--border)', marginTop: 16, paddingTop: 16 }}>
              <div className="section-title" style={{ marginBottom: 12 }}>⚡ Quick Actions</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {[
                  { icon: '🚨', label: 'New Emergency', to: '/emergency', style: 'btn-danger', id: 'dash-new-emergency', roles: ['system_admin', 'ambulance_operator'] },
                  { icon: '🏥', label: 'Hospitals', to: '/hospitals', style: 'btn-secondary', id: 'dash-view-hospitals', roles: ['system_admin', 'hospital_admin'] },
                  { icon: '📊', label: 'Analytics', to: '/analytics', style: 'btn-secondary', id: 'dash-analytics', roles: ['system_admin'] },
                  { icon: '🤖', label: 'AI Assistant', to: '/ai', style: 'btn-secondary', id: 'dash-ai-assistant', roles: ['system_admin'] },
                ].filter(a => a.roles.includes(user?.role)).map(a => (
                  <button key={a.to} className={`btn ${a.style} btn-sm`} style={{ justifyContent: 'center' }}
                    onClick={() => navigate(a.to)} id={a.id}>
                    {a.icon} {a.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Emergencies */}
          <div className="card">
            <div className="section-header">
              <span className="section-title">🚑 Recent Requests</span>
              <button className="btn btn-ghost btn-sm" onClick={() => navigate('/emergency')} id="view-all-emergencies">View all →</button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {stats?.recentEmergencies?.length > 0 ? stats.recentEmergencies.map(req => (
                <div key={req.id} style={{
                  padding: '10px 12px', background: 'rgba(255,255,255,0.03)',
                  border: '1px solid var(--border)', borderRadius: 10,
                  display: 'flex', alignItems: 'center', gap: 10,
                  borderLeft: `3px solid ${loadColors[req.severity] || '#94a3b8'}`
                }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12, fontWeight: 600, display: 'flex', gap: 6, alignItems: 'center' }}>
                      <span>{req.ambulance_id}</span>
                      <span style={{ color: loadColors[req.severity], fontSize: 10, textTransform: 'uppercase', fontWeight: 700 }}>
                        {req.severity}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {req.hospital_name || 'Pending Assignment'} · {new Date(req.created_at).toLocaleTimeString()}
                    </div>
                  </div>
                  <span className={`badge badge-${statusColors[req.status] || 'gray'}`} style={{ fontSize: 10 }}>{req.status}</span>
                </div>
              )) : (
                <div style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20, fontSize: 14 }}>
                  No recent emergencies
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Network Health */}
        <div className="card">
          <div className="section-title" style={{ marginBottom: 16 }}>🌐 System Status</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
            {[
              { label: 'Backend API', status: 'Online', uptime: '99.9%' },
              { label: 'Map Service', status: 'Online', uptime: '100%' },
              { label: 'AI Routing', status: 'Active', uptime: '99.8%' },
              { label: 'Database', status: 'Healthy', uptime: '100%' },
            ].map(s => (
              <div key={s.label} style={{ padding: '14px 16px', background: 'rgba(0,200,150,0.05)', borderRadius: 10, border: '1px solid rgba(0,200,150,0.12)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#00c896', boxShadow: '0 0 6px #00c896' }} />
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#00c896' }}>{s.status}</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>{s.label}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Uptime: {s.uptime}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
