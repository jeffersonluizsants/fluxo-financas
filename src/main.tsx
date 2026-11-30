import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'
import { applyAccent } from './lib/color'

try { const a = localStorage.getItem('fluxo.accent'); if (a && /^#[0-9a-fA-F]{6}$/.test(a)) applyAccent(a) } catch {}
ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
