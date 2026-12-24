import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { preloadPage } from './pages'
import { startAnalytics } from './analytics'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

// The prerendered page stays on screen until the real one can replace it in one step.
await preloadPage(location.pathname)
createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

startAnalytics()
