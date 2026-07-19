import { useState, useEffect, useRef } from 'react'
import AISidePanel from './AISidePanel'

// Smart URL detection
function isURL(input) {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) return true;
  if (/\s/.test(trimmed)) return false;
  if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(:\d+)?(\/.*)?$/.test(trimmed)) return true;
  if (/^localhost(:\d+)?(\/.*)?$/.test(trimmed)) return true;
  return false;
}

function resolveURL(input) {
  const trimmed = input.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (isURL(trimmed)) return `https://${trimmed}`;
  return `https://www.google.com/search?q=${encodeURIComponent(trimmed)}`;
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
    matched.push({ label: `🔍 Search Google: "${input}"`, url: resolveURL(input), isSearch: true });
  }
  return matched;
}

function getDomain(url) {
  try { return new URL(url).hostname.replace('www.', ''); }
  catch { return url; }
}

function App() {
  const [tabs, setTabs] = useState([{ id: Date.now(), title: 'New Tab', loading: false, url: '', isPinned: false, isMuted: false, groupId: null }]);
  const [activeTab, setActiveTab] = useState(tabs[0].id);
  const [urlInput, setUrlInput] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [dbToast, setDbToast] = useState(null);
  const [bookmarks, setBookmarks] = useState([]);
  const [history, setHistory] = useState([]);
  const [isCurrentBookmarked, setIsCurrentBookmarked] = useState(false);
  const [tabLayout, setTabLayout] = useState('horizontal'); // 'horizontal' | 'vertical'
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [splitTabId, setSplitTabId] = useState(null);
  const [closedTabs, setClosedTabs] = useState([]);
  const [contextMenu, setContextMenu] = useState(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);
  const [tabGroups] = useState([
    { id: 'personal', name: 'Personal', color: '#ff5c7a' },
    { id: 'work', name: 'Work', color: '#7c6aff' }
  ]);

  const inputRef = useRef(null);
  const suggestionsRef = useRef(null);
  const draggedIndexRef = useRef(null);

  const activeTabData = tabs.find((t) => t.id === activeTab);

  const updateActiveViewBounds = () => {
    const isVertical = tabLayout === 'vertical';
    const topBarHeight = isVertical ? 52 : 90;
    const sidebarWidth = isVertical ? (sidebarCollapsed ? 64 : 200) : 0;
    const windowWidth = window.innerWidth;
    const windowHeight = window.innerHeight;
    const rightPanelWidth = aiPanelOpen ? 340 : 0;

    const availableWidth = windowWidth - sidebarWidth - rightPanelWidth;
    const availableHeight = windowHeight - topBarHeight;

    if (splitTabId && tabs.some(t => t.id === splitTabId)) {
      // Left View (activeTab)
      const leftTabObj = tabs.find(t => t.id === activeTab);
      const leftBlank = !leftTabObj?.url || leftTabObj.url === 'about:blank';
      const leftX = leftBlank ? -2000 : sidebarWidth;
      const leftY = leftBlank ? -2000 : topBarHeight;
      const leftW = leftBlank ? 1 : availableWidth / 2;
      const leftH = leftBlank ? 1 : availableHeight;
      window.api.updateViewBounds({ tabId: activeTab, x: leftX, y: leftY, width: leftW, height: leftH });

      // Right View (splitTabId)
      const rightTabObj = tabs.find(t => t.id === splitTabId);
      const rightBlank = !rightTabObj?.url || rightTabObj.url === 'about:blank';
      const rightX = rightBlank ? -2000 : sidebarWidth + (availableWidth / 2);
      const rightY = rightBlank ? -2000 : topBarHeight;
      const rightW = rightBlank ? 1 : availableWidth / 2;
      const rightH = rightBlank ? 1 : availableHeight;
      window.api.updateViewBounds({ tabId: splitTabId, x: rightX, y: rightY, width: rightW, height: rightH });
    } else {
      // Normal single view
      const activeTabObj = tabs.find(t => t.id === activeTab);
      const isBlank = !activeTabObj?.url || activeTabObj.url === 'about:blank';
      const viewX = isBlank ? -2000 : sidebarWidth;
      const viewY = isBlank ? -2000 : topBarHeight;
      const viewW = isBlank ? 1 : availableWidth;
      const viewH = isBlank ? 1 : availableHeight;
      window.api.updateViewBounds({ tabId: activeTab, x: viewX, y: viewY, width: viewW, height: viewH });
    }
  };

  const loadDbData = async () => {
    try {
      const b = await window.api.getBookmarks();
      const h = await window.api.getHistory();
      setBookmarks(b || []);
      setHistory(h || []);
    } catch (e) {
      console.error(e);
    }
  };

  const checkIfCurrentBookmarked = async (url) => {
    if (!url || url === 'about:blank') {
      setIsCurrentBookmarked(false);
      return;
    }
    try {
      const bookmarked = await window.api.isBookmarked(url);
      setIsCurrentBookmarked(bookmarked);
    } catch (e) {
      setIsCurrentBookmarked(false);
    }
  };

  useEffect(() => {
    window.api.onLoading((data) => {
      setTabs((prev) => prev.map((tab) => tab.id === data.tabId ? { ...tab, loading: data.isLoading } : tab));
    });
    window.api.onTitleUpdate((data) => {
      setTabs((prev) => prev.map((tab) => tab.id === data.tabId ? { ...tab, title: data.title || 'New Tab' } : tab));
      if (data.tabId === activeTab) {
        loadDbData();
      }
    });
    window.api.onUrlUpdate((data) => {
      setTabs((prev) => prev.map((tab) => tab.id === data.tabId ? { ...tab, url: data.url } : tab));
      if (data.tabId === activeTab) {
        setUrlInput(data.url || '');
        checkIfCurrentBookmarked(data.url);
        loadDbData();
      }
    });
    window.api.onDbStatus((data) => {
      setDbToast(data);
      setTimeout(() => setDbToast(null), 4000);
      loadDbData();
    });

    loadDbData();
  }, []);

  useEffect(() => {
    if (splitTabId && tabs.some(t => t.id === splitTabId)) {
      window.api.showViews([activeTab, splitTabId]);
    } else {
      window.api.showViews([activeTab]);
    }
    updateActiveViewBounds();
  }, [activeTab, splitTabId, tabs]);

  useEffect(() => {
    updateActiveViewBounds();
    window.addEventListener('resize', updateActiveViewBounds);
    return () => window.removeEventListener('resize', updateActiveViewBounds);
  }, [activeTab, splitTabId, tabs, tabLayout, sidebarCollapsed, aiPanelOpen]);

  useEffect(() => {
    const tab = tabs.find((t) => t.id === activeTab);
    setUrlInput(tab?.url || '');
    checkIfCurrentBookmarked(tab?.url || '');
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

  const createNewTab = (customUrl = '') => {
    const newId = Date.now();
    setTabs([...tabs, { id: newId, title: 'New Tab', loading: false, url: customUrl, isPinned: false, isMuted: false, groupId: null }]);
    setActiveTab(newId);
    setUrlInput(customUrl);
    window.api.createTab(newId);
    if (customUrl) {
      window.api.loadURL({ url: customUrl, tabId: newId });
    }
  };

  const closeTab = (e, tabId) => {
    e?.stopPropagation();
    const tabToClose = tabs.find((t) => t.id === tabId);
    if (tabToClose) {
      setClosedTabs((prev) => [tabToClose, ...prev]);
    }
    if (tabs.length === 1) return;
    const remaining = tabs.filter((t) => t.id !== tabId);
    window.api.closeTab(tabId);
    setTabs(remaining);
    
    // Clear splitTabId if we closed it
    if (splitTabId === tabId) {
      setSplitTabId(null);
    }

    if (activeTab === tabId) {
      const newActive = remaining[remaining.length - 1].id;
      setActiveTab(newActive);
      window.api.switchTab(newActive);
    }
  };

  const duplicateTab = (tabId) => {
    const tabToDup = tabs.find(t => t.id === tabId);
    if (!tabToDup) return;
    const newId = Date.now();
    const newTab = {
      ...tabToDup,
      id: newId,
      title: `${tabToDup.title} (Copy)`,
      loading: false
    };
    setTabs([...tabs, newTab]);
    setActiveTab(newId);
    window.api.createTab(newId);
    if (newTab.url && newTab.url !== 'about:blank') {
      window.api.loadURL({ url: newTab.url, tabId: newId });
    }
  };

  const togglePinTab = (tabId) => {
    setTabs(prev => prev.map(t => t.id === tabId ? { ...t, isPinned: !t.isPinned } : t));
  };

  const toggleMuteTab = async (tabId) => {
    const tab = tabs.find(t => t.id === tabId);
    if (!tab) return;
    const newMuted = !tab.isMuted;
    setTabs(prev => prev.map(t => t.id === tabId ? { ...t, isMuted: newMuted } : t));
    window.api.setMuted(tabId, newMuted);
  };

  const reopenLastClosedTab = () => {
    if (closedTabs.length === 0) return;
    const [lastTab, ...remainingClosed] = closedTabs;
    setClosedTabs(remainingClosed);
    
    const newId = Date.now();
    const newTab = { ...lastTab, id: newId };
    setTabs([...tabs, newTab]);
    setActiveTab(newId);
    window.api.createTab(newId);
    if (newTab.url && newTab.url !== 'about:blank') {
      window.api.loadURL({ url: newTab.url, tabId: newId });
    }
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 't') {
        e.preventDefault();
        reopenLastClosedTab();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [closedTabs, tabs]);

  const handleDragStart = (e, index) => {
    draggedIndexRef.current = index;
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDrop = (e, index) => {
    const from = draggedIndexRef.current;
    if (from === null || from === index) return;
    const newTabs = [...tabs];
    const [moved] = newTabs.splice(from, 1);
    newTabs.splice(index, 0, moved);
    setTabs(newTabs);
    draggedIndexRef.current = null;
  };

  const handleContextMenu = (e, tabId) => {
    e.preventDefault();
    setContextMenu({
      x: e.clientX,
      y: e.clientY,
      tabId
    });
  };

  const toggleBookmark = async () => {
    const currentUrl = activeTabData?.url;
    const currentTitle = activeTabData?.title || currentUrl;
    if (!currentUrl || currentUrl === 'about:blank') return;

    try {
      if (isCurrentBookmarked) {
        await window.api.deleteBookmark(currentUrl);
      } else {
        await window.api.addBookmark({ url: currentUrl, title: currentTitle });
      }
      checkIfCurrentBookmarked(currentUrl);
      loadDbData();
    } catch (e) {
      console.error(e);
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
    <div className="flex h-screen bg-white dark:bg-[#0d0d10] text-zinc-900 dark:text-[#e4e4f0] overflow-hidden select-none font-sans relative transition-colors duration-300">

      {/* ── Left Sidebar (Vertical Tab Layout) ── */}
      {tabLayout === 'vertical' && (
        <div className={`flex flex-col bg-zinc-50 dark:bg-[#16161c] border-r border-zinc-200 dark:border-[#2a2a38] transition-all duration-300 z-40
          ${sidebarCollapsed ? 'w-16' : 'w-[200px]'}`}>
          {/* Sidebar Header */}
          <div className="flex items-center justify-between p-3 border-b border-zinc-200 dark:border-[#2a2a38]">
            {!sidebarCollapsed && <span className="text-[11px] font-bold tracking-widest text-[#7c6aff] uppercase">FluxNode</span>}
            <button
              onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
              title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
              className="p-1 hover:bg-zinc-200 dark:hover:bg-[#1e1e27] rounded text-xs text-zinc-500 dark:text-[#7a7a9a] hover:text-zinc-900 dark:hover:text-[#e4e4f0] transition-colors cursor-pointer"
            >
              {sidebarCollapsed ? '▶' : '◀'}
            </button>
          </div>

          {/* Tab Groups Indicator List */}
          {!sidebarCollapsed && (
            <div className="px-3 pt-3 flex flex-col gap-1.5">
              <span className="text-[9px] uppercase font-bold text-zinc-400 dark:text-[#7a7a9a] tracking-wider">Groups</span>
              <div className="flex gap-2 flex-wrap">
                {tabGroups.map(g => {
                  const groupTabs = tabs.filter(t => t.groupId === g.id);
                  if (groupTabs.length === 0) return null;
                  return (
                    <span 
                      key={g.id}
                      onClick={() => {
                        // Switch to first tab in group
                        setActiveTab(groupTabs[0].id);
                        window.api.switchTab(groupTabs[0].id);
                      }}
                      className="px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer transition-colors"
                      style={{ backgroundColor: g.color + '20', color: g.color }}
                    >
                      {g.name}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Vertical Tabs List */}
          <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1.5 scrollbar-thin">
            {/* Pinned Section */}
            {tabs.some(t => t.isPinned) && (
              <div className="flex flex-col gap-1 border-b border-zinc-200 dark:border-[#2a2a38] pb-2 mb-2">
                {!sidebarCollapsed && <span className="text-[9px] font-semibold text-zinc-400 dark:text-[#7a7a9a] uppercase px-1.5">Pinned</span>}
                <div className={`flex ${sidebarCollapsed ? 'flex-col items-center' : 'flex-wrap'} gap-1 px-1`}>
                  {tabs.filter(t => t.isPinned).map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => { setActiveTab(tab.id); window.api.switchTab(tab.id); }}
                      onContextMenu={(e) => handleContextMenu(e, tab.id)}
                      className={`group flex items-center justify-center p-1.5 rounded transition-all cursor-pointer
                        ${activeTab === tab.id 
                          ? 'bg-[#7c6aff]/20 text-[#7c6aff] border border-[#7c6aff]/50' 
                          : 'hover:bg-zinc-200 dark:hover:bg-[#1e1e27] border border-transparent text-zinc-500 dark:text-[#7a7a9a] hover:text-zinc-900 dark:hover:text-[#e4e4f0]'}`}
                      title={tab.title}
                    >
                      <span className="text-[12px]">📌</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Standard Vertical Tabs */}
            {tabs.filter(t => !t.isPinned).map((tab, idx) => {
              const group = tabGroups.find(g => g.id === tab.groupId);
              return (
                <div
                  key={tab.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, idx)}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, idx)}
                  onContextMenu={(e) => handleContextMenu(e, tab.id)}
                  onClick={() => { setActiveTab(tab.id); window.api.switchTab(tab.id); }}
                  className={`group flex items-center gap-2 p-2 rounded-lg cursor-pointer transition-all duration-200 border
                    ${activeTab === tab.id
                      ? 'bg-zinc-200 dark:bg-[#1e1e27] border-[#7c6aff] text-zinc-900 dark:text-[#e4e4f0]'
                      : 'bg-transparent border-transparent text-zinc-500 dark:text-[#7a7a9a] hover:bg-zinc-100 dark:hover:bg-[#1e1e27]/50 hover:text-zinc-900 dark:hover:text-[#e4e4f0]'}`}
                >
                  {/* Color strip for groups */}
                  {group && !sidebarCollapsed && (
                    <span className="w-1 self-stretch rounded-full" style={{ backgroundColor: group.color }} />
                  )}

                  {tab.loading ? (
                    <span className="w-3.5 h-3.5 border border-[#7c6aff] border-t-transparent rounded-full animate-spin-tab flex-shrink-0" />
                  ) : (
                    <span className="text-xs flex-shrink-0">{tab.isMuted ? '🔇' : '🌐'}</span>
                  )}

                  {!sidebarCollapsed && (
                    <span className="flex-1 text-xs text-left truncate font-medium">{tab.title}</span>
                  )}

                  {!sidebarCollapsed && tabs.length > 1 && (
                    <span
                      onClick={(e) => closeTab(e, tab.id)}
                      className="text-[10px] p-0.5 rounded opacity-0 group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400 transition-all flex-shrink-0"
                    >✕</span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Switch to Horizontal Button */}
          <div className="p-2 border-t border-zinc-200 dark:border-[#2a2a38]">
            <button
              onClick={() => setTabLayout('horizontal')}
              className="w-full py-1.5 bg-zinc-200 dark:bg-[#1e1e27] border border-zinc-300 dark:border-[#2a2a38] text-zinc-700 dark:text-[#e4e4f0] hover:border-[#7c6aff] text-[10px] font-bold rounded-lg transition-colors cursor-pointer"
            >
              {sidebarCollapsed ? '🔲' : '🔲 Horizontal Tabs'}
            </button>
          </div>
        </div>
      )}

      {/* ── Right Content Area (containing Topbar/Navbar and WebViews) ── */}
      <div className="flex-1 flex flex-col h-full overflow-hidden min-w-0">

        {/* ── Tab Bar (Horizontal Layout Only) ── */}
        {tabLayout === 'horizontal' && (
          <div className="flex items-center h-[38px] bg-zinc-100 dark:bg-[#16161c] border-b border-zinc-200 dark:border-[#2a2a38] px-1 gap-1" style={{ WebkitAppRegion: 'drag' }}>
            <div className="flex items-center gap-0.5 flex-1 overflow-hidden" style={{ WebkitAppRegion: 'no-drag' }}>
              {/* Pinned tabs first */}
              {tabs.filter(t => t.isPinned).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => { setActiveTab(tab.id); window.api.switchTab(tab.id); }}
                  onContextMenu={(e) => handleContextMenu(e, tab.id)}
                  className={`flex items-center justify-center h-7 w-8 rounded-t border transition-all duration-200 cursor-pointer
                    ${activeTab === tab.id
                      ? 'bg-white dark:bg-[#0d0d10] border-zinc-200 dark:border-[#2a2a38] border-b-white dark:border-b-[#0d0d10] text-zinc-900 dark:text-[#e4e4f0]'
                      : 'bg-transparent border-transparent text-zinc-500 dark:text-[#7a7a9a] hover:bg-zinc-200 dark:hover:bg-[#1e1e27] hover:text-zinc-900 dark:hover:text-[#e4e4f0]'}`}
                  title={tab.title}
                >
                  <span className="text-[11px]">📌</span>
                </button>
              ))}

              {/* Standard tabs */}
              {tabs.filter(t => !t.isPinned).map((tab, idx) => {
                const group = tabGroups.find(g => g.id === tab.groupId);
                return (
                  <button
                    key={tab.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, idx)}
                    onDragOver={handleDragOver}
                    onDrop={(e) => handleDrop(e, idx)}
                    onContextMenu={(e) => handleContextMenu(e, tab.id)}
                    onClick={() => { setActiveTab(tab.id); window.api.switchTab(tab.id); }}
                    className={`group flex items-center gap-1.5 h-7 px-2 max-w-[200px] text-xs rounded-t border transition-all duration-200 whitespace-nowrap overflow-hidden cursor-pointer
                      ${activeTab === tab.id
                        ? 'bg-white dark:bg-[#0d0d10] border-zinc-200 dark:border-[#2a2a38] border-b-white dark:border-b-[#0d0d10] text-zinc-900 dark:text-[#e4e4f0]'
                        : 'bg-transparent border-transparent text-zinc-500 dark:text-[#7a7a9a] hover:bg-zinc-200 dark:hover:bg-[#1e1e27] hover:text-zinc-900 dark:hover:text-[#e4e4f0]'}`}
                    style={group ? { borderTopColor: group.color, borderTopWidth: '2px' } : {}}
                  >
                    {tab.loading ? (
                      <span className="w-2.5 h-2.5 border border-[#7c6aff] border-t-transparent rounded-full animate-spin-tab flex-shrink-0" />
                    ) : (
                      <span className="text-[11px] flex-shrink-0">{tab.isMuted ? '🔇' : '🌐'}</span>
                    )}
                    <span className="overflow-hidden text-ellipsis flex-1 text-left">{tab.title}</span>
                    {tabs.length > 1 && (
                      <span
                        onClick={(e) => closeTab(e, tab.id)}
                        className="text-[10px] px-0.5 py-0.5 rounded opacity-0 group-hover:opacity-100 text-[#7a7a9a] hover:bg-red-500/20 hover:text-red-400 transition-all flex-shrink-0"
                      >✕</span>
                    )}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => createNewTab()}
              title="New Tab"
              style={{ WebkitAppRegion: 'no-drag' }}
              className="w-6 h-6 flex items-center justify-center text-lg text-zinc-500 dark:text-[#7a7a9a] rounded hover:bg-zinc-200 dark:hover:bg-[#1e1e27] hover:text-zinc-900 dark:hover:text-[#e4e4f0] border border-transparent hover:border-zinc-300 dark:hover:border-[#2a2a38] transition-all flex-shrink-0 cursor-pointer"
            >+</button>
          </div>
        )}

        {/* ── Navbar ── */}
        <div className="flex items-center h-[52px] px-3 gap-2 bg-zinc-50 dark:bg-[#16161c] border-b border-zinc-200 dark:border-[#2a2a38]">
          {/* Navigation Controls */}
          <div className="flex gap-0.5 flex-shrink-0">
            {[
              { label: '‹', title: 'Back',    fn: () => window.api.navigateBack(activeTab) },
              { label: '›', title: 'Forward', fn: () => window.api.navigateForward(activeTab) },
            ].map(({ label, title, fn }) => (
              <button key={title} onClick={fn} title={title}
                className="w-8 h-8 flex items-center justify-center text-xl text-zinc-500 dark:text-[#7a7a9a] rounded hover:bg-zinc-200 dark:hover:bg-[#1e1e27] hover:text-zinc-950 dark:hover:text-[#e4e4f0] transition-all cursor-pointer"
              >{label}</button>
            ))}

            {/* Reload or Stop Loading */}
            {activeTabData?.loading ? (
              <button onClick={() => window.api.navigateStop(activeTab)} title="Stop Loading"
                className="w-8 h-8 flex items-center justify-center text-sm text-red-400 rounded hover:bg-red-500/10 transition-all cursor-pointer"
              >✕</button>
            ) : (
              <button onClick={() => window.api.navigateReload(activeTab)} title="Reload"
                className="w-8 h-8 flex items-center justify-center text-xl text-zinc-500 dark:text-[#7a7a9a] rounded hover:bg-zinc-200 dark:hover:bg-[#1e1e27] hover:text-zinc-950 dark:hover:text-[#e4e4f0] transition-all cursor-pointer"
              >↻</button>
            )}

            {/* Home Button */}
            <button onClick={() => navigate('')} title="Home Page"
              className="w-8 h-8 flex items-center justify-center text-sm text-zinc-500 dark:text-[#7a7a9a] rounded hover:bg-zinc-200 dark:hover:bg-[#1e1e27] hover:text-zinc-950 dark:hover:text-[#e4e4f0] transition-all cursor-pointer"
            >🏠</button>
          </div>

          {/* URL Bar */}
          <div className="flex-1 relative">
            <div className={`flex items-center gap-2 h-[34px] bg-white dark:bg-[#0d0d10] border-[1.5px] rounded-[10px] px-3 transition-all duration-200
              ${activeTabData?.loading ? 'border-[#4fc3f7]' : 'border-zinc-200 dark:border-[#2a2a38]'}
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
                className="flex-1 bg-transparent border-none outline-none text-zinc-900 dark:text-[#e4e4f0] text-[13px] font-sans text-ellipsis placeholder:text-zinc-400 dark:placeholder:text-[#7a7a9a]"
              />
              {activeTabData?.url && activeTabData.url !== 'about:blank' && (
                <button
                  onClick={toggleBookmark}
                  title={isCurrentBookmarked ? 'Remove Bookmark' : 'Bookmark this page'}
                  className={`text-sm cursor-pointer hover:scale-110 transition-transform mr-1 flex-shrink-0
                    ${isCurrentBookmarked ? 'text-yellow-400' : 'text-zinc-400 dark:text-[#7a7a9a] hover:text-yellow-400'}`}
                >
                  {isCurrentBookmarked ? '★' : '☆'}
                </button>
              )}
              {activeTabData?.loading && (
                <span className="w-3.5 h-3.5 border-2 border-[#4fc3f7] border-t-transparent rounded-full animate-spin-tab flex-shrink-0" />
              )}
            </div>

            {/* Suggestions Dropdown */}
            {showSuggestions && suggestions.length > 0 && (
              <div
                ref={suggestionsRef}
                className="absolute top-[calc(100%+4px)] left-0 right-0 bg-white dark:bg-[#1e1e27] border border-zinc-200 dark:border-[#2a2a38] rounded-[10px] shadow-[0_8px_32px_rgba(0,0,0,0.15)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.6)] overflow-hidden z-[100] animate-fade-slide"
              >
                {suggestions.map((s, i) => (
                  <button
                    key={i}
                    onMouseDown={(e) => { e.preventDefault(); navigate(s.url); }}
                    className={`flex items-center gap-2.5 w-full px-3.5 py-2.5 text-[13px] bg-transparent text-left transition-colors hover:bg-[#7c6aff]/10
                      ${s.isSearch ? 'text-[#4fc3f7]' : 'text-zinc-900 dark:text-[#e4e4f0]'}`}
                  >
                    <span className="text-[13px] flex-shrink-0">{s.isSearch ? '🔍' : '🌐'}</span>
                    <span className="overflow-hidden text-ellipsis whitespace-nowrap">{s.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick-Action Controls */}
          <div className="flex gap-1 flex-shrink-0 items-center">
            {/* Dark Mode Toggle */}
            <button
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} Mode`}
              className="w-8 h-8 flex items-center justify-center text-sm text-zinc-500 dark:text-[#7a7a9a] rounded-[10px] hover:bg-zinc-200 dark:hover:bg-[#1e1e27] cursor-pointer"
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>

            {/* Split Screen Control Toggle */}
            {splitTabId && (
              <button
                onClick={() => setSplitTabId(null)}
                title="Exit Split Screen"
                className="px-2.5 h-8 flex items-center justify-center text-xs text-red-500 border border-red-500/30 rounded-[10px] hover:bg-red-500/10 cursor-pointer font-semibold transition-colors"
              >
                Exit Split
              </button>
            )}

            {/* Layout switch to Vertical */}
            {tabLayout === 'horizontal' && (
              <button
                onClick={() => setTabLayout('vertical')}
                title="Use Vertical Tabs layout"
                className="w-8 h-8 flex items-center justify-center text-sm text-zinc-500 dark:text-[#7a7a9a] rounded-[10px] hover:bg-zinc-200 dark:hover:bg-[#1e1e27] hover:text-zinc-950 dark:hover:text-[#e4e4f0] cursor-pointer transition-colors"
              >
                🔲
              </button>
            )}
          </div>

          {/* FluxAI Toggle */}
          <button
            onClick={() => setAiPanelOpen((v) => !v)}
            title="Toggle FluxAI panel"
            className={`flex items-center gap-1.5 h-8 px-3.5 text-xs font-semibold rounded-[10px] border-[1.5px] flex-shrink-0 transition-all duration-200 cursor-pointer
              ${aiPanelOpen
                ? 'bg-[#7c6aff]/20 border-[#7c6aff] text-[#7c6aff] shadow-[0_0_12px_rgba(124,106,255,0.25)]'
                : 'bg-white dark:bg-[#1e1e27] border-zinc-200 dark:border-[#2a2a38] text-zinc-500 dark:text-[#7a7a9a] hover:border-[#7c6aff] hover:text-[#7c6aff]'}`}
          >
            <span className={aiPanelOpen ? 'animate-pulse-ai' : ''}>✦</span>
            <span>FluxAI</span>
          </button>
        </div>

        {/* ── Content Workspace ── */}
        <div className="flex-1 relative overflow-hidden flex">
          {/* Split Screen Layout Grid */}
          {splitTabId && tabs.some(t => t.id === splitTabId) ? (
            <div className="grid grid-cols-2 w-full h-full divide-x divide-[#2a2a38]">
              {/* Left tab container */}
              <div className="h-full relative overflow-y-auto">
                {(!activeTabData?.url || activeTabData?.url === 'about:blank' || activeTabData?.url === '') && (
                  <NewTabPagePanel bookmarks={bookmarks} history={history} loadDbData={loadDbData} checkIfCurrentBookmarked={checkIfCurrentBookmarked} navigate={navigate} activeTabUrl={activeTabData?.url} />
                )}
              </div>

              {/* Right tab container */}
              <div className="h-full relative overflow-y-auto">
                {(() => {
                  const rightTabObj = tabs.find(t => t.id === splitTabId);
                  const isBlank = !rightTabObj?.url || rightTabObj.url === 'about:blank' || rightTabObj.url === '';
                  return isBlank ? (
                    <NewTabPagePanel bookmarks={bookmarks} history={history} loadDbData={loadDbData} checkIfCurrentBookmarked={checkIfCurrentBookmarked} navigate={(url) => {
                      window.api.loadURL({ url: resolveURL(url), tabId: splitTabId });
                      setTabs(prev => prev.map(t => t.id === splitTabId ? { ...t, url: resolveURL(url) } : t));
                    }} activeTabUrl={rightTabObj?.url} />
                  ) : null;
                })()}
              </div>
            </div>
          ) : (
            /* Normal single screen */
            <div className="w-full h-full relative overflow-y-auto">
              {(!activeTabData?.url || activeTabData?.url === 'about:blank' || activeTabData?.url === '') && (
                <NewTabPagePanel bookmarks={bookmarks} history={history} loadDbData={loadDbData} checkIfCurrentBookmarked={checkIfCurrentBookmarked} navigate={navigate} activeTabUrl={activeTabData?.url} />
              )}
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

      {/* ── Context Menu Overlay ── */}
      {contextMenu && (
        <div 
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed bg-[#1e1e27] border border-[#2a2a38] rounded-xl py-1.5 shadow-[0_8px_24px_rgba(0,0,0,0.6)] z-[9999] min-w-[160px] text-xs animate-fade-slide"
        >
          <button onClick={() => duplicateTab(contextMenu.tabId)} className="w-full text-left px-3 py-2 hover:bg-[#7c6aff]/10 hover:text-[#7c6aff] transition-colors cursor-pointer">
            👥 Duplicate Tab
          </button>
          <button onClick={() => togglePinTab(contextMenu.tabId)} className="w-full text-left px-3 py-2 hover:bg-[#7c6aff]/10 hover:text-[#7c6aff] transition-colors cursor-pointer">
            📌 {tabs.find(t => t.id === contextMenu.tabId)?.isPinned ? 'Unpin Tab' : 'Pin Tab'}
          </button>
          <button onClick={() => toggleMuteTab(contextMenu.tabId)} className="w-full text-left px-3 py-2 hover:bg-[#7c6aff]/10 hover:text-[#7c6aff] transition-colors cursor-pointer">
            🔊 {tabs.find(t => t.id === contextMenu.tabId)?.isMuted ? 'Unmute Tab' : 'Mute Tab'}
          </button>
          
          <div className="border-t border-[#2a2a38] my-1" />
          
          <div className="px-3 py-1 text-[10px] text-[#7a7a9a] uppercase font-bold tracking-wider">Groups</div>
          {tabGroups.map(g => (
            <button 
              key={g.id}
              onClick={() => {
                setTabs(prev => prev.map(t => t.id === contextMenu.tabId ? { ...t, groupId: t.groupId === g.id ? null : g.id } : t));
              }}
              className="w-full text-left px-3 py-1.5 hover:bg-[#7c6aff]/10 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: g.color }} />
              <span className="flex-1">{g.name}</span>
              {tabs.find(t => t.id === contextMenu.tabId)?.groupId === g.id && <span className="text-[9px]">✓</span>}
            </button>
          ))}
          
          <div className="border-t border-[#2a2a38] my-1" />

          {contextMenu.tabId !== activeTab && (
            <button 
              onClick={() => setSplitTabId(splitTabId === contextMenu.tabId ? null : contextMenu.tabId)}
              className="w-full text-left px-3 py-2 hover:bg-zinc-100 dark:hover:bg-[#7c6aff]/10 hover:text-[#7c6aff] text-zinc-800 dark:text-[#e4e4f0] transition-colors cursor-pointer"
            >
              🥞 {splitTabId === contextMenu.tabId ? 'Exit Split Screen' : 'Split Screen with active tab'}
            </button>
          )}

          <div className="border-t border-zinc-200 dark:border-[#2a2a38] my-1" />
          
          <button onClick={() => closeTab(null, contextMenu.tabId)} className="w-full text-left px-3 py-2 text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer">
            ✕ Close Tab
          </button>
        </div>
      )}

      {/* ── DB Status Toast ── */}
      {dbToast !== null && (
        <div className={`fixed bottom-6 right-6 z-[9999] flex items-start gap-2.5 px-4 py-3.5 rounded-[10px] border min-w-[240px] max-w-[360px] shadow-[0_8px_32px_rgba(0,0,0,0.15)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.6)] animate-toast-slide
          ${dbToast.connected
            ? 'border-green-500/30 bg-gradient-to-br from-[#0d1f14] to-[#1e1e27] dark:from-[#0d1f14] dark:to-[#1e1e27]'
            : 'border-red-500/30 bg-gradient-to-br from-[#1f0d0d] to-[#1e1e27] dark:from-[#1f0d0d] dark:to-[#1e1e27]'}`}
        >
          <span className="text-lg flex-shrink-0 mt-0.5">{dbToast.connected ? '✅' : '❌'}</span>
          <div className="flex flex-col gap-1">
            <strong className={`text-[13px] font-semibold ${dbToast.connected ? 'text-green-400' : 'text-red-400'}`}>
              {dbToast.connected ? 'Database connected successfully' : 'Database connection failed'}
            </strong>
            {!dbToast.connected && dbToast.error && (
              <span className="text-[11px] text-zinc-500 dark:text-[#7a7a9a] break-all">{dbToast.error}</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Shared Subcomponent for New Tab Page to prevent copy paste clutter ──
function NewTabPagePanel({ bookmarks, history, loadDbData, checkIfCurrentBookmarked, navigate, activeTabUrl }) {
  return (
    <div className="w-full min-h-full flex flex-col items-center justify-start gap-6 px-10 py-12 relative overflow-y-auto scrollbar-thin transition-colors duration-300 bg-white dark:bg-[#0d0d10]">
      {/* Glow */}
      <div className="absolute w-[600px] h-[600px] rounded-full top-1/2 left-1/2 pointer-events-none animate-glow-pulse opacity-20 dark:opacity-100"
        style={{ background: 'radial-gradient(circle, rgba(124,106,255,0.25) 0%, transparent 70%)', transform: 'translate(-50%, -60%)' }}
      />

      {/* Logo */}
      <div className="flex items-center gap-3.5 relative">
        <span className="text-5xl leading-none shadow-glow-indigo" style={{ color: '#7c6aff' }}>⬡</span>
        <span className="text-[42px] font-extrabold tracking-tight bg-gradient-to-br from-zinc-800 to-[#7c6aff] dark:from-white dark:to-[#7c6aff] bg-clip-text text-transparent">
          FluxNode
        </span>
      </div>

      <p className="text-zinc-500 dark:text-[#7a7a9a] text-[15px] tracking-wide">A smarter browser, powered by FluxAI</p>

      {/* Search Bar */}
      <div className="w-full max-w-[540px]">
        <input
          className="w-full h-[50px] px-5 bg-zinc-50 dark:bg-[#1e1e27] border-[1.5px] border-zinc-200 dark:border-[#2a2a38] rounded-full text-zinc-900 dark:text-[#e4e4f0] text-[15px] font-sans outline-none placeholder:text-zinc-400 dark:placeholder:text-[#7a7a9a] transition-all duration-200 focus:border-[#7c6aff] focus:shadow-[0_0_0_4px_rgba(124,106,255,0.25)]"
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
            className="flex flex-col items-center gap-2 w-20 py-3.5 bg-zinc-50 dark:bg-[#1e1e27] border border-zinc-200 dark:border-[#2a2a38] rounded-2xl text-zinc-800 dark:text-[#e4e4f0] cursor-pointer transition-all duration-200 hover:bg-[#7c6aff]/10 hover:border-[#7c6aff] hover:text-[#7c6aff] hover:-translate-y-1 hover:shadow-[0_8px_20px_rgba(0,0,0,0.15)] dark:hover:shadow-[0_8px_20px_rgba(0,0,0,0.4)]"
          >
            <span className="text-[22px]">{s.icon}</span>
            <span className="text-[11px] text-zinc-500 dark:text-[#7a7a9a]">{s.label}</span>
          </button>
        ))}
      </div>

      {/* Bookmarks & History lists */}
      <div className="w-full max-w-[800px] mt-4 grid grid-cols-1 md:grid-cols-2 gap-6 z-10 text-left">
        {/* Bookmarks */}
        <div className="bg-zinc-50 dark:bg-[#16161c] border border-zinc-200 dark:border-[#2a2a38] rounded-2xl p-4 flex flex-col h-[280px]">
          <div className="flex justify-between items-center mb-3 border-b border-zinc-200 dark:border-[#2a2a38] pb-2">
            <h3 className="text-xs font-bold text-[#7c6aff] flex items-center gap-1.5 uppercase tracking-wider">
              <span>★</span> Bookmarks
            </h3>
            <span className="text-[10px] text-zinc-400 dark:text-[#7a7a9a]">{bookmarks.length} saved</span>
          </div>
          <div className="flex-1 overflow-y-auto flex flex-col gap-1 pr-1 scrollbar-thin">
            {bookmarks.length === 0 ? (
              <div className="text-xs text-zinc-400 dark:text-[#7a7a9a] italic py-8 text-center flex-1 flex items-center justify-center">
                No bookmarks saved yet. Click the ☆ in the URL bar to bookmark a page.
              </div>
            ) : (
              bookmarks.map((b) => (
                <div key={b._id || b.url} className="flex justify-between items-center group/item p-2 hover:bg-zinc-200 dark:hover:bg-[#1e1e27] rounded-lg transition-colors">
                  <button
                    onClick={() => navigate(b.url)}
                    className="flex-1 text-xs text-left truncate hover:text-[#7c6aff] text-zinc-800 dark:text-[#e4e4f0] font-medium"
                    title={b.title || b.url}
                  >
                    {b.title || b.url}
                  </button>
                  <button
                    onClick={async () => {
                      await window.api.deleteBookmark(b.url);
                      loadDbData();
                      checkIfCurrentBookmarked(activeTabUrl);
                    }}
                    className="text-[10px] text-zinc-400 dark:text-[#7a7a9a] hover:text-red-400 opacity-0 group-hover/item:opacity-100 transition-opacity ml-2 cursor-pointer"
                    title="Remove bookmark"
                  >
                    ✕
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        {/* History */}
        <div className="bg-zinc-50 dark:bg-[#16161c] border border-zinc-200 dark:border-[#2a2a38] rounded-2xl p-4 flex flex-col h-[280px]">
          <div className="flex justify-between items-center mb-3 border-b border-zinc-200 dark:border-[#2a2a38] pb-2">
            <h3 className="text-xs font-bold text-[#4fc3f7] flex items-center gap-1.5 uppercase tracking-wider">
              <span>🕒</span> History
            </h3>
            {history.length > 0 && (
              <button
                onClick={async () => {
                  await window.api.clearHistory();
                  loadDbData();
                }}
                className="text-[10px] font-semibold text-zinc-400 dark:text-red-400 transition-colors cursor-pointer"
              >
                Clear All
              </button>
            )}
          </div>
          <div className="flex-1 overflow-y-auto flex flex-col gap-1 pr-1 scrollbar-thin">
            {history.length === 0 ? (
              <div className="text-xs text-zinc-400 dark:text-[#7a7a9a] italic py-8 text-center flex-1 flex items-center justify-center">
                No browsing history yet. Visit some websites to build up history.
              </div>
            ) : (
              history.map((h) => (
                <div key={h._id || h.url} className="flex justify-between items-center p-2 hover:bg-zinc-200 dark:hover:bg-[#1e1e27] rounded-lg transition-colors">
                  <button
                    onClick={() => navigate(h.url)}
                    className="flex-1 text-xs text-left truncate text-zinc-800 dark:text-[#e4e4f0] hover:text-[#4fc3f7] font-medium"
                    title={h.title || h.url}
                  >
                    {h.title || h.url}
                  </button>
                  <span className="text-[9px] text-zinc-400 dark:text-[#7a7a9a] flex-shrink-0 ml-2">
                    {new Date(h.visitedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default App