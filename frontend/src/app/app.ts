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

export type AccountCategory = 'Savings' | 'Cash' | 'Card' | 'Investments' | 'Liabilities';

export interface Account {
  id: string;
  name: string;
  category: AccountCategory;
  type: string;
  startingBalance: number;
  // Dynamic Calculation Fields
  startDate?: string;
  purchasePrice?: number;
  units?: number;
  interestRate?: number;
  currentPrice?: number;
  investmentType?: string;
  tenureMonths?: number;
}

export interface Transaction {
  id: string;
  userId: string;
  period: string;
  accountSource: string;
  category: string;
  subcategory: string;
  note: string;
  amount: number;
  flowDirection: 'Income' | 'Exp.' | 'Transfer';
  transferTo?: 'Cash' | 'HDFC Card' | 'ICICI';
  receiptImage?: string;
  createdAt: string;
  transactionType?: 'Income' | 'Bills' | 'Expenses' | 'Savings' | 'Investments' | 'Debt Payoff';
}

export interface Milestone {
  target: string;
  amount: number;
  timeline: string;
  priority: number;
  years_left: number;
  amount_required_today: number;
  amount_available_today: number;
  inflation: number;
  step_up: number;
  sip_required: number;
}

export interface Recommendation {
  title: string;
  impact: 'High' | 'Medium' | 'Low';
  financialBenefits: string;
  actionPlan: string;
}

export interface MilestoneViability {
  target: string;
  isViable: boolean;
  inflationAdjustedCost: number;
  shortfall: number;
  advice: string;
}

export interface ProjectionYear {
  year: number;
  estimatedAssets: number;
  estimatedLiabilities: number;
  netWorth: number;
}


@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, RouterModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  authService = inject(AuthService);
  wealthService = inject(WealthService);
  ledgerService = inject(LedgerService);
  importService = inject(ImportService);
  aiService = inject(AIService);
  getUserInitials(): string {
    const name = this.wealthService.profileName() || this.authService.user()?.email || 'U';
    const parts = name.split(/[@\s]/);
    if (parts.length > 1) {
      return (parts[0][0] + (parts[1][0] || '')).toUpperCase();
    }
    return name.slice(0, 2).toUpperCase();
  }
  router = inject(Router);

  // AI Chat Assistant
  isChatOpen = this.aiService.isChatOpen;
  chatInput = '';
  isQuickActionsOpen = signal<boolean>(false);
  showMobileProfileSheet = signal<boolean>(false);

  triggerQuickAction(action: string) {
    this.isQuickActionsOpen.set(false);
    this.router.navigate(['/finances'], { queryParams: { quick_action: action } });
  }

  onSendChatMessage() {
    if (!this.chatInput.trim()) return;
    const msg = this.chatInput;
    this.chatInput = '';
    this.aiService.sendMessage(msg);
  }

  onQuickActionClick(prompt: string) {
    this.aiService.sendMessage(prompt);
  }

  onActionClick(action: any) {
    if (action.route) {
      const parts = action.route.split('?');
      const routePath = parts[0];
      
      if (parts[1]) {
        const queryParams: Record<string, string> = {};
        parts[1].split('&').forEach((p: string) => {
          const [k, v] = p.split('=');
          if (k && v) {
            queryParams[k] = decodeURIComponent(v);
          }
        });
        
        if (queryParams['field']) {
          this.aiService.pendingRecommendation.set({
            type: queryParams['field'] as any,
            field: queryParams['field'],
            category: queryParams['category'],
            value: queryParams['value'],
            label: action.label
          });
        }
      }
      
      this.router.navigate([routePath]);
      this.isChatOpen.set(false);
    } else if (action.query) {
      this.aiService.sendMessage(action.query);
    }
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
    const token = this.authService.token();
    try {
      const res = await fetch(this.authService.getApiUrl('/api/feedback'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          subject: this.feedbackSubject,
          category: this.feedbackCategory,
          message: this.feedbackMessage
        })
      });
      if (res.ok) {
        alert('Feedback ticket raised successfully! Our support desk has been notified.');
        this.showFeedbackModal.set(false);
        this.feedbackSubject = '';
        this.feedbackMessage = '';
        this.feedbackCategory = 'General Inquiry';
      } else {
        const data = await res.json();
        this.feedbackError = data.detail || 'Failed to submit feedback.';
      }
    } catch (e: any) {
      this.feedbackError = e.message || 'Network error.';
    } finally {
      this.isSubmittingFeedback.set(false);
    }
  }

  // Shell Layout parameters
  currentTheme = signal<'dark' | 'light'>('dark');
  layoutDensity = signal<'cozy' | 'compact'>('cozy');
  isMobileSidebarOpen = signal<boolean>(false);
  showProfileDropdown = signal<boolean>(false);

  // Onboarding wizard states
  isOnboardingActive = signal<boolean>(false);
  onboardingStep = signal<number>(1);
  selectedAssetTypes = new Set<string>();
  onboardingPin = '';

  zone = inject(NgZone);

  constructor() {
    effect(() => {
      this.aiService.chatOpenRequest();
      if (this.aiService.chatOpenRequest() > 0) {
        this.isChatOpen.set(true);
      }
    });
  }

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
    
    // Checked only AFTER loading profile completes!
    if (this.wealthService.profileLoaded()) {
      const needsOnboarding = !this.wealthService.profileOnboarded();
      if (needsOnboarding) {
        this.isOnboardingActive.set(true);
        this.onboardingStep.set(1);
      } else {
        this.isOnboardingActive.set(false);
      }
    }
  }

  toggleMobileSidebar() {
    this.isMobileSidebarOpen.update(v => !v);
  }

  toggleTheme() {
    document.documentElement.classList.add('theme-transition');
    this.currentTheme.update(t => t === 'dark' ? 'light' : 'dark');
    setTimeout(() => document.documentElement.classList.remove('theme-transition'), 400);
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

  // Onboarding controls
  toggleAssetTypeSelection(type: string) {
    if (this.selectedAssetTypes.has(type)) {
      this.selectedAssetTypes.delete(type);
    } else {
      this.selectedAssetTypes.add(type);
    }
  }

  nextOnboardingStep() {
    this.onboardingStep.update(s => s + 1);
  }

  prevOnboardingStep() {
    this.onboardingStep.update(s => Math.max(1, s - 1));
  }

  onOnboardingFileSelected(event: any) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text) {
        this.importService.pendingCSVText.set(text);
        this.router.navigate(['/ledger']);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  }

  completeOnboarding() {
    // Generate selected accounts
    const initialAccounts: Account[] = [];
    let idCounter = 1;

    for (const type of this.selectedAssetTypes) {
      let category: AccountCategory = 'Savings';
      if (type === 'Real Estate') category = 'Investments';
      else if (type === 'Equity' || type === 'Commodities' || type === 'Crypto' || type === 'Alternatives') category = 'Investments';
      else if (type === 'Debt') category = 'Liabilities';
      else if (type === 'Cash & Savings') category = 'Savings';

      initialAccounts.push({
        id: `onboard-acc-${Date.now()}-${idCounter++}`,
        name: `My ${type} Account`,
        category,
        type,
        startingBalance: category === 'Liabilities' ? -10000 : 50000
      });
    }

    if (initialAccounts.length > 0) {
      this.wealthService.accounts.set(initialAccounts);
    }

    // Save profile metadata
    this.wealthService.profileOnboarded.set(true);
    this.wealthService.saveUserProfile();
    this.isOnboardingActive.set(false);
    this.router.navigate(['/dashboard']);
  }
}
