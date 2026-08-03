import {Routes} from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'dashboard', loadComponent: () => import('./components/overview/overview').then(m => m.OverviewComponent) },
  { path: 'private_ledger', loadComponent: () => import('./components/private-ledger/private-ledger').then(m => m.PrivateLedgerComponent) },
  { path: 'ledger', loadComponent: () => import('./components/ledger-book/ledger-book').then(m => m.LedgerBookComponent) },
  { path: 'goals', loadComponent: () => import('./components/future-planner/future-planner').then(m => m.FuturePlannerComponent) },
  { path: 'settings', loadComponent: () => import('./components/settings/settings').then(m => m.SettingsComponent) },
  { path: 'feedback', loadComponent: () => import('./components/feedback/feedback').then(m => m.FeedbackComponent) },
  { path: 'admin', loadComponent: () => import('./components/admin-console/admin-console').then(m => m.AdminConsoleComponent) },
];

