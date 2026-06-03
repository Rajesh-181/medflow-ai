import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';
import { showGlobalToast } from '../components/UIComponents';

export default function Profile() {
  const { user, login } = useAuth();
  const [form, setForm] = useState({ full_name: user?.full_name || '', email: user?.email || '' });
  const [passwords, setPasswords] = useState({ current: '', new_password: '', confirm: '' });
  const [loading, setLoading] = useState(false);

  const updateProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put('/auth/profile', { full_name: form.full_name });
      const stored = JSON.parse(localStorage.getItem('medroute_user') || '{}');
      stored.full_name = form.full_name;
      localStorage.setItem('medroute_user', JSON.stringify(stored));
      showGlobalToast('Profile updated successfully');
    } catch (err) {
      showGlobalToast(err.response?.data?.error || 'Failed', 'error');
    }
    setLoading(false);
  };

  const getRoleInfo = (role) => {
    const info = {
      system_admin: { label: 'System Administrator', icon: '👑', desc: 'Full access to all features including user management and hospital CRUD' },
      hospital_admin: { label: 'Hospital Administrator', icon: '🏥', desc: 'Can manage hospital data, update bed availability and emergency load' },
      ambulance_operator: { label: 'Ambulance Operator', icon: '🚑', desc: 'Can create emergency requests and track ambulance routing' },
    };
    return info[role] || { label: role, icon: '👤', desc: '' };
  };

  const roleInfo = getRoleInfo(user?.role);
  const initials = user?.full_name?.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() || '?';

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1 className="page-title">👤 My Profile</h1>
        <p className="page-subtitle">Manage your account information and settings</p>
      </div>

      <div className="page-body">
        <div className="grid-2" style={{ gap: 24, alignItems: 'start' }}>
          {/* Profile card */}
          <div>
            <div className="card" style={{ marginBottom: 20, textAlign: 'center', padding: 32 }}>
              <div style={{
                width: 80, height: 80, borderRadius: '50%',
                background: 'linear-gradient(135deg, #00c896, #6366f1)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 28, fontWeight: 700, color: 'white', margin: '0 auto 16px',
                boxShadow: '0 0 30px rgba(0,200,150,0.3)'
              }}>{initials}</div>
              <div style={{ fontSize: 20, fontWeight: 700 }}>{user?.full_name}</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)', margin: '4px 0 12px' }}>{user?.email}</div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 16px', background: 'var(--primary-glow)', border: '1px solid var(--border-bright)', borderRadius: 20 }}>
                <span style={{ fontSize: 16 }}>{roleInfo.icon}</span>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--primary)' }}>{roleInfo.label}</span>
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 12, lineHeight: 1.5 }}>{roleInfo.desc}</div>
            </div>

            {/* Permissions */}
            <div className="card">
              <div className="section-title" style={{ marginBottom: 14 }}>🔐 Permissions</div>
              {[
                { label: 'View Hospitals', allowed: true },
                { label: 'View Map', allowed: true },
                { label: 'AI Assistant', allowed: true },
                { label: 'Create Emergency', allowed: ['ambulance_operator', 'system_admin', 'hospital_admin'].includes(user?.role) },
                { label: 'Edit Hospital Data', allowed: ['system_admin', 'hospital_admin'].includes(user?.role) },
                { label: 'User Management', allowed: user?.role === 'system_admin' },
                { label: 'Delete Hospitals', allowed: user?.role === 'system_admin' },
              ].map(p => (
                <div key={p.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid var(--border)' }}>
                  <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{p.label}</span>
                  <span style={{ fontSize: 12, fontWeight: 600, color: p.allowed ? '#00c896' : '#f43f5e' }}>
                    {p.allowed ? '✅ Allowed' : '❌ Denied'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Edit form */}
          <div>
            <div className="card" style={{ marginBottom: 20 }}>
              <div className="section-title" style={{ marginBottom: 20 }}>✏️ Edit Profile</div>
              <form onSubmit={updateProfile}>
                <div className="form-group">
                  <label className="form-label">Full Name</label>
                  <input className="form-input" value={form.full_name} onChange={e => setForm(f => ({...f, full_name: e.target.value}))} id="profile-name" />
                </div>
                <div className="form-group">
                  <label className="form-label">Email Address</label>
                  <input className="form-input" value={form.email} disabled style={{ opacity: 0.5 }} />
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>Email cannot be changed</div>
                </div>
                <button type="submit" className="btn btn-primary" disabled={loading} id="save-profile-btn">
                  {loading ? '⏳ Saving...' : '💾 Save Changes'}
                </button>
              </form>
            </div>

            <div className="card">
              <div className="section-title" style={{ marginBottom: 8 }}>ℹ️ Account Information</div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 16 }}>Your account details and activity</div>
              {[
                { label: 'Account ID', value: user?.id?.slice(0, 16) + '...' },
                { label: 'Role', value: roleInfo.label },
                { label: 'Member Since', value: user?.created_at ? new Date(user.created_at).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' }) : 'N/A' },
                { label: 'Last Login', value: 'Just now' },
                { label: 'Status', value: 'Active' },
              ].map(item => (
                <div key={item.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)', fontSize: 13 }}>
                  <span style={{ color: 'var(--text-muted)' }}>{item.label}</span>
                  <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
