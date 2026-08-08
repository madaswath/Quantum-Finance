import {Component, OnInit, inject, signal, NgZone, effect} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {RouterModule, Router} from '@angular/router';
import {AuthService} from './services/auth.service';
import {WealthService} from './services/wealth.service';
import {LedgerService} from './services/ledger.service';
import {ImportService} from './services/import.service';
import {AIService} from './services/ai.service';
import {ArthurExperienceService} from './services/arthur-experience.service';
import {FeedbackApi} from './core/api/feedback.api';
import {ExperienceService} from './services/experience.service';
import {NotificationService} from './services/notification.service';
import {WorkspaceRegistryService} from './workspaces';
import {ArthurShellComponent} from './experience/arthur/arthur-shell';
import {ActivityDrawerComponent} from './experience/activity/activity-drawer';
import {ActivityDrawerService} from './services/activity-drawer.service';

export type {
  Account,
  AccountCategory,
  Transaction,
  Milestone,
  Recommendation,
  MilestoneViability,
  ProjectionYear,
} from './core/models';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, RouterModule, ArthurShellComponent, ActivityDrawerComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  authService = inject(AuthService);
  wealthService = inject(WealthService);
  ledgerService = inject(LedgerService);
  importService = inject(ImportService);
  aiService = inject(AIService);
  arthurExperience = inject(ArthurExperienceService);
  activityDrawer = inject(ActivityDrawerService);
  notificationService = inject(NotificationService);
  private feedbackApi = inject(FeedbackApi);
  private experienceService = inject(ExperienceService);
  workspaceRegistry = inject(WorkspaceRegistryService);

  primaryNavWorkspaces() {
    const isAdmin = this.authService.user()?.email === 'madaswath@gmail.com';
    return this.workspaceRegistry.primaryNav(isAdmin);
  }

  mobileNavWorkspaces() {
    return this.workspaceRegistry.mobileNav();
  }
  getUserInitials(): string {
    const name = this.wealthService.profileName() || this.authService.user()?.email || 'U';
    const parts = name.split(/[@\s]/);
    if (parts.length > 1) {
      return (parts[0][0] + (parts[1][0] || '')).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  router = inject(Router);

  isQuickActionsOpen = signal<boolean>(false);
  showMobileProfileSheet = signal<boolean>(false);

  triggerQuickAction(action: string) {
    this.isQuickActionsOpen.set(false);
    this.router.navigate(['/finances'], { queryParams: { quick_action: action } });
  }

  openArthurChat(): void {
    this.arthurExperience.openChat();
  }

  openActivityDrawer(): void {
    void this.activityDrawer.open('header');
  }

  // Feedback Modal states
  showFeedbackModal = signal<boolean>(false);
  feedbackSubject = '';
  feedbackCategory = 'General Inquiry';
  feedbackMessage = '';
  isSubmittingFeedback = signal<boolean>(false);
  feedbackError = '';

  async onSubmitFeedback() {
    if (!this.feedbackSubject.trim() || !this.feedbackMessage.trim()) {
      this.feedbackError = 'Please fill out all fields.';
      return;
    }
    this.isSubmittingFeedback.set(true);
    this.feedbackError = '';
    try {
      await this.feedbackApi.submit(this.feedbackSubject, this.feedbackCategory, this.feedbackMessage);
      alert('Feedback ticket raised successfully! Our support desk has been notified.');
      this.showFeedbackModal.set(false);
      this.feedbackSubject = '';
      this.feedbackMessage = '';
      this.feedbackCategory = 'General Inquiry';
    } catch (e) {
      this.feedbackError = (e as Error).message || 'Network error.';
    } finally {
      this.isSubmittingFeedback.set(false);
    }
  }

  // Shell Layout parameters
  currentTheme = signal<'dark' | 'light'>('dark');
  layoutDensity = signal<'cozy' | 'compact'>('cozy');
  isMobileSidebarOpen = signal<boolean>(false);
  showProfileDropdown = signal<boolean>(false);

  isOnboardingRoute(): boolean {
    return this.router.url.startsWith('/onboarding');
  }

  zone = inject(NgZone);

  ngOnInit() {
    const success = this.authService.tryAutoLogin();
    if (success) {
      this.loadAllData();
    }
    if (!this.authService.isNative && typeof window !== 'undefined') {
      const interval = setInterval(() => {
        const btnContainer = document.getElementById('google-login-btn');
        if (btnContainer && (window as any).google) {
          clearInterval(interval);
          this.renderWebGoogleButton();
        }
      }, 500);
    }
  }

  renderWebGoogleButton() {
    if (typeof (window as any).google !== 'undefined') {
      (window as any).google.accounts.id.initialize({
        client_id: '421248192779-gq6553grpvj7tn6qkgc3eb1pl9qipqu9.apps.googleusercontent.com',
        callback: (response: any) => {
          this.zone.run(() => {
            this.authService.handleGoogleCredential(response).then(() => {
              if (this.authService.token()) {
                this.loadAllData();
              }
            });
          });
        }
      });

      const btnContainer = document.getElementById('google-login-btn');
      if (btnContainer) {
        (window as any).google.accounts.id.renderButton(
          btnContainer,
          { theme: 'outline', size: 'large', width: 280 }
        );
      }
    }
  }

  async loadAllData() {
    await this.ledgerService.loadTransactions();
    await this.wealthService.loadUserProfile();

    if (this.wealthService.profileLoaded() && !this.wealthService.profileOnboarded()) {
      void this.router.navigate(['/onboarding']);
    }
  }

  toggleMobileSidebar() {
    this.isMobileSidebarOpen.update(v => !v);
  }

  toggleTheme() {
    this.currentTheme.update(t => t === 'dark' ? 'light' : 'dark');
  }

  toggleDensity() {
    this.layoutDensity.update(d => d === 'cozy' ? 'compact' : 'cozy');
  }

  async triggerGoogleLogin() {
    await this.authService.triggerGoogleLogin();
    if (this.authService.token()) {
      await this.loadAllData();
    }
  }

  async handleLogin() {
    await this.authService.handleLogin();
    if (this.authService.token()) {
      await this.loadAllData();
    }
  }

  async handleRegister() {
    await this.authService.handleRegister();
  }

  async handleVerifyOTP() {
    await this.authService.handleVerifyOTP();
    if (this.authService.token()) {
      await this.loadAllData();
    }
  }
}
