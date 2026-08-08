import {Component, OnInit, inject} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {WealthService} from '../../../services/wealth.service';
import {OnboardingService} from '../../../services/onboarding.service';
import {OnboardingStore} from '../../../store/onboarding.store';

@Component({
  selector: 'app-onboarding-page',
  standalone: true,
  imports: [FormsModule, MatIconModule],
  template: `
    <div class="min-h-screen bg-[#080b11] flex items-center justify-center p-4 relative overflow-hidden">
      <div class="absolute top-1/4 left-1/4 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none"></div>
      <div class="absolute bottom-1/4 right-1/4 w-96 h-96 rounded-full bg-violet-500/10 blur-3xl pointer-events-none"></div>

      <div class="max-w-xl w-full glass-card rounded-3xl p-8 border border-white/10 bg-[#0c1017]/90 shadow-2xl relative z-10 space-y-6">
        <div class="flex justify-center items-center gap-2">
          @for (dot of [1, 2, 3]; track dot) {
            <span
              [class]="'h-1.5 rounded-full transition-all duration-300 ' + (onboarding.step() === dot ? 'w-6 bg-cyan-400' : 'w-2 bg-white/10')"
            ></span>
          }
        </div>

        @if (onboarding.step() === 1) {
          <div class="space-y-6 animate-fade-in">
            <div class="text-center space-y-1">
              <h3 class="text-xl font-bold text-white font-display">Personalize your ledger</h3>
              <p class="text-xs text-slate-400 font-sans">Set up your profile parameter baselines</p>
            </div>
            <div class="space-y-4 text-xs font-sans">
              <div class="space-y-1.5">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Display Name</label>
                <input
                  type="text"
                  [(ngModel)]="wealthService.profileName"
                  placeholder="e.g. Aswath Ramana"
                  class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10"
                />
              </div>
              <div class="space-y-1.5">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Current Age</label>
                <input
                  type="number"
                  [(ngModel)]="wealthService.profileAge"
                  placeholder="e.g. 28"
                  class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10"
                />
              </div>
              <div class="space-y-1.5">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Annual Inflow Income (₹)</label>
                <input
                  type="number"
                  [(ngModel)]="wealthService.profileIncome"
                  placeholder="e.g. 1500000"
                  class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10"
                />
              </div>
            </div>
            <button
              type="button"
              (click)="onboarding.nextStep()"
              [disabled]="!wealthService.profileName()"
              class="w-full py-3 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl text-xs font-mono shadow-md shadow-cyan-400/10 disabled:opacity-50 cursor-pointer border-none"
            >
              Continue →
            </button>
          </div>
        }

        @if (onboarding.step() === 2) {
          <div class="space-y-6 animate-fade-in">
            <div class="text-center space-y-1">
              <h3 class="text-lg font-bold text-white font-display">Add your assets</h3>
              <p class="text-xs text-slate-400 font-sans">Import from your broker or add manually. You can always do this later.</p>
            </div>
            <div
              (click)="fileInput.click()"
              class="p-4 rounded-xl border border-dashed border-cyan-500/35 bg-cyan-500/5 flex items-center justify-between gap-3 cursor-pointer hover:bg-cyan-500/10 transition-colors"
            >
              <input #fileInput type="file" (change)="onFile($event)" accept=".csv" class="hidden" />
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-lg bg-cyan-400/15 flex items-center justify-center text-cyan-400">
                  <mat-icon>cloud_upload</mat-icon>
                </div>
                <div>
                  <h5 class="text-xs font-bold text-white">Import from Broker</h5>
                  <p class="text-[9px] text-slate-400 mt-0.5">Upload CSV statements from Zerodha or Groww</p>
                </div>
              </div>
              <mat-icon class="text-cyan-400 scale-90">arrow_forward</mat-icon>
            </div>
            <div class="grid grid-cols-2 gap-3 text-xs font-sans">
              @for (type of assetTypes; track type) {
                <button
                  type="button"
                  (click)="store.toggleAssetType(type)"
                  [class]="'p-3.5 border rounded-xl flex flex-col items-center justify-center text-center gap-2 cursor-pointer transition-all ' + (store.selectedAssetTypes().has(type) ? 'border-cyan-400 bg-cyan-400/5 text-cyan-400' : 'border-white/5 bg-white/[0.01] text-slate-400')"
                >
                  <mat-icon class="scale-90">{{ assetIcon(type) }}</mat-icon>
                  <div class="font-bold text-white text-[11px]">{{ type }}</div>
                </button>
              }
            </div>
            <div class="pt-2 flex items-center justify-between gap-3 text-xs">
              <button type="button" (click)="onboarding.prevStep()" class="py-2.5 px-4 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 font-bold cursor-pointer bg-transparent">
                Back
              </button>
              <div class="flex gap-2">
                <button type="button" (click)="onboarding.nextStep()" class="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold cursor-pointer">
                  Skip
                </button>
                <button type="button" (click)="onboarding.nextStep()" class="py-2.5 px-5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl cursor-pointer border-none">
                  Save →
                </button>
              </div>
            </div>
          </div>
        }

        @if (onboarding.step() === 3) {
          <div class="space-y-6 animate-fade-in text-center">
            <div class="w-14 h-14 rounded-full bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 mx-auto">
              <mat-icon class="scale-110">verified_user</mat-icon>
            </div>
            <div class="space-y-1 max-w-sm mx-auto">
              <h3 class="text-lg font-bold text-white font-display">Secure Your App</h3>
              <p class="text-xs text-slate-400 leading-relaxed font-sans">Set a 4-digit PIN to lock the app when you're away.</p>
            </div>
            <div class="max-w-xs mx-auto space-y-2">
              <label class="text-[9px] text-slate-500 uppercase font-mono font-bold tracking-wider">Create 4-Digit Security PIN</label>
              <input
                type="password"
                [ngModel]="store.pin()"
                (ngModelChange)="store.pin.set($event)"
                maxlength="4"
                placeholder="••••"
                class="w-full glass-input rounded-xl py-3 text-white text-center font-mono tracking-widest text-lg bg-slate-900 border border-white/10 focus:outline-none focus:border-cyan-400"
              />
            </div>
            <div class="pt-4 flex items-center justify-between gap-3 text-xs">
              <button type="button" (click)="onboarding.prevStep()" class="py-2.5 px-4 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 font-bold cursor-pointer bg-transparent">
                Back
              </button>
              <div class="flex gap-2">
                <button type="button" (click)="finish()" class="py-2.5 px-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-bold cursor-pointer">
                  Skip
                </button>
                <button
                  type="button"
                  (click)="finish()"
                  [disabled]="store.pin().length !== 4"
                  class="py-2.5 px-6 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl cursor-pointer border-none disabled:opacity-50"
                >
                  Finish Setup
                </button>
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class OnboardingPage implements OnInit {
  onboarding = inject(OnboardingService);
  store = inject(OnboardingStore);
  wealthService = inject(WealthService);

  readonly assetTypes = ['Equity', 'Debt', 'Real Estate', 'Commodities', 'Cash & Savings', 'Crypto'];

  ngOnInit(): void {
    this.onboarding.start();
  }

  assetIcon(type: string): string {
    const map: Record<string, string> = {
      Equity: 'trending_up',
      Debt: 'account_balance',
      'Real Estate': 'home',
      Commodities: 'toll',
      'Cash & Savings': 'wallet',
      Crypto: 'monetization_on',
    };
    return map[type] ?? 'savings';
  }

  onFile(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.onboarding.onFileSelected(file);
  }

  finish(): void {
    void this.onboarding.complete();
  }
}
