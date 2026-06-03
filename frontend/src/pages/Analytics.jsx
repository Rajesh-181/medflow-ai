import { useState, useEffect } from 'react';
import api from '../api';

const LOAD_COLORS = { low: '#00c896', medium: '#6366f1', high: '#f59e0b', critical: '#f43f5e' };
const SEV_COLORS = { low: '#00c896', medium: '#6366f1', high: '#f59e0b', critical: '#f43f5e' };
const STATUS_COLORS = { pending: '#f59e0b', assigned: '#6366f1', en_route: '#00c896', arrived: '#10b981', completed: '#94a3b8', cancelled: '#475569' };

function DonutChart({ data, colors, title, total }) {
  let cumulative = 0;
  const segments = Object.entries(data).filter(([, v]) => v > 0).map(([key, value]) => {
    const pct = total > 0 ? (value / total) * 100 : 0;
    const start = cumulative;
    cumulative += pct;
    return { key, value, pct, start };
  });

  const radius = 70;
  const cx = 90;
  const cy = 90;
  const circumference = 2 * Math.PI * radius;

  let dashOffset = 0;
  const arcs = segments.map(seg => {
    const dash = (seg.pct / 100) * circumference;
    const gap = circumference - dash;
    const offset = dashOffset;
    dashOffset = dashOffset - dash;
    return { ...seg, dash, gap, offset };
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>{title}</div>
      <div style={{ position: 'relative', width: 180, height: 180 }}>
        <svg width="180" height="180" viewBox="0 0 180 180" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx={cx} cy={cy} r={radius} fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="22" />
          {arcs.map(arc => (
            <circle key={arc.key} cx={cx} cy={cy} r={radius} fill="none"
              stroke={colors[arc.key] || '#6366f1'} strokeWidth="22"
              strokeDasharray={`${arc.dash} ${arc.gap}`}
              strokeDashoffset={arc.offset}
              style={{ transition: 'stroke-dasharray 0.8s ease' }}
            />
          ))}
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ fontSize: 28, fontWeight: 800, fontFamily: 'Outfit', color: 'var(--text-primary)', lineHeight: 1 }}>{total}</div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>Total</div>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
        {segments.map(seg => (
          <div key={seg.key} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: colors[seg.key] || '#6366f1', flexShrink: 0 }} />
            <span style={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>{seg.key}</span>
            <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>{seg.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function BarChart({ data, label, colorKey, max }) {
  const maxVal = max || Math.max(...data.map(d => d[colorKey]), 1);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      {data.map((item, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 110, fontSize: 11, color: 'var(--text-secondary)', textAlign: 'right', flexShrink: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {item.name}
          </div>
          <div style={{ flex: 1, height: 20, background: 'rgba(255,255,255,0.05)', borderRadius: 4, overflow: 'hidden', position: 'relative' }}>
            <div style={{
              height: '100%',
              width: `${(item[colorKey] / maxVal) * 100}%`,
              background: `linear-gradient(90deg, var(--primary), #6366f1)`,
              borderRadius: 4,
              transition: 'width 1s ease',
              minWidth: item[colorKey] > 0 ? 4 : 0
            }} />
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)', width: 35, flexShrink: 0 }}>{item[colorKey]}</div>
        </div>
      ))}
    </div>
  );
}

function TrendChart({ trend }) {
  if (!trend || trend.length === 0) return null;
  const max = Math.max(...trend.map(t => t.count), 1);
  const H = 80;
  const W = 300;
  const pts = trend.map((t, i) => {
    const x = (i / (trend.length - 1)) * (W - 20) + 10;
    const y = H - (t.count / max) * (H - 10) - 5;
    return `${x},${y}`;
  }).join(' ');

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <svg width={W} height={H + 30} viewBox={`0 0 ${W} ${H + 30}`} style={{ overflow: 'visible' }}>
        <defs>
          <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00c896" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#00c896" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points={`10,${H - 5} ${pts} ${W - 10},${H - 5}`} fill="url(#trendGrad)" />
        <polyline points={pts} fill="none" stroke="#00c896" strokeWidth="2" strokeLinejoin="round" />
        {trend.map((t, i) => {
          const x = (i / (trend.length - 1)) * (W - 20) + 10;
          const y = H - (t.count / max) * (H - 10) - 5;
          return (
            <g key={i}>
              <circle cx={x} cy={y} r="4" fill="#0d1225" stroke="#00c896" strokeWidth="2" />
              <text x={x} y={H + 16} textAnchor="middle" fontSize="10" fill="#64748b">{t.day}</text>
              {t.count > 0 && <text x={x} y={y - 8} textAnchor="middle" fontSize="10" fill="#00c896" fontWeight="700">{t.count}</text>}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export default function Analytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/analytics').then(r => { setData(r.data); setLoading(false); });
  }, []);

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
      <div className="loading-spinner" />
    </div>
  );

  const loadTotal = Object.values(data.loadDist).reduce((a, b) => a + b, 0);
  const sevTotal = Object.values(data.sevDist).reduce((a, b) => a + b, 0);
  const statusTotal = Object.values(data.statusDist).reduce((a, b) => a + b, 0);

  return (
    <div className="fade-in">
      <div className="page-header">
        <h1 className="page-title">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2">
            <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
            <line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>
          </svg>
          Analytics
        </h1>
        <p className="page-subtitle">Network-wide performance metrics and trends</p>
      </div>

      <div className="page-body">
        {/* KPI Row */}
        <div className="grid-4" style={{ marginBottom: 24 }}>
          {[
            { label: 'Network Capacity', value: `${data.availBeds.toLocaleString()}`, sub: `of ${data.totalBeds.toLocaleString()} beds free`, color: '#00c896', icon: '🛏️' },
            { label: 'ICU Available', value: `${data.availIcu}`, sub: `of ${data.totalIcu} ICU beds`, color: '#6366f1', icon: '🏥' },
            { label: 'Avg Hospital Rating', value: `⭐ ${data.avgRating}`, sub: `across ${data.totalHospitals} hospitals`, color: '#f59e0b', icon: '📊' },
            { label: 'Completion Rate', value: `${data.completionRate}%`, sub: `${data.totalEmergencies} total requests`, color: '#10b981', icon: '✅' },
          ].map(k => (
            <div key={k.label} className="stat-card" style={{ borderLeft: `3px solid ${k.color}` }}>
              <div style={{ fontSize: 28 }}>{k.icon}</div>
              <div>
                <div style={{ fontSize: 26, fontWeight: 800, fontFamily: 'Outfit', color: k.color }}>{k.value}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{k.label}</div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{k.sub}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Donut charts row */}
        <div className="grid-3" style={{ marginBottom: 24 }}>
          <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
            <DonutChart data={data.loadDist} colors={LOAD_COLORS} title="Hospital Emergency Load" total={loadTotal} />
          </div>
          <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
            <DonutChart data={data.sevDist} colors={SEV_COLORS} title="Emergency Severity" total={sevTotal} />
          </div>
          <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 28 }}>
            <DonutChart data={data.statusDist} colors={STATUS_COLORS} title="Request Status" total={statusTotal} />
          </div>
        </div>

        {/* Bar charts & trend */}
        <div className="grid-2" style={{ gap: 24, marginBottom: 24 }}>
          <div className="card">
            <div className="section-title" style={{ marginBottom: 16 }}>🛏️ Beds Available by Hospital</div>
            <BarChart data={data.topByBeds} label="name" colorKey="available_beds" />
          </div>
          <div className="card">
            <div className="section-title" style={{ marginBottom: 16 }}>🏥 ICU Beds Available by Hospital</div>
            <BarChart data={data.topByIcu} label="name" colorKey="available_icu" />
          </div>
        </div>

        {/* Trend */}
        <div className="card">
          <div className="section-header">
            <span className="section-title">📈 Emergency Requests — Last 7 Days</span>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>Avg response: {data.avgResponseTime}</span>
          </div>
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
            <TrendChart trend={data.trend} />
          </div>
        </div>

        {/* Summary table */}
        <div className="card" style={{ marginTop: 24 }}>
          <div className="section-title" style={{ marginBottom: 16 }}>🏆 Hospital Bed Ranking</div>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Hospital</th>
                  <th>Available Beds</th>
                  <th>Total Beds</th>
                  <th>Availability %</th>
                  <th>Status Bar</th>
                </tr>
              </thead>
              <tbody>
                {data.topByBeds.map((h, i) => (
                  <tr key={h.name}>
                    <td style={{ fontWeight: 700, color: i < 3 ? 'var(--primary)' : 'var(--text-muted)' }}>
                      {i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `#${i+1}`}
                    </td>
                    <td style={{ fontWeight: 600 }}>{h.name}</td>
                    <td style={{ color: '#00c896', fontWeight: 700 }}>{h.available_beds}</td>
                    <td style={{ color: 'var(--text-muted)' }}>{h.total_beds}</td>
                    <td style={{ fontWeight: 600 }}>{h.pct}%</td>
                    <td style={{ width: 160 }}>
                      <div className="progress-bar">
                        <div className="progress-fill green" style={{ width: `${h.pct}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
