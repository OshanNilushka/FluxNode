import { useState, useEffect } from 'react'
import './App.css'

function App() {
  const [tabs, setTabs] = useState([{ id: Date.now(), title: 'New Tab', loading: false }]);
  const [activeTab, setActiveTab] = useState(tabs[0].id);
  const [url, setUrl] = useState('');

  useEffect(() => {
    window.api.onLoading((data) => {
      setTabs(prevTabs => prevTabs.map(tab => 
        tab.id === data.tabId ? { ...tab, loading: data.isLoading } : tab
      ));
    });
  }, []);

  const createNewTab = () => {
    const newId = Date.now();
    setTabs([...tabs, { id: newId, title: 'New Tab', loading: false }]);
    setActiveTab(newId);
    window.api.createTab(newId);
  };

  return (
    <div className="min-h-screen bg-white dark:bg-black text-gray-900 dark:text-gray-100 transition-colors duration-300">
      {/* Tab Bar */}
      <div className="flex bg-gray-100 dark:bg-gray-900 border-b border-gray-300 dark:border-gray-800">
        {tabs.map(tab => (
          <button key={tab.id} onClick={() => { setActiveTab(tab.id); window.api.switchTab(tab.id); }}
            className={`px-4 py-2 text-sm ${activeTab === tab.id ? 'bg-white dark:bg-black border-t-2 border-blue-500' : 'bg-gray-200 dark:bg-gray-950'}`}>
            {tab.loading ? '⏳' : tab.title}
          </button>
        ))}
        <button onClick={createNewTab} className="px-4 py-2 font-bold hover:bg-gray-200 dark:hover:bg-gray-800">+</button>
      </div>

      {/* Navbar */}
      <div className="flex items-center gap-2 px-4 py-3 bg-white dark:bg-black border-b border-gray-800">
        <input className="flex-1 p-2 bg-gray-100 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded text-sm outline-none"
          value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Enter URL..." />
        <button className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700" 
          onClick={() => window.api.loadURL({url, tabId: activeTab})}>Go</button>
      </div>
    </div>
  )
}

export default App