import { initApp } from './ui/app.js';

initApp();

// Offline support: cache the app shell and every file the app fetches.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      /* The app still works online without the service worker. */
    });
  });
}
