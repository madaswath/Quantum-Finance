import {Routes} from '@angular/router';
import {adminGuard, authGuard, onboardingGuard, onboardedGuard, rootRedirectGuard} from '../guards/auth.guard';

const workspaceGuards = [authGuard, onboardedGuard];

export const routes: Routes = [
  {
    path: '',
    canActivate: [rootRedirectGuard],
    children: [],
  },
  {
    path: 'onboarding',
    canActivate: [authGuard, onboardingGuard],
    loadComponent: () =>
      import('../../features/onboarding/pages/onboarding.page').then(m => m.OnboardingPage),
  },
  {
    path: 'dashboard',
    canActivate: workspaceGuards,
    loadComponent: () => import('../../features/dashboard/overview').then(m => m.OverviewComponent),
  },
  {
    path: 'portfolio',
    canActivate: workspaceGuards,
    loadComponent: () =>
      import('../../features/portfolio/pages/portfolio.page').then(m => m.PortfolioPage),
  },
  {
    path: 'finances',
    canActivate: workspaceGuards,
    loadComponent: () =>
      import('../../features/finances/pages/finances-shell.page').then(m => m.FinancesShellPage),
  },
  {
    path: 'goals',
    canActivate: workspaceGuards,
    loadComponent: () => import('../../features/goals/pages/goals.page').then(m => m.GoalsPage),
  },
  {
    path: 'activity',
    canActivate: workspaceGuards,
    loadComponent: () =>
      import('../../features/notifications/pages/activity-center.page').then(m => m.ActivityCenterPage),
  },
  {
    path: 'arthur',
    canActivate: workspaceGuards,
    loadComponent: () => import('../../features/arthur/pages/workspace.page').then(m => m.ArthurWorkspacePage),
  },
  {
    path: 'settings',
    canActivate: workspaceGuards,
    loadComponent: () => import('../../features/settings/settings').then(m => m.SettingsComponent),
  },
  {
    path: 'feedback',
    canActivate: workspaceGuards,
    loadComponent: () => import('../../features/feedback/feedback').then(m => m.FeedbackComponent),
  },
  {
    path: 'admin',
    canActivate: [authGuard, adminGuard, onboardedGuard],
    loadComponent: () => import('../../features/admin-console/admin-console').then(m => m.AdminConsoleComponent),
  },
];
