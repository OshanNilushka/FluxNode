import { useState, useEffect, useRef } from 'react'
import AISidePanel from './AISidePanel'

// Smart URL detection
function isURL(input) {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/^[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(trimmed)) return true;
  if (/^localhost(:\d+)?(\/.*)?$/.test(trimmed)) return true;
  return false;
}

function resolveURL(input) {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (isURL(trimmed)) return `https://${trimmed}`;
  return `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`;
}

function getSuggestions(input) {
  if (!input.trim() || input.trim().length < 2) return [];
  const lower = input.toLowerCase();
  const sites = [
    { label: 'google.com',        url: 'https://google.com' },
    { label: 'youtube.com',       url: 'https://youtube.com' },
    { label: 'github.com',        url: 'https://github.com' },
    { label: 'twitter.com',       url: 'https://twitter.com' },
    { label: 'reddit.com',        url: 'https://reddit.com' },
    { label: 'wikipedia.org',     url: 'https://wikipedia.org' },
    { label: 'stackoverflow.com', url: 'https://stackoverflow.com' },
    { label: 'netflix.com',       url: 'https://netflix.com' },
    { label: 'amazon.com',        url: 'https://amazon.com' },
    { label: 'linkedin.com',      url: 'https://linkedin.com' },
  ];
  const matched = sites.filter((s) => s.label.includes(lower)).slice(0, 4);
  if (!isURL(input)) {
    matched.push({ label: `🔍 Search DuckDuckGo: "${input}"`, url: resolveURL(input), isSearch: true });
  }
  return matched;
}

function getDomain(url) {
  try { return new URL(url).hostname.replace('www.', ''); }
  catch { return url; }
}

