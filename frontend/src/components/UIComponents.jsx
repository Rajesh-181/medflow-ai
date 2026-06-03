import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';

// ─── Notification Bell ─────────────────────────────────────────────────────
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unread, setUnread] = useState(0);
  const panelRef = useRef(null);

  const fetchNotifs = useCallback(async () => {
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data);
      setUnread(data.length);
    } catch {}
  }, []);

  useEffect(() => {
    fetchNotifs();
    const interval = setInterval(fetchNotifs, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifs]);

  useEffect(() => {
    const handleClick = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const typeColor = { critical: '#f43f5e', warning: '#f59e0b', info: '#6366f1' };

  return (
    <div style={{ position: 'relative' }} ref={panelRef}>
      <button
        id="notification-bell"
        onClick={() => { setOpen(o => !o); setUnread(0); }}
        style={{
          width: 36, height: 36, borderRadius: 10, border: '1px solid var(--border)',
          background: 'rgba(255,255,255,0.06)', cursor: 'pointer', display: 'flex',
          alignItems: 'center', justifyContent: 'center', position: 'relative', color: 'var(--text-secondary)'
        }}
      >
        🔔
        {unread > 0 && (
          <span style={{
            position: 'absolute', top: -4, right: -4, width: 18, height: 18,
            background: '#f43f5e', borderRadius: '50%', fontSize: 10, fontWeight: 700,
            color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center',
            border: '2px solid var(--bg-base)'
          }}>{unread > 9 ? '9+' : unread}</span>
        )}
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: '110%', right: 0, width: 340, zIndex: 2000,
          background: 'var(--bg-surface)', border: '1px solid var(--border)',
          borderRadius: 12, boxShadow: '0 20px 50px rgba(0,0,0,0.5)', overflow: 'hidden',
          animation: 'fadeIn 0.2s ease'
        }}>
          <div style={{ padding: '14px 16px', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>🔔 Alerts & Notifications</span>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{notifications.length} active</span>
          </div>
          <div style={{ maxHeight: 360, overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>
                ✅ No alerts right now
              </div>
            ) : notifications.map(n => (
              <div key={n.id} style={{
                padding: '12px 16px', borderBottom: '1px solid var(--border)',
                display: 'flex', gap: 12, alignItems: 'flex-start',
                borderLeft: `3px solid ${typeColor[n.type] || '#6366f1'}`
              }}>
                <span style={{ fontSize: 18, flexShrink: 0, marginTop: 1 }}>{n.icon}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{n.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.4 }}>{n.message}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>{new Date(n.time).toLocaleTimeString()}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Global Search ──────────────────────────────────────────────────────────
export function GlobalSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setOpen(true);
        setTimeout(() => inputRef.current?.focus(), 100);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, []);

  useEffect(() => {
    if (!query.trim()) { setResults([]); return; }
    const timer = setTimeout(async () => {
      try {
        const [hosps, emgs] = await Promise.all([
          api.get('/hospitals'),
          api.get('/emergency')
        ]);
        const q = query.toLowerCase();
        const hospResults = hosps.data.filter(h =>
          h.name.toLowerCase().includes(q) || h.address.toLowerCase().includes(q) ||
          (Array.isArray(h.specialties) && h.specialties.some(s => s.toLowerCase().includes(q)))
        ).slice(0, 4).map(h => ({ type: 'hospital', icon: '🏥', label: h.name, sub: h.address, action: () => { navigate('/hospitals'); setOpen(false); } }));

        const emgResults = emgs.data.filter(r =>
          r.ambulance_id.toLowerCase().includes(q) || r.patient_condition.toLowerCase().includes(q)
        ).slice(0, 3).map(r => ({ type: 'emergency', icon: '🚨', label: r.ambulance_id, sub: r.patient_condition.slice(0, 60), action: () => { navigate('/emergency'); setOpen(false); } }));

        setResults([...hospResults, ...emgResults]);
      } catch {}
    }, 300);
    return () => clearTimeout(timer);
  }, [query, navigate]);

  if (!open) return (
    <button onClick={() => { setOpen(true); setTimeout(() => inputRef.current?.focus(), 100); }}
      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', background: 'rgba(255,255,255,0.05)', border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer', color: 'var(--text-muted)', fontSize: 13, fontFamily: 'Inter' }}
      id="global-search-btn">
      🔍 Search... <kbd style={{ fontSize: 10, opacity: 0.6, padding: '1px 5px', border: '1px solid var(--border)', borderRadius: 4 }}>Ctrl+K</kbd>
    </button>
  );

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)', zIndex: 5000, display: 'flex', alignItems: 'flex-start', justifyContent: 'center', paddingTop: 120 }}
      onClick={e => e.target === e.currentTarget && setOpen(false)}>
      <div ref={containerRef} style={{ width: '100%', maxWidth: 520, background: 'var(--bg-surface)', border: '1px solid var(--border)', borderRadius: 16, overflow: 'hidden', boxShadow: '0 25px 50px rgba(0,0,0,0.6)', animation: 'fadeIn 0.2s ease' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '14px 16px', borderBottom: '1px solid var(--border)' }}>
          <span style={{ fontSize: 18 }}>🔍</span>
          <input ref={inputRef} value={query} onChange={e => setQuery(e.target.value)} placeholder="Search hospitals, ambulances, specialties..."
            style={{ flex: 1, border: 'none', background: 'none', outline: 'none', color: 'var(--text-primary)', fontSize: 15, fontFamily: 'Inter' }} id="global-search-input" autoFocus />
          <kbd onClick={() => setOpen(false)} style={{ fontSize: 11, color: 'var(--text-muted)', padding: '2px 6px', border: '1px solid var(--border)', borderRadius: 5, cursor: 'pointer' }}>Esc</kbd>
        </div>
        {results.length > 0 && (
          <div>
            {results.map((r, i) => (
              <div key={i} onClick={r.action} style={{ padding: '12px 16px', display: 'flex', gap: 12, alignItems: 'center', cursor: 'pointer', borderBottom: '1px solid var(--border)', transition: 'background 0.15s' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.04)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                <span style={{ fontSize: 20 }}>{r.icon}</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{r.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.sub}</div>
                </div>
                <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--text-muted)', background: 'rgba(255,255,255,0.06)', padding: '2px 7px', borderRadius: 4 }}>{r.type}</span>
              </div>
            ))}
          </div>
        )}
        {query && results.length === 0 && (
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 13 }}>No results for "{query}"</div>
        )}
        {!query && (
          <div style={{ padding: 16 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 600, marginBottom: 10 }}>QUICK ACTIONS</div>
            {[
              { icon: '🚨', label: 'New Emergency Request', action: () => { navigate('/emergency'); setOpen(false); } },
              { icon: '📊', label: 'View Analytics', action: () => { navigate('/analytics'); setOpen(false); } },
              { icon: '🗺️', label: 'Open Map View', action: () => { navigate('/map'); setOpen(false); } },
              { icon: '🤖', label: 'AI Assistant', action: () => { navigate('/ai'); setOpen(false); } },
            ].map((item, i) => (
              <div key={i} onClick={item.action} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8, cursor: 'pointer', fontSize: 13, color: 'var(--text-secondary)', transition: 'background 0.15s' }}
                onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                <span>{item.icon}</span> {item.label}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Live Clock ──────────────────────────────────────────────────────────────
export function LiveClock() {
  const [time, setTime] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'center', lineHeight: 1.4 }}>
      <div style={{ color: 'var(--primary)', fontWeight: 600 }}>{time.toLocaleTimeString('en-IN')}</div>
      <div>{time.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</div>
    </div>
  );
}

// ─── Toast System ────────────────────────────────────────────────────────────
let toastCallback = null;
export function setToastCallback(cb) { toastCallback = cb; }
export function showGlobalToast(msg, type = 'success') { if (toastCallback) toastCallback(msg, type); }

export function ToastContainer() {
  const [toasts, setToasts] = useState([]);
  useEffect(() => {
    setToastCallback((msg, type) => {
      const id = Date.now();
      setToasts(t => [...t, { id, msg, type }]);
      setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3500);
    });
  }, []);
  return (
    <div style={{ position: 'fixed', bottom: 24, right: 24, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`} style={{ animation: 'slideUp 0.3s ease' }}>
          {t.type === 'success' ? '✅' : t.type === 'error' ? '❌' : 'ℹ️'} {t.msg}
        </div>
      ))}
    </div>
  );
}
