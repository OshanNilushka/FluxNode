import { useState, useEffect } from 'react'
import './App.css'

function App() {
  const [url, setUrl] = useState('')
  const [history, setHistory] = useState([])
  const [darkMode, setDarkMode] = useState(false)

  // Toggle dark class on <html> for Tailwind's dark: variant
  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [darkMode])

  const fetchHistory = async () => {
    const data = await window.api.getHistory()
    setHistory(data)
  }

  return (
    // Updated background to black (dark:bg-black)
    <div className="min-h-screen bg-white dark:bg-black text-gray-900 dark:text-gray-100 transition-colors duration-300">
      {/* Navbar - Updated background to deep gray/black for contrast */}
      <div className="flex items-center gap-2 px-4 py-3 bg-white dark:bg-black border-b border-gray-200 dark:border-gray-800 shadow-sm transition-colors duration-300">
        
        {/* Navigation buttons */}
        <button
          onClick={() => window.api.browserAction('back')}
          className="px-3 py-2 rounded-md bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-medium transition-colors duration-200 cursor-pointer select-none"
        >
          ⬅️
        </button>
        <button
          onClick={() => window.api.browserAction('forward')}
          className="px-3 py-2 rounded-md bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-medium transition-colors duration-200 cursor-pointer select-none"
        >
          ➡️
        </button>
        <button
          onClick={() => window.api.browserAction('reload')}
          className="px-3 py-2 rounded-md bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-medium transition-colors duration-200 cursor-pointer select-none"
        >
          🔄
        </button>

        {/* URL Input */}
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && window.api.loadURL(url)}
          placeholder="https://google.com"
          className="flex-1 px-3 py-2 text-sm rounded-md border border-gray-300 dark:border-gray-800 bg-white dark:bg-gray-900 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-600 outline-none focus:ring-2 focus:ring-blue-500 transition-colors duration-200"
        />

        {/* Go button */}
        <button
          onClick={() => window.api.loadURL(url)}
          className="px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white text-sm font-semibold transition-colors duration-200 cursor-pointer"
        >
          Go
        </button>

        {/* Dark Mode Toggle */}
        <button
          onClick={() => setDarkMode(!darkMode)}
          className="px-3 py-2 rounded-md bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 text-sm font-medium transition-colors duration-200 cursor-pointer"
        >
          {darkMode ? '☀️ Light' : '🌙 Dark'}
        </button>

        {/* History button */}
        <button
          onClick={fetchHistory}
          className="px-3 py-2 rounded-md bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700 text-gray-800 dark:text-gray-200 text-sm font-medium transition-colors duration-200 cursor-pointer"
        >
          History
        </button>
      </div>

      {/* History Section - Updated background to pure black */}
      {history.length > 0 && (
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-800 bg-white dark:bg-black transition-colors duration-300">
          <h3 className="text-sm font-semibold text-gray-600 dark:text-gray-500 uppercase tracking-wide mb-3">
            Recent History
          </h3>
          <ul className="space-y-1">
            {history.map((item, index) => (
              <li
                key={index}
                onClick={() => { setUrl(item.url); window.api.loadURL(item.url) }}
                className="text-sm text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 hover:underline cursor-pointer truncate py-0.5 transition-colors duration-150"
              >
                {item.url}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

export default App