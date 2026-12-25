// src/main.tsx
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'
import { initTheme } from './context/ThemeContext'
import { initMessaging, isFirebaseConfigured } from './firebase'

initTheme()

const FIREBASE_BROWSER_SENDER = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID

function firebaseConfig(): Record<string, string> {
  return {
    apiKey: import.meta.env.VITE_FIREBASE_API_KEY || '',
    authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '',
    projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || '',
    storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '',
    messagingSenderId: FIREBASE_BROWSER_SENDER || '',
    appId: import.meta.env.VITE_FIREBASE_APP_ID || '',
  }
}

async function registerWorkers() {
  if (!('serviceWorker' in navigator)) return

  // In development an old service worker can pin stale module URLs and
  // break HMR (e.g. referencing removed components). Clear it.
  if (import.meta.env.DEV) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations()
      await Promise.all(registrations.map((registration) => registration.unregister()))
      const cacheKeys = await caches.keys()
      await Promise.all(cacheKeys.map((key) => caches.delete(key)))
    } catch { /* best effort */ }

    return
  }

  if (!window.isSecureContext) return

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
    registration.update()
  } catch { /* offline cache is optional */ }

  if (isFirebaseConfigured() && FIREBASE_BROWSER_SENDER) {
    try {
      await navigator.serviceWorker.register('/firebase-messaging-sw.js')
      const reg = await navigator.serviceWorker.ready
      reg.active?.postMessage?.({ type: 'FIREBASE_CONFIG', config: firebaseConfig() })
    } catch { /* FCM requires valid config */ }
  }
}

registerWorkers()

// Set up background/foreground messaging when the user is signed in later.
// Foreground handler is attached lazily by NotificationBell/App after mount.
initMessaging(() => {
  window.dispatchEvent(new CustomEvent('daili:notification'))
})

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>
)