import { initializeApp, getApps, getApp, type FirebaseApp } from 'firebase/app'
import { getMessaging, getToken, onMessage, isSupported, type Messaging } from 'firebase/messaging'
import { profileApi } from './services/api'

const CONFIG = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY

export function isFirebaseConfigured(): boolean {
  return Boolean(CONFIG.apiKey && CONFIG.projectId && CONFIG.messagingSenderId && CONFIG.appId)
}

let app: FirebaseApp | null = null
let messaging: Messaging | null = null

async function getMessagingSafe(): Promise<Messaging | null> {
  if (!isFirebaseConfigured()) return null
  try {
    if (!(await isSupported())) return null
    app = getApps().length ? getApp() : initializeApp(CONFIG)
    messaging = getMessaging(app)
    return messaging
  } catch {
    return null
  }
}

/**
 * Request permission and register an FCM token, saving it to the user profile.
 * Safe no-op when Firebase is not configured or unsupported (e.g. desktop).
 */
export async function requestNotificationPermission(): Promise<boolean> {
  const m = await getMessagingSafe()
  if (!m || !VAPID_KEY) return false
  try {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return false
    const token = await getToken(m, { vapidKey: VAPID_KEY })
    if (!token) return false
    await profileApi.update({ fcm_token: token })
    return true
  } catch {
    return false
  }
}

/**
 * Subscribe to foreground messages (when the app is open). Returns the registered
 * FCM token, or null if unavailable.
 */
export async function initMessaging(onMessageHandler: (payload: any) => void): Promise<string | null> {
  const m = await getMessagingSafe()
  if (!m) return null
  onMessage(m, onMessageHandler)
  try {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') return null
    const token = await getToken(m, { vapidKey: VAPID_KEY })
    return token || null
  } catch {
    return null
  }
}
