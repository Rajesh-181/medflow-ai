import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('login');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    full_name: '', email: '', password: '', role: 'ambulance_operator'
  });

  const handleChange = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (tab === 'login') {
        await login(form.email, form.password);
      } else {
        await register(form);
      }
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const fillDemo = (email, pwd) => {
    setForm(f => ({ ...f, email, password: pwd }));
    setTab('login');
  };

  return (
    <div className="login-page">
      <div className="login-card fade-in">
        <div className="login-logo">
          <h1>MedRoute AI</h1>
          <p>Intelligent Emergency Healthcare Coordination</p>
        </div>

        <div style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8, textAlign: 'center' }}>Quick Demo Login:</p>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button className="btn btn-ghost btn-sm" onClick={() => fillDemo('admin@medroute.ai', 'admin123')}>👑 Admin</button>
            <button className="btn btn-ghost btn-sm" onClick={() => fillDemo('priya@apollohospital.com', 'password123')}>🏥 Hospital</button>
            <button className="btn btn-ghost btn-sm" onClick={() => fillDemo('ambo1@medroute.ai', 'password123')}>🚑 Ambulance</button>
          </div>
        </div>

        <div className="tab-switcher">
          <button className={`tab-btn${tab === 'login' ? ' active' : ''}`} onClick={() => setTab('login')}>Login</button>
          <button className={`tab-btn${tab === 'register' ? ' active' : ''}`} onClick={() => setTab('register')}>Register</button>
        </div>

        {error && <div className="error-msg">{error}</div>}

        <form onSubmit={handleSubmit}>
          {tab === 'register' && (
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" name="full_name" placeholder="John Doe" value={form.full_name} onChange={handleChange} required={tab === 'register'} id="reg-fullname" />
            </div>
          )}
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-input" name="email" type="email" placeholder="your@email.com" value={form.email} onChange={handleChange} required id="auth-email" />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-input" name="password" type="password" placeholder="••••••••" value={form.password} onChange={handleChange} required id="auth-password" />
          </div>
          {tab === 'register' && (
            <div className="form-group">
              <label className="form-label">Role</label>
              <select className="form-select" name="role" value={form.role} onChange={handleChange} id="reg-role">
                <option value="ambulance_operator">Ambulance Operator</option>
                <option value="hospital_admin">Hospital Admin</option>
                <option value="system_admin">System Admin</option>
              </select>
            </div>
          )}
          <button className="btn btn-primary" type="submit" disabled={loading} id="auth-submit"
            style={{ width: '100%', justifyContent: 'center', padding: '13px', fontSize: '15px', marginTop: 8 }}>
            {loading ? 'Please wait...' : tab === 'login' ? 'Login' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
