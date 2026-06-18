import { useState, useRef, useEffect } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { sendChatMessage } from '../../api/chat';

const T = {
  blue: '#0C447C',
  lightBlue: '#1a7abf',
  border: '#e2e8f0',
  bgSubtle: '#f8fafc',
};

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || loading) return;

    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setInput('');
    setLoading(true);

    try {
      const data = await sendChatMessage(text);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: data.response },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: "Une erreur est survenue. Veuillez réessayer.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        style={{
          position: 'fixed',
          bottom: 24,
          right: 24,
          width: 46,
          height: 46,
          borderRadius: '50%',
          background: T.blue,
          border: 'none',
          color: '#fff',
          cursor: 'pointer',
          boxShadow: '0 8px 32px rgba(12,68,124,0.35)',
          zIndex: 40,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'background 0.15s ease',
        }}
        onMouseEnter={(e) => e.currentTarget.style.background = T.lightBlue}
        onMouseLeave={(e) => e.currentTarget.style.background = T.blue}
        aria-label="Assistant IA"
      >
        {open ? <X size={20} /> : <MessageCircle size={20} />}
      </button>

      {open && (
        <div
          style={{
            position: 'fixed',
            bottom: 78,
            right: 24,
            width: 360,
            maxHeight: 480,
            background: '#ffffff',
            border: `1px solid ${T.border}`,
            borderRadius: 12,
            zIndex: 50,
            boxShadow: '0 8px 32px rgba(12,68,124,0.14)',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              padding: '12px 16px',
              background: T.blue,
              color: '#fff',
              fontWeight: 600,
              fontSize: 14,
            }}
          >
            Assistant IA
          </div>

          <div
            ref={scrollRef}
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 12,
              background: T.bgSubtle,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
              minHeight: 240,
            }}
          >
            {messages.length === 0 && (
              <div style={{ fontSize: 13, color: '#94a3b8', textAlign: 'center', marginTop: 24 }}>
                Posez une question sur le stock.
                <br />
                <span style={{ fontSize: 12 }}>
                  Ex : "stock de papier A4"
                </span>
              </div>
            )}
            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '85%',
                  background: m.role === 'user' ? T.blue : '#ffffff',
                  color: m.role === 'user' ? '#fff' : '#1e293b',
                  border: m.role === 'user' ? 'none' : `1px solid ${T.border}`,
                  borderRadius: 10,
                  padding: '8px 12px',
                  fontSize: 13,
                  lineHeight: 1.4,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {m.content}
              </div>
            ))}
            {loading && (
              <div style={{ alignSelf: 'flex-start', fontSize: 13, color: '#94a3b8', padding: '8px 12px' }}>
                L'assistant réfléchit...
              </div>
            )}
          </div>

          <div
            style={{
              display: 'flex',
              gap: 8,
              padding: 10,
              borderTop: `1px solid ${T.border}`,
              background: '#fff',
            }}
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Votre question..."
              disabled={loading}
              style={{
                flex: 1,
                border: `1px solid ${T.border}`,
                borderRadius: 8,
                padding: '8px 10px',
                fontSize: 13,
                outline: 'none',
              }}
            />
            <button
              onClick={handleSend}
              disabled={loading || !input.trim()}
              style={{
                background: T.lightBlue,
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                padding: '8px 14px',
                fontSize: 13,
                fontWeight: 600,
                cursor: loading ? 'default' : 'pointer',
                opacity: loading || !input.trim() ? 0.6 : 1,
              }}
            >
              Envoyer
            </button>
          </div>
        </div>
      )}
    </>
  );
}
