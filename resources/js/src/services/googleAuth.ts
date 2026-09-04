// ============================================================
// src/services/googleAuth.ts
// Google Identity Services (GIS) — Google Sign-In helper.
// Loads the GIS library on demand, renders the one-tap/button
// flow, and resolves with the signed-in user's ID token (JWT).
// ============================================================

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string
            callback: (response: { credential: string }) => void
            auto_select?: boolean
          }) => void
          prompt: (listener?: (notification: { isNotDisplayed: () => boolean; isSkippedMoment: () => boolean }) => void) => void
          renderButton: (
            parent: HTMLElement | null,
            options: { theme?: string; size?: string; text?: string; width?: string }
          ) => void
        }
      }
    }
  }
}

const GIS_SRC = 'https://accounts.google.com/gsi/client'

let scriptPromise: Promise<void> | null = null

function loadGIS(): Promise<void> {
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) { resolve(); return }
    const existing = document.querySelector<HTMLScriptElement>('script[data-gis]')
    if (existing) { existing.addEventListener('load', () => resolve()); existing.addEventListener('error', () => reject(new Error('GIS load failed'))); return }
    const script = document.createElement('script')
    script.src = GIS_SRC
    script.async = true
    script.defer = true
    script.dataset.gis = '1'
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('GIS load failed'))
    document.head.appendChild(script)
  })
  return scriptPromise
}

export function getGoogleClientId(): string {
  return import.meta.env.VITE_GOOGLE_CLIENT_ID || import.meta.env.VITE_FIREBASE_GOOGLE_CLIENT_ID || ''
}

export function isGoogleConfigured(): boolean {
  return Boolean(getGoogleClientId())
}

/**
 * Sign in with Google via GIS. Resolves with the ID token (JWT).
 * The caller is responsible for sending it to POST /auth/google.
 */
export function signInWithGoogle(): Promise<string> {
  return new Promise((resolve, reject) => {
    const clientId = getGoogleClientId()
    if (!clientId) { reject(new Error('Google Sign-In is not configured.')); return }

    loadGIS()
      .then(() => {
        window.google!.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => {
            if (response?.credential) resolve(response.credential)
            else reject(new Error('Google sign-in returned no credential.'))
          },
          auto_select: false,
        })
        window.google!.accounts.id.prompt((notification) => {
          if (notification?.isNotDisplayed?.() || notification?.isSkippedMoment?.()) {
            reject(new Error('Google sign-in popup was dismissed.'))
          }
        })
      })
      .catch(reject)
  })
}
