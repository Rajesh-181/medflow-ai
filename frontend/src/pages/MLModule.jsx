import { useState, useEffect, useRef } from 'react';

const MODELS = [
  { id: 'rf', name: 'Random Forest', type: 'Classification', status: 'trained', accuracy: 94.7, precision: 93.2, recall: 95.1, f1: 94.1, auc: 0.978, icon: '🌲' },
  { id: 'xgb', name: 'XGBoost', type: 'Classification', status: 'trained', accuracy: 96.3, precision: 95.8, recall: 97.0, f1: 96.4, auc: 0.991, icon: '⚡' },
  { id: 'lstm', name: 'LSTM Network', type: 'Time Series', status: 'training', accuracy: 89.4, precision: 88.1, recall: 90.2, f1: 89.1, auc: 0.951, icon: '🔄' },
  { id: 'lr', name: 'Logistic Reg.', type: 'Classification', status: 'trained', accuracy: 82.1, precision: 80.5, recall: 83.7, f1: 82.1, auc: 0.891, icon: '📈' },
  { id: 'cnn', name: 'CNN Classifier', type: 'Deep Learning', status: 'idle', accuracy: 91.8, precision: 90.3, recall: 93.2, f1: 91.7, auc: 0.967, icon: '🧠' },
];

const FEATURES = [
  { name: 'Patient Age', importance: 0.23, category: 'demographic' },
  { name: 'Severity Score', importance: 0.19, category: 'clinical' },
  { name: 'Distance to Hospital', importance: 0.17, category: 'logistics' },
  { name: 'Time of Day', importance: 0.13, category: 'temporal' },
  { name: 'Hospital Capacity', importance: 0.11, category: 'logistics' },
  { name: 'Traffic Density', importance: 0.09, category: 'environment' },
  { name: 'Emergency Type', importance: 0.05, category: 'clinical' },
  { name: 'Weather Conditions', importance: 0.03, category: 'environment' },
];

const RECENT_PREDICTIONS = [
  { id: 'P-2841', patient: 'Ravi Kumar', emergency: 'Cardiac Arrest', hospital: 'Apollo Chennai', confidence: 97.4, eta: '8 min', outcome: 'optimal', time: '2 min ago' },
  { id: 'P-2840', patient: 'Priya Sharma', emergency: 'Trauma', hospital: 'MIOT International', confidence: 91.2, eta: '12 min', outcome: 'good', time: '7 min ago' },
  { id: 'P-2839', patient: 'Arun Raj', emergency: 'Stroke', hospital: 'Fortis Malar', confidence: 88.7, eta: '6 min', outcome: 'good', time: '15 min ago' },
  { id: 'P-2838', patient: 'Kavitha Nair', emergency: 'Burns', hospital: 'SRMC', confidence: 79.3, eta: '19 min', outcome: 'moderate', time: '22 min ago' },
];

const TRAINING_LOG = [
  '[00:00] Initializing training pipeline...',
  '[00:02] Loading dataset: emergency_records_2024.csv (42,381 records)',
  '[00:05] Feature engineering: 47 features extracted',
  '[00:08] Train/Val/Test split: 70% / 15% / 15%',
  '[00:11] Epoch 1/50 — loss: 0.6821, acc: 67.3%',
  '[00:14] Epoch 10/50 — loss: 0.4102, acc: 82.1%',
  '[00:16] Epoch 20/50 — loss: 0.2843, acc: 87.4%',
  '[00:19] Epoch 30/50 — loss: 0.1967, acc: 91.2%',
  '[00:22] Epoch 40/50 — loss: 0.1432, acc: 93.8%',
  '[00:25] Epoch 50/50 — loss: 0.1121, acc: 96.3%',
  '[00:26] Validation accuracy: 95.7%',
  '[00:27] Model saved to /models/xgb_v4.pkl',
  '[00:28] ✅ Training complete.',
];

function AnimatedBar({ value, max = 1, color = '#00c896', delay = 0 }) {
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setWidth((value / max) * 100), delay);
    return () => clearTimeout(t);
  }, [value, max, delay]);
  return (
    <div style={{ height: 8, background: 'rgba(255,255,255,0.06)', borderRadius: 4, overflow: 'hidden' }}>
      <div style={{
        height: '100%', borderRadius: 4, background: color,
        width: `${width}%`, transition: 'width 0.8s cubic-bezier(0.4,0,0.2,1)',
        boxShadow: `0 0 8px ${color}60`
      }} />
    </div>
  );
}

