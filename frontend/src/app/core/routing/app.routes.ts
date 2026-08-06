import {Routes} from '@angular/router';
import {adminGuard, authGuard, rootRedirectGuard} from '../guards/auth.guard';

export const routes: Routes = [
  {
    path: '',
    canActivate: [rootRedirectGuard],
    children: [],
  },
  {
    path: 'dashboard',
    canActivate: [authGuard],
    loadComponent: () => import('../../features/dashboard/overview').then(m => m.OverviewComponent),
  },
  {
    path: 'portfolio',
    canActivate: [authGuard],
    loadComponent: () => import('../../features/portfolio/portfolio').then(m => m.PortfolioComponent),
  },
  {
    path: 'finances',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../../features/finances/pages/finances-shell.page').then(m => m.FinancesShellPage),
  },
  {
    path: 'goals',
    canActivate: [authGuard],
    loadComponent: () => import('../../features/goals/goals').then(m => m.GoalsComponent),
  },
  {
    path: 'activity',
    canActivate: [authGuard],
    loadComponent: () =>
      import('../../features/notifications/pages/activity-center.page').then(m => m.ActivityCenterPage),
  },
  {
    path: 'arthur',
    canActivate: [authGuard],
    loadComponent: () => import('../../features/arthur/pages/workspace.page').then(m => m.ArthurWorkspacePage),
  },
  {
    path: 'settings',
    canActivate: [authGuard],
    loadComponent: () => import('../../features/settings/settings').then(m => m.SettingsComponent),
  },
  {
    path: 'feedback',
    canActivate: [authGuard],
    loadComponent: () => import('../../features/feedback/feedback').then(m => m.FeedbackComponent),
  },
  {
    path: 'admin',
    canActivate: [authGuard, adminGuard],
    loadComponent: () => import('../../features/admin-console/admin-console').then(m => m.AdminConsoleComponent),
  },
];
