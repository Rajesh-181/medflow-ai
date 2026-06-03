import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { NotificationBell, GlobalSearch, LiveClock, ToastContainer } from './UIComponents';

const navItems = [
  { to: '/', label: 'Dashboard', end: true, icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>
  )},
  { to: '/hospitals', label: 'Hospitals', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/></svg>
  )},
  { to: '/emergency', label: 'Emergency', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
  )},
  { to: '/map', label: 'Map View', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="1,6 1,22 8,18 16,22 23,18 23,2 16,6 8,2"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>
  )},
  { to: '/analytics', label: 'Analytics', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/></svg>
  )},
  { to: '/ai', label: 'AI Assistant', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
  )},
];

const adminNavItems = [
  { to: '/users', label: 'User Management', icon: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/></svg>
  )},
];

function getInitials(name) {
  if (!name) return '?';
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
}

function getRoleLabel(role) {
  return { system_admin: 'System Admin', hospital_admin: 'Hospital Admin', ambulance_operator: 'Ambulance Op.' }[role] || role;
}

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => { logout(); navigate('/login'); };

  return (
    <div className="layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <h1>MedRoute AI</h1>
          <p>Chennai Emergency System</p>
        </div>

        <nav className="sidebar-nav">
          <div style={{ padding: '6px 12px 4px', fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: 1 }}>MAIN</div>
          {navItems.filter(item => {
            if (user?.role === 'ambulance_operator') {
              return ['/emergency', '/profile'].includes(item.to);
            }
            if (user?.role === 'hospital_admin') {
              return ['/', '/hospitals', '/emergency'].includes(item.to);
            }
            return true; // system_admin sees all
          }).map(item => (
            <NavLink key={item.to} to={item.to} end={item.end}
              className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
              {item.icon}
              {item.label}
            </NavLink>
          ))}

          {user?.role === 'system_admin' && (
            <>
              <div style={{ padding: '12px 12px 4px', fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: 1, marginTop: 4 }}>ADMIN</div>
              {adminNavItems.map(item => (
                <NavLink key={item.to} to={item.to}
                  className={({ isActive }) => `nav-item${isActive ? ' active' : ''}`}>
                  {item.icon}
                  {item.label}
                </NavLink>
              ))}
            </>
          )}
        </nav>

        <div className="sidebar-footer">
          <LiveClock />
          <div style={{ margin: '10px 0' }} />
          {user && (
            <div className="user-badge" style={{ cursor: 'pointer' }} onClick={() => navigate('/profile')}>
              <div className="user-avatar">{getInitials(user.full_name)}</div>
              <div className="user-info">
                <p>{user.full_name}</p>
                <span>{getRoleLabel(user.role)}</span>
              </div>
            </div>
          )}
          <button className="btn btn-ghost btn-sm" style={{ width: '100%', justifyContent: 'center' }} onClick={handleLogout} id="logout-btn">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16,17 21,12 16,7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            Logout
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="main-content fade-in">
        {/* Top bar */}
        <div style={{
          padding: '12px 32px', borderBottom: '1px solid var(--border)',
          background: 'rgba(13,18,37,0.8)', backdropFilter: 'blur(10px)',
          display: 'flex', alignItems: 'center', gap: 12, justifyContent: 'space-between',
          position: 'sticky', top: 0, zIndex: 50
        }}>
          <GlobalSearch />
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#00c896', boxShadow: '0 0 6px #00c896', animation: 'pulse-glow 2s infinite' }} title="System Online" />
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Live</span>
            <NotificationBell />
          </div>
        </div>
        <Outlet />
      </main>

      <ToastContainer />
    </div>
  );
}
