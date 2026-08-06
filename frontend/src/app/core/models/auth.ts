export interface AuthUser {
  id: string;
  email: string;
}

export type AuthMode = 'login' | 'register' | 'otp_verify';

export interface LoginResponse {
  access_token: string;
  user: AuthUser;
}

export interface AuthErrorResponse {
  error?: string;
  detail?: string;
}
