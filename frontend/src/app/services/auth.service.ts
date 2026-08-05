import {Injectable, signal, computed} from '@angular/core';
import {Capacitor} from '@capacitor/core';
import {GoogleAuth} from '@codetrix-studio/capacitor-google-auth';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  isNative = Capacitor.isNativePlatform();
  
  user = signal<{ id: string; email: string } | null>(null);
  token = signal<string | null>(null);
  
  isLoadingAuth = signal<boolean>(false);
  authError = signal<string>('');
  authMode = signal<'login' | 'register' | 'otp_verify'>('login');

  emailInput = signal<string>('');
  passwordInput = signal<string>('');
  reenterPasswordInput = signal<string>('');
  otpInput = signal<string>('');

  getApiUrl(path: string): string {
    // Native app: allow local dev override via capacitor.config server or localStorage
    if (this.isNative) {
      if (typeof localStorage !== 'undefined') {
        const devApi = localStorage.getItem('POCKETFI_DEV_API');
        if (devApi) return `${devApi.replace(/\/$/, '')}${path}`;
      }
      return `https://api.pocketfi.in${path}`;
    }
    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      if (host !== 'pocketfi.in' && host !== 'api.pocketfi.in' && !host.endsWith('.pocketfi.in')) {
        // Same host as frontend — works for LAN IP on phone browser (e.g. http://192.168.1.5:3000)
        return `http://${host}:8000${path}`;
      }
    }
    return path;
  }

  logout() {
    this.user.set(null);
    this.token.set(null);
    this.emailInput.set('');
    this.passwordInput.set('');
    this.reenterPasswordInput.set('');
    this.otpInput.set('');
    this.authError.set('');
    this.authMode.set('login');
    if (typeof window !== 'undefined') {
      localStorage.removeItem('access_token');
      localStorage.removeItem('user_email');
    }
  }

  async handleLogin() {
    if (!this.emailInput() || !this.passwordInput()) {
      this.authError.set('Please fill out all credentials.');
      return;
    }
    this.isLoadingAuth.set(true);
    this.authError.set('');
    try {
      const res = await fetch(this.getApiUrl('/api/auth/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: this.emailInput(),
          password: this.passwordInput()
        })
      });
      const data = await res.json() as any;
      if (res.ok) {
        this.user.set({ id: data.user.id, email: data.user.email });
        this.token.set(data.access_token);
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', data.access_token);
          localStorage.setItem('user_email', data.user.email);
        }
      } else {
        this.authError.set(data.error || 'Authentication failed');
      }
    } catch (e: unknown) {
      const err = e as Error;
      this.authError.set(err.message || 'Server connection error');
    } finally {
      this.isLoadingAuth.set(false);
    }
  }

  async handleRegister() {
    if (!this.emailInput() || !this.passwordInput() || !this.reenterPasswordInput()) {
      this.authError.set('Please fill out all credentials.');
      return;
    }
    if (this.passwordInput() !== this.reenterPasswordInput()) {
      this.authError.set('Passwords do not match.');
      return;
    }
    this.isLoadingAuth.set(true);
    this.authError.set('');
    try {
      const res = await fetch(this.getApiUrl('/api/auth/register'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: this.emailInput(),
          password: this.passwordInput()
        })
      });
      const data = await res.json() as any;
      if (res.ok) {
        this.authMode.set('otp_verify');
        this.authError.set('');
      } else {
        this.authError.set(data.detail || data.error || 'Registration failed');
      }
    } catch (e: unknown) {
      const err = e as Error;
      this.authError.set(err.message || 'Server connection error');
    } finally {
      this.isLoadingAuth.set(false);
    }
  }

  async handleVerifyOTP() {
    if (!this.otpInput().trim()) {
      this.authError.set('Please enter the OTP code.');
      return;
    }
    this.isLoadingAuth.set(true);
    this.authError.set('');
    try {
      const res = await fetch(this.getApiUrl('/api/auth/verify-otp'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: this.emailInput(),
          otp: this.otpInput().trim()
        })
      });
      const data = await res.json() as any;
      if (res.ok) {
        this.user.set({ id: data.user.id, email: data.user.email });
        this.token.set(data.access_token);
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', data.access_token);
          localStorage.setItem('user_email', data.user.email);
        }
      } else {
        this.authError.set(data.error || 'OTP verification failed');
      }
    } catch (e: unknown) {
      const err = e as Error;
      this.authError.set(err.message || 'Server connection error');
    } finally {
      this.isLoadingAuth.set(false);
    }
  }

  async triggerGoogleLogin() {
    if (this.isNative) {
      try {
        const googleUser = await GoogleAuth.signIn();
        if (googleUser && googleUser.authentication && googleUser.authentication.idToken) {
          await this.handleGoogleCredential({ credential: googleUser.authentication.idToken });
        } else {
          this.authError.set('Google authentication returned invalid user data.');
        }
      } catch (error: any) {
        console.error('Google Native Sign-In Error:', error);
        this.authError.set('Google Sign-In failed or was cancelled.');
      }
    } else {
      if (typeof window !== 'undefined') {
        if (typeof (window as any).google !== 'undefined') {
          (window as any).google.accounts.id.prompt();
        } else {
          alert('Google authentication library is still loading. Please try again in a moment.');
        }
      }
    }
  }

  async handleGoogleCredential(response: any) {
    this.isLoadingAuth.set(true);
    this.authError.set('');
    const idToken = response.credential;
    try {
      const res = await fetch(this.getApiUrl('/api/auth/google'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id_token: idToken })
      });
      const data = await res.json() as any;
      if (res.ok) {
        this.user.set({ id: data.user.id, email: data.user.email });
        this.token.set(data.access_token);
        if (typeof window !== 'undefined') {
          localStorage.setItem('access_token', data.access_token);
          localStorage.setItem('user_email', data.user.email);
        }
      } else {
        this.authError.set(data.detail || 'Social sign-in failed');
      }
    } catch (err) {
      console.error(err);
      this.authError.set('Network error during social sign-in.');
    } finally {
      this.isLoadingAuth.set(false);
    }
  }

  tryAutoLogin() {
    if (typeof window !== 'undefined') {
      const tokenVal = localStorage.getItem('access_token');
      const emailVal = localStorage.getItem('user_email');
      if (tokenVal && emailVal) {
        this.user.set({ id: '', email: emailVal });
        this.token.set(tokenVal);
        return true;
      }
    }
    return false;
  }
}
