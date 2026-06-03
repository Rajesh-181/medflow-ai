import { useState, useEffect } from 'react';
import api from '../api';
import { showGlobalToast } from '../components/UIComponents';

const roleColors = {
  system_admin: { badge: 'badge-red', label: 'System Admin' },
  hospital_admin: { badge: 'badge-blue', label: 'Hospital Admin' },
  ambulance_operator: { badge: 'badge-green', label: 'Ambulance Op.' },
};

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');

  useEffect(() => { fetchUsers(); }, []);

  const fetchUsers = async () => {
    try {
      const { data } = await api.get('/users');
      setUsers(data);
    } catch (err) {
      showGlobalToast(err.response?.data?.error || 'Failed to load users', 'error');
    }
    setLoading(false);
  };

  const updateRole = async (id, role) => {
    try {
      await api.put(`/users/${id}`, { role });
      showGlobalToast('Role updated successfully');
      fetchUsers();
      setEditing(null);
    } catch (err) {
      showGlobalToast(err.response?.data?.error || 'Failed to update', 'error');
    }
  };

  const deleteUser = async (id, name) => {
    if (!confirm(`Delete user "${name}"?`)) return;
    try {
      await api.delete(`/users/${id}`);
      showGlobalToast('User deleted');
      fetchUsers();
    } catch (err) {
      showGlobalToast(err.response?.data?.error || 'Failed to delete', 'error');
    }
  };

  const filtered = users.filter(u =>
    u.full_name.toLowerCase().includes(search.toLowerCase()) ||
    u.email.toLowerCase().includes(search.toLowerCase())
  );

  const roleCounts = users.reduce((acc, u) => {
    acc[u.role] = (acc[u.role] || 0) + 1;
    return acc;
  }, {});

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1 className="page-title">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2">
            <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>
          </svg>
          User Management
        </h1>
        <p className="page-subtitle">Manage all registered users and their access roles</p>
      </div>

      <div className="page-body">
        {/* Stats */}
        <div className="grid-3" style={{ marginBottom: 24 }}>
          {[
            { label: 'Total Users', value: users.length, color: '#00c896', icon: '👥' },
            { label: 'Hospital Admins', value: roleCounts.hospital_admin || 0, color: '#6366f1', icon: '🏥' },
            { label: 'Ambulance Operators', value: roleCounts.ambulance_operator || 0, color: '#f59e0b', icon: '🚑' },
          ].map(s => (
            <div key={s.label} className="stat-card" style={{ borderLeft: `3px solid ${s.color}` }}>
              <div style={{ fontSize: 28 }}>{s.icon}</div>
              <div>
                <div style={{ fontSize: 28, fontWeight: 800, fontFamily: 'Outfit', color: s.color }}>{s.value}</div>
                <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Search + table */}
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <span className="section-title">All Users ({filtered.length})</span>
            <div className="search-bar" style={{ maxWidth: 260 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input placeholder="Search users..." value={search} onChange={e => setSearch(e.target.value)} id="user-search" />
            </div>
          </div>

          {loading ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="loading-spinner" /></div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Joined</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(u => (
                    <tr key={u.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{
                            width: 36, height: 36, borderRadius: '50%',
                            background: 'linear-gradient(135deg, var(--primary), var(--secondary))',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            fontSize: 13, fontWeight: 700, color: 'white', flexShrink: 0
                          }}>
                            {u.full_name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase()}
                          </div>
                          <span style={{ fontWeight: 600 }}>{u.full_name}</span>
                        </div>
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: 13 }}>{u.email}</td>
                      <td>
                        {editing === u.id ? (
                          <select className="form-select" defaultValue={u.role} style={{ fontSize: 12, padding: '4px 8px' }}
                            onChange={e => updateRole(u.id, e.target.value)} id={`role-select-${u.id}`}>
                            <option value="ambulance_operator">Ambulance Operator</option>
                            <option value="hospital_admin">Hospital Admin</option>
                            <option value="system_admin">System Admin</option>
                          </select>
                        ) : (
                          <span className={`badge ${roleColors[u.role]?.badge || 'badge-gray'}`}>
                            {roleColors[u.role]?.label || u.role}
                          </span>
                        )}
                      </td>
                      <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {new Date(u.created_at).toLocaleDateString('en-IN')}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button className="btn btn-ghost btn-sm" onClick={() => setEditing(editing === u.id ? null : u.id)}
                            id={`edit-user-${u.id}`}>
                            {editing === u.id ? '✕ Cancel' : '✏️ Edit Role'}
                          </button>
                          <button className="btn btn-sm" style={{ background: 'rgba(244,63,94,0.1)', color: '#f87171', border: '1px solid rgba(244,63,94,0.2)' }}
                            onClick={() => deleteUser(u.id, u.full_name)} id={`del-user-${u.id}`}>
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
