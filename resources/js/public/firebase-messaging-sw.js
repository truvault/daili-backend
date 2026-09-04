/* globals importScripts, firebase */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', () => self.clients.claim());

// Firebase is initialized lazily once the client posts its config.
let initialized = false;

function init(config) {
  if (initialized || !config || !config.messagingSenderId) return;
  try {
    firebase.initializeApp(config);
    const messaging = firebase.messaging();
    messaging.onBackgroundMessage((payload) => {
      const { title, body } = (payload && payload.notification) || {};
      if (Notification) {
        self.registration.showNotification(title || 'DAILI', {
          body: body || (payload && payload.data && payload.data.message) || '',
          icon: '/favicon.svg',
          badge: '/favicon.svg',
        });
      }
    });
    initialized = true;
  } catch (e) {
    console.error('FCM SW init failed', e);
  }
}

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'FIREBASE_CONFIG') {
    init(event.data.config);
  }
});

// If already provided before the handler attached (unlikely), use stored config.
if (self.FIREBASE_CONFIG) {
  init(self.FIREBASE_CONFIG);
}
