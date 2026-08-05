import {Component, inject, signal, computed} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {WealthService, DEFAULT_CATEGORIES} from '../../services/wealth.service';
import {AuthService} from '../../services/auth.service';
import {AIService} from '../../services/ai.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="space-y-6 animate-fade-in">
      <!-- Arthur Recommendation Banner -->
      @if (aiService.pendingRecommendation(); as rec) {
        @if (rec.field === 'income' || rec.field === 'age' || rec.field === 'name') {
          <div class="glass-card rounded-2xl p-5 border border-cyan-400/30 bg-[#0e1726] flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in">
            <div class="flex items-start gap-3">
              <mat-icon class="text-cyan-400 mt-0.5">smart_toy</mat-icon>
              <div>
                <h4 class="text-xs font-bold text-white font-mono uppercase tracking-wider">Arthur Fiduciary Recommendation</h4>
                <p class="text-[11px] text-slate-400 mt-0.5">Arthur suggested changing your 
                  <span class="font-bold text-cyan-400">
                    {{ rec.field === 'income' ? 'Annual Income' : rec.field === 'age' ? 'Age' : 'Profile Name' }}
                  </span> to the value below. You can edit it before confirming.</p>
                
                <!-- Editing Field -->
                <div class="mt-2.5 flex items-center gap-2">
                  @if (rec.field === 'income') {
                    <span class="text-xs text-slate-400 font-mono">₹</span>
                    <input type="number" [(ngModel)]="rec.value" class="px-2 py-1 bg-white/5 border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400 w-36 bg-[#080b11]" />
                  } @else if (rec.field === 'age') {
                    <input type="number" [(ngModel)]="rec.value" class="px-2 py-1 bg-white/5 border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400 w-20 bg-[#080b11]" />
                  } @else {
                    <input type="text" [(ngModel)]="rec.value" class="px-2 py-1 bg-white/5 border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400 w-44 bg-[#080b11]" />
                  }
                </div>
              </div>
            </div>
            
            <div class="flex gap-2 self-end md:self-center">
              <button (click)="applyRecommendation(rec)" class="px-4 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl text-xs font-mono transition-all cursor-pointer shadow-md shadow-cyan-400/10">
                Confirm & Save Changes
              </button>
              <button (click)="aiService.pendingRecommendation.set(null)" class="px-4 py-2 border border-white/10 hover:bg-white/5 text-slate-300 rounded-xl text-xs font-mono transition-all cursor-pointer">
                Dismiss
              </button>
            </div>
          </div>
        }
      }

      <!-- Title -->
      <div>
        <h2 class="text-2xl font-bold font-display text-white">Profile & Settings</h2>
        <p class="text-xs text-slate-400 font-sans">Configure system rules, personal metadata, and plan subscriptions</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <!-- Profile Meta -->
        <div class="glass-card rounded-2xl p-6 space-y-4 border border-white/10 bg-[#121620]">
          <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono">Personal Metadata</h3>
          
          <div class="space-y-4 text-xs font-sans">
            <div class="space-y-1">
              <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Profile Display Name</label>
              <input type="text" [(ngModel)]="wealthService.profileName" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
            </div>

            <div class="space-y-1">
              <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Current Age</label>
              <input type="number" [(ngModel)]="wealthService.profileAge" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
            </div>

            <div class="space-y-1">
              <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Annual Post-Tax Income (₹)</label>
              <input type="number" [(ngModel)]="wealthService.profileIncome" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
            </div>

            <button (click)="wealthService.saveUserProfile()" class="w-full py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl transition-all cursor-pointer font-mono shadow-md shadow-cyan-400/10">
              Save Parameters
            </button>

            @if (wealthService.saveProfileStatus()) {
              <div class="p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-center">
                {{ wealthService.saveProfileStatus() }}
              </div>
            }
          </div>
        </div>

        <!-- System & Theme Configurations -->
        <div class="glass-card rounded-2xl p-6 space-y-4 border border-white/10 bg-[#121620]">
          <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono">Workspace Operations</h3>

          <div class="space-y-4 text-xs font-sans pt-2">
            <div class="flex justify-between items-center p-3 rounded-xl bg-white/[0.02] border border-white/5">
              <div>
                <h4 class="font-bold text-white">App Installation Status</h4>
                <p class="text-[10px] text-slate-400 mt-0.5">Detects if PocketFi is running as a standalone Home Screen PWA.</p>
              </div>
              <span [class]="'px-2.5 py-1 rounded-lg text-[10px] font-mono font-bold border ' + (isInstalledApp ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-amber-500/10 border-amber-500/20 text-amber-400')">
                {{ isInstalledApp ? 'STANDALONE APP' : 'BROWSER MODE' }}
              </span>
            </div>

            <div class="flex justify-between items-center p-3 rounded-xl bg-white/[0.02] border border-white/5">
              <div>
                <h4 class="font-bold text-white">Reset Workspace</h4>
                <p class="text-[10px] text-slate-400 mt-0.5">Wipe all transactions, accounts, and budgets from ledger.</p>
              </div>
              <button (click)="resetLedger()" class="px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded-lg font-bold border border-rose-500/25 transition-all cursor-pointer">
                Reset
              </button>
            </div>

            <div class="flex justify-between items-center p-3 rounded-xl bg-white/[0.02] border border-white/5">
              <div>
                <h4 class="font-bold text-white">Sign Out Session</h4>
                <p class="text-[10px] text-slate-400 mt-0.5">End active authentication state for this local device.</p>
              </div>
              <button (click)="logout()" class="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-white rounded-lg font-bold border border-white/10 transition-all cursor-pointer">
                Log Out
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- Customizable Category Hierarchies -->
      <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-6">
        <div>
          <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono">Customizable Category Trees</h3>
          <p class="text-xs text-slate-400 font-sans mt-0.5">Customize categories and subcategories for cashflow reports, ledger entries, and accounts</p>
        </div>

        <!-- Tabs -->
        <div class="flex border-b border-white/5 text-xs font-mono">
          <button (click)="categoryTab.set('income')" [class]="'pb-2 px-4 border-b-2 ' + (categoryTab() === 'income' ? 'border-cyan-400 text-cyan-400 font-bold' : 'border-transparent text-slate-400')">INCOME</button>
          <button (click)="categoryTab.set('expense')" [class]="'pb-2 px-4 border-b-2 ' + (categoryTab() === 'expense' ? 'border-cyan-400 text-cyan-400 font-bold' : 'border-transparent text-slate-400')">EXPENSES</button>
          <button (click)="categoryTab.set('assets')" [class]="'pb-2 px-4 border-b-2 ' + (categoryTab() === 'assets' ? 'border-cyan-400 text-cyan-400 font-bold' : 'border-transparent text-slate-400')">ASSETS</button>
          <button (click)="categoryTab.set('liabilities')" [class]="'pb-2 px-4 border-b-2 ' + (categoryTab() === 'liabilities' ? 'border-cyan-400 text-cyan-400 font-bold' : 'border-transparent text-slate-400')">LIABILITIES</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs font-sans">
          <!-- Left Column: Add New Form -->
          <div class="space-y-4 bg-white/[0.01] p-4 rounded-xl border border-white/5">
            <h4 class="font-bold text-white uppercase font-mono text-[10px] text-cyan-400">Add New Category / Subcategory</h4>
            
            <div class="space-y-3">
              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 font-mono">Action Type</label>
                <div class="flex gap-2">
                  <button (click)="isAddingSubcategory.set(false)" [class]="'flex-1 py-2 rounded-lg border text-center font-bold font-mono transition-all ' + (!isAddingSubcategory() ? 'bg-cyan-500/10 border-cyan-500 text-cyan-400' : 'border-white/10 text-slate-400')">Major Category</button>
                  <button (click)="isAddingSubcategory.set(true)" [class]="'flex-1 py-2 rounded-lg border text-center font-bold font-mono transition-all ' + (isAddingSubcategory() ? 'bg-cyan-500/10 border-cyan-500 text-cyan-400' : 'border-white/10 text-slate-400')">Subcategory</button>
                </div>
              </div>

              @if (isAddingSubcategory()) {
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-400 font-mono">Select Major Category</label>
                  <select [(ngModel)]="selectedMajor" class="w-full glass-input rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-cyan-400 bg-slate-900 border border-white/10">
                    @for (major of getActiveMajorCategories(); track major) {
                      <option [value]="major">{{ major }}</option>
                    }
                  </select>
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-400 font-mono">Subcategory Name</label>
                  <input type="text" [(ngModel)]="newCategoryName" placeholder="e.g. Pharmacy" class="w-full glass-input rounded-xl px-4 py-2.5 text-white focus:outline-none bg-white/5 border border-white/10" />
                </div>
              } @else {
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-400 font-mono">Major Category Name</label>
                  <input type="text" [(ngModel)]="newCategoryName" placeholder="e.g. Health" class="w-full glass-input rounded-xl px-4 py-2.5 text-white focus:outline-none bg-white/5 border border-white/10" />
                </div>
              }

              <button (click)="addCustomCategory()" class="w-full py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl transition-all font-mono shadow-md shadow-cyan-400/10">
                Confirm Add
              </button>
            </div>
          </div>

          <!-- Right Column: Current Categories Tree List -->
          <div class="space-y-4">
            <h4 class="font-bold text-white uppercase font-mono text-[10px] text-slate-400">Current Categories Tree</h4>

            <div class="space-y-3 max-h-[300px] overflow-y-auto custom-scrollbar pr-2">
              @for (major of getActiveMajorCategories(); track major) {
                <div class="p-3 rounded-xl bg-white/[0.02] border border-white/5 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="font-bold text-white">{{ major }}</span>
                    <button (click)="deleteMajorCategory(major)" class="text-rose-500 hover:text-rose-400 transition-colors cursor-pointer">
                      <mat-icon class="scale-75">delete_outline</mat-icon>
                    </button>
                  </div>
                  
                  <!-- Subcategories chips list -->
                  <div class="flex flex-wrap gap-1.5 pl-2">
                    @for (sub of getSubcategories(major); track sub) {
                      <span class="px-2 py-0.5 rounded bg-white/5 text-[10px] border border-white/5 text-slate-400 flex items-center gap-1.5">
                        <span>{{ sub }}</span>
                        <button (click)="deleteSubcategory(major, sub)" class="text-slate-500 hover:text-rose-400 transition-colors cursor-pointer text-[10px] leading-none">
                          &times;
                        </button>
                      </span>
                    } @empty {
                      <span class="text-[9px] text-slate-600 font-mono">No subcategories</span>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        </div>
      </div>

      <!-- Purchasing Tiers & Plans Workspace -->
      <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-6">
        <div class="border-b border-white/5 pb-4">
          <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono">Subscription Plans</h3>
          <p class="text-xs text-slate-400 font-sans mt-0.5">Current subscription tier: <strong>{{ wealthService.subscriptionTier() | uppercase }}</strong></p>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
          <!-- Free Plan -->
          <div class="p-5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col justify-between space-y-4">
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-sm font-bold text-white">Basic Starter Plan</span>
                <span class="text-[10px] font-mono bg-white/5 text-slate-400 px-2 py-0.5 rounded border border-white/10">FREE</span>
              </div>
              <p class="text-[10px] text-slate-400 font-sans leading-relaxed">Essential cashflow overview and tracking utilities for entry level personal finance tracking.</p>
              <ul class="text-[10px] text-slate-300 font-sans space-y-1.5 list-disc pl-4 pt-2">
                <li>Cap at maximum of 15 accounts</li>
                <li>Basic transaction feeds and manual input</li>
                <li>Standard category budget mappings</li>
              </ul>
            </div>
            
            <button (click)="changeTier('Free')" 
                    [disabled]="wealthService.subscriptionTier() === 'Free'"
                    class="w-full py-2 border font-mono font-bold rounded-xl text-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-default"
                    [class]="wealthService.subscriptionTier() === 'Free' ? 'border-cyan-400 text-cyan-400 bg-cyan-400/5' : 'border-white/15 text-white hover:bg-white/5'">
              {{ wealthService.subscriptionTier() === 'Free' ? 'Current Tier' : 'Downgrade to Free' }}
            </button>
          </div>

          <!-- Pro Plan -->
          <div class="p-5 rounded-2xl bg-cyan-400/5 border border-cyan-400/20 flex flex-col justify-between space-y-4">
            <div class="space-y-2">
              <div class="flex items-center justify-between">
                <span class="text-sm font-bold text-white">Advanced Pro Suite</span>
                <span class="text-[10px] font-mono bg-cyan-400/20 text-cyan-400 px-2 py-0.5 rounded border border-cyan-400/30">PRO</span>
              </div>
              <p class="text-[10px] text-slate-400 font-sans leading-relaxed">Unlimited scalability, custom imports matching, and full retirement matrix projections for wealth builders.</p>
              <ul class="text-[10px] text-slate-300 font-sans space-y-1.5 list-disc pl-4 pt-2">
                <li>Unlimited accounts creation</li>
                <li>Live **FIRE Portfolio Tracker** integration</li>
                <li>Bulk universal CSV imports with dynamic filters</li>
                <li>Advisory asset allocations projections</li>
              </ul>
            </div>
            
            <button (click)="changeTier('Pro')" 
                    [disabled]="wealthService.subscriptionTier() === 'Pro'"
                    class="w-full py-2 border font-mono font-bold rounded-xl text-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-default shadow-md"
                    [class]="wealthService.subscriptionTier() === 'Pro' ? 'border-cyan-400 text-cyan-400 bg-cyan-400/5' : 'border-cyan-400 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold border-none shadow-cyan-400/10'">
              {{ wealthService.subscriptionTier() === 'Pro' ? 'Current Tier' : 'Upgrade to Pro' }}
            </button>
          </div>
        </div>
      </div>
    </div>
  `
})
export class SettingsComponent {
  wealthService = inject(WealthService);
  authService = inject(AuthService);
  aiService = inject(AIService);

  applyRecommendation(rec: any) {
    if (rec.field === 'income') {
      this.wealthService.profileIncome.set(Number(rec.value));
    } else if (rec.field === 'age') {
      this.wealthService.profileAge.set(Number(rec.value));
    } else if (rec.field === 'name') {
      this.wealthService.profileName.set(rec.value);
    }
    this.wealthService.saveUserProfile();
    this.aiService.pendingRecommendation.set(null);
  }

  isInstalledApp = false;

  // Custom Category customization signal states
  categoryTab = signal<'income' | 'expense' | 'assets' | 'liabilities'>('expense');
  isAddingSubcategory = signal<boolean>(false);
  selectedMajor = '';
  newCategoryName = '';

  constructor() {
    if (typeof window !== 'undefined') {
      this.isInstalledApp = window.matchMedia('(display-mode: standalone)').matches || 
                            (window.navigator as any).standalone || 
                            document.referrer.includes('android-app://');
    }
    // Set default selected major
    const majors = this.getActiveMajorCategories();
    if (majors.length > 0) {
      this.selectedMajor = majors[0];
    }
  }

  getActiveMajorCategories(): string[] {
    const tree = this.wealthService.customCategories();
    const tab = this.categoryTab();
    return Object.keys(tree[tab] || {});
  }

  getSubcategories(major: string): string[] {
    const tree = this.wealthService.customCategories();
    const tab = this.categoryTab();
    return (tree[tab] || {})[major] || [];
  }

  addCustomCategory() {
    if (!this.newCategoryName.trim()) return;
    const tab = this.categoryTab();
    const isSub = this.isAddingSubcategory();

    this.wealthService.customCategories.update(tree => {
      const updated = JSON.parse(JSON.stringify(tree)); // Deep copy
      if (isSub) {
        if (!this.selectedMajor) return tree;
        if (!updated[tab][this.selectedMajor]) {
          updated[tab][this.selectedMajor] = [];
        }
        if (!updated[tab][this.selectedMajor].includes(this.newCategoryName.trim())) {
          updated[tab][this.selectedMajor].push(this.newCategoryName.trim());
        }
      } else {
        if (!updated[tab][this.newCategoryName.trim()]) {
          updated[tab][this.newCategoryName.trim()] = [];
        }
      }
      this.wealthService.saveUserProfile({ custom_categories: updated });
      return updated;
    });

    this.newCategoryName = '';
    // Auto-select major category
    const majors = this.getActiveMajorCategories();
    if (majors.length > 0 && !this.selectedMajor) {
      this.selectedMajor = majors[0];
    }
  }

  deleteMajorCategory(major: string) {
    if (!confirm(`Are you sure you want to delete major category "${major}" and all its subcategories?`)) return;
    const tab = this.categoryTab();

    this.wealthService.customCategories.update(tree => {
      const updated = JSON.parse(JSON.stringify(tree));
      delete updated[tab][major];
      this.wealthService.saveUserProfile({ custom_categories: updated });
      return updated;
    });
  }

  deleteSubcategory(major: string, sub: string) {
    const tab = this.categoryTab();
    this.wealthService.customCategories.update(tree => {
      const updated = JSON.parse(JSON.stringify(tree));
      if (updated[tab][major]) {
        updated[tab][major] = updated[tab][major].filter((s: string) => s !== sub);
      }
      this.wealthService.saveUserProfile({ custom_categories: updated });
      return updated;
    });
  }

  changeTier(tier: 'Free' | 'Pro') {
    this.wealthService.setSubscriptionTier(tier);
    alert(`Successfully changed subscription plan to ${tier}!`);
  }

  resetLedger() {
    if (confirm('Are you sure you want to completely wipe all transaction books, budget categories, and accounts? This cannot be undone.')) {
      this.wealthService.accounts.set([]);
      this.wealthService.saveUserProfile();
      alert('Ledger books cleared successfully.');
    }
  }

  logout() {
    this.authService.logout();
  }
}
