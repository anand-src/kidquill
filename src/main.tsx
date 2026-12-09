import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import './styles/global.css'
import { App } from './app/App'
import { applyAppearance } from './app/appearance'
import { isAdminPath } from './features/admin/routes'

applyAppearance()
// The administrator portal uses clean browser-history URLs (/admin, /admin/login,
// /admin/questions…). The student app keeps its existing hash routes. Both share
// the same route tree, so direct links, refresh and back navigation work in each.
const Router = isAdminPath(window.location.pathname) ? BrowserRouter : HashRouter
createRoot(document.getElementById('root')!).render(<React.StrictMode><Router><App /></Router></React.StrictMode>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const register = () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(error => console.warn('Offline setup failed', error))
    if ('requestIdleCallback' in window) requestIdleCallback(register, { timeout: 2000 })
    else setTimeout(register, 500)
  })
}
