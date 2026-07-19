import { useState, useEffect, useRef } from 'react'
import AISidePanel from './AISidePanel'
import './App.css'

// Smart URL detection: is this a URL or a search query?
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
  // It's a search query → DuckDuckGo
  return `https://duckduckgo.com/?q=${encodeURIComponent(trimmed)}`;
}

// Smart suggestions: common sites + search prompt
function getSuggestions(input) {
  if (!input.trim() || input.trim().length < 2) return [];
  const lower = input.toLowerCase();
  const sites = [
    { label: 'google.com', url: 'https://google.com' },
    { label: 'youtube.com', url: 'https://youtube.com' },
    { label: 'github.com', url: 'https://github.com' },
    { label: 'twitter.com', url: 'https://twitter.com' },
    { label: 'reddit.com', url: 'https://reddit.com' },
    { label: 'wikipedia.org', url: 'https://wikipedia.org' },
    { label: 'stackoverflow.com', url: 'https://stackoverflow.com' },
    { label: 'netflix.com', url: 'https://netflix.com' },
    { label: 'amazon.com', url: 'https://amazon.com' },
    { label: 'linkedin.com', url: 'https://linkedin.com' },
  ];
  const matched = sites.filter((s) => s.label.includes(lower)).slice(0, 4);
  if (!isURL(input)) {
    matched.push({ label: `🔍 Search DuckDuckGo: "${input}"`, url: resolveURL(input), isSearch: true });
  }
  return matched;
}

function getDomain(url) {
  try {
    return new URL(url).hostname.replace('www.', '');
  } catch {
    return url;
  }
}

