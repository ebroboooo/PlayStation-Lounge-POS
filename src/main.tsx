import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { TranslationProvider } from './context/TranslationContext.tsx'
import { RoleProvider } from './context/RoleContext.tsx'
import { isDemoHost } from './utils/demo'
import { seedDemoData } from './services/DemoSeed'

const renderApp = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RoleProvider>
      <TranslationProvider>
        <App />
      </TranslationProvider>
    </RoleProvider>
  </StrictMode>,
)

if (isDemoHost()) {
  seedDemoData().catch((e) => console.error('Demo seed failed', e)).finally(renderApp)
} else {
  renderApp()
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js')
      .then((reg) => console.log('Service Worker registered: ', reg))
      .catch((err) => console.error('Service Worker registration failed: ', err));
  });
}


// Permission refusals thrown by POS actions are shown to the user instead of failing silently.
window.addEventListener('unhandledrejection', (e) => {
  if (e.reason instanceof Error && e.reason.message === 'PERMISSION_DENIED') {
    e.preventDefault();
    alert('Permission Denied: Admin access required / تم رفض الإذن: مطلوب صلاحيات مدير النظام');
  }
});
