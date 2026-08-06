import {Injectable, inject} from '@angular/core';
import {ApiClient} from './api-client';
import {UserProfilePayload, UserProfileResponse} from '../models/portfolio';

@Injectable({providedIn: 'root'})
export class WalletApi {
  private readonly api = inject(ApiClient);

  getProfile(): Promise<UserProfileResponse> {
    return this.api.get<UserProfileResponse>('/api/user-profile');
  }

  saveProfile(payload: UserProfilePayload & Record<string, unknown>): Promise<UserProfileResponse> {
    return this.api.put<UserProfileResponse>('/api/user-profile', payload);
  }
}
