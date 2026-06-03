import { useState, useEffect, useRef } from 'react';
import api from '../api';
import ReactMarkdown from 'react-markdown';

const SUGGESTED = [
  'Which hospital has ICU beds available?',
  'Find me a hospital with cardiology specialty',
  'Which hospitals have the lowest emergency load?',
  'Show hospitals with trauma specialty',
  'Give me a summary of the hospital network',
  'Which hospitals are best for pediatric care?',
];

function BotIcon() {
  return (
    <div style={{
      width: 32, height: 32, borderRadius: '50%',
      background: 'linear-gradient(135deg, #00c896, #6366f1)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 16, flexShrink: 0
    }}>🤖</div>
  );
}

export default function AIAssistant() {
  const [messages, setMessages] = useState([
    {
      role: 'bot',
      content: "👋 Hello! I'm **MedRoute AI Assistant**.\n\nI can help you find the best hospital based on availability, specialties, and current conditions. Ask me anything about hospitals in Chennai!",
      time: new Date().toISOString()
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const send = async (text) => {
    const msg = text || input.trim();
    if (!msg) return;
    setInput('');
    setMessages(m => [...m, { role: 'user', content: msg, time: new Date().toISOString() }]);
    setLoading(true);
    try {
      const { data } = await api.post('/ai/chat', { message: msg });
      setMessages(m => [...m, { role: 'bot', content: data.response, time: data.timestamp }]);
    } catch {
      setMessages(m => [...m, { role: 'bot', content: 'Sorry, I encountered an error. Please try again.', time: new Date().toISOString() }]);
    }
    setLoading(false);
  };

  const handleKeyDown = e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  };

  return (
    <div className="fade-in" style={{ height: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div className="page-header" style={{ paddingBottom: 16 }}>
        <h1 className="page-title">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--primary)" strokeWidth="2">
            <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
          </svg>
          AI Assistant
        </h1>
        <p className="page-subtitle">Ask questions about hospital availability and emergency routing</p>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', margin: '0 32px 24px' }}>
        <div style={{ flex: 1, background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-lg)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

          {/* Messages */}
          <div className="chat-messages" style={{ flex: 1, overflowY: 'auto', padding: 24, display: 'flex', flexDirection: 'column', gap: 16 }}>
            {messages.map((msg, i) => (
              <div key={i} className={`chat-msg ${msg.role}`}>
                {msg.role === 'bot' && (
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                    <BotIcon />
                    <div>
                      <div className="chat-bubble">
                        <ReactMarkdown>{msg.content}</ReactMarkdown>
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4, paddingLeft: 2 }}>
                        {new Date(msg.time).toLocaleTimeString()}
                      </div>
                    </div>
                  </div>
                )}
                {msg.role === 'user' && (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                    <div className="chat-bubble">{msg.content}</div>
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                      {new Date(msg.time).toLocaleTimeString()}
                    </div>
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <BotIcon />
                <div style={{ padding: '12px 16px', background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: '16px 16px 16px 4px', display: 'flex', gap: 4, alignItems: 'center' }}>
                  {[0,1,2].map(i => (
                    <div key={i} style={{
                      width: 8, height: 8, borderRadius: '50%', background: 'var(--primary)',
                      animation: 'pulse-glow 1.4s ease infinite', animationDelay: `${i * 0.2}s`
                    }} />
                  ))}
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Suggested queries */}
          {messages.length <= 1 && (
            <div style={{ padding: '0 20px 16px' }}>
              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 10, fontWeight: 600 }}>Suggested queries:</div>
              <div className="suggested-queries" style={{ padding: 0 }}>
                {SUGGESTED.map(q => (
                  <button key={q} className="query-chip" onClick={() => send(q)} id={`query-${q.slice(0,20).replace(/\s/g,'-')}`}>
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input */}
          <div className="chat-input-area">
            <input
              className="chat-input"
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Ask about hospital availability..."
              disabled={loading}
              id="chat-input"
            />
            <button className="send-btn" onClick={() => send()} disabled={loading || !input.trim()} id="send-btn">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                <line x1="22" y1="2" x2="11" y2="13"/>
                <polygon points="22,2 15,22 11,13 2,9"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
