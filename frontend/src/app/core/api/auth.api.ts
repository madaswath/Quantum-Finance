import {Injectable, inject} from '@angular/core';
import {ApiClient} from './api-client';
import {AuthErrorResponse, LoginResponse} from '../models/auth';

@Injectable({providedIn: 'root'})
export class AuthApi {
  private readonly api = inject(ApiClient);

  login(email: string, password: string): Promise<LoginResponse> {
    return this.api.post<LoginResponse>('/api/auth/login', {email, password}, {skipAuth: true});
  }

  register(email: string, password: string): Promise<void> {
    return this.api.post<void>('/api/auth/register', {email, password}, {skipAuth: true});
  }

  verifyOtp(email: string, otp: string): Promise<LoginResponse> {
    return this.api.post<LoginResponse>('/api/auth/verify-otp', {email, otp}, {skipAuth: true});
  }

  googleSignIn(idToken: string): Promise<LoginResponse> {
    return this.api.post<LoginResponse>('/api/auth/google', {id_token: idToken}, {skipAuth: true});
  }
}

export type {AuthErrorResponse};