function App() {
  const [tabs, setTabs] = useState([{ id: Date.now(), title: 'New Tab', loading: false, url: '' }]);
  const [activeTab, setActiveTab] = useState(tabs[0].id);
  const [urlInput, setUrlInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [dbToast, setDbToast] = useState(null);
  const inputRef = useRef(null);
  const suggestionsRef = useRef(null);

  const activeTabData = tabs.find((t) => t.id === activeTab);

  useEffect(() => {
    window.api.onLoading((data) => {
      setTabs((prev) => prev.map((tab) => tab.id === data.tabId ? { ...tab, loading: data.isLoading } : tab));
    });
    window.api.onTitleUpdate((data) => {
      setTabs((prev) => prev.map((tab) => tab.id === data.tabId ? { ...tab, title: data.title || 'New Tab' } : tab));
    });
    window.api.onUrlUpdate((data) => {
      setTabs((prev) => prev.map((tab) => tab.id === data.tabId ? { ...tab, url: data.url } : tab));
      if (data.tabId === activeTab) setUrlInput(data.url || '');
    });
    window.api.onDbStatus((data) => {
      setDbToast(data);
      setTimeout(() => setDbToast(null), 4000);
    });
  }, []);

  useEffect(() => {
    const tab = tabs.find((t) => t.id === activeTab);
    setUrlInput(tab?.url || '');
  }, [activeTab]);

  useEffect(() => {
    const handler = (e) => {
      if (suggestionsRef.current && !suggestionsRef.current.contains(e.target) && !inputRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const createNewTab = () => {
    const newId = Date.now();
    setTabs([...tabs, { id: newId, title: 'New Tab', loading: false, url: '' }]);
    setActiveTab(newId);
    setUrlInput('');
    window.api.createTab(newId);
  };

  const closeTab = (e, tabId) => {
    e.stopPropagation();
    if (tabs.length === 1) return;
    const remaining = tabs.filter((t) => t.id !== tabId);
    window.api.closeTab(tabId);
    setTabs(remaining);
    if (activeTab === tabId) {
      const newActive = remaining[remaining.length - 1].id;
      setActiveTab(newActive);
      window.api.switchTab(newActive);
    }
  };

  const navigate = (rawUrl) => {
    const url = resolveURL(rawUrl);
    setUrlInput(url);
    setSuggestions([]);
    setShowSuggestions(false);
    window.api.loadURL({ url, tabId: activeTab });
    setTabs((prev) => prev.map((tab) => tab.id === activeTab ? { ...tab, url } : tab));
  };

  const handleUrlKeyDown = (e) => {
    if (e.key === 'Enter') navigate(urlInput);
    if (e.key === 'Escape') { setShowSuggestions(false); inputRef.current?.blur(); }
  };

  const handleUrlChange = (e) => {
    const val = e.target.value;
    setUrlInput(val);
    const s = getSuggestions(val);
    setSuggestions(s);
    setShowSuggestions(s.length > 0);
  };

  return (
    <div className="flex flex-col h-screen bg-[#0d0d10] text-[#e4e4f0] overflow-hidden select-none font-sans">

      {/* ── Tab Bar ── */}
      <div className="flex items-center h-[38px] bg-[#16161c] border-b border-[#2a2a38] px-1 gap-1" style={{ WebkitAppRegion: 'drag' }}>
        <div className="flex items-center gap-0.5 flex-1 overflow-hidden" style={{ WebkitAppRegion: 'no-drag' }}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => { setActiveTab(tab.id); window.api.switchTab(tab.id); }}
              className={`group flex items-center gap-1.5 h-7 px-2 max-w-[200px] text-xs rounded-t border transition-all duration-200 whitespace-nowrap overflow-hidden
                ${activeTab === tab.id
                  ? 'bg-[#0d0d10] border-[#2a2a38] border-b-[#0d0d10] text-[#e4e4f0]'
                  : 'bg-transparent border-transparent text-[#7a7a9a] hover:bg-[#1e1e27] hover:text-[#e4e4f0]'}`}
            >
              {tab.loading
                ? <span className="w-2.5 h-2.5 border border-[#7c6aff] border-t-transparent rounded-full animate-spin-tab flex-shrink-0" />
                : <span className="text-[11px] flex-shrink-0">🌐</span>
              }
              <span className="overflow-hidden text-ellipsis flex-1">{tab.title}</span>
              {tabs.length > 1 && (
                <span
                  onClick={(e) => closeTab(e, tab.id)}
                  className="text-[10px] px-0.5 py-0.5 rounded opacity-0 group-hover:opacity-100 text-[#7a7a9a] hover:bg-red-500/20 hover:text-red-400 transition-all flex-shrink-0"
                >✕</span>
              )}
            </button>
          ))}
        </div>
        <button
          onClick={createNewTab}
          title="New Tab"
          style={{ WebkitAppRegion: 'no-drag' }}
          className="w-6 h-6 flex items-center justify-center text-lg text-[#7a7a9a] rounded hover:bg-[#1e1e27] hover:text-[#e4e4f0] border border-transparent hover:border-[#2a2a38] transition-all flex-shrink-0"
        >+</button>
      </div>

      {/* ── Navbar ── */}
      <div className="flex items-center h-[52px] px-3 gap-2 bg-[#16161c] border-b border-[#2a2a38]">
        {/* Back / Forward / Reload */}
        <div className="flex gap-0.5 flex-shrink-0">
          {[
            { label: '‹', title: 'Back',    fn: () => window.api.navigateBack(activeTab) },
            { label: '›', title: 'Forward', fn: () => window.api.navigateForward(activeTab) },
            { label: '↻', title: 'Reload',  fn: () => window.api.navigateReload(activeTab) },
          ].map(({ label, title, fn }) => (
            <button key={title} onClick={fn} title={title}
              className="w-8 h-8 flex items-center justify-center text-xl text-[#7a7a9a] rounded hover:bg-[#1e1e27] hover:text-[#e4e4f0] transition-all"
            >{label}</button>
          ))}
        </div>

        {/* URL Bar + Suggestions */}
        <div className="flex-1 relative">
          <div className={`flex items-center gap-2 h-[34px] bg-[#0d0d10] border-[1.5px] rounded-[10px] px-3 transition-all duration-200
            ${activeTabData?.loading ? 'border-[#4fc3f7]' : 'border-[#2a2a38]'}
            focus-within:border-[#7c6aff] focus-within:shadow-[0_0_0_3px_rgba(124,106,255,0.25)]`}>
            <span className="text-xs flex-shrink-0">
              {activeTabData?.url?.startsWith('https') ? '🔒' : '🌐'}
            </span>
            <input
              ref={inputRef}
              value={urlInput}
              onChange={handleUrlChange}
              onKeyDown={handleUrlKeyDown}
              onFocus={() => { const s = getSuggestions(urlInput); setSuggestions(s); setShowSuggestions(s.length > 0); }}
              placeholder="Search or enter URL..."
              className="flex-1 bg-transparent border-none outline-none text-[#e4e4f0] text-[13px] font-sans text-ellipsis placeholder:text-[#7a7a9a]"
            />
            {activeTabData?.loading && (
              <span className="w-3.5 h-3.5 border-2 border-[#4fc3f7] border-t-transparent rounded-full animate-spin-tab flex-shrink-0" />
            )}
          </div>

          {/* Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div
              ref={suggestionsRef}
              className="absolute top-[calc(100%+4px)] left-0 right-0 bg-[#1e1e27] border border-[#2a2a38] rounded-[10px] shadow-[0_8px_32px_rgba(0,0,0,0.6)] overflow-hidden z-[100] animate-fade-slide"
            >
              {suggestions.map((s, i) => (
                <button
                  key={i}
                  onMouseDown={(e) => { e.preventDefault(); navigate(s.url); }}
                  className={`flex items-center gap-2.5 w-full px-3.5 py-2.5 text-[13px] bg-transparent text-left transition-colors hover:bg-[#7c6aff]/10
                    ${s.isSearch ? 'text-[#4fc3f7]' : 'text-[#e4e4f0]'}`}
                >
                  <span className="text-[13px] flex-shrink-0">{s.isSearch ? '🔍' : '🌐'}</span>
                  <span className="overflow-hidden text-ellipsis whitespace-nowrap">{s.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* FluxAI Toggle */}
        <button
          onClick={() => setAiPanelOpen((v) => !v)}
          title="Toggle FluxAI panel"
          className={`flex items-center gap-1.5 h-8 px-3.5 text-xs font-semibold rounded-[10px] border-[1.5px] flex-shrink-0 transition-all duration-200
            ${aiPanelOpen
              ? 'bg-[#7c6aff]/20 border-[#7c6aff] text-[#7c6aff] shadow-[0_0_12px_rgba(124,106,255,0.25)]'
              : 'bg-[#1e1e27] border-[#2a2a38] text-[#7a7a9a] hover:border-[#7c6aff] hover:text-[#7c6aff]'}`}
        >
          <span className={aiPanelOpen ? 'animate-pulse-ai' : ''}>✦</span>
          <span>FluxAI</span>
        </button>
      </div>

      {/* ── Content Area ── */}
      <div className="flex-1 relative overflow-hidden flex">

        {/* New Tab Page */}
        {(!activeTabData?.url || activeTabData?.url === 'about:blank' || activeTabData?.url === '') && (
          <div className="flex-1 flex flex-col items-center justify-center gap-6 px-10 relative overflow-hidden">
            {/* Glow */}
            <div className="absolute w-[600px] h-[600px] rounded-full top-1/2 left-1/2 pointer-events-none animate-glow-pulse"
              style={{ background: 'radial-gradient(circle, rgba(124,106,255,0.25) 0%, transparent 70%)', transform: 'translate(-50%, -60%)' }}
            />

            {/* Logo */}
            <div className="flex items-center gap-3.5 relative">
              <span className="text-5xl leading-none" style={{ color: '#7c6aff', filter: 'drop-shadow(0 0 16px #7c6aff)' }}>⬡</span>
              <span className="text-[42px] font-extrabold tracking-tight"
                style={{ background: 'linear-gradient(135deg, #fff 0%, #7c6aff 100%)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
                FluxNode
              </span>
            </div>

            <p className="text-[#7a7a9a] text-[15px] tracking-wide">A smarter browser, powered by FluxAI</p>

            {/* Search Bar */}
            <div className="w-full max-w-[540px]">
              <input
                className="w-full h-[50px] px-5 bg-[#1e1e27] border-[1.5px] border-[#2a2a38] rounded-full text-[#e4e4f0] text-[15px] font-sans outline-none placeholder:text-[#7a7a9a] transition-all duration-200 focus:border-[#7c6aff] focus:shadow-[0_0_0_4px_rgba(124,106,255,0.25)]"
                placeholder="Search the web or enter a URL..."
                onKeyDown={(e) => { if (e.key === 'Enter') navigate(e.target.value); }}
                autoFocus
              />
            </div>

            {/* Shortcuts */}
            <div className="flex gap-4">
              {[
                { label: 'Google',  url: 'google.com',  icon: '🔍' },
                { label: 'YouTube', url: 'youtube.com', icon: '▶' },
                { label: 'GitHub',  url: 'github.com',  icon: '⌥' },
                { label: 'Reddit',  url: 'reddit.com',  icon: '💬' },
              ].map((s) => (
                <button
                  key={s.label}
                  onClick={() => navigate(s.url)}
                  className="flex flex-col items-center gap-2 w-20 py-3.5 bg-[#1e1e27] border border-[#2a2a38] rounded-2xl text-[#e4e4f0] cursor-pointer transition-all duration-200 hover:bg-[#7c6aff]/10 hover:border-[#7c6aff] hover:-translate-y-1 hover:shadow-[0_8px_20px_rgba(0,0,0,0.4)]"
                >
                  <span className="text-[22px]">{s.icon}</span>
                  <span className="text-[11px] text-[#7a7a9a]">{s.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* AI Side Panel */}
        <AISidePanel
          currentUrl={activeTabData?.url || ''}
          isOpen={aiPanelOpen}
          onClose={() => setAiPanelOpen(false)}
        />
      </div>

      {/* ── DB Status Toast ── */}
      {dbToast !== null && (
        <div className={`fixed bottom-6 right-6 z-[9999] flex items-start gap-2.5 px-4 py-3.5 rounded-[10px] border min-w-[240px] max-w-[360px] shadow-[0_8px_32px_rgba(0,0,0,0.6)] animate-toast-slide
          ${dbToast.connected
            ? 'border-green-500/30 bg-gradient-to-br from-[#0d1f14] to-[#1e1e27]'
            : 'border-red-500/30 bg-gradient-to-br from-[#1f0d0d] to-[#1e1e27]'}`}
        >
          <span className="text-lg flex-shrink-0 mt-0.5">{dbToast.connected ? '✅' : '❌'}</span>
          <div className="flex flex-col gap-1">
            <strong className={`text-[13px] font-semibold ${dbToast.connected ? 'text-green-400' : 'text-red-400'}`}>
              {dbToast.connected ? 'Database connected successfully' : 'Database connection failed'}
            </strong>
            {!dbToast.connected && dbToast.error && (
              <span className="text-[11px] text-[#7a7a9a] break-all">{dbToast.error}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default App