import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { refreshAntiforgery } from './api/client'
import App from './App'
import './styles/global.css'

// Fetched once up front; if it fails, the first change fetches it again.
refreshAntiforgery().catch(() => {})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
