import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import { ClerkAppProvider } from './components/ClerkAppProvider'
import './index.css'
import { initPwa } from './utils/pwa'
import { applyStoredThemeDocument } from './utils/themeDocument'

initPwa()
applyStoredThemeDocument()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <ClerkAppProvider>
        <App />
      </ClerkAppProvider>
    </AppErrorBoundary>
  </React.StrictMode>,
)
