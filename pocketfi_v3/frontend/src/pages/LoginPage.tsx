import React, { useState, useEffect } from 'react'
import { GlassCard } from '../components/GlassCard'
import { ShieldCheck, Lock, Mail, User, LogIn, UserPlus, KeyRound, CheckCircle2, AlertCircle } from 'lucide-react'
import { PocketFiLogo } from '../components/PocketFiLogo'
import { signupUser, verifyOTP, loginUser, forgotPassword, resetPassword, resendOtp, setAuthSession, savePendingOtp, readPendingOtp, clearPendingOtp } from '../services/api'
import { LoginSsoButtons, SsoDivider } from '../components/LoginSsoButtons'

type AuthMode = 'login' | 'signup' | 'otp' | 'forgot' | 'reset'
type OtpPurpose = 'signup' | 'reactivate' | 'reset'

interface LoginPageProps {
  onLoginSuccess: (profile?: any) => void
  initialError?: string
  initialInfo?: string
  initialMode?: AuthMode
  initialEmail?: string
  initialOtpPurpose?: OtpPurpose
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onLoginSuccess,
  initialError = '',
  initialInfo = '',
  initialMode = 'login',
  initialEmail = '',
  initialOtpPurpose = 'signup',
}) => {
  const pendingOtp = readPendingOtp()

  const [authMode, setAuthMode] = useState<AuthMode>(() => {
    if (pendingOtp) return 'otp'
    if (initialMode === 'otp') return 'otp'
    return initialMode
  })
  const [otpPurpose, setOtpPurpose] = useState<OtpPurpose>(() => {
    if (pendingOtp?.purpose) return pendingOtp.purpose
    return initialOtpPurpose
  })

  // Auth Form State
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState(() => pendingOtp?.email || initialEmail)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [acceptPrivacy, setAcceptPrivacy] = useState(false)
  const [acceptSharing, setAcceptSharing] = useState(false)
  const [otpCode, setOtpCode] = useState('')

  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState(initialError)
  const [infoMsg, setInfoMsg] = useState(() => pendingOtp?.message || initialInfo)
  const [resendCooldown, setResendCooldown] = useState(0)

  useEffect(() => {
    if (resendCooldown <= 0) return
    const timer = window.setInterval(() => {
      setResendCooldown((s) => (s <= 1 ? 0 : s - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [resendCooldown])

  const handleResendOtp = async () => {
    if (resendCooldown > 0 || loading) return
    setErrorMsg('')
    setLoading(true)
    try {
      const res = await resendOtp({ email, purpose: otpPurpose })
      setInfoMsg(res.message || 'Verification code resent.')
      setResendCooldown(Number(res.resend_cooldown_seconds) || 30)
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Could not resend code. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (initialError) {
      setErrorMsg(initialError)
    }
  }, [initialError])

  // Parent only drives OTP when returning from SSO suspension — never force back to login.
  useEffect(() => {
    if (initialMode === 'otp' && initialOtpPurpose === 'reactivate') {
      setAuthMode('otp')
      setOtpPurpose('reactivate')
      if (initialEmail) setEmail(initialEmail)
      if (initialInfo) setInfoMsg(initialInfo)
    }
  }, [initialMode, initialOtpPurpose, initialEmail, initialInfo])

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setLoading(true)

    try {
      const res = await loginUser({ email, password })
      if (res.status === 'suspended_otp_required') {
        const message =
          res.message ||
          `Account is suspended. Verification code sent to ${email} from support@pocketfi.in to reactivate!`
        savePendingOtp({ purpose: 'reactivate', email, message })
        setOtpPurpose('reactivate')
        setAuthMode('otp')
        setInfoMsg(message)
      } else if (res.profile?.user_id) {
        setAuthSession(res.profile.user_id, res.profile.email || email)
        onLoginSuccess(res.profile)
      }
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Invalid email address or password. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match! Please verify password and re-enter password.')
      return
    }
    if (!acceptPrivacy || !acceptSharing) {
      setErrorMsg('Accept the privacy policy and the data-sharing statement to create an account.')
      return
    }

    setLoading(true)
    try {
      const res = await signupUser({
        username,
        email,
        password,
        confirm_password: confirmPassword,
        accept_privacy_policy: acceptPrivacy,
        accept_data_sharing: acceptSharing,
      })
      setOtpPurpose('signup')
      setAuthMode('otp')
      const message = res.message || `Verification code sent to ${email} from support@pocketfi.in!`
      savePendingOtp({ purpose: 'signup', email, message })
      setInfoMsg(message)
      setResendCooldown(30)
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Signup failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleVerifyOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setLoading(true)

    try {
      if (otpPurpose === 'reset') {
        if (password !== confirmPassword) {
          setErrorMsg('Passwords do not match! Please verify and re-enter.')
          setLoading(false)
          return
        }
        const res = await resetPassword({
          email,
          otp_code: otpCode,
          password,
          confirm_password: confirmPassword,
        })
        if (res.profile?.user_id) {
          setAuthSession(res.profile.user_id, res.profile.email || email)
        }
        setInfoMsg('Password reset successful! Signing you in…')
        clearPendingOtp()
        setTimeout(() => onLoginSuccess(res.profile), 800)
        return
      }

      const res = await verifyOTP({
        email,
        otp_code: otpCode
      })
      if (res.profile?.user_id) {
        setAuthSession(res.profile.user_id, res.profile.email || email)
      }
      setInfoMsg(
        otpPurpose === 'reactivate'
          ? 'Account reactivated and verified successfully!'
          : 'Account verified successfully!'
      )
      clearPendingOtp()
      setTimeout(() => {
        onLoginSuccess(res.profile)
      }, 1000)
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Invalid OTP code! Please check your email.')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setLoading(true)
    try {
      const res = await forgotPassword({ email })
      setOtpPurpose('reset')
      setAuthMode('reset')
      setInfoMsg(res.message || `Password reset code sent to ${email}`)
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Could not send reset code. Check your email address.')
    } finally {
      setLoading(false)
    }
  }

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')

    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match! Please verify and re-enter.')
      return
    }

    setLoading(true)
    try {
      const res = await resetPassword({
        email,
        otp_code: otpCode,
        password,
        confirm_password: confirmPassword,
      })
      if (res.profile?.user_id) {
        setAuthSession(res.profile.user_id, res.profile.email || email)
      }
      setInfoMsg('Password reset successful! Signing you in…')
      clearPendingOtp()
      setTimeout(() => onLoginSuccess(res.profile), 800)
    } catch (err: any) {
      setErrorMsg(err.response?.data?.detail || 'Password reset failed. Check your OTP code.')
    } finally {
      setLoading(false)
    }
  }

  const goToLogin = () => {
    clearPendingOtp()
    setAuthMode('login')
    setErrorMsg('')
    setInfoMsg('')
    setOtpCode('')
    setPassword('')
    setConfirmPassword('')
  }

  return (
    <div className="min-h-screen min-h-[100dvh] bg-[var(--pf-page)] pf-text flex flex-col items-center justify-center p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] relative overflow-hidden font-sans">
      {/* Background Glow Orbs */}
      <div className="absolute top-1/4 left-1/3 w-96 h-96 bg-brand/8 rounded-full blur-[128px] pointer-events-none" />
      <div className="absolute bottom-1/4 right-1/3 w-96 h-96 bg-ai/10 rounded-full blur-[128px] pointer-events-none" />

      {/* Brand Header */}
      <div className="mb-8 z-10">
        <PocketFiLogo size="lg" tagline="Your money in one place" />
      </div>

      {/* Main Enterprise Login / Signup Card */}
      <GlassCard elevated className="w-full max-w-md p-8 z-10 border border-border-subtle shadow-2xl relative">
        <div className="text-center mb-6">
          <h2 className="text-xl font-extrabold pf-text mb-1">
            {authMode === 'otp'
              ? otpPurpose === 'reactivate'
                ? 'Account Reactivation (OTP)'
                : otpPurpose === 'reset'
                ? 'Verify Reset Code'
                : 'Verify Your Email (OTP)'
              : authMode === 'forgot'
              ? 'Forgot Password'
              : authMode === 'reset'
              ? 'Reset Password'
              : authMode === 'signup'
              ? 'Create Your Account'
              : 'Sign in to PocketFi'}
          </h2>
          <p className="text-xs pf-auth-subtitle">
            {authMode === 'otp'
              ? `Check ${email} for 6-digit code sent from support@pocketfi.in`
              : authMode === 'forgot'
              ? 'Enter your registered email to receive a password reset OTP'
              : authMode === 'reset'
              ? 'Enter OTP from email and choose a new password'
              : authMode === 'signup'
              ? 'Create a free account. You can upgrade to Pro when you need more.'
              : 'Use the email and password for your PocketFi account.'}
          </p>
        </div>

        {errorMsg && (
          <div className="pf-banner pf-banner-danger mb-4 flex items-center gap-2 font-mono text-xs">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {infoMsg && (
          <div className="pf-banner pf-banner-success mb-4 flex items-center gap-2 font-mono text-xs">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{infoMsg}</span>
          </div>
        )}

        {!['otp', 'forgot', 'reset'].includes(authMode) && (
          <>
            <LoginSsoButtons
              onLoginSuccess={onLoginSuccess}
              setErrorMsg={setErrorMsg}
              setInfoMsg={setInfoMsg}
              setLoading={setLoading}
              loading={loading}
            />
            <SsoDivider />
          </>
        )}

        {/* VIEW 1: OTP CODE VERIFICATION FORM */}
        {authMode === 'otp' ? (
          <form onSubmit={handleVerifyOtpSubmit} className="space-y-4 text-xs font-sans">
            {otpPurpose === 'reset' && (
              <>
                <div>
                  <label className="block pf-auth-label">New Password *</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pf-auth-field w-full pl-9 p-2.5 font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="block pf-auth-label">Re-enter Password *</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="pf-auth-field w-full pl-9 p-2.5 font-mono"
                    />
                  </div>
                </div>
              </>
            )}
            <div>
              <label className="block pf-auth-label">6-Digit Verification Code (OTP) *</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-brand absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  placeholder="e.g. 482910"
                  className="pf-auth-field w-full pl-9 p-3 font-mono font-extrabold text-base tracking-widest text-center border-brand/40"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || otpCode.length < 6}
              className="w-full py-3 rounded-xl bg-brand text-brand-foreground font-bold text-xs hover:brightness-110 transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{loading ? 'Verifying OTP...' : otpPurpose === 'reset' ? 'Reset Password & Sign In' : 'Verify OTP & Activate Account'}</span>
            </button>

            <button
              type="button"
              disabled={loading || resendCooldown > 0}
              onClick={handleResendOtp}
              className="w-full py-2.5 rounded-xl border border-border-subtle text-xs font-semibold pf-text-muted hover:pf-text disabled:opacity-50"
            >
              {resendCooldown > 0 ? `Resend code in ${resendCooldown}s` : 'Resend verification code'}
            </button>

            <button
              type="button"
              onClick={goToLogin}
              className="w-full text-center text-xs pf-text-muted hover:pf-text mt-2 cursor-pointer"
            >
              ← Back to Sign In
            </button>
          </form>
        ) : authMode === 'forgot' ? (
          <form onSubmit={handleForgotPasswordSubmit} className="space-y-4 text-xs font-sans">
            <div>
              <label className="block pf-auth-label">Registered Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="pf-auth-field w-full pl-9 p-2.5 font-mono"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-brand text-brand-foreground font-bold text-xs hover:brightness-110 transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              <span>{loading ? 'Sending OTP...' : 'Send Password Reset OTP'}</span>
            </button>
            <button type="button" onClick={goToLogin} className="w-full text-center text-xs pf-text-muted hover:pf-text mt-2 cursor-pointer">
              ← Back to Sign In
            </button>
          </form>
        ) : authMode === 'reset' ? (
          <form onSubmit={handleResetPasswordSubmit} className="space-y-4 text-xs font-sans">
            <div>
              <label className="block pf-auth-label">6-Digit Reset OTP *</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-brand absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  className="pf-auth-field w-full pl-9 p-3 font-mono font-extrabold text-base tracking-widest text-center border-brand/40"
                />
              </div>
            </div>
            <div>
              <label className="block pf-auth-label">New Password *</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="pf-auth-field w-full p-2.5 font-mono"
              />
            </div>
            <div>
              <label className="block pf-auth-label">Re-enter Password *</label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="pf-auth-field w-full p-2.5 font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-brand text-brand-foreground font-bold text-xs hover:brightness-110 transition-all shadow-lg cursor-pointer"
            >
              {loading ? 'Resetting...' : 'Reset Password & Sign In'}
            </button>
            <button type="button" onClick={goToLogin} className="w-full text-center text-xs pf-text-muted hover:pf-text mt-2 cursor-pointer">
              ← Back to Sign In
            </button>
          </form>
        ) : authMode === 'signup' ? (
          /* VIEW 2: SIGN UP FORM WITH RE-ENTER PASSWORD */
          <form onSubmit={handleSignupSubmit} className="space-y-3.5 text-xs font-sans">
            <div>
              <label className="block pf-auth-label">Username *</label>
              <div className="relative">
                <User className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. Aswath"
                  className="pf-auth-field w-full pl-9 p-2.5 placeholder:opacity-70 focus:outline-none focus:border-brand font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block pf-auth-label">Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aswath@pocketfi.in"
                  className="pf-auth-field w-full pl-9 p-2.5 placeholder:opacity-70 focus:outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block pf-auth-label">New Password *</label>
              <div className="relative">
                <Lock className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="pf-auth-field w-full pl-9 p-2.5 placeholder:opacity-70 focus:outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block pf-auth-label">Re-enter Password *</label>
              <div className="relative">
                <Lock className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="pf-auth-field w-full pl-9 p-2.5 placeholder:opacity-70 focus:outline-none font-mono"
                />
              </div>
            </div>

            <label className="flex items-start gap-2 text-[11px] pf-text-muted">
              <input
                type="checkbox"
                checked={acceptPrivacy}
                onChange={(e) => setAcceptPrivacy(e.target.checked)}
                className="mt-0.5 h-4 w-4"
                required
              />
              <span>I agree to PocketFi storing my profile and the ledger I enter, and to the retention periods shown in Settings after signup.</span>
            </label>
            <label className="flex items-start gap-2 text-[11px] pf-text-muted">
              <input
                type="checkbox"
                checked={acceptSharing}
                onChange={(e) => setAcceptSharing(e.target.checked)}
                className="mt-0.5 h-4 w-4"
                required
              />
              <span>I agree that payments go through Razorpay, email through the mail provider, and Arthur receives my ledger only while that control stays on in Settings.</span>
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-brand text-brand-foreground font-bold text-xs hover:brightness-110 transition-all shadow-lg flex items-center justify-center gap-2 mt-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{loading ? 'Sending OTP...' : 'Send OTP Verification Email'}</span>
            </button>
          </form>
        ) : (
          /* VIEW 3: ENTERPRISE SIGN IN FORM */
          <form onSubmit={handleSignInSubmit} className="space-y-4 text-xs font-sans">
            <div>
              <label className="block pf-auth-label">Username or Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                <input
                  type="text"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aswath@pocketfi.in"
                  className="pf-auth-field w-full pl-9 p-2.5 placeholder:opacity-70 focus:outline-none font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block pf-auth-label">Password *</label>
              <div className="relative">
                <Lock className="w-4 h-4 pf-text-muted absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="pf-auth-field w-full pl-9 p-2.5 placeholder:opacity-70 focus:outline-none font-mono"
                />
              </div>
              <div className="flex justify-end mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('forgot')
                    setErrorMsg('')
                    setInfoMsg('')
                  }}
                  className="text-[10px] text-brand hover:text-brand underline underline-offset-2 cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-brand text-brand-foreground font-bold text-xs hover:brightness-110 transition-all shadow-lg flex items-center justify-center gap-2 mt-2 cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{loading ? 'Authenticating...' : 'Sign In'}</span>
            </button>
          </form>
        )}

        <div className="flex items-center justify-center text-xs pf-text-muted border-t border-border-subtle pt-4 mt-6">
          {!['otp', 'forgot', 'reset'].includes(authMode) && (
          <button
            onClick={() => {
              if (authMode === 'signup') {
                goToLogin()
              } else {
                setAuthMode('signup')
                setErrorMsg('')
                setInfoMsg('')
              }
            }}
            className="hover:pf-text transition-colors underline underline-offset-4 cursor-pointer"
          >
            {authMode === 'signup' ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
          </button>
          )}
        </div>
      </GlassCard>

      <div className="mt-8 flex items-center gap-2 text-xs pf-text-muted z-10 font-mono">
        <ShieldCheck className="w-4 h-4 text-success" />
        <span>End-to-End Encrypted Session · Support: support@pocketfi.in</span>
      </div>
    </div>
  )
}
