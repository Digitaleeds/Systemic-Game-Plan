import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.tsx';
import './index.css';
import { installGlobalErrorCapture } from './utils/diagnosticsStore.ts';

if (typeof window !== 'undefined') {
  installGlobalErrorCapture();
  if ('serviceWorker' in navigator) {
    registerSW({ immediate: true });
  }
}

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