function RadarChart({ model }) {
  const metrics = [
    { label: 'Accuracy', value: model.accuracy / 100 },
    { label: 'Precision', value: model.precision / 100 },
    { label: 'Recall', value: model.recall / 100 },
    { label: 'F1 Score', value: model.f1 / 100 },
    { label: 'AUC-ROC', value: model.auc },
  ];
  const size = 160;
  const cx = size / 2, cy = size / 2, r = 60;
  const levels = [0.25, 0.5, 0.75, 1.0];

  const getPoint = (idx, val) => {
    const angle = (idx * 2 * Math.PI) / metrics.length - Math.PI / 2;
    return { x: cx + r * val * Math.cos(angle), y: cy + r * val * Math.sin(angle) };
  };

  const dataPoints = metrics.map((m, i) => getPoint(i, m.value));
  const pathD = dataPoints.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ') + ' Z';

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      {levels.map(l =>
        metrics.map((_, i) => {
          const cur = getPoint(i, l);
          const next = getPoint((i + 1) % metrics.length, l);
          return <line key={`${l}-${i}`} x1={cur.x} y1={cur.y} x2={next.x} y2={next.y} stroke="rgba(255,255,255,0.06)" strokeWidth="1" />;
        })
      )}
      {metrics.map((_, i) => {
        const p = getPoint(i, 1);
        return <line key={i} x1={cx} y1={cy} x2={p.x} y2={p.y} stroke="rgba(255,255,255,0.08)" strokeWidth="1" />;
      })}
      <path d={pathD} fill="rgba(0,200,150,0.2)" stroke="#00c896" strokeWidth="2" />
      {metrics.map((m, i) => {
        const p = getPoint(i, 1.28);
        return <text key={i} x={p.x} y={p.y} textAnchor="middle" dominantBaseline="central" fontSize="8" fill="#94a3b8">{m.label}</text>;
      })}
    </svg>
  );
}

