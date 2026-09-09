import React from 'react'
import ReactDOM from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import App from './App'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import './index.css'
import { getAppHomeUrl, getAppLoginUrl, getAppSignupUrl } from './services/clerkSso'
import { initPwa } from './utils/pwa'

initPwa()

const DEFAULT_CLERK_KEY = 'pk_test_cGxlYXNpbmctb2N0b3B1cy03MS5jbGVyay5hY2NvdW50cy5kZXYk'
const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || DEFAULT_CLERK_KEY

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <ClerkProvider
        publishableKey={clerkPublishableKey || ''}
        signInUrl={getAppLoginUrl()}
        signUpUrl={getAppSignupUrl()}
        afterSignInUrl={getAppHomeUrl()}
        afterSignUpUrl={getAppHomeUrl()}
      >
        <App />
      </ClerkProvider>
    </AppErrorBoundary>
  </React.StrictMode>,
)
