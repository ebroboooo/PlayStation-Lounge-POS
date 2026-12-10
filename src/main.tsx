import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { TranslationProvider } from './context/TranslationContext.tsx'
import { RoleProvider } from './context/RoleContext.tsx'
import { isDemoBuild } from './utils/demo'
import { seedDemoData } from './services/DemoSeed'
import { ErrorBoundary } from './components/ErrorBoundary'
import { GlobalErrorHost } from './components/ErrorScreen'
import { initErrorTracking, reportError } from './utils/errorReport'

initErrorTracking()

// Nothing fails silently: window errors and rejected promises open the copy-error screen.
window.addEventListener('error', (e) => {
  if (typeof e.message === 'string' && e.message.includes('ResizeObserver')) return
  reportError(e.error ?? e.message, 'unexpected error')
})

window.addEventListener('unhandledrejection', (e) => {
  // Permission refusals thrown by POS actions are shown to the user instead of the crash screen.
  if (e.reason instanceof Error && e.reason.message === 'PERMISSION_DENIED') {
    e.preventDefault()
    alert('Permission Denied: Admin access required / تم رفض الإذن: مطلوب صلاحيات مدير النظام')
    return
  }
  reportError(e.reason, 'unhandled promise rejection')
})

const renderApp = () => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary scope="app">
      <RoleProvider>
        <TranslationProvider>
          <App />
        </TranslationProvider>
      </RoleProvider>
      <GlobalErrorHost />
    </ErrorBoundary>
  </StrictMode>,
)

if (isDemoBuild()) {
  seedDemoData().catch((e) => reportError(e, 'demo setup')).finally(renderApp)
} else {
  renderApp()
}

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}service-worker.js`)
      .then((reg) => console.log('Service Worker registered: ', reg))
      .catch((err) => console.error('Service Worker registration failed: ', err));
  });
}