function App() {
  const [tabs, setTabs] = useState([{ id: Date.now(), title: 'New Tab', loading: false, url: '' }]);
  const [activeTab, setActiveTab] = useState(tabs[0].id);
  const [urlInput, setUrlInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const inputRef = useRef(null);
  const suggestionsRef = useRef(null);

  const activeTabData = tabs.find((t) => t.id === activeTab);

  useEffect(() => {
    window.api.onLoading((data) => {
      setTabs((prev) =>
        prev.map((tab) => (tab.id === data.tabId ? { ...tab, loading: data.isLoading } : tab))
      );
    });

    window.api.onTitleUpdate((data) => {
      setTabs((prev) =>
        prev.map((tab) =>
          tab.id === data.tabId ? { ...tab, title: data.title || 'New Tab' } : tab
        )
      );
    });

    window.api.onUrlUpdate((data) => {
      setTabs((prev) =>
        prev.map((tab) => (tab.id === data.tabId ? { ...tab, url: data.url } : tab))
      );
      if (data.tabId === activeTab) {
        setUrlInput(data.url || '');
      }
    });
  }, []);

  // Keep URL input in sync when switching tabs
  useEffect(() => {
    const tab = tabs.find((t) => t.id === activeTab);
    setUrlInput(tab?.url || '');
  }, [activeTab]);

  // Close suggestions when clicking outside
  useEffect(() => {
    const handler = (e) => {
      if (
        suggestionsRef.current &&
        !suggestionsRef.current.contains(e.target) &&
        !inputRef.current.contains(e.target)
      ) {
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
    if (tabs.length === 1) return; // don't close last tab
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
    setTabs((prev) =>
      prev.map((tab) => (tab.id === activeTab ? { ...tab, url } : tab))
    );
  };

  const handleUrlKeyDown = (e) => {
    if (e.key === 'Enter') navigate(urlInput);
    if (e.key === 'Escape') {
      setShowSuggestions(false);
      inputRef.current?.blur();
    }
  };

  const handleUrlChange = (e) => {
    const val = e.target.value;
    setUrlInput(val);
    const s = getSuggestions(val);
    setSuggestions(s);
    setShowSuggestions(s.length > 0);
  };

  return (
    <div className="browser-root">
      {/* ── Tab Bar ── */}
      <div className="tabbar">
        <div className="tabbar__tabs">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              className={`tab ${activeTab === tab.id ? 'tab--active' : ''}`}
              onClick={() => {
                setActiveTab(tab.id);
                window.api.switchTab(tab.id);
              }}
            >
              {tab.loading ? (
                <span className="tab__spinner" />
              ) : (
                <span className="tab__favicon">
                  {tab.url && tab.url !== 'about:blank'
                    ? `https://www.google.com/s2/favicons?domain=${getDomain(tab.url)}&sz=16`
                    : null}
                  🌐
                </span>
              )}
              <span className="tab__title">{tab.title}</span>
              {tabs.length > 1 && (
                <span className="tab__close" onClick={(e) => closeTab(e, tab.id)}>
                  ✕
                </span>
              )}
            </button>
          ))}
        </div>
        <button className="tabbar__new-btn" onClick={createNewTab} title="New Tab">
          +
        </button>
      </div>

      {/* ── Navbar ── */}
      <div className="navbar">
        {/* Navigation Buttons */}
        <div className="navbar__nav-btns">
          <button
            className="nav-btn"
            onClick={() => window.api.navigateBack(activeTab)}
            title="Back"
          >
            ‹
          </button>
          <button
            className="nav-btn"
            onClick={() => window.api.navigateForward(activeTab)}
            title="Forward"
          >
            ›
          </button>
          <button
            className="nav-btn"
            onClick={() => window.api.navigateReload(activeTab)}
            title="Reload"
          >
            ↻
          </button>
        </div>

        {/* URL Bar + Suggestions */}
        <div className="url-bar-wrapper">
          <div className={`url-bar ${activeTabData?.loading ? 'url-bar--loading' : ''}`}>
            <span className="url-bar__secure-icon">
              {activeTabData?.url?.startsWith('https') ? '🔒' : '🌐'}
            </span>
            <input
              ref={inputRef}
              className="url-bar__input"
              value={urlInput}
              onChange={handleUrlChange}
              onKeyDown={handleUrlKeyDown}
              onFocus={() => {
                const s = getSuggestions(urlInput);
                setSuggestions(s);
                setShowSuggestions(s.length > 0);
              }}
              placeholder="Search or enter URL..."
            />
            {activeTabData?.loading && <span className="url-bar__loader" />}
          </div>

          {/* Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="suggestions" ref={suggestionsRef}>
              {suggestions.map((s, i) => (
                <button
                  key={i}
                  className={`suggestion ${s.isSearch ? 'suggestion--search' : ''}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    navigate(s.url);
                  }}
                >
                  <span className="suggestion__icon">{s.isSearch ? '🔍' : '🌐'}</span>
                  <span className="suggestion__label">{s.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* AI Panel Toggle */}
        <button
          className={`ai-toggle-btn ${aiPanelOpen ? 'ai-toggle-btn--active' : ''}`}
          onClick={() => setAiPanelOpen((v) => !v)}
          title="Toggle FluxAI panel"
        >
          <span className="ai-toggle-btn__icon">✦</span>
          <span className="ai-toggle-btn__label">FluxAI</span>
        </button>
      </div>

      {/* ── Content Area ── */}
      <div className="content-area">
        {/* New Tab Page */}
        {(!activeTabData?.url || activeTabData?.url === 'about:blank' || activeTabData?.url === '') && (
          <div className="new-tab-page">
            <div className="new-tab-page__glow" />
            <div className="new-tab-page__logo">
              <span className="new-tab-page__logo-icon">⬡</span>
              <span className="new-tab-page__logo-text">FluxNode</span>
            </div>
            <p className="new-tab-page__subtitle">A smarter browser, powered by FluxAI</p>
            <div className="new-tab-page__search">
              <input
                className="new-tab-page__search-input"
                placeholder="Search the web or enter a URL..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter') navigate(e.target.value);
                }}
                autoFocus
              />
            </div>
            <div className="new-tab-page__shortcuts">
              {[
                { label: 'Google', url: 'google.com', icon: '🔍' },
                { label: 'YouTube', url: 'youtube.com', icon: '▶' },
                { label: 'GitHub', url: 'github.com', icon: '⌥' },
                { label: 'Reddit', url: 'reddit.com', icon: '💬' },
              ].map((s) => (
                <button
                  key={s.label}
                  className="new-tab-shortcut"
                  onClick={() => navigate(s.url)}
                >
                  <span className="new-tab-shortcut__icon">{s.icon}</span>
                  <span className="new-tab-shortcut__label">{s.label}</span>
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
    </div>
  );
}

export default App