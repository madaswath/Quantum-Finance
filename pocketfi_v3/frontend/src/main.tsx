import React from 'react'
import ReactDOM from 'react-dom/client'
import { ClerkProvider } from '@clerk/clerk-react'
import App from './App'
import { AppErrorBoundary } from './components/AppErrorBoundary'
import './index.css'
import { APP_PATHS } from './routing/paths'
import { initPwa } from './utils/pwa'

initPwa()

const DEFAULT_CLERK_KEY = 'pk_test_cGxlYXNpbmctb2N0b3B1cy03MS5jbGVyay5hY2NvdW50cy5kZXYk'
const clerkPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || DEFAULT_CLERK_KEY

/** Relative Clerk paths work on any origin (localhost, pocketfi.in, www). */
const clerkPathUrls = {
  signInUrl: APP_PATHS.login,
  signUpUrl: APP_PATHS.signup,
  afterSignInUrl: APP_PATHS.overview,
  afterSignUpUrl: APP_PATHS.overview,
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <ClerkProvider
        publishableKey={clerkPublishableKey || ''}
        {...clerkPathUrls}
      >
        <App />
      </ClerkProvider>
    </AppErrorBoundary>
  </React.StrictMode>,
)
