import {Component, inject, signal, computed, input, OnInit} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {Router} from '@angular/router';
import {WealthService} from '../../services/wealth.service';
import {ImportService} from '../../services/import.service';
import {Account, AccountCategory} from '../../core/models';

@Component({
  selector: 'app-portfolio',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="space-y-6 animate-fade-in">
      @if (embeddedMode() === 'off') {
      <!-- Title -->
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-2xl font-bold font-display text-white">Portfolio</h2>
          <p class="text-xs text-slate-400 font-sans">Track your assets, liabilities, allocations, and performance</p>
        </div>
        <div class="flex gap-2">
          @if (activeSubTab() !== 'performance' && selectedAccountIds.size > 0) {
            <button (click)="deleteSelected()" class="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold font-mono transition-all cursor-pointer animate-fade-in border-none">
              Delete Selected ({{ selectedAccountIds.size }})
            </button>
          }

          <input type="file" (change)="onImportCSV($event)" accept=".csv" class="hidden" #csvImportInput />

          <!-- Secondary Actions Overflow ⋮ Menu -->
          <div class="relative flex items-center">
            <button (click)="showAccountsMenu.set(!showAccountsMenu())" class="p-2 border border-white/10 rounded-xl bg-white/5 hover:bg-white/10 text-white transition-all cursor-pointer flex items-center justify-center">
              <mat-icon class="scale-90">more_vert</mat-icon>
            </button>
            @if (showAccountsMenu()) {
              <div class="absolute right-0 top-10 w-40 bg-[#121620] border border-white/10 rounded-lg shadow-xl z-50 py-1 text-xs text-slate-300">
                <button (click)="csvImportInput.click(); showAccountsMenu.set(false)" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer font-sans">Import CSV</button>
                <button (click)="exportToCSV(); showAccountsMenu.set(false)" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Export CSV</button>
                <button (click)="mergeAccounts(); showAccountsMenu.set(false)" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer font-sans">Merge Accounts</button>
              </div>
            }
          </div>
        </div>
      </div>

      <!-- Option Toggles -->
      <div class="flex items-center gap-2 p-1 rounded-xl bg-white/5 w-fit">
        <button (click)="onSubTabChange('assets')" 
                [class]="'px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ' + (activeSubTab() === 'assets' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200')">
          Assets
        </button>
        <button (click)="onSubTabChange('liabilities')" 
                [class]="'px-4 py-2 rounded-lg text-xs font-bold font-mono transition-all cursor-pointer ' + (activeSubTab() === 'liabilities' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200')">
          Liabilities
        </button>
        <button (click)="activeSubTab.set('performance')" [class]="'px-4 py-2 rounded-xl text-xs font-bold font-mono transition-all border cursor-pointer ' + (activeSubTab() === 'performance' ? 'bg-cyan-400 text-slate-950 border-cyan-400' : 'bg-white/5 border-white/10 text-white')">
          Scenario Analysis
        </button>
      </div>
      }

      <!-- Embedded Matrix & List for Assets -->
      @if (activeSubTab() === 'assets') {
        <div [class]="embeddedMode() === 'accounts' ? 'w-full' : 'grid grid-cols-1 lg:grid-cols-12 gap-8'">
          @if (embeddedMode() === 'off') {
          <!-- Left Column: Asset Allocation Matrix (5/12) -->
          <div class="lg:col-span-5 space-y-6">
            <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-4">
              <div class="space-y-1 border-b border-white/5 pb-3">
                <h3 class="text-sm font-bold text-white flex items-center gap-2">
                  <mat-icon class="text-amber-400">pie_chart</mat-icon>
                  Asset Allocation Matrix
                </h3>
                <p class="text-[10px] text-slate-400">Live share distribution parsed from ledger accounts</p>
              </div>

              <div class="space-y-4">
                @let matrix = wealthService.allocationMatrix();
                @let total = wealthService.totalInvestedNetWorth() || 1;

                <!-- Real Estate -->
                <div class="space-y-1 text-xs">
                  <div class="flex justify-between text-slate-300">
                    <span class="font-bold">Real Estate</span>
                    <span class="font-mono font-bold text-slate-400">₹{{ matrix.realEstate.toLocaleString('en-IN') }} ({{ Math.round((matrix.realEstate / total) * 100) }}%)</span>
                  </div>
                  <div class="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div class="h-full bg-cyan-400 rounded-full" [style.width.%]="(matrix.realEstate / total) * 100"></div>
                  </div>
                </div>

                <!-- Domestic Equities -->
                <div class="space-y-1 text-xs">
                  <div class="flex justify-between text-slate-300">
                    <span class="font-bold">Domestic Equities</span>
                    <span class="font-mono font-bold text-slate-400">₹{{ matrix.domesticEquity.toLocaleString('en-IN') }} ({{ Math.round((matrix.domesticEquity / total) * 100) }}%)</span>
                  </div>
                  <div class="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div class="h-full bg-emerald-400 rounded-full" [style.width.%]="(matrix.domesticEquity / total) * 100"></div>
                  </div>
                </div>

                <!-- US Equities -->
                <div class="space-y-1 text-xs">
                  <div class="flex justify-between text-slate-300">
                    <span class="font-bold">US Equities</span>
                    <span class="font-mono font-bold text-slate-400">₹{{ matrix.usEquity.toLocaleString('en-IN') }} ({{ Math.round((matrix.usEquity / total) * 100) }}%)</span>
                  </div>
                  <div class="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div class="h-full bg-blue-400 rounded-full" [style.width.%]="(matrix.usEquity / total) * 100"></div>
                  </div>
                </div>

                <!-- Debt / Cash -->
                <div class="space-y-1 text-xs">
                  <div class="flex justify-between text-slate-300">
                    <span class="font-bold">Debt & Cash</span>
                    <span class="font-mono font-bold text-slate-400">₹{{ matrix.debt.toLocaleString('en-IN') }} ({{ Math.round((matrix.debt / total) * 100) }}%)</span>
                  </div>
                  <div class="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div class="h-full bg-amber-400 rounded-full" [style.width.%]="(matrix.debt / total) * 100"></div>
                  </div>
                </div>

                <!-- Crypto -->
                <div class="space-y-1 text-xs">
                  <div class="flex justify-between text-slate-300">
                    <span class="font-bold">Cryptocurrencies</span>
                    <span class="font-mono font-bold text-slate-400">₹{{ matrix.crypto.toLocaleString('en-IN') }} ({{ Math.round((matrix.crypto / total) * 100) }}%)</span>
                  </div>
                  <div class="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div class="h-full bg-violet-400 rounded-full" [style.width.%]="(matrix.crypto / total) * 100"></div>
                  </div>
                </div>

                <!-- Portfolio Rebalance Guidance inside Asset Allocation Section -->
                <div class="pt-3 border-t border-white/5 space-y-2">
                  <div class="flex items-center justify-between">
                    <span class="text-[10px] text-slate-400 uppercase font-mono font-bold flex items-center gap-1">
                      <mat-icon class="text-cyan-400 text-xs h-3.5 w-3.5">balance</mat-icon> Rebalance Guidance
                    </span>
                    <span class="text-[10px] text-cyan-400 font-mono font-bold">Target 60:40</span>
                  </div>
                  <div class="p-2.5 bg-white/[0.02] border border-white/5 rounded-xl text-xs space-y-1">
                    @let eqPct = Math.round(((matrix.domesticEquity + matrix.usEquity) / total) * 100);
                    <div class="flex justify-between text-slate-300 font-mono">
                      <span>Equities vs Debt:</span>
                      <span class="font-bold text-white">{{ eqPct }}% : {{ 100 - eqPct }}%</span>
                    </div>
                    <p class="text-[10px] text-slate-400 leading-tight font-sans">
                      {{ eqPct > 65 ? 'Equities are above target 60%. Consider rebalancing ₹' + Math.round((eqPct - 60) * total / 100).toLocaleString('en-IN') + ' into Debt.' : 'Portfolio balance is optimal within target bands.' }}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          }

          <!-- Right Column: Table List -->
          <div [class]="embeddedMode() === 'off' ? 'lg:col-span-7' : 'w-full'">
            <ng-container *ngTemplateOutlet="accountsTableTemplate"></ng-container>
          </div>
        </div>
      }

      @if (activeSubTab() === 'liabilities') {
        <div class="w-full">
          <ng-container *ngTemplateOutlet="accountsTableTemplate"></ng-container>
        </div>
      }

      <!-- Reusable Table Template -->
      <ng-template #accountsTableTemplate>
        <div class="glass-card rounded-2xl overflow-hidden border border-white/10 bg-[#121620]">
          <div class="p-4 border-b border-white/5 flex items-center justify-between bg-white/[0.01]">
            <h3 class="text-xs font-bold text-white font-mono uppercase tracking-wider flex items-center gap-2">
              <mat-icon class="text-cyan-400 text-sm h-4 w-4">account_balance</mat-icon>
              Accounts & Holdings
            </h3>
            <button (click)="openAddModal()" class="px-3 py-1.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 rounded-xl text-xs font-bold font-mono transition-all cursor-pointer shadow-md shadow-cyan-400/10 border-none flex items-center gap-1">
              <mat-icon class="scale-75">add</mat-icon> Add Account
            </button>
          </div>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs font-sans">
              <thead>
                <tr class="border-b border-white/5 text-slate-500 font-mono font-bold uppercase tracking-wider">
                  <th class="p-4 pl-6 w-10">
                    <input type="checkbox" [checked]="isAllSelected()" (change)="toggleSelectAll()" class="rounded border-white/10 bg-slate-900 text-cyan-400 focus:ring-0 cursor-pointer" />
                  </th>
                  <th class="p-4">Name</th>
                  <th class="p-4">Type</th>
                  <th class="p-4">Category</th>
                  <th class="p-4 text-right pr-6">Calculated Balance</th>
                  <th class="p-4 text-center pr-6 w-24">Actions</th>
                </tr>
              </thead>
              <tbody>
                @for (account of filteredAccounts(); track account.id) {
                  <tr class="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                    <td class="p-4 pl-6 w-10">
                      <input type="checkbox" [checked]="selectedAccountIds.has(account.id)" (change)="toggleAccountSelection(account.id)" class="rounded border-white/10 bg-slate-900 text-cyan-400 focus:ring-0 cursor-pointer" />
                    </td>
                    <td class="p-4 font-medium text-white">
                      <div>{{ account.name }}</div>
                      @if (account.investmentType && account.investmentType !== 'general') {
                        <div class="text-[9px] text-slate-500 font-mono mt-0.5">
                          Rate: {{ account.interestRate }}% | Tenure: {{ account.tenureMonths }}m | Start: {{ account.startDate | date:'yyyy-MM' }}
                        </div>
                      }
                    </td>
                    <td class="p-4 text-slate-400 font-mono">{{ account.type }}</td>
                    <td class="p-4 text-slate-400">{{ account.category }}</td>
                    <td class="p-4 text-right pr-6 font-mono font-bold text-white">
                      @if (editingAccountId() === account.id) {
                        <input type="number" 
                               [(ngModel)]="tempEditBalance" 
                               (keydown.enter)="saveAccountBalance(account)" 
                               (blur)="saveAccountBalance(account)" 
                               class="w-24 text-right glass-input rounded-lg p-1 bg-slate-900 border border-white/20 text-white text-xs" 
                               autofocus />
                      } @else {
                        <span (click)="startEditBalance(account)" 
                              class="cursor-pointer border-b border-dashed border-white/20 hover:border-cyan-400 hover:text-cyan-400 transition-colors"
                              title="Click to edit balance">
                          ₹{{ Math.abs(account.startingBalance).toLocaleString('en-IN') }}
                        </span>
                      }
                    </td>
                    <td class="p-4 text-center pr-6">
                      <button (click)="deleteAccount(account)" class="text-slate-500 hover:text-rose-400 p-1 cursor-pointer transition-colors" title="Delete Account">
                        <mat-icon class="scale-75">delete_outline</mat-icon>
                      </button>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                     <td [attr.colspan]="6" class="p-8 text-center text-slate-500">No accounts matching current view.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      </ng-template>

      @if (activeSubTab() === 'performance') {
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-4">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono border-b border-white/5 pb-3">Scenario Analysis</h3>
            <div class="space-y-3">
              <div class="grid grid-cols-2 gap-3 text-xs">
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-500 font-mono font-bold uppercase">Expected Annual Return (%)</label>
                  <input type="number" [(ngModel)]="expectedReturnRate" class="w-full bg-[#080b11] border border-white/10 rounded-lg p-2 text-white" />
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-500 font-mono font-bold uppercase">Inflation Rate (%)</label>
                  <input type="number" [(ngModel)]="scenarioInflation" class="w-full bg-[#080b11] border border-white/10 rounded-lg p-2 text-white" />
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-500 font-mono font-bold uppercase">Monthly Contribution (₹)</label>
                  <input type="number" [(ngModel)]="scenarioContribution" class="w-full bg-[#080b11] border border-white/10 rounded-lg p-2 text-white" />
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-500 font-mono font-bold uppercase">Projected Years</label>
                  <input type="number" [(ngModel)]="projectedYears" class="w-full bg-[#080b11] border border-white/10 rounded-lg p-2 text-white" />
                </div>
              </div>

              <div class="bg-cyan-500/5 border border-cyan-500/10 rounded-xl p-3 text-xs text-cyan-400">
                Projected future value in today's purchasing power (compounding at {{ expectedReturnRate }}% return, adjusted for {{ scenarioInflation }}% inflation, with ₹{{ scenarioContribution }}/month savings):
                <div class="text-xl font-bold font-mono text-emerald-400 mt-2">
                  ₹{{ getScenarioFutureValue().toLocaleString('en-IN') }}
                </div>
              </div>
            </div>
          </div>

          <div class="glass-card rounded-2xl p-6 border border-white/10 bg-[#121620] space-y-4">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono border-b border-white/5 pb-3">Fiduciary Recommendations</h3>
            <div class="space-y-3 text-xs text-slate-300">
              <div class="flex items-start gap-2.5 p-2.5 bg-white/5 rounded-xl">
                <mat-icon class="text-amber-400 text-sm h-4 w-4">lightbulb</mat-icon>
                <div>
                  <span class="font-bold text-white block">Diversify Equities</span>
                  Ensure at least 15% is allocated to global/US indices to mitigate domestic currency risks.
                </div>
              </div>
              <div class="flex items-start gap-2.5 p-2.5 bg-white/5 rounded-xl">
                <mat-icon class="text-cyan-400 text-sm h-4 w-4">shield</mat-icon>
                <div>
                  <span class="font-bold text-white block">Emergency Reserves</span>
                  Increase liquid Cash/Bank accounts to cover 6 months of average expenses.
                </div>
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Add Account Modal Overlay -->
      @if (showAddAccountModal()) {
        <div class="fixed inset-0 bg-[#080b11] z-50 flex items-center justify-center p-4">
          <div class="glass-card rounded-2xl max-w-md w-full p-6 space-y-4 border border-white/15 animate-fade-in bg-[#121620] overflow-y-auto max-h-[90vh]">
            <div class="flex items-center justify-between border-b border-white/5 pb-2">
              <h3 class="text-base font-bold text-white font-display">Add New Account</h3>
              <button (click)="showAddAccountModal.set(false)" class="text-slate-400 hover:text-white transition-colors cursor-pointer">
                <mat-icon class="scale-90">close</mat-icon>
              </button>
            </div>

            <!-- Limit Warning Banner -->
            @if (wealthService.subscriptionTier() === 'Free' && wealthService.accounts().length >= 15) {
              <div class="p-3 bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs rounded-xl flex items-center gap-2">
                <mat-icon class="text-sm">warning</mat-icon>
                <span>Free account limit reached (15 items max). Upgrade to Pro for unlimited slots.</span>
              </div>
            }

            <div class="space-y-4 text-xs font-sans">
              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Account Name</label>
                <input type="text" [(ngModel)]="newAccountName" placeholder="e.g. ICICI Savings" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
              </div>
              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Category</label>
                  <select [(ngModel)]="newAccountMajor" (change)="onMajorCategoryChange()" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-[#080b11] border border-white/10">
                    @for (major of getAvailableMajors(); track major) {
                      <option [value]="major">{{ major }}</option>
                    }
                  </select>
                </div>

                <div class="space-y-1">
                  <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Type / Subcategory</label>
                  <select [(ngModel)]="newAccountType" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-[#080b11] border border-white/10">
                    @for (t of getAvailableTypesForMajor(); track t) {
                      <option [value]="t">{{ t }}</option>
                    }
                  </select>
                </div>
              </div>

              <!-- Calculator Mode Select -->
              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Calculators & Math Mode</label>
                <select [(ngModel)]="investmentType" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-[#080b11] border border-white/10">
                  <option value="general">Standard Balance (Manual)</option>
                  <option value="stocks">Equity (Stocks / Mutual Funds)</option>
                  <option value="mutualfund">Mutual Funds (NAV Multiplier)</option>
                  <option value="ulip">Compounding Growth (ULIP)</option>
                  <option value="chit">Chit Funds (Compound ROI)</option>
                  <option value="loan">Amortizing Debt (Loans)</option>
                </select>
              </div>

              <!-- Base Starting Value -->
              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">
                  {{ investmentType === 'loan' ? 'Initial Loan Principal (₹)' : 'Starting Balance / Capital (₹)' }}
                </label>
                <input type="number" [(ngModel)]="newAccountBalance" placeholder="e.g. 50000" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
              </div>

              <!-- Conditionally Rendered Calculator inputs -->
              @if (investmentType === 'stocks' || investmentType === 'mutualfund') {
                <div class="grid grid-cols-2 gap-3 border-t border-white/5 pt-3 animate-fade-in">
                  <div class="space-y-1">
                    <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Units Held</label>
                    <input type="number" [(ngModel)]="units" placeholder="e.g. 10.5" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
                  </div>
                  <div class="space-y-1">
                    <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Purchase Price (₹)</label>
                    <input type="number" [(ngModel)]="purchasePrice" placeholder="e.g. 1500" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
                  </div>
                </div>
                <div class="space-y-1 animate-fade-in">
                  <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Current Market Price / NAV (₹)</label>
                  <input type="number" [(ngModel)]="currentPrice" placeholder="e.g. 1750" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
                </div>
              }

              @if (investmentType === 'ulip' || investmentType === 'chit' || investmentType === 'loan') {
                <div class="grid grid-cols-2 gap-3 border-t border-white/5 pt-3 animate-fade-in">
                  <div class="space-y-1">
                    <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Start Date</label>
                    <input type="date" [(ngModel)]="startDate" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-slate-900 border border-white/10" />
                  </div>
                  <div class="space-y-1">
                    <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Rate of Interest (% p.a.)</label>
                    <input type="number" [(ngModel)]="interestRate" placeholder="e.g. 9.5" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
                  </div>
                </div>
              }

              @if (investmentType === 'loan') {
                <div class="space-y-1 animate-fade-in">
                  <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Loan Tenure (Months)</label>
                  <input type="number" [(ngModel)]="tenureMonths" placeholder="e.g. 36" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
                </div>
              }
            </div>

            <div class="pt-2 flex gap-3">
              <button (click)="showAddAccountModal.set(false)" class="flex-1 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 font-bold transition-all cursor-pointer">
                Cancel
              </button>
              <button (click)="createAccount()" [disabled]="wealthService.subscriptionTier() === 'Free' && wealthService.accounts().length >= 15" class="flex-1 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-cyan-400/10 disabled:opacity-50">
                Save Account
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class PortfolioComponent implements OnInit {
  wealthService = inject(WealthService);
  router = inject(Router);
  importService = inject(ImportService);
  Math = Math;

  readonly embeddedMode = input<'off' | 'accounts' | 'liabilities' | 'performance'>('off');

  activeSubTab = signal<'assets' | 'liabilities' | 'performance'>('assets');
  expectedReturnRate = 12;
  projectedYears = 10;
  scenarioContribution = 10000;
  scenarioInflation = 6;

  ngOnInit(): void {
    const mode = this.embeddedMode();
    if (mode === 'performance') {
      this.activeSubTab.set('performance');
    } else if (mode === 'liabilities') {
      this.activeSubTab.set('liabilities');
    } else if (mode === 'accounts') {
      this.activeSubTab.set('assets');
    }
  }

  getScenarioFutureValue() {
    const rate = (Number(this.expectedReturnRate) || 0) / 100;
    const inflation = (Number(this.scenarioInflation) || 0) / 100;
    const years = Number(this.projectedYears) || 0;
    const monthlyContribution = Number(this.scenarioContribution) || 0;
    
    const realRate = (1 + rate) / (1 + inflation) - 1;
    const monthlyRate = realRate / 12;
    const totalMonths = years * 12;
    
    const initialCompounded = this.wealthService.netWorthValue() * Math.pow(1 + realRate, years);
    
    let contributionsCompounded = 0;
    if (monthlyRate === 0) {
      contributionsCompounded = monthlyContribution * totalMonths;
    } else {
      contributionsCompounded = monthlyContribution * ((Math.pow(1 + monthlyRate, totalMonths) - 1) / monthlyRate);
    }
    
    return Math.round(initialCompounded + contributionsCompounded);
  }
  getCompoundedNetWorth() {
    const rate = Number(this.expectedReturnRate) || 0;
    const years = Number(this.projectedYears) || 0;
    return Math.round(this.wealthService.netWorthValue() * Math.pow(1 + rate / 100, years));
  }
  showAddAccountModal = signal<boolean>(false);
  showAccountsMenu = signal<boolean>(false);

  mergeAccounts() {
    alert('Select duplicate accounts and merge balance histories.');
  }

  // Bulk Edit Mode and selection states
  editMode = signal<boolean>(false);
  selectedAccountIds = new Set<string>();

  // Editing state signals
  editingAccountId = signal<string | null>(null);
  tempEditBalance = 0;

  // Form Fields
  newAccountName = '';
  newAccountCategory: AccountCategory = 'Savings';
  newAccountMajor = '';
  newAccountType = '';
  newAccountBalance = 0;

  // Calculator Form variables
  investmentType = 'general';
  startDate = '';
  purchasePrice: number | null = null;
  units: number | null = null;
  interestRate: number | null = null;
  currentPrice: number | null = null;
  tenureMonths: number | null = null;

  getAvailableMajors(): string[] {
    const tab = this.activeSubTab();
    const tree = this.wealthService.customCategories();
    if (tab === 'liabilities') {
      return Object.keys(tree.liabilities || {});
    } else {
      return Object.keys(tree.assets || {});
    }
  }

  getAvailableTypesForMajor(): string[] {
    const tab = this.activeSubTab();
    const tree = this.wealthService.customCategories();
    if (tab === 'liabilities') {
      return (tree.liabilities || {})[this.newAccountMajor] || [];
    } else {
      return (tree.assets || {})[this.newAccountMajor] || [];
    }
  }

  onMajorCategoryChange() {
    const types = this.getAvailableTypesForMajor();
    this.newAccountType = types[0] || '';
  }

  openAddModal() {
    this.newAccountName = '';
    this.newAccountBalance = 0;
    this.investmentType = 'general';
    this.startDate = '';
    this.purchasePrice = null;
    this.units = null;
    this.interestRate = null;
    this.currentPrice = null;
    this.tenureMonths = null;

    const majors = this.getAvailableMajors();
    this.newAccountMajor = majors[0] || '';
    this.onMajorCategoryChange();

    this.showAddAccountModal.set(true);
  }

  onSubTabChange(tab: 'assets' | 'liabilities' | 'performance') {
    this.activeSubTab.set(tab);
    // Reset selection state when switching subtabs
    this.editMode.set(false);
    this.selectedAccountIds.clear();
  }

  toggleEditMode() {
    this.editMode.set(!this.editMode());
    this.selectedAccountIds.clear();
  }

  toggleAccountSelection(id: string) {
    if (this.selectedAccountIds.has(id)) {
      this.selectedAccountIds.delete(id);
    } else {
      this.selectedAccountIds.add(id);
    }
  }

  isAllSelected(): boolean {
    const list = this.filteredAccounts();
    if (list.length === 0) return false;
    return list.every(a => this.selectedAccountIds.has(a.id));
  }

  toggleSelectAll() {
    const list = this.filteredAccounts();
    if (this.isAllSelected()) {
      for (const a of list) {
        this.selectedAccountIds.delete(a.id);
      }
    } else {
      for (const a of list) {
        this.selectedAccountIds.add(a.id);
      }
    }
  }

  deleteSelected() {
    if (this.selectedAccountIds.size === 0) return;
    const ids = this.selectedAccountIds;
    this.wealthService.accounts.update(list => list.filter(a => !ids.has(a.id)));
    this.wealthService.saveUserProfile();
    this.selectedAccountIds.clear();
    this.editMode.set(false);
  }

  filteredAccounts() {
    const list = this.wealthService.computedAccounts();
    if (this.activeSubTab() === 'assets') {
      return list.filter(a => a.category !== 'Liabilities');
    } else {
      return list.filter(a => a.category === 'Liabilities');
    }
  }

  startEditBalance(account: Account) {
    this.editingAccountId.set(account.id);
    this.tempEditBalance = Math.abs(account.startingBalance);
  }

  saveAccountBalance(account: Account) {
    const list = [...this.wealthService.accounts()];
    const idx = list.findIndex(a => a.id === account.id);
    if (idx !== -1) {
      const finalBalance = list[idx].category === 'Liabilities' ? -Math.abs(this.tempEditBalance) : this.tempEditBalance;
      list[idx] = {
        ...list[idx],
        startingBalance: finalBalance
      };
      this.wealthService.accounts.set(list);
      this.wealthService.saveUserProfile();
    }
    this.editingAccountId.set(null);
  }

  deleteAccount(account: Account) {
    this.wealthService.accounts.update(list => list.filter(a => a.id !== account.id));
    this.wealthService.saveUserProfile();
  }

  createAccount() {
    if (!this.newAccountName.trim()) return;

    if (this.wealthService.subscriptionTier() === 'Free' && this.wealthService.accounts().length >= 15) {
      alert('Account limit reached! Free accounts are limited to 15 items. Upgrade to Pro/Plus to unlock unlimited slots.');
      return;
    }
    
    const finalBalance = this.activeSubTab() === 'liabilities' ? -Math.abs(this.newAccountBalance) : this.newAccountBalance;
    
    let mappedCategory: AccountCategory = 'Savings';
    if (this.activeSubTab() === 'liabilities') {
      mappedCategory = 'Liabilities';
    } else {
      const lowerMajor = this.newAccountMajor.toLowerCase();
      if (lowerMajor.includes('fd') || lowerMajor.includes('rd') || lowerMajor.includes('invest') || lowerMajor.includes('alternative')) {
        mappedCategory = 'Investments';
      } else if (lowerMajor.includes('card')) {
        mappedCategory = 'Card';
      } else if (lowerMajor.includes('cash') || lowerMajor.includes('bank') || lowerMajor.includes('saving')) {
        mappedCategory = 'Savings';
      }
    }

    const newAcc: Account = {
      id: `acc-${Date.now()}`,
      name: this.newAccountName,
      category: mappedCategory,
      type: this.newAccountType || 'Savings Account',
      startingBalance: finalBalance,
      investmentType: this.investmentType,
      startDate: this.startDate || undefined,
      purchasePrice: this.purchasePrice ?? undefined,
      units: this.units ?? undefined,
      interestRate: this.interestRate ?? undefined,
      currentPrice: this.currentPrice ?? undefined,
      tenureMonths: this.tenureMonths ?? undefined
    };

    this.wealthService.accounts.update(list => [...list, newAcc]);
    this.wealthService.saveUserProfile();
    
    this.newAccountName = '';
    this.newAccountBalance = 0;
    this.showAddAccountModal.set(false);
  }

  exportToCSV() {
    const list = this.wealthService.accounts();
    let csv = 'Record Type,Name,Category,Type,Amount,Flow,Note,Date\n';
    
    for (const acc of list) {
      csv += `Account,"${acc.name}",${acc.category},"${acc.type}",${acc.startingBalance},,,,\n`;
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'pocketfi_accounts.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  onImportCSV(event: any) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text) {
        this.importService.pendingCSVText.set(text);
        this.router.navigate(['/finances'], {queryParams: {quick_action: 'import'}});
      }
    };
    reader.readAsText(file);
  }
}
