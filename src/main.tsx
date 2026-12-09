import React from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './styles/global.css'
import { App } from './app/App'
import { applyAppearance } from './app/appearance'

applyAppearance()
createRoot(document.getElementById('root')!).render(<React.StrictMode><HashRouter><App /></HashRouter></React.StrictMode>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const register = () => void navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Offline setup failed', error))
    if ('requestIdleCallback' in window) requestIdleCallback(register, { timeout: 2000 })
    else setTimeout(register, 500)
  })
}
