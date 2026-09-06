import React from 'react'
import { ClerkLoaded, ClerkLoading } from '@clerk/clerk-react'
import { LoginSsoSection } from './LoginSsoSection'

interface LoginSsoButtonsProps {
  onLoginSuccess: (profile?: any) => void
  setErrorMsg: (msg: string) => void
  setInfoMsg: (msg: string) => void
  setLoading: (loading: boolean) => void
  loading: boolean
}

const SsoButtonsSkeleton: React.FC<{ loading: boolean }> = ({ loading }) => (
  <div className="space-y-2.5 mb-5">
    <button
      type="button"
      disabled
      className="w-full py-2.5 px-4 rounded-xl bg-surface-muted0 text-slate-500 font-bold text-xs flex items-center justify-center gap-3 border border-slate-200 cursor-not-allowed opacity-60"
    >
      <span>{loading ? 'Loading sign-in…' : 'Continue with Google'}</span>
    </button>
    <button
      type="button"
      disabled
      className="w-full py-2.5 px-4 rounded-xl bg-black/50 pf-text/50 font-bold text-xs flex items-center justify-center gap-3 border border-border-subtle cursor-not-allowed opacity-60"
    >
      <span>Continue with Apple</span>
    </button>
  </div>
)

export const LoginSsoButtons: React.FC<LoginSsoButtonsProps> = (props) => (
  <>
    <ClerkLoading>
      <SsoButtonsSkeleton loading={props.loading} />
    </ClerkLoading>
    <ClerkLoaded>
      <LoginSsoSection {...props} />
    </ClerkLoaded>
  </>
)

export const SsoDivider: React.FC = () => (
  <div className="flex items-center gap-3 mb-5">
    <div className="pf-auth-divider-line flex-1 h-px" />
    <span className="pf-auth-divider-text text-[10px] font-mono uppercase tracking-wide">Or login with credentials</span>
    <div className="pf-auth-divider-line flex-1 h-px" />
  </div>
)
