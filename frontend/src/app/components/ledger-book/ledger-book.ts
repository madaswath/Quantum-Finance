import {Component, inject, signal, computed} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {LedgerService} from '../../services/ledger.service';
import {WealthService} from '../../services/wealth.service';
import {AuthService} from '../../services/auth.service';
import {ImportService} from '../../services/import.service';
import {Transaction, Account, AccountCategory} from '../../app';
import {DonutChartComponent} from '../../donut-chart';

@Component({
  selector: 'app-ledger-book',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, DonutChartComponent],
  template: `
    <div class="space-y-6 animate-fade-in">
      <!-- Header Row -->
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h2 class="text-2xl font-bold font-display text-white">Money Workspace</h2>
          <p class="text-xs text-slate-400 font-sans">Unified ledger, budgets, accounts, and financial insights</p>
        </div>
        
        <!-- Main Navigation Tabs -->
        <div class="flex items-center gap-1.5 bg-white/5 border border-white/10 rounded-xl p-1 text-xs font-mono">
          <button (click)="activeMainTab.set('transaction')" [class]="'px-3 py-1.5 rounded-lg cursor-pointer transition-colors flex items-center gap-1.5 ' + (activeMainTab() === 'transaction' ? 'bg-[var(--accent)] text-white font-bold' : 'text-slate-400 hover:text-white')">
            <mat-icon class="scale-75">swap_horiz</mat-icon> Transactions
          </button>
          <button (click)="activeMainTab.set('budget')" [class]="'px-3 py-1.5 rounded-lg cursor-pointer transition-colors flex items-center gap-1.5 ' + (activeMainTab() === 'budget' ? 'bg-[var(--accent)] text-white font-bold' : 'text-slate-400 hover:text-white')">
            <mat-icon class="scale-75">pie_chart</mat-icon> Budgets
          </button>
          <button (click)="activeMainTab.set('account')" [class]="'px-3 py-1.5 rounded-lg cursor-pointer transition-colors flex items-center gap-1.5 ' + (activeMainTab() === 'account' ? 'bg-[var(--accent)] text-white font-bold' : 'text-slate-400 hover:text-white')">
            <mat-icon class="scale-75">account_balance_wallet</mat-icon> Accounts
          </button>
          <button (click)="activeMainTab.set('insight')" [class]="'px-3 py-1.5 rounded-lg cursor-pointer transition-colors flex items-center gap-1.5 ' + (activeMainTab() === 'insight' ? 'bg-[var(--accent)] text-white font-bold' : 'text-slate-400 hover:text-white')">
            <mat-icon class="scale-75">analytics</mat-icon> Insights
          </button>
        </div>
      </div>

      <!-- TAB 1: TRANSACTIONS -->
      @if (activeMainTab() === 'transaction') {
        <div class="space-y-4">
          <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <!-- Transactions Sub-tabs -->
            <div class="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 text-[10px] font-mono">
              <button (click)="activeTxSubTab.set('Exp.')" [class]="'px-2.5 py-1 rounded cursor-pointer transition-colors ' + (activeTxSubTab() === 'Exp.' ? 'bg-rose-500/20 text-rose-400 font-bold border border-rose-500/20' : 'text-slate-400 hover:text-white')">Expenses</button>
              <button (click)="activeTxSubTab.set('Income')" [class]="'px-2.5 py-1 rounded cursor-pointer transition-colors ' + (activeTxSubTab() === 'Income' ? 'bg-emerald-500/20 text-emerald-400 font-bold border border-emerald-500/20' : 'text-slate-400 hover:text-white')">Income</button>
              <button (click)="activeTxSubTab.set('Transfer')" [class]="'px-2.5 py-1 rounded cursor-pointer transition-colors ' + (activeTxSubTab() === 'Transfer' ? 'bg-blue-500/20 text-blue-400 font-bold border border-blue-500/20' : 'text-slate-400 hover:text-white')">Transfers</button>
            </div>

            <!-- Action buttons -->
            <div class="flex gap-2 w-full sm:w-auto">
              <button (click)="exportToCSV()" class="flex-1 sm:flex-none px-3.5 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-bold font-mono border border-white/10 transition-all cursor-pointer">
                Export CSV
              </button>
              <input type="file" (change)="onImportTransactionsCSV($event)" accept=".csv" class="hidden" #txCsvImportInput />
              <button (click)="txCsvImportInput.click()" class="flex-1 sm:flex-none px-3.5 py-2 bg-white/5 hover:bg-white/10 text-white rounded-xl text-xs font-bold font-mono border border-white/10 transition-all cursor-pointer">
                Import CSV
              </button>
              <button (click)="showSmsParser.set(true)" class="flex-1 sm:flex-none px-3.5 py-2 bg-amber-400/10 hover:bg-amber-400/20 text-amber-400 rounded-xl text-xs font-bold font-mono border border-amber-400/30 transition-all cursor-pointer">
                📟 Parse SMS
              </button>
              <button (click)="openAddTxModal()" class="flex-1 sm:flex-none px-3.5 py-2 bg-[var(--accent)] hover:opacity-85 text-white rounded-xl text-xs font-bold font-mono transition-all cursor-pointer">
                + New Record
              </button>
            </div>
          </div>

          <!-- SMS Parser -->
          @if (showSmsParser()) {
            <div class="glass-card rounded-2xl p-6 border border-amber-500/20 bg-amber-500/[0.02] space-y-4 relative overflow-hidden text-[var(--text-main)]">
              <div class="flex items-center justify-between border-b border-[var(--card-border)] pb-2">
                <h3 class="text-sm font-bold text-amber-500 font-mono flex items-center gap-1.5">
                  <mat-icon class="scale-90">terminal</mat-icon> SMS Financial Parser Engine
                </h3>
                <button (click)="showSmsParser.set(false)" class="text-[var(--text-muted)] hover:text-[var(--text-main)] cursor-pointer">
                  <mat-icon class="scale-75">close</mat-icon>
                </button>
              </div>

              <div class="space-y-4 text-xs">
                <p class="text-[var(--text-muted)] font-sans leading-relaxed">Paste your bank transactional SMS notification below to automatically extract flow, amounts, and match rules.</p>
                <div class="flex gap-2 overflow-x-auto pb-1 custom-scrollbar">
                  @for (preset of smsPresets; track preset.label) {
                    <button (click)="applySmsPreset(preset.text)" class="px-2.5 py-1 bg-[var(--text-main)]/[0.04] hover:bg-[var(--text-main)]/[0.08] border border-[var(--card-border)] rounded-lg text-[10px] text-[var(--text-main)] whitespace-nowrap cursor-pointer transition-all">
                      {{ preset.label }}
                    </button>
                  }
                </div>
                <textarea [(ngModel)]="smsInputText" placeholder="Dear Customer, your a/c x123 has been debited/credited..." rows="3" class="w-full bg-[var(--bg-app)] border border-[var(--card-border)] text-[var(--text-main)] placeholder-[var(--text-muted)] focus:border-amber-400 rounded-xl p-3 focus:outline-none font-mono text-[11px]"></textarea>
                <button (click)="parseSMS()" class="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold rounded-xl font-mono cursor-pointer transition-all shadow-md shadow-amber-400/10">
                  Run Parser
                </button>
              </div>
            </div>
          }

          <!-- Transactions list -->
          <div class="glass-card rounded-2xl overflow-hidden border border-[var(--card-border)] bg-[#121620]">
            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs font-sans">
                <thead>
                  <tr class="border-b border-white/5 text-slate-500 font-mono font-bold uppercase tracking-wider">
                    <th class="p-4 pl-6">Date</th>
                    <th class="p-4">Account</th>
                    <th class="p-4">Category</th>
                    <th class="p-4">Subcategory</th>
                    <th class="p-4">Note</th>
                    <th class="p-4 text-right pr-6">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  @for (tx of filteredTransactions(); track tx.id) {
                    <tr class="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td class="p-4 pl-6 text-slate-400 font-mono">{{ tx.createdAt.split('T')[0] }}</td>
                      <td class="p-4 text-slate-300">{{ tx.accountSource }}</td>
                      <td class="p-4 text-slate-300">{{ tx.category }}</td>
                      <td class="p-4 text-slate-400 font-mono">{{ tx.subcategory || '-' }}</td>
                      <td class="p-4 text-slate-400 italic max-w-xs truncate">{{ tx.note || 'No description' }}</td>
                      <td [class]="'p-4 text-right pr-6 font-mono font-bold ' + (tx.flowDirection === 'Income' ? 'text-emerald-400' : tx.flowDirection === 'Transfer' ? 'text-blue-400' : 'text-rose-400')">
                        {{ tx.flowDirection === 'Income' ? '+' : '-' }}₹{{ tx.amount.toLocaleString('en-IN') }}
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="6" class="p-8 text-center text-slate-500">No matching transactions found.</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      }

      <!-- TAB 2: BUDGETS -->
      @if (activeMainTab() === 'budget') {
        <div class="space-y-6">
          <!-- Budget Rollups / Metrics Header -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="glass-card rounded-2xl p-5 border border-white/10 bg-slate-900/50">
              <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">Total Budget Limits</span>
              <h3 class="text-2xl font-bold text-white mt-1">₹{{ totalBudget().toLocaleString('en-IN') }}</h3>
            </div>
            <div class="glass-card rounded-2xl p-5 border border-white/10 bg-slate-900/50">
              <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">Total Spent</span>
              <h3 class="text-2xl font-bold text-emerald-400 mt-1">₹{{ totalSpent().toLocaleString('en-IN') }}</h3>
            </div>
            <div class="glass-card rounded-2xl p-5 border border-white/10 bg-slate-900/50">
              <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold font-bold text-rose-400">Total Overspent</span>
              <h3 class="text-2xl font-bold text-rose-500 mt-1">₹{{ totalOverspent().toLocaleString('en-IN') }}</h3>
            </div>
          </div>

          <!-- Budgets List View (Instead of cards) -->
          <div class="glass-card rounded-2xl border border-[var(--card-border)] bg-[#121620] overflow-hidden">
            <div class="p-4 border-b border-white/5 flex justify-between items-center bg-white/5">
              <h4 class="text-xs font-bold text-white font-mono uppercase tracking-wider">Monthly Category Budgets</h4>
              <button (click)="openAddBudgetModal()" class="px-3 py-1.5 bg-[var(--accent)] hover:opacity-85 text-white rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer">
                + Create Limit
              </button>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs font-sans">
                <thead>
                  <tr class="border-b border-white/5 text-slate-500 font-mono font-bold uppercase tracking-wider">
                    <th class="p-4 pl-6">Category</th>
                    <th class="p-4">Limit (₹)</th>
                    <th class="p-4">Spent (₹)</th>
                    <th class="p-4">Progress</th>
                    <th class="p-4 text-right pr-6">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (item of budgetItems(); track item.category) {
                    <tr class="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td class="p-4 pl-6 text-white font-bold">{{ item.category }}</td>
                      <td class="p-4 font-mono">
                        @if (editingBudgetCategory() === item.category) {
                          <input type="number" [(ngModel)]="editBudgetLimitValue" class="w-20 bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono" />
                        } @else {
                          ₹{{ item.limit.toLocaleString('en-IN') }}
                        }
                      </td>
                      <td class="p-4 font-mono text-slate-300">₹{{ item.spent.toLocaleString('en-IN') }}</td>
                      <td class="p-4">
                        <div class="flex items-center gap-3">
                          <div class="w-32 h-2 rounded-full bg-white/5 overflow-hidden">
                            <div [class]="'h-full rounded-full ' + (item.percent >= 90 ? 'bg-rose-500' : item.percent >= 75 ? 'bg-amber-500' : 'bg-cyan-400')" 
                                 [style.width.%]="Math.min(100, item.percent)"></div>
                          </div>
                          <span class="text-[10px] font-mono text-slate-400">{{ item.percent }}%</span>
                        </div>
                      </td>
                      <td class="p-4 text-right pr-6">
                        @if (editingBudgetCategory() === item.category) {
                          <div class="flex justify-end gap-2">
                            <button (click)="saveBudgetEdit(item.category)" class="text-emerald-400 hover:text-emerald-300 cursor-pointer">Save</button>
                            <button (click)="editingBudgetCategory.set(null)" class="text-slate-400 hover:text-white cursor-pointer">Cancel</button>
                          </div>
                        } @else {
                          <div class="flex justify-end gap-3">
                            <button (click)="startBudgetEdit(item.category, item.limit)" class="text-slate-400 hover:text-white cursor-pointer"><mat-icon class="scale-75">edit</mat-icon></button>
                            <button (click)="deleteBudgetLimit(item.category)" class="text-rose-500 hover:text-rose-400 cursor-pointer"><mat-icon class="scale-75">delete</mat-icon></button>
                          </div>
                        }
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="5" class="p-8 text-center text-slate-500">No budget limits configured. Click '+ Create Limit' to allocate monthly caps.</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      }

      <!-- TAB 3: ACCOUNTS -->
      @if (activeMainTab() === 'account') {
        <div class="space-y-6">
          <div class="glass-card rounded-2xl border border-[var(--card-border)] bg-[#121620] overflow-hidden">
            <div class="p-4 border-b border-white/5 flex justify-between items-center bg-white/5">
              <h4 class="text-xs font-bold text-white font-mono uppercase tracking-wider">All Accounts & Ledger Balances</h4>
              <div class="flex items-center gap-2">
                <input type="file" (change)="onImportAccountsCSV($event)" accept=".csv" class="hidden" #accCsvImportInput />
                <button (click)="accCsvImportInput.click()" class="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-white rounded-lg text-[10px] font-mono font-bold border border-white/10 transition-all cursor-pointer">
                  Import CSV
                </button>
                <button (click)="openAddAccountModal()" class="px-3 py-1.5 bg-[var(--accent)] hover:opacity-85 text-white rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer">
                  + Add Account
                </button>
              </div>
            </div>

            <div class="overflow-x-auto">
              <table class="w-full text-left text-xs font-sans">
                <thead>
                  <tr class="border-b border-white/5 text-slate-500 font-mono font-bold uppercase tracking-wider">
                    <th class="p-4 pl-6">Account Name</th>
                    <th class="p-4">Class</th>
                    <th class="p-4">Type / Subcategory</th>
                    <th class="p-4">Calculators / Compounding</th>
                    <th class="p-4">Balance (₹)</th>
                    <th class="p-4 text-right pr-6">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  @for (acc of wealthService.computedAccounts(); track acc.id) {
                    <tr class="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td class="p-4 pl-6 text-white font-bold">{{ acc.name }}</td>
                      <td class="p-4">
                        <span [class]="'px-2 py-0.5 rounded text-[10px] font-bold ' + (acc.category === 'Liabilities' ? 'bg-rose-500/10 text-rose-400' : 'bg-emerald-500/10 text-emerald-400')">
                          {{ acc.category === 'Liabilities' ? 'Liability' : 'Asset' }}
                        </span>
                      </td>
                      <td class="p-4 text-slate-300">{{ acc.type }}</td>
                      <td class="p-4 text-slate-400 font-mono capitalize">{{ acc.investmentType === 'general' ? 'None (Standard)' : acc.investmentType }}</td>
                      <td class="p-4 font-mono font-bold text-slate-200">
                        ₹{{ Math.abs(acc.startingBalance).toLocaleString('en-IN') }}
                      </td>
                      <td class="p-4 text-right pr-6">
                        <button (click)="deleteAccount(acc.id)" class="text-rose-500 hover:text-rose-400 transition-colors cursor-pointer">
                          <mat-icon class="scale-75">delete_outline</mat-icon>
                        </button>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="6" class="p-8 text-center text-slate-500">No accounts configured yet. Add checking, savings, credit cards, or loans.</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>
      }

      <!-- TAB 4: INSIGHTS -->
      @if (activeMainTab() === 'insight') {
        <div class="space-y-6">
          <!-- Time Period Selectors -->
          <div class="flex items-center justify-between">
            <div class="flex items-center gap-1 bg-white/5 border border-white/10 rounded-lg p-0.5 text-[10px] font-mono">
              <button (click)="selectedInsightsPeriod.set('this_month')" [class]="'px-2.5 py-1 rounded cursor-pointer transition-colors ' + (selectedInsightsPeriod() === 'this_month' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white')">This Month</button>
              <button (click)="selectedInsightsPeriod.set('3m')" [class]="'px-2.5 py-1 rounded cursor-pointer transition-colors ' + (selectedInsightsPeriod() === '3m' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white')">3M</button>
              <button (click)="selectedInsightsPeriod.set('6m')" [class]="'px-2.5 py-1 rounded cursor-pointer transition-colors ' + (selectedInsightsPeriod() === '6m' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white')">6M</button>
              <button (click)="selectedInsightsPeriod.set('12m')" [class]="'px-2.5 py-1 rounded cursor-pointer transition-colors ' + (selectedInsightsPeriod() === '12m' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white')">12M</button>
              <button (click)="selectedInsightsPeriod.set('ytd')" [class]="'px-2.5 py-1 rounded cursor-pointer transition-colors ' + (selectedInsightsPeriod() === 'ytd' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white')">YTD</button>
            </div>
            <span class="text-[10px] text-slate-500 font-mono">Last expense: {{ getLastExpenseDate() }}</span>
          </div>

          <!-- Overview cards -->
          <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div class="glass-card rounded-2xl p-5 border border-white/10 bg-slate-900/50 flex items-center justify-between">
              <div>
                <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">Total Income</span>
                <h3 class="text-2xl font-bold text-white mt-1">₹{{ insightsTotalIncome().toLocaleString('en-IN') }}</h3>
              </div>
              <mat-icon class="text-emerald-400 scale-125">trending_up</mat-icon>
            </div>
            
            <div class="glass-card rounded-2xl p-5 border border-white/10 bg-slate-900/50 flex items-center justify-between">
              <div>
                <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">Total Expenses</span>
                <h3 class="text-2xl font-bold text-white mt-1">₹{{ insightsTotalExpense().toLocaleString('en-IN') }}</h3>
              </div>
              <mat-icon class="text-rose-400 scale-125">trending_down</mat-icon>
            </div>

            <div class="glass-card rounded-2xl p-5 border border-white/10 bg-slate-900/50 flex items-center justify-between">
              <div>
                <span class="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">Net Saved / Invested</span>
                <h3 class="text-2xl font-bold text-cyan-400 mt-1">₹{{ insightsTotalSaved().toLocaleString('en-IN') }}</h3>
              </div>
              <mat-icon class="text-cyan-400 scale-125">savings</mat-icon>
            </div>
          </div>

          <!-- Donut splits -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div class="glass-card rounded-2xl p-6 bg-slate-950/20">
              <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono mb-4">Expenses by Category</h3>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <app-donut-chart [data]="insightsExpenseChartData()"></app-donut-chart>
                <div class="space-y-3.5 flex flex-col justify-center">
                  @for (item of insightsExpenseChartData(); track item.category) {
                    <div class="space-y-1">
                      <div class="flex justify-between text-xs">
                        <span class="text-slate-300">{{ item.category }}</span>
                        <span class="text-slate-400 font-mono">₹{{ item.amount.toLocaleString('en-IN') }}</span>
                      </div>
                      <div class="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                        <div class="h-full bg-rose-500" [style.width.%]="getCategoryPercentage(item.amount, insightsTotalExpense())"></div>
                      </div>
                    </div>
                  }
                </div>
              </div>
            </div>

            <div class="glass-card rounded-2xl p-6 bg-slate-950/20">
              <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono mb-4">Income by Category</h3>
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <app-donut-chart [data]="insightsIncomeChartData()"></app-donut-chart>
                <div class="space-y-3.5 flex flex-col justify-center">
                  @for (item of insightsIncomeChartData(); track item.category) {
                    <div class="space-y-1">
                      <div class="flex justify-between text-xs">
                        <span class="text-slate-300">{{ item.category }}</span>
                        <span class="text-slate-400 font-mono">₹{{ item.amount.toLocaleString('en-IN') }}</span>
                      </div>
                      <div class="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                        <div class="h-full bg-emerald-500" [style.width.%]="getCategoryPercentage(item.amount, insightsTotalIncome())"></div>
                      </div>
                    </div>
                  }
                </div>
              </div>
            </div>
          </div>

          <!-- Trend SVG bar chart -->
          <div class="glass-card rounded-2xl p-6 bg-slate-950/20">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono mb-4">Monthly Trend - Income vs Expenses</h3>
            <div class="relative h-48 w-full flex items-end pt-4">
              <svg class="w-full h-full" viewBox="0 0 400 160" preserveAspectRatio="none">
                <line x1="30" y1="20" x2="390" y2="20" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="70" x2="390" y2="70" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="120" x2="390" y2="120" stroke="rgba(255,255,255,0.05)" stroke-width="1" stroke-dasharray="3"/>
                <line x1="30" y1="140" x2="390" y2="140" stroke="rgba(255,255,255,0.15)" stroke-width="1"/>

                @for (item of insightsTrendData(); track item.label; let idx = $index) {
                  <rect [attr.x]="getInsightsBarX(idx, 0)" [attr.y]="getInsightsBarY(item.income)" 
                        [attr.width]="14" [attr.height]="getInsightsBarHeight(item.income)" 
                        rx="3" fill="#10b981" class="transition-all duration-500 hover:opacity-85"/>

                  <rect [attr.x]="getInsightsBarX(idx, 1)" [attr.y]="getInsightsBarY(item.expense)" 
                        [attr.width]="14" [attr.height]="getInsightsBarHeight(item.expense)" 
                        rx="3" fill="#ef4444" class="transition-all duration-500 hover:opacity-85"/>
                }
              </svg>
            </div>
            
            <div class="flex justify-between items-center text-[10px] font-mono border-t border-white/5 pt-3 mt-2">
              <div class="flex items-center gap-3">
                <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded bg-emerald-500"></span> Income</span>
                <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded bg-rose-500"></span> Expense</span>
              </div>
              
              <div class="flex gap-2">
                @for (item of insightsTrendData(); track item.label) {
                  <span class="text-slate-400">{{ item.label }}</span>
                }
              </div>
            </div>
          </div>

          <!-- Biggest Single Expenses & Category Averages -->
          <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Biggest Expenses -->
            <div class="glass-card rounded-2xl p-6 bg-slate-950/20 overflow-hidden">
              <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono mb-4">Biggest Single Expenses</h3>
              <div class="overflow-x-auto">
                <table class="w-full text-left text-xs font-sans">
                  <thead>
                    <tr class="border-b border-white/5 text-slate-500 font-mono font-bold uppercase">
                      <th class="pb-2">Description</th>
                      <th class="pb-2">Category</th>
                      <th class="pb-2 text-right">Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (tx of biggestSingleExpenses(); track tx.id) {
                      <tr class="border-b border-white/5">
                        <td class="py-2 text-slate-300">{{ tx.note || 'Expense Record' }}</td>
                        <td class="py-2 text-slate-400">{{ tx.category }}</td>
                        <td class="py-2 text-right font-mono font-bold text-rose-400">₹{{ tx.amount.toLocaleString('en-IN') }}</td>
                      </tr>
                    } @empty {
                      <tr>
                        <td colspan="3" class="py-4 text-center text-slate-500">No expenses recorded.</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>

            <!-- Monthly Averages -->
            <div class="glass-card rounded-2xl p-6 bg-slate-950/20">
              <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono mb-4">Monthly Averages By Category</h3>
              <div class="space-y-4">
                @for (item of insightsExpenseChartData(); track item.category) {
                  <div class="flex justify-between items-center text-xs">
                    <span class="text-slate-300">{{ item.category }}</span>
                    <span class="text-slate-400 font-mono font-bold">₹{{ Math.round(item.amount / 3).toLocaleString('en-IN') }}/mo</span>
                  </div>
                } @empty {
                  <p class="text-slate-500 text-center py-4">No categories identified.</p>
                }
              </div>
            </div>
          </div>
        </div>
      }

      <!-- Add Transaction Modal Overlay -->
      @if (showAddTxModal()) {
        <div class="fixed inset-0 bg-[#080b11] z-50 flex items-center justify-center p-4">
          <div class="glass-card rounded-2xl max-w-md w-full p-6 space-y-4 border border-white/15 animate-fade-in bg-[#121620]">
            <div class="flex items-center justify-between border-b border-white/5 pb-2">
              <h3 class="text-base font-bold text-white font-display">New Transaction Record</h3>
              <button (click)="showAddTxModal.set(false)" class="text-slate-400 hover:text-white transition-colors cursor-pointer">
                <mat-icon class="scale-90">close</mat-icon>
              </button>
            </div>

            <div class="space-y-4 text-xs font-sans">
              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Direction</label>
                <div class="grid grid-cols-3 gap-2">
                  <button (click)="changeFlow('Exp.')" [class]="'py-2 rounded-xl border font-bold text-center cursor-pointer transition-all ' + (txFlow() === 'Exp.' ? 'bg-rose-500/10 border-rose-500 text-rose-400' : 'border-white/10 text-slate-400')">Expense</button>
                  <button (click)="changeFlow('Income')" [class]="'py-2 rounded-xl border font-bold text-center cursor-pointer transition-all ' + (txFlow() === 'Income' ? 'bg-emerald-500/10 border-emerald-500 text-emerald-400' : 'border-white/10 text-slate-400')">Income</button>
                  <button (click)="changeFlow('Transfer')" [class]="'py-2 rounded-xl border font-bold text-center cursor-pointer transition-all ' + (txFlow() === 'Transfer' ? 'bg-blue-500/10 border-blue-500 text-blue-400' : 'border-white/10 text-slate-400')">Transfer</button>
                </div>
              </div>

              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Account</label>
                <select [(ngModel)]="txAccount" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-[#080b11] border border-white/10">
                  @for (acc of wealthService.accounts(); track acc.id) {
                    <option [value]="acc.name">{{ acc.name }}</option>
                  }
                </select>
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Category</label>
                  <select [(ngModel)]="txCategory" (change)="onCategoryChange()" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-[#080b11] border border-white/10">
                    @for (cat of getAvailableCategories(); track cat) {
                      <option [value]="cat">{{ cat }}</option>
                    }
                  </select>
                </div>
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Subcategory</label>
                  <select [(ngModel)]="txSubcategory" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-[#080b11] border border-white/10">
                    @for (sub of getAvailableSubcategories(); track sub) {
                      <option [value]="sub">{{ sub }}</option>
                    }
                  </select>
                </div>
              </div>

              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Amount (₹)</label>
                <input type="number" [(ngModel)]="txAmount" placeholder="e.g. 500" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
              </div>

              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Notes</label>
                <input type="text" [(ngModel)]="txNote" placeholder="Additional details..." class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
              </div>
            </div>

            <div class="pt-2 flex gap-3">
              <button (click)="showAddTxModal.set(false)" class="flex-1 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 font-bold transition-all cursor-pointer">
                Cancel
              </button>
              <button (click)="createTransaction()" class="flex-1 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-cyan-400/10">
                Save Record
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Add Budget Modal Overlay -->
      @if (showAddBudgetModal()) {
        <div class="fixed inset-0 bg-[#080b11] z-50 flex items-center justify-center p-4">
          <div class="glass-card rounded-2xl max-w-md w-full p-6 space-y-4 border border-white/15 animate-fade-in bg-[#0c1017]">
            <div class="flex items-center justify-between border-b border-white/5 pb-2">
              <h3 class="text-base font-bold text-white font-display">Create Budget Limit</h3>
              <button (click)="showAddBudgetModal.set(false)" class="text-slate-400 hover:text-white transition-colors cursor-pointer">
                <mat-icon class="scale-90">close</mat-icon>
              </button>
            </div>

            <div class="space-y-4 text-xs font-sans">
              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Category</label>
                <select [(ngModel)]="newBudgetCategory" (change)="onBudgetCategoryChange()" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-slate-900 border border-white/10">
                  <option value="" disabled selected>Select category...</option>
                  @for (cat of getMajorBudgetCategories(); track cat) {
                    <option [value]="cat">{{ cat }}</option>
                  }
                </select>
              </div>

              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Subcategory (Optional)</label>
                <select [(ngModel)]="newBudgetSubcategory" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-slate-900 border border-white/10">
                  <option value="">All Subcategories</option>
                  @for (sub of getBudgetSubcategories(); track sub) {
                    <option [value]="sub">{{ sub }}</option>
                  }
                </select>
              </div>

              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Limit Amount (₹)</label>
                <input type="number" [(ngModel)]="newBudgetLimit" placeholder="e.g. 10000" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
              </div>
            </div>

            <div class="pt-2 flex gap-3">
              <button (click)="showAddBudgetModal.set(false)" class="flex-1 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 font-bold transition-all cursor-pointer">
                Cancel
              </button>
              <button (click)="saveBudgetLimit()" [disabled]="!newBudgetCategory || newBudgetLimit <= 0" class="flex-1 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-cyan-400/10 disabled:opacity-50">
                Save Budget
              </button>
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

            <div class="space-y-4 text-xs font-sans">
              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Account Name</label>
                <input type="text" [(ngModel)]="newAccountName" placeholder="e.g. ICICI Savings" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
              </div>

              <div class="grid grid-cols-2 gap-3">
                <div class="space-y-1">
                  <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Category Class</label>
                  <select [(ngModel)]="newAccountClass" (change)="onAccountClassChange()" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-[#080b11] border border-white/10">
                    <option value="assets">Asset</option>
                    <option value="liabilities">Liability</option>
                  </select>
                </div>

                <div class="space-y-1">
                  <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Major Category</label>
                  <select [(ngModel)]="newAccountMajor" (change)="onAccountMajorChange()" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-[#080b11] border border-white/10">
                    @for (major of getAccountMajors(); track major) {
                      <option [value]="major">{{ major }}</option>
                    }
                  </select>
                </div>
              </div>

              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Type / Subcategory</label>
                <select [(ngModel)]="newAccountType" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-[#080b11] border border-white/10">
                  @for (t of getAccountTypes(); track t) {
                    <option [value]="t">{{ t }}</option>
                  }
                </select>
              </div>

              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Starting Balance (₹)</label>
                <input type="number" [(ngModel)]="newAccountBalance" placeholder="e.g. 50000" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
              </div>
            </div>

            <div class="pt-2 flex gap-3">
              <button (click)="showAddAccountModal.set(false)" class="flex-1 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 font-bold transition-all cursor-pointer">
                Cancel
              </button>
              <button (click)="saveNewAccount()" class="flex-1 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-cyan-400/10">
                Save Account
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class LedgerBookComponent {
  ledgerService = inject(LedgerService);
  wealthService = inject(WealthService);
  authService = inject(AuthService);
  importService = inject(ImportService);
  Math = Math;

  activeMainTab = signal<'transaction' | 'budget' | 'account' | 'insight'>('transaction');
  activeTxSubTab = signal<'Income' | 'Exp.' | 'Transfer'>('Exp.');

  showSmsParser = signal<boolean>(false);
  showAddTxModal = signal<boolean>(false);
  showAddBudgetModal = signal<boolean>(false);
  showAddAccountModal = signal<boolean>(false);

  // SMS Parser
  smsInputText = '';
  smsPresets = [
    { label: '🍜 Chai Kings', text: 'Dear Customer, transaction of Rs. 180 spent successfully at Chai Kings tea shop.' },
    { label: '🧘🏼 Pharmacy', text: 'Debited from Card for Rs. 2200.00 at Apollo Pharmacy info: Appa BP machine.' },
    { label: '🚗 Uber', text: 'Thank you for using ICICI Bank Card for Rs. 620.00 at UBER INDIA.' },
    { label: '💼 Salary', text: 'Dear Customer, your account has been credited with Salary of Rs. 180000.00' }
  ];

  // Transaction Form fields
  txFlow = signal<'Income' | 'Exp.' | 'Transfer'>('Exp.');
  txAccount = 'Cash';
  txCategory = 'Food';
  txSubcategory = '';
  txAmount: number | null = null;
  txNote = '';

  // Budget Form fields
  newBudgetCategory = '';
  newBudgetSubcategory = '';
  newBudgetLimit = 0;
  editingBudgetCategory = signal<string | null>(null);
  editBudgetLimitValue = 0;

  // Account Form fields
  newAccountName = '';
  newAccountClass = 'assets';
  newAccountMajor = '';
  newAccountType = '';
  newAccountBalance = 0;

  // Tab Filtering for transactions
  filteredTransactions = computed(() => {
    const list = this.ledgerService.transactions();
    const flow = this.activeTxSubTab();
    return list.filter(t => t.flowDirection === flow);
  });

  applySmsPreset(text: string) {
    this.smsInputText = text;
  }

  getAvailableCategories(): string[] {
    const tree = this.wealthService.customCategories();
    const flow = this.txFlow();
    if (flow === 'Income') return Object.keys(tree.income || {});
    if (flow === 'Exp.') return Object.keys(tree.expense || {});
    return ['Transfer'];
  }

  getAvailableSubcategories(): string[] {
    const tree = this.wealthService.customCategories();
    const flow = this.txFlow();
    if (flow === 'Income') return (tree.income || {})[this.txCategory] || [];
    if (flow === 'Exp.') return (tree.expense || {})[this.txCategory] || [];
    return ['General'];
  }

  onCategoryChange() {
    const subs = this.getAvailableSubcategories();
    this.txSubcategory = subs[0] || 'General';
  }

  changeFlow(flow: 'Income' | 'Exp.' | 'Transfer') {
    this.txFlow.set(flow);
    const cats = this.getAvailableCategories();
    this.txCategory = cats[0] || 'General';
    this.onCategoryChange();
  }

  openAddTxModal() {
    const accs = this.wealthService.accounts();
    if (accs.length > 0) this.txAccount = accs[0].name;
    this.changeFlow('Exp.');
    this.txAmount = null;
    this.txNote = '';
    this.showAddTxModal.set(true);
  }

  async parseSMS() {
    if (!this.smsInputText.trim()) return;
    const text = this.smsInputText;
    let flow: 'Income' | 'Exp.' = 'Exp.';
    if (text.toLowerCase().includes('credited') || text.toLowerCase().includes('received')) flow = 'Income';
    
    let amt = 0;
    const amtMatch = text.match(/(?:Rs\.?|INR)\s*([0-9,]+(?:\.[0-9]+)?)/i);
    if (amtMatch) amt = parseFloat(amtMatch[1].replace(/,/g, ''));
    
    let note = 'SMS Auto Parse';
    const noteMatch = text.match(/(?:at|info:)\s*([A-Za-z0-9\s]+?)(?:\.|\s+for|$)/i);
    if (noteMatch) note = noteMatch[1].trim();

    this.ledgerService.addTransaction({
      id: `tx-sms-${Date.now()}`,
      accountSource: 'Cash',
      category: flow === 'Income' ? 'Salary' : 'General',
      subcategory: 'SMS Input',
      note: note,
      amount: amt || 100,
      flowDirection: flow,
      createdAt: new Date().toISOString()
    });
    this.smsInputText = '';
    this.showSmsParser.set(false);
  }

  createTransaction() {
    if (!this.txAmount || this.txAmount <= 0) return;
    this.ledgerService.addTransaction({
      id: `tx-${Date.now()}`,
      accountSource: this.txAccount,
      category: this.txCategory,
      subcategory: this.txSubcategory || 'General',
      note: this.txNote,
      amount: this.txAmount,
      flowDirection: this.txFlow(),
      createdAt: new Date().toISOString()
    });
    this.txAmount = null;
    this.txNote = '';
    this.showAddTxModal.set(false);
  }

  exportToCSV() {
    const list = this.ledgerService.transactions();
    let csv = 'date,description,amount,currency,type,category,from_account,notes\n';
    for (const tx of list) {
      csv += `${tx.createdAt.split('T')[0]},"${tx.note || ''}",${tx.amount},INR,${tx.flowDirection},${tx.category},"${tx.accountSource}",""\n`;
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.setAttribute('download', 'transactions.csv');
    link.click();
  }

  // --- Budget Methods ---
  getMajorBudgetCategories(): string[] {
    return Object.keys(this.wealthService.customCategories().expense || {});
  }

  getBudgetSubcategories(): string[] {
    if (!this.newBudgetCategory) return [];
    return (this.wealthService.customCategories().expense || {})[this.newBudgetCategory] || [];
  }

  onBudgetCategoryChange() {
    this.newBudgetSubcategory = '';
  }

  openAddBudgetModal() {
    this.newBudgetCategory = '';
    this.newBudgetSubcategory = '';
    this.newBudgetLimit = 0;
    this.showAddBudgetModal.set(true);
  }

  saveBudgetLimit() {
    if (!this.newBudgetCategory || this.newBudgetLimit <= 0) return;
    const key = this.newBudgetSubcategory ? `${this.newBudgetCategory} - ${this.newBudgetSubcategory}` : this.newBudgetCategory;
    this.ledgerService.categoryBudgets.update(budgets => {
      const updated = {
        ...budgets,
        [key]: this.newBudgetLimit
      };
      this.wealthService.saveUserProfile({ categoryBudgets: updated });
      return updated;
    });
    this.showAddBudgetModal.set(false);
  }

  startBudgetEdit(category: string, limit: number) {
    this.editingBudgetCategory.set(category);
    this.editBudgetLimitValue = limit;
  }

  saveBudgetEdit(category: string) {
    this.ledgerService.categoryBudgets.update(budgets => {
      const updated = {
        ...budgets,
        [category]: this.editBudgetLimitValue
      };
      this.wealthService.saveUserProfile({ categoryBudgets: updated });
      return updated;
    });
    this.editingBudgetCategory.set(null);
  }

  deleteBudgetLimit(category: string) {
    this.ledgerService.categoryBudgets.update(budgets => {
      const updated = { ...budgets };
      delete updated[category];
      this.wealthService.saveUserProfile({ categoryBudgets: updated });
      return updated;
    });
  }

  budgetItems = computed(() => {
    const budgets = this.ledgerService.categoryBudgets();
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Exp.');

    const rollups: Record<string, { limit: number; spent: number }> = {};

    for (const [key, limit] of Object.entries(budgets)) {
      const major = key.includes(' - ') ? key.split(' - ')[0] : key;
      if (!rollups[major]) {
        rollups[major] = { limit: 0, spent: 0 };
      }
      rollups[major].limit += limit;
    }

    for (const major of Object.keys(rollups)) {
      const spent = txs.filter(t => t.category.toLowerCase() === major.toLowerCase()).reduce((sum, t) => sum + t.amount, 0);
      rollups[major].spent = spent;
    }

    return Object.entries(rollups).map(([category, { limit, spent }]) => {
      const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const remaining = limit - spent;
      return { category, limit, spent, percent, remaining };
    });
  });

  // Rollup Totals
  totalBudget = computed(() => this.budgetItems().reduce((sum, item) => sum + item.limit, 0));
  totalSpent = computed(() => this.budgetItems().reduce((sum, item) => sum + item.spent, 0));
  totalOverspent = computed(() => this.budgetItems().reduce((sum, item) => sum + (item.remaining < 0 ? Math.abs(item.remaining) : 0), 0));

  // --- Account Methods ---
  getAccountMajors(): string[] {
    const tree = this.wealthService.customCategories();
    return Object.keys(tree[this.newAccountClass as 'assets' | 'liabilities'] || {});
  }

  getAccountTypes(): string[] {
    if (!this.newAccountMajor) return [];
    const tree = this.wealthService.customCategories();
    return (tree[this.newAccountClass as 'assets' | 'liabilities'] || {})[this.newAccountMajor] || [];
  }

  onAccountClassChange() {
    this.newAccountMajor = this.getAccountMajors()[0] || '';
    this.onAccountMajorChange();
  }

  onAccountMajorChange() {
    this.newAccountType = this.getAccountTypes()[0] || '';
  }

  openAddAccountModal() {
    this.newAccountName = '';
    this.newAccountClass = 'assets';
    this.newAccountBalance = 0;
    this.onAccountClassChange();
    this.showAddAccountModal.set(true);
  }

  saveNewAccount() {
    if (!this.newAccountName.trim()) return;

    let mappedCategory: AccountCategory = 'Savings';
    if (this.newAccountClass === 'liabilities') {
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

    const finalBalance = this.newAccountClass === 'liabilities' ? -Math.abs(this.newAccountBalance) : this.newAccountBalance;

    const newAcc: Account = {
      id: `acc-${Date.now()}`,
      name: this.newAccountName,
      category: mappedCategory,
      type: this.newAccountType || 'Savings Account',
      startingBalance: finalBalance,
      investmentType: 'general'
    };

    this.wealthService.accounts.update(list => [...list, newAcc]);
    this.wealthService.saveUserProfile();
    this.showAddAccountModal.set(false);
  }

  deleteAccount(id: string) {
    if (!confirm('Are you sure you want to delete this account?')) return;
    this.wealthService.accounts.update(list => list.filter(a => a.id !== id));
    this.wealthService.saveUserProfile();
  }

  // --- Insight helper ---
  selectedInsightsPeriod = signal<'this_month' | '3m' | '6m' | '12m' | 'ytd'>('this_month');

  getLastExpenseDate(): string {
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Exp.');
    if (txs.length === 0) return 'No expenses';
    const last = txs[txs.length - 1];
    return new Date(last.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  insightsFilteredTransactions = computed(() => {
    const txs = this.ledgerService.transactions();
    const period = this.selectedInsightsPeriod();
    const now = new Date();
    
    let cutoff = new Date();
    if (period === 'this_month') {
      cutoff = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (period === '3m') {
      cutoff = new Date(now.getFullYear(), now.getMonth() - 3, 1);
    } else if (period === '6m') {
      cutoff = new Date(now.getFullYear(), now.getMonth() - 6, 1);
    } else if (period === '12m') {
      cutoff = new Date(now.getFullYear(), now.getMonth() - 12, 1);
    } else if (period === 'ytd') {
      cutoff = new Date(now.getFullYear(), 0, 1);
    }

    return txs.filter(t => new Date(t.createdAt) >= cutoff);
  });

  insightsTotalIncome = computed(() => {
    return this.insightsFilteredTransactions()
      .filter(t => t.flowDirection === 'Income')
      .reduce((sum, t) => sum + t.amount, 0);
  });

  insightsTotalExpense = computed(() => {
    return this.insightsFilteredTransactions()
      .filter(t => t.flowDirection === 'Exp.')
      .reduce((sum, t) => sum + t.amount, 0);
  });

  insightsTotalSaved = computed(() => {
    return this.insightsTotalIncome() - this.insightsTotalExpense();
  });

  insightsExpenseChartData = computed(() => {
    const txs = this.insightsFilteredTransactions().filter(t => t.flowDirection === 'Exp.');
    const catMap: Record<string, number> = {};
    for (const t of txs) {
      catMap[t.category] = (catMap[t.category] || 0) + t.amount;
    }
    return Object.entries(catMap).map(([category, amount]) => ({ category, amount }));
  });

  insightsIncomeChartData = computed(() => {
    const txs = this.insightsFilteredTransactions().filter(t => t.flowDirection === 'Income');
    const catMap: Record<string, number> = {};
    for (const t of txs) {
      catMap[t.category] = (catMap[t.category] || 0) + t.amount;
    }
    return Object.entries(catMap).map(([category, amount]) => ({ category, amount }));
  });

  getCategoryPercentage(amount: number, total: number): number {
    if (total <= 0) return 0;
    return Math.round((amount / total) * 100);
  }

  biggestSingleExpenses = computed(() => {
    return [...this.insightsFilteredTransactions()]
      .filter(t => t.flowDirection === 'Exp.')
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);
  });

  insightsTrendData = computed(() => {
    const txs = this.ledgerService.transactions();
    const period = this.selectedInsightsPeriod();
    const now = new Date();
    
    let monthCount = 3;
    if (period === '6m') monthCount = 6;
    else if (period === '12m') monthCount = 12;
    else if (period === 'ytd') monthCount = now.getMonth() + 1;
    else if (period === 'this_month') monthCount = 3;

    const data: { label: string; income: number; expense: number }[] = [];

    for (let i = monthCount - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const label = d.toLocaleString('default', { month: 'short' });
      
      const monthlyTxs = txs.filter(t => {
        const txDate = new Date(t.createdAt);
        return txDate.getFullYear() === d.getFullYear() && txDate.getMonth() === d.getMonth();
      });

      const income = monthlyTxs.filter(t => t.flowDirection === 'Income').reduce((sum, t) => sum + t.amount, 0);
      const expense = monthlyTxs.filter(t => t.flowDirection === 'Exp.').reduce((sum, t) => sum + t.amount, 0);

      data.push({ label, income, expense });
    }

    return data;
  });

  getInsightsBarX(idx: number, barType: number): number {
    const count = this.insightsTrendData().length;
    const spacing = 360 / Math.max(1, count);
    return 30 + (idx * spacing) + (barType * 16);
  }

  getInsightsBarY(value: number): number {
    const max = this.getInsightsMaxTrendValue() || 1;
    const height = (value / max) * 110;
    return 140 - height;
  }

  getInsightsBarHeight(value: number): number {
    const max = this.getInsightsMaxTrendValue() || 1;
    return (value / max) * 110;
  }

  getInsightsMaxTrendValue(): number {
    let max = 1000;
    for (const item of this.insightsTrendData()) {
      if (item.income > max) max = item.income;
      if (item.expense > max) max = item.expense;
    }
    return max;
  }

  getPercentOfNetWorth(val: number): number {
    const nw = this.wealthService.netWorthValue() || 1;
    return Math.max(0, Math.min(100, Math.round((Math.abs(val) / nw) * 100)));
  }

  onImportTransactionsCSV(event: any) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text) {
        const count = this.importService.importTransactionsFromCSV(text);
        this.ledgerService.loadTransactions();
        alert(`Successfully imported ${count} transactions from CSV.`);
      }
    };
    reader.readAsText(file);
  }

  onImportAccountsCSV(event: any) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (text) {
        const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
        const accountsList: Account[] = [];
        const startIdx = lines[0].toLowerCase().includes('name') ? 1 : 0;
        for (let i = startIdx; i < lines.length; i++) {
          const parts = lines[i].split(',').map(p => p.replace(/^["']|["']$/g, '').trim());
          if (parts.length >= 5) {
            const name = parts[1];
            const category = parts[2] as AccountCategory;
            const type = parts[3];
            const balance = parseFloat(parts[4]) || 0;
            accountsList.push({
              id: `acc-imported-${Date.now()}-${i}`,
              name,
              category,
              type,
              startingBalance: balance,
              investmentType: 'general'
            });
          }
        }
        if (accountsList.length > 0) {
          this.wealthService.accounts.update(list => [...list, ...accountsList]);
          this.wealthService.saveUserProfile();
          alert(`Successfully imported ${accountsList.length} accounts from CSV.`);
        } else {
          alert('No accounts found or invalid CSV format.');
        }
      }
    };
    reader.readAsText(file);
  }
}
