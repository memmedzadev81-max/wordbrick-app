import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import {Capacitor} from '@capacitor/core';
import {installNativeSpeech} from './utils/nativeSpeech';
import App from './App.tsx';
import './index.css';

// Telefon proqramında (APK) saytın serveri telefonda yoxdur.
// Ona görə "/api/..." sorğularını internetdəki Netlify saytına yönləndiririk.
// Ünvan qurma zamanı VITE_API_BASE dəyişənindən gəlir (məs. https://wordbrick.netlify.app).
const API_BASE = (import.meta.env.VITE_API_BASE || '').replace(/\/+$/, '');

if (Capacitor.isNativePlatform()) {
  // Sözlərin səsləndirilməsi Android-in öz səs xidməti ilə işləsin
  installNativeSpeech();

  const originalFetch = window.fetch.bind(window);
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    if (typeof input === 'string' && input.startsWith('/api/')) {
      return originalFetch(API_BASE + input, init);
    }
    return originalFetch(input, init);
  };
} else {
  // Service worker yalnız brauzerdə lazımdır (oflayn rejim və "Ana ekrana əlavə et")
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(<App />);
