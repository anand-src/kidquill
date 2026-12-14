import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import './styles/global.css'
import './styles/premium.css'
import { App } from './app/App'
import { applyAppearance } from './app/appearance'
import { isAdminPath } from './features/admin/routes'
import { isAuthPath, studentAuthPaths } from './features/auth/routing'

applyAppearance()
// The administrator and authentication portals use clean browser-history URLs
// (/kq-studio-7x9m4v2p, /auth/callback, /auth/reset-password…). The student app
// keeps its existing hash routes. Both share the same route tree, so direct
// links, refresh and back navigation work in each.
if (/^\/(?:learn|practice)(?:\/|$)/.test(window.location.pathname)) {
  window.history.replaceState(window.history.state, '', `/#${window.location.pathname}${window.location.search}`)
}
// Dedicated student auth URLs are shareable as clean paths and then handled by
// the hash router, which owns the rest of the student application.
const studentPath = window.location.pathname.replace(/\/$/, '')
if (studentAuthPaths.includes(studentPath)) {
  window.history.replaceState(window.history.state, '', `/#${studentPath}${window.location.search}`)
}
const clean = isAdminPath(window.location.pathname) || isAuthPath(window.location.pathname) || window.location.pathname === '/account'
const Router = clean ? BrowserRouter : HashRouter
createRoot(document.getElementById('root')!).render(<React.StrictMode><Router><App /></Router></React.StrictMode>)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const register = () => void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(error => console.warn('Offline setup failed', error))
    if ('requestIdleCallback' in window) requestIdleCallback(register, { timeout: 2000 })
    else setTimeout(register, 500)
  })
}
