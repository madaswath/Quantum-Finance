import {Injectable, signal, computed} from '@angular/core';
import {Capacitor} from '@capacitor/core';
import {AuthMode, AuthUser} from '../core/models/auth';

const TOKEN_KEY = 'access_token';
const EMAIL_KEY = 'user_email';

@Injectable({providedIn: 'root'})
export class AuthStore {
  readonly isNative = Capacitor.isNativePlatform();

  readonly user = signal<AuthUser | null>(null);
  readonly token = signal<string | null>(null);
  readonly isLoadingAuth = signal(false);
  readonly authError = signal('');
  readonly authMode = signal<AuthMode>('login');

  readonly emailInput = signal('');
  readonly passwordInput = signal('');
  readonly reenterPasswordInput = signal('');
  readonly otpInput = signal('');

  readonly isAuthenticated = computed(() => !!this.token() && !!this.user());

  setSession(user: AuthUser, token: string): void {
    this.user.set(user);
    this.token.set(token);
    if (typeof window !== 'undefined') {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(EMAIL_KEY, user.email);
    }
  }

  clearSession(): void {
    this.user.set(null);
    this.token.set(null);
    this.emailInput.set('');
    this.passwordInput.set('');
    this.reenterPasswordInput.set('');
    this.otpInput.set('');
    this.authError.set('');
    this.authMode.set('login');
    if (typeof window !== 'undefined') {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(EMAIL_KEY);
    }
  }

  restoreSession(): boolean {
    if (typeof window === 'undefined') {
      return false;
    }
    const tokenVal = localStorage.getItem(TOKEN_KEY);
    const emailVal = localStorage.getItem(EMAIL_KEY);
    if (tokenVal && emailVal) {
      this.user.set({id: '', email: emailVal});
      this.token.set(tokenVal);
      return true;
    }
    return false;
  }

  resetFormInputs(): void {
    this.emailInput.set('');
    this.passwordInput.set('');
    this.reenterPasswordInput.set('');
    this.otpInput.set('');
  }
}
