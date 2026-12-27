import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { watchForNewBuild } from './lib/freshBuild'
import './index.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

watchForNewBuild()
