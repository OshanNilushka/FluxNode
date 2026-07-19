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
    if (data.RelatedTopics?.length > 0) {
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
      text: "👋 Hi! I'm FluxAI. Ask me anything — I'll give you instant answers using DuckDuckGo's knowledge base.",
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
      { role: 'ai', text: answer || `No instant answer found for "${query}". Try rephrasing.` },
    ]);
    setLoading(false);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const summarizePage = async () => {
    if (!currentUrl || currentUrl === '' || currentUrl === 'about:blank') {
      setMessages((prev) => [...prev, { role: 'ai', text: 'No page loaded. Navigate to a URL first!' }]);
      return;
    }
    try {
      const domain = new URL(currentUrl).hostname.replace('www.', '');
      const answer = await fetchAIAnswer(domain);
      setMessages((prev) => [
        ...prev,
        { role: 'user', text: `Tell me about: ${domain}` },
        { role: 'ai', text: answer || `No info found for ${domain}.` },
      ]);
    } catch {
      setMessages((prev) => [...prev, { role: 'ai', text: 'Could not analyze the current page URL.' }]);
    }
  };

  return (
    <div
      className={`absolute top-0 right-0 bottom-0 w-[340px] bg-zinc-100 dark:bg-[#16161c] border-l border-zinc-200 dark:border-[#2a2a38] flex flex-col shadow-[-8px_0_32px_rgba(0,0,0,0.5)] z-50 transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)]
        ${isOpen ? 'translate-x-0' : 'translate-x-full'}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-200 dark:border-[#2a2a38] bg-zinc-50 dark:bg-[#1e1e27] flex-shrink-0">
        <div className="flex items-center gap-2 font-bold text-sm text-[#7c6aff]">
          <span className="text-lg animate-pulse-ai">✦</span>
          <span>FluxAI</span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={summarizePage}
            title="Ask AI about current page"
            className="px-2.5 py-1 bg-[#7c6aff]/20 border border-[#7c6aff] rounded text-[11px] font-semibold text-[#7c6aff] hover:bg-[#7c6aff] hover:text-white transition-all cursor-pointer"
          >
            🔍 This Page
          </button>
          <button
            onClick={onClose}
            title="Close panel"
            className="w-6 h-6 flex items-center justify-center rounded text-[12px] text-[#7a7a9a] hover:bg-red-500/20 hover:text-red-400 transition-all cursor-pointer"
          >✕</button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col gap-3 scrollbar-thin">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex items-start gap-2 animate-msg-slide ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}
          >
            {msg.role === 'ai' && (
              <span className="text-sm text-[#7c6aff] flex-shrink-0 mt-0.5">✦</span>
            )}
            <div
              className={`max-w-[80%] px-3 py-2.5 text-[13px] leading-relaxed break-words
                ${msg.role === 'ai'
                  ? 'bg-white dark:bg-[#1e1e27] border border-zinc-200 dark:border-[#2a2a38] text-zinc-900 dark:text-[#e4e4f0] rounded-tl rounded-tr-xl rounded-br-xl rounded-bl-xl'
                  : 'bg-[#7c6aff] text-white rounded-tl-xl rounded-tr rounded-br-xl rounded-bl-xl'}`}
            >
              {msg.text}
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {loading && (
          <div className="flex items-start gap-2 animate-msg-slide">
            <span className="text-sm text-[#7c6aff] flex-shrink-0 mt-0.5">✦</span>
            <div className="bg-white dark:bg-[#1e1e27] border border-zinc-200 dark:border-[#2a2a38] rounded-xl px-4 py-3 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#7c6aff] animate-dot-1" />
              <span className="w-2 h-2 rounded-full bg-[#7c6aff] animate-dot-2" />
              <span className="w-2 h-2 rounded-full bg-[#7c6aff] animate-dot-3" />
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Input Area */}
      <div className="flex gap-2 p-3 border-t border-zinc-200 dark:border-[#2a2a38] bg-zinc-50 dark:bg-[#1e1e27] flex-shrink-0">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask FluxAI anything..."
          rows={2}
          disabled={loading}
          className="flex-1 bg-white dark:bg-[#0d0d10] border-[1.5px] border-zinc-300 dark:border-[#2a2a38] rounded-[10px] text-zinc-900 dark:text-[#e4e4f0] text-[13px] font-sans px-3 py-2 resize-none outline-none placeholder:text-zinc-400 dark:placeholder:text-[#7a7a9a] transition-all duration-200 focus:border-[#7c6aff] focus:shadow-[0_0_0_3px_rgba(124,106,255,0.25)] disabled:opacity-50"
        />
        <button
          onClick={handleSend}
          disabled={loading || !input.trim()}
          className="self-end w-10 h-10 bg-[#7c6aff] text-white text-lg rounded-[10px] flex items-center justify-center flex-shrink-0 transition-all duration-200 hover:bg-[#9580ff] hover:-translate-y-0.5 hover:shadow-[0_4px_12px_rgba(124,106,255,0.4)] disabled:opacity-40 disabled:cursor-not-allowed disabled:translate-y-0 cursor-pointer"
        >↑</button>
      </div>
    </div>
  );
}
