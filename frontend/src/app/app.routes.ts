import {Routes} from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'dashboard', loadComponent: () => import('./components/overview/overview').then(m => m.OverviewComponent) },
  { path: 'portfolio', loadComponent: () => import('./components/portfolio/portfolio').then(m => m.PortfolioComponent) },
  { path: 'finances', loadComponent: () => import('./components/finances/finances').then(m => m.FinancesComponent) },
  { path: 'goals', loadComponent: () => import('./components/goals/goals').then(m => m.GoalsComponent) },
  { path: 'arthur', loadComponent: () => import('./components/arthur/arthur').then(m => m.ArthurComponent) },
  { path: 'settings', loadComponent: () => import('./components/settings/settings').then(m => m.SettingsComponent) },
  { path: 'feedback', loadComponent: () => import('./components/feedback/feedback').then(m => m.FeedbackComponent) },
  { path: 'admin', loadComponent: () => import('./components/admin-console/admin-console').then(m => m.AdminConsoleComponent) },
  { path: 'review', loadComponent: () => import('./components/monthly-review/monthly-review').then(m => m.MonthlyReviewComponent) },
];

