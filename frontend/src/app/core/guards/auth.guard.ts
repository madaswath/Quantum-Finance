import {inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {AuthStore} from '../../store/auth.store';
import {WealthService} from '../../services/wealth.service';
import {OnboardingService} from '../../services/onboarding.service';

export const authGuard: CanActivateFn = () => {
  const store = inject(AuthStore);
  const router = inject(Router);
  if (store.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/']);
};

export const adminGuard: CanActivateFn = () => {
  const store = inject(AuthStore);
  const router = inject(Router);
  if (store.user()?.email === 'madaswath@gmail.com') {
    return true;
  }
  return router.createUrlTree(['/dashboard']);
};

export const rootRedirectGuard: CanActivateFn = () => {
  const store = inject(AuthStore);
  const router = inject(Router);
  const wealth = inject(WealthService);
  if (store.isAuthenticated()) {
    if (wealth.profileLoaded() && !wealth.profileOnboarded()) {
      return router.createUrlTree(['/onboarding']);
    }
    return router.createUrlTree(['/dashboard']);
  }
  return true;
};

/** Only accessible while onboarding is incomplete */
export const onboardingGuard: CanActivateFn = () => {
  const onboarding = inject(OnboardingService);
  const router = inject(Router);
  if (onboarding.needsOnboarding()) {
    return true;
  }
  return router.createUrlTree(['/dashboard']);
};

/** Blocks workspace routes until onboarding is complete */
export const onboardedGuard: CanActivateFn = () => {
  const wealth = inject(WealthService);
  const router = inject(Router);
  if (!wealth.profileLoaded()) return true;
  if (wealth.profileOnboarded()) return true;
  return router.createUrlTree(['/onboarding']);
};
