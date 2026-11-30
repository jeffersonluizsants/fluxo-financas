import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './styles.css'
import { applyAccent } from './lib/color'
import { applyThemePreset } from './lib/theme'

try { const a = localStorage.getItem('fluxo.accent'); if (a && /^#[0-9a-fA-F]{6}$/.test(a)) applyAccent(a) } catch {}
try { const t = localStorage.getItem('fluxo.themePreset'); const d = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; if (t) applyThemePreset(t, d) } catch {}
ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)
