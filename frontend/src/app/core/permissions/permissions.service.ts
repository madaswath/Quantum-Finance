import { Injectable, inject } from '@angular/core';
import { WealthService } from '../../services/wealth.service';
import { AuthService } from '../../services/auth.service';

@Injectable({
  providedIn: 'root'
})
export class PermissionsService {
  private wealthService = inject(WealthService);
  private authService = inject(AuthService);

  canAccessProFeatures(): boolean {
    const tier = this.wealthService.subscriptionTier();
    return tier === 'Pro' || tier === 'Plus';
  }

  canAccessAdminConsole(): boolean {
    const user = this.authService.user();
    return user?.email === 'madaswath@gmail.com';
  }

  canAddAccount(): boolean {
    if (this.canAccessProFeatures()) return true;
    return this.wealthService.accounts().length < 15;
  }
}