function ConfusionMatrix() {
  const matrix = [[2841, 183], [142, 3724]];
  const total = matrix.flat().reduce((a, b) => a + b, 0);
  const max = Math.max(...matrix.flat());
  const labels = ['Negative', 'Positive'];
  const colors = ['rgba(0,200,150,', 'rgba(99,102,241,', 'rgba(244,63,94,', 'rgba(0,200,150,'];
  const cellColors = [['rgba(0,200,150,0.3)', 'rgba(244,63,94,0.2)'], ['rgba(244,63,94,0.15)', 'rgba(99,102,241,0.3)']];

  return (
    <div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <div style={{ display: 'flex', gap: 4, marginLeft: 60 }}>
          {labels.map(l => <div key={l} style={{ flex: 1, textAlign: 'center', fontSize: 10, color: 'var(--text-muted)', fontWeight: 700 }}>Pred {l}</div>)}
        </div>
        {matrix.map((row, i) => (
          <div key={i} style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            <div style={{ width: 56, fontSize: 10, color: 'var(--text-muted)', fontWeight: 700, textAlign: 'right', paddingRight: 8, flexShrink: 0 }}>Act {labels[i]}</div>
            {row.map((val, j) => (
              <div key={j} style={{
                flex: 1, padding: '14px 8px', textAlign: 'center', borderRadius: 8,
                background: cellColors[i][j], border: `1px solid ${cellColors[i][j].replace('0.', '0.')}`,
                fontSize: 18, fontWeight: 800, fontFamily: 'Outfit,sans-serif',
                color: i === j ? 'var(--text-primary)' : '#f87171',
              }}>
                {val.toLocaleString()}
                <div style={{ fontSize: 10, fontWeight: 500, color: 'var(--text-muted)', marginTop: 2 }}>
                  {((val / total) * 100).toFixed(1)}%
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function MLModule() {
  const [selectedModel, setSelectedModel] = useState(MODELS[1]);
  const [activeTab, setActiveTab] = useState('overview');
  const [trainingProgress, setTrainingProgress] = useState(0);
  const [isTraining, setIsTraining] = useState(false);
  const [logLines, setLogLines] = useState([]);
  const logRef = useRef(null);

  const startTraining = () => {
    setIsTraining(true);
    setTrainingProgress(0);
    setLogLines([]);
    let idx = 0;
    const interval = setInterval(() => {
      setTrainingProgress(prev => {
        const next = prev + 2;
        if (next >= 100) { clearInterval(interval); setIsTraining(false); return 100; }
        return next;
      });
      if (idx < TRAINING_LOG.length) {
        setLogLines(prev => [...prev, TRAINING_LOG[idx]]);
        idx++;
      }
    }, 280);
  };

  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [logLines]);

  const catColor = { demographic: '#6366f1', clinical: '#00c896', logistics: '#f59e0b', temporal: '#f43f5e', environment: '#8b5cf6' };

  return (
    <div style={{ padding: '28px 32px 40px' }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 6 }}>
          <div style={{
            width: 44, height: 44, borderRadius: 12,
            background: 'linear-gradient(135deg, rgba(99,102,241,0.3), rgba(0,200,150,0.3))',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22,
            border: '1px solid rgba(99,102,241,0.3)'
          }}>🤖</div>
          <div>
            <h2 style={{ fontFamily: 'Outfit,sans-serif', fontSize: 26, fontWeight: 800, margin: 0, background: 'linear-gradient(135deg, #6366f1, #00c896)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent', backgroundClip: 'text' }}>
              ML Module
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: 0 }}>Machine Learning pipeline for emergency routing & outcome prediction</p>
          </div>
        </div>

        {/* Summary stats */}
        <div className="grid-4" style={{ marginTop: 20 }}>
          {[
            { label: 'Trained Models', value: '5', icon: '🧪', color: 'blue' },
            { label: 'Best Accuracy', value: '96.3%', icon: '🎯', color: 'green' },
            { label: 'Predictions Today', value: '1,284', icon: '⚡', color: 'amber' },
            { label: 'Avg Confidence', value: '93.2%', icon: '📊', color: 'red' },
          ].map(s => (
            <div key={s.label} className={`stat-card ${s.color}`}>
              <div className={`stat-icon ${s.color}`} style={{ fontSize: 20 }}>{s.icon}</div>
              <div>
                <div className="stat-value" style={{ fontSize: 26 }}>{s.value}</div>
                <div className="stat-label">{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 24, background: 'rgba(255,255,255,0.04)', borderRadius: 12, padding: 4, width: 'fit-content' }}>
        {['overview', 'training', 'predictions', 'features'].map(t => (
          <button key={t} onClick={() => setActiveTab(t)}
            style={{
              padding: '8px 20px', border: 'none', borderRadius: 8, cursor: 'pointer', fontFamily: 'Inter,sans-serif',
              fontSize: 13, fontWeight: 600, transition: 'all 0.2s',
              background: activeTab === t ? 'linear-gradient(135deg, #6366f1, #00c896)' : 'transparent',
              color: activeTab === t ? 'white' : 'var(--text-muted)',
              boxShadow: activeTab === t ? '0 2px 12px rgba(99,102,241,0.35)' : 'none',
            }}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="grid-2" style={{ gap: 24 }}>
          {/* Model List */}
          <div className="card" style={{ padding: 20 }}>
            <div style={{ fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, fontSize: 15 }}>
              📋 Model Registry
              <span className="badge badge-green" style={{ marginLeft: 'auto' }}>5 Models</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {MODELS.map(m => (
                <div key={m.id} onClick={() => setSelectedModel(m)}
                  style={{
                    padding: '12px 14px', borderRadius: 10, cursor: 'pointer', transition: 'all 0.2s',
                    border: `1px solid ${selectedModel.id === m.id ? 'rgba(99,102,241,0.5)' : 'var(--border)'}`,
                    background: selectedModel.id === m.id ? 'rgba(99,102,241,0.1)' : 'rgba(255,255,255,0.02)',
                  }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontSize: 18 }}>{m.icon}</span>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{m.name}</div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{m.type}</div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, fontSize: 14, color: '#00c896' }}>{m.accuracy}%</div>
                      <span className={`badge ${m.status === 'trained' ? 'badge-green' : m.status === 'training' ? 'badge-amber' : 'badge-gray'}`} style={{ fontSize: 10 }}>
                        {m.status}
                      </span>
                    </div>
                  </div>
                  <div style={{ marginTop: 8 }}>
                    <AnimatedBar value={m.accuracy} max={100} color={selectedModel.id === m.id ? '#6366f1' : '#00c896'} delay={200} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Model Detail */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card" style={{ padding: 20 }}>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
                {selectedModel.icon} {selectedModel.name}
                <span className={`badge ${selectedModel.status === 'trained' ? 'badge-green' : 'badge-amber'}`} style={{ marginLeft: 'auto' }}>{selectedModel.status}</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                <RadarChart model={selectedModel} />
                <div style={{ flex: 1 }}>
                  {[
                    { label: 'Accuracy', value: selectedModel.accuracy + '%', color: '#00c896' },
                    { label: 'Precision', value: selectedModel.precision + '%', color: '#6366f1' },
                    { label: 'Recall', value: selectedModel.recall + '%', color: '#f59e0b' },
                    { label: 'F1 Score', value: selectedModel.f1 + '%', color: '#f43f5e' },
                    { label: 'AUC-ROC', value: selectedModel.auc, color: '#8b5cf6' },
                  ].map((m, i) => (
                    <div key={m.label} style={{ marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{m.label}</span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: m.color }}>{m.value}</span>
                      </div>
                      <AnimatedBar value={typeof m.value === 'string' ? parseFloat(m.value) : m.value * 100} max={100} color={m.color} delay={i * 100} />
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="card" style={{ padding: 20 }}>
              <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>🔲 Confusion Matrix</div>
              <ConfusionMatrix />
            </div>
          </div>
        </div>
      )}

      {/* TRAINING TAB */}
      {activeTab === 'training' && (
        <div className="grid-2" style={{ gap: 24 }}>
          <div className="card" style={{ padding: 24 }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 20 }}>🚀 Train New Model</div>
            <div className="form-group">
              <label className="form-label">Algorithm</label>
              <select className="form-select">
                <option>XGBoost Classifier</option>
                <option>Random Forest</option>
                <option>LSTM Neural Network</option>
                <option>Gradient Boosting</option>
                <option>SVM Classifier</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label">Dataset</label>
              <select className="form-select">
                <option>emergency_records_2024.csv (42,381 records)</option>
                <option>hospital_outcomes_2024.csv (18,209 records)</option>
                <option>combined_full_dataset.csv (60,590 records)</option>
              </select>
            </div>
            <div className="grid-2" style={{ gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Learning Rate</label>
                <input className="form-input" defaultValue="0.01" />
              </div>
              <div className="form-group">
                <label className="form-label">Max Depth</label>
                <input className="form-input" defaultValue="6" />
              </div>
              <div className="form-group">
                <label className="form-label">Estimators</label>
                <input className="form-input" defaultValue="200" />
              </div>
              <div className="form-group">
                <label className="form-label">Train Split %</label>
                <input className="form-input" defaultValue="70" />
              </div>
            </div>

            {isTraining && (
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Training Progress</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#00c896' }}>{trainingProgress}%</span>
                </div>
                <AnimatedBar value={trainingProgress} max={100} color="#00c896" />
              </div>
            )}

            <button className="btn btn-primary" style={{ width: '100%', justifyContent: 'center' }}
              onClick={startTraining} disabled={isTraining} id="start-training-btn">
              {isTraining ? '⏳ Training in progress...' : '▶ Start Training'}
            </button>
          </div>

          <div className="card" style={{ padding: 24 }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14, display: 'flex', justifyContent: 'space-between' }}>
              📟 Training Console
              <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 400 }}>Live log output</span>
            </div>
            <div ref={logRef} style={{
              background: '#050810', borderRadius: 10, padding: 16, height: 340, overflowY: 'auto',
              fontFamily: 'monospace', fontSize: 11.5, color: '#7dd3fc', lineHeight: 1.7,
              border: '1px solid rgba(99,102,241,0.15)'
            }}>
              {logLines.length === 0 ? (
                <span style={{ color: '#475569' }}>// Click "Start Training" to begin...</span>
              ) : logLines.map((l, i) => (
                <div key={i} style={{ animation: 'fadeIn 0.2s ease' }}>
                  <span style={{ color: '#6366f1' }}>&gt;</span> {l}
                </div>
              ))}
              {isTraining && <span style={{ color: '#00c896', animation: 'pulse-glow 1s infinite' }}>▌</span>}
            </div>
          </div>
        </div>
      )}

      {/* PREDICTIONS TAB */}
      {activeTab === 'predictions' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="card" style={{ padding: 20 }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 6 }}>🔮 Real-Time Prediction Engine</div>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>
              XGBoost v4 is active — routing & outcome predictions are generated in &lt;200ms
            </p>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {[
                { label: 'Predictions / Hour', value: '342' },
                { label: 'Avg Latency', value: '184ms' },
                { label: 'Model Version', value: 'v4.2' },
                { label: 'Uptime', value: '99.97%' },
              ].map(s => (
                <div key={s.label} style={{ flex: '1 1 140px', padding: '12px 16px', background: 'rgba(99,102,241,0.08)', border: '1px solid rgba(99,102,241,0.15)', borderRadius: 10, textAlign: 'center' }}>
                  <div style={{ fontFamily: 'Outfit,sans-serif', fontSize: 22, fontWeight: 800, color: '#818cf8' }}>{s.value}</div>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>ID</th><th>Patient</th><th>Emergency</th><th>Assigned Hospital</th>
                  <th>Confidence</th><th>ETA</th><th>Outcome</th><th>Time</th>
                </tr>
              </thead>
              <tbody>
                {RECENT_PREDICTIONS.map(p => (
                  <tr key={p.id}>
                    <td><span style={{ fontFamily: 'monospace', fontSize: 12, color: '#818cf8' }}>{p.id}</span></td>
                    <td style={{ fontWeight: 600 }}>{p.patient}</td>
                    <td>{p.emergency}</td>
                    <td style={{ color: '#00c896' }}>{p.hospital}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ flex: 1 }}><AnimatedBar value={p.confidence} max={100} color={p.confidence > 90 ? '#00c896' : '#f59e0b'} /></div>
                        <span style={{ fontSize: 12, fontWeight: 700, color: p.confidence > 90 ? '#00c896' : '#fbbf24', minWidth: 38 }}>{p.confidence}%</span>
                      </div>
                    </td>
                    <td style={{ fontWeight: 700, color: '#f59e0b' }}>{p.eta}</td>
                    <td>
                      <span className={`badge ${p.outcome === 'optimal' ? 'badge-green' : p.outcome === 'good' ? 'badge-blue' : 'badge-amber'}`}>
                        {p.outcome}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-muted)', fontSize: 12 }}>{p.time}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* FEATURES TAB */}
      {activeTab === 'features' && (
        <div className="grid-2" style={{ gap: 24 }}>
          <div className="card" style={{ padding: 24 }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 20 }}>📊 Feature Importance</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {FEATURES.map((f, i) => (
                <div key={f.name}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span style={{ width: 10, height: 10, borderRadius: '50%', background: catColor[f.category], display: 'inline-block' }} />
                      <span style={{ fontSize: 13, fontWeight: 500 }}>{f.name}</span>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 800, color: catColor[f.category] }}>
                      {(f.importance * 100).toFixed(0)}%
                    </span>
                  </div>
                  <AnimatedBar value={f.importance} max={0.25} color={catColor[f.category]} delay={i * 80} />
                </div>
              ))}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card" style={{ padding: 24 }}>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14 }}>🏷️ Feature Categories</div>
              {Object.entries(catColor).map(([cat, color]) => {
                const feats = FEATURES.filter(f => f.category === cat);
                const total = feats.reduce((a, b) => a + b.importance, 0);
                return (
                  <div key={cat} style={{ marginBottom: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 12, height: 12, borderRadius: 3, background: color, display: 'inline-block' }} />
                        <span style={{ fontSize: 13, textTransform: 'capitalize', fontWeight: 500 }}>{cat}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>({feats.length} features)</span>
                      </div>
                      <span style={{ fontWeight: 700, color, fontSize: 13 }}>{(total * 100).toFixed(0)}%</span>
                    </div>
                    <AnimatedBar value={total} max={1} color={color} delay={100} />
                  </div>
                );
              })}
            </div>
            <div className="card" style={{ padding: 24 }}>
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12 }}>🛠️ Feature Actions</div>
              {[
                { label: 'Run SHAP Analysis', icon: '🌊', color: '#6366f1' },
                { label: 'Export Feature Report', icon: '📤', color: '#00c896' },
                { label: 'Auto Feature Selection', icon: '🔍', color: '#f59e0b' },
                { label: 'PCA Dimensionality Reduction', icon: '📉', color: '#f43f5e' },
              ].map(a => (
                <button key={a.label} style={{
                  width: '100%', marginBottom: 8, padding: '10px 14px', borderRadius: 10,
                  border: `1px solid rgba(255,255,255,0.08)`, background: 'rgba(255,255,255,0.03)',
                  cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'Inter,sans-serif',
                  fontSize: 13, fontWeight: 500, color: 'var(--text-primary)', transition: 'all 0.2s'
                }} onMouseOver={e => e.currentTarget.style.borderColor = a.color}
                   onMouseOut={e => e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)'}>
                  <span style={{ fontSize: 16 }}>{a.icon}</span>
                  {a.label}
                  <svg style={{ marginLeft: 'auto', color: 'var(--text-muted)' }} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="9,18 15,12 9,6"/></svg>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
