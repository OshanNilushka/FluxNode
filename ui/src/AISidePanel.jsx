import { useState, useRef, useEffect } from 'react';

const DUCKDUCKGO_API = 'https://api.duckduckgo.com/';

async function fetchAIAnswer(query) {
  try {
    const res = await fetch(
      `${DUCKDUCKGO_API}?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`,
      { mode: 'cors' }
    );
    const data = await res.json();
    if (data.AbstractText) return data.AbstractText;
    if (data.Answer) return data.Answer;
    if (data.Definition) return data.Definition;
    if (data.RelatedTopics && data.RelatedTopics.length > 0) {
      return data.RelatedTopics[0].Text || 'No direct answer found. Try a more specific question.';
    }
    return null;
  } catch {
    return null;
  }
}

export default function AISidePanel({ currentUrl, isOpen, onClose }) {
  const [messages, setMessages] = useState([
    {
      role: 'ai',
      text: '👋 Hi! I\'m **FluxAI**. Ask me anything — I\'ll give you instant answers using DuckDuckGo\'s knowledge base.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    const query = input.trim();
    if (!query || loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: query }]);
    setInput('');
    setLoading(true);

    const answer = await fetchAIAnswer(query);
    setMessages((prev) => [
      ...prev,
      {
        role: 'ai',
        text: answer || `No instant answer found for "${query}". Try rephrasing or visit a search engine.`,
      },
    ]);
    setLoading(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const summarizePage = async () => {
    if (!currentUrl || currentUrl === '' || currentUrl === 'about:blank') {
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: 'No page is currently loaded. Navigate to a URL first!' },
      ]);
      return;
    }
    try {
      const domain = new URL(currentUrl).hostname.replace('www.', '');
      const answer = await fetchAIAnswer(domain);
      setMessages((prev) => [
        ...prev,
        { role: 'user', text: `Tell me about: ${domain}` },
        {
          role: 'ai',
          text: answer || `I don't have specific information about ${domain}. It might be a private or very new site.`,
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'ai', text: 'Could not analyze the current page URL.' },
      ]);
    }
  };

  return (
    <div className={`ai-panel ${isOpen ? 'ai-panel--open' : ''}`}>
      {/* Header */}
      <div className="ai-panel__header">
        <div className="ai-panel__title">
          <span className="ai-panel__icon">✦</span>
          <span>FluxAI</span>
        </div>
        <div className="ai-panel__header-actions">
          <button
            className="ai-panel__action-btn"
            onClick={summarizePage}
            title="Ask AI about current page"
          >
            🔍 This Page
          </button>
          <button className="ai-panel__close-btn" onClick={onClose} title="Close panel">
            ✕
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="ai-panel__messages">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`ai-message ai-message--${msg.role}`}
          >
            {msg.role === 'ai' && (
              <span className="ai-message__avatar">✦</span>
            )}
            <div className="ai-message__bubble">
              {msg.text}
            </div>
          </div>
        ))}
        {loading && (
          <div className="ai-message ai-message--ai">
            <span className="ai-message__avatar">✦</span>
            <div className="ai-message__bubble ai-message__bubble--loading">
              <span className="ai-dot" />
              <span className="ai-dot" />
              <span className="ai-dot" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div className="ai-panel__input-area">
        <textarea
          className="ai-panel__input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask FluxAI anything..."
          rows={2}
          disabled={loading}
        />
        <button
          className="ai-panel__send-btn"
          onClick={handleSend}
          disabled={loading || !input.trim()}
        >
          ↑
        </button>
      </div>
    </div>
  );
}
