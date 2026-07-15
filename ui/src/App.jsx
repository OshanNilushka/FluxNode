import { useState } from 'react'

function App() {
  const [url, setUrl] = useState('')

  const handleGo = () => {
    // අපි මේක පස්සේ Electron Backend එකට සම්බන්ධ කරමු
    console.log("Navigating to:", url)
    window.api.loadURL(url) 
  }

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ display: 'flex', gap: '10px' }}>
        <input 
          type="text" 
          value={url} 
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://google.com"
          style={{ flex: 1, padding: '8px' }}
        />
        <button onClick={handleGo} style={{ padding: '8px 16px' }}>Go</button>
      </div>
    </div>
  )
}

export default App