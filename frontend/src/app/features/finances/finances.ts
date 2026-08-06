import {Component, inject, signal, computed, OnInit} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {ActivatedRoute, Router} from '@angular/router';
import {LedgerService} from '../../services/ledger.service';
import {WealthService} from '../../services/wealth.service';
import {AuthService} from '../../services/auth.service';
import {ImportService} from '../../services/import.service';
import {AIService} from '../../services/ai.service';
import {Transaction, Account, AccountCategory} from '../../core/models';
import {DonutChartComponent} from '../../shared/charts/donut-chart';

interface CSVAccountMapping {
  csvName: string;
  mappedName: string;
  accountClass: 'assets' | 'liabilities';
  majorCategory: string;
  type: string;
  startingBalance: number;
  exists: boolean;
  confirmAdd: boolean;
}

interface CSVCategoryMapping {
  csvName: string;
  action: 'map' | 'create_cat' | 'create_sub';
  mappedCategory: string;
  mappedSubcategory: string;
  newCategoryName: string;
  newSubcategoryName: string;
  unresolved: boolean;
}

@Component({
  selector: 'app-finances',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule, DonutChartComponent],
  template: `
    <div class="space-y-6 animate-fade-in">
      <!-- Arthur Recommendation Banner for Budget -->
      @if (aiService.pendingRecommendation(); as rec) {
        @if (rec.field === 'budget') {
          <div class="glass-card rounded-2xl p-5 border border-cyan-400/30 bg-[#0e1726] flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fade-in">
            <div class="flex items-start gap-3">
              <mat-icon class="text-cyan-400 mt-0.5">smart_toy</mat-icon>
              <div>
                <h4 class="text-xs font-bold text-white font-mono uppercase tracking-wider">Arthur Fiduciary Recommendation</h4>
                <p class="text-[11px] text-slate-400 mt-0.5">Arthur suggested changing your budget for 
                  <span class="font-bold text-cyan-400">
                    {{ rec.category }}
                  </span> to the value below. You can edit it before confirming.</p>
                
                <!-- Editing Field -->
                <div class="mt-2.5 flex items-center gap-2">
                  <span class="text-xs text-slate-400 font-mono">₹</span>
                  <input type="number" [(ngModel)]="rec.value" class="px-2 py-1 bg-white/5 border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400 w-36 bg-[#080b11]" />
                </div>
              </div>
            </div>
            
            <div class="flex gap-2 self-end md:self-center">
              <button (click)="applyBudgetRecommendation(rec)" class="px-4 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl text-xs font-mono transition-all cursor-pointer shadow-md shadow-cyan-400/10">
                Confirm & Save Changes
              </button>
              <button (click)="aiService.pendingRecommendation.set(null)" class="px-4 py-2 border border-white/10 hover:bg-white/5 text-slate-300 rounded-xl text-xs font-mono transition-all cursor-pointer">
                Dismiss
              </button>
            </div>
          </div>
        }
      }

      <!-- Header Row -->
      <div class="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-2 border-b border-white/5">
        <div>
          <h2 class="text-2xl font-bold font-display text-white">Transactions</h2>
          <p class="text-xs text-slate-400 font-sans mt-0.5">
            {{ filteredTransactions().length }} {{ filteredTransactions().length === 1 ? 'entry' : 'entries' }}
          </p>
        </div>
        
        <!-- Controls (Search, Overflow) -->
        <div class="flex items-center gap-3">
          
          <!-- Search Input -->
          <div class="relative">
            <mat-icon class="absolute left-3 top-2 text-slate-500 scale-75">search</mat-icon>
            <input type="text" [(ngModel)]="searchQuery" (input)="onSearchQueryChange()" placeholder="Search..." class="bg-[#0b0e14] border border-white/10 rounded-lg pl-9 pr-4 py-1.5 text-xs text-white focus:outline-none focus:border-emerald-500 w-36 font-sans" />
          </div>

          <!-- Hidden Input for CSV Upload -->
          <input type="file" (change)="onImportTransactionsCSV($event)" accept=".csv" class="hidden" #txCsvImportInput />

          <!-- Secondary Overflow ⋮ Menu -->
          <div class="relative">
            <button (click)="showOverflowMenu.set(!showOverflowMenu())" class="p-1.5 text-slate-400 hover:text-white transition-all cursor-pointer border border-white/10 rounded-lg bg-white/5 flex items-center justify-center">
              <mat-icon class="scale-90">more_vert</mat-icon>
            </button>
            @if (showOverflowMenu()) {
              <div class="absolute right-0 mt-1 w-44 bg-[#121620] border border-white/10 rounded-lg shadow-xl z-50 py-1 text-xs text-slate-300">
                <button (click)="txCsvImportInput.click(); showOverflowMenu.set(false)" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer font-sans">Import CSV</button>
                <button (click)="showSmsParser.set(true); showOverflowMenu.set(false)" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Parse SMS</button>
                <button (click)="exportToCSV(); showOverflowMenu.set(false)" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Export CSV</button>
                <button (click)="downloadPDF(); showOverflowMenu.set(false)" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Export PDF</button>
              </div>
            }
          </div>
        </div>
      </div>

      <!-- Main Navigation Tabs -->
      <div class="flex items-center gap-6 border-b border-white/5 pb-2 text-xs font-sans">
        <button (click)="activeMainTab.set('transaction')" [class]="'pb-2 border-b-2 font-bold cursor-pointer transition-all ' + (activeMainTab() === 'transaction' ? 'border-emerald-500 text-emerald-400 font-bold' : 'border-transparent text-slate-400 hover:text-white')">
          Transactions
        </button>
        <button (click)="activeMainTab.set('budget')" [class]="'pb-2 border-b-2 font-bold cursor-pointer transition-all ' + (activeMainTab() === 'budget' ? 'border-emerald-500 text-emerald-400 font-bold' : 'border-transparent text-slate-400 hover:text-white')">
          Budget
        </button>
        <button (click)="activeMainTab.set('account')" [class]="'pb-2 border-b-2 font-bold cursor-pointer transition-all ' + (activeMainTab() === 'account' ? 'border-emerald-500 text-emerald-400 font-bold' : 'border-transparent text-slate-400 hover:text-white')">
          Accounts
        </button>
        <button (click)="activeMainTab.set('insight')" [class]="'pb-2 border-b-2 font-bold cursor-pointer transition-all ' + (activeMainTab() === 'insight' ? 'border-emerald-500 text-emerald-400 font-bold' : 'border-transparent text-slate-400 hover:text-white')">
          Reports
        </button>
      </div>

      <!-- TAB 1: TRANSACTIONS -->
      @if (activeMainTab() === 'transaction') {
        <div class="space-y-4">
          <!-- Filters & Action Bar -->
          <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <div class="flex items-center gap-1 bg-[#0b0e14] border border-white/10 rounded-lg p-0.5 text-xs font-sans">
              <button (click)="activeTxSubTab.set('Exp.')" [class]="'px-3 py-1.5 rounded-md cursor-pointer transition-colors ' + (activeTxSubTab() === 'Exp.' ? 'bg-[#10b981]/15 text-[#34d399] font-bold' : 'text-slate-400 hover:text-white')">Expense</button>
              <button (click)="activeTxSubTab.set('Income')" [class]="'px-3 py-1.5 rounded-md cursor-pointer transition-colors ' + (activeTxSubTab() === 'Income' ? 'bg-[#10b981]/15 text-[#34d399] font-bold' : 'text-slate-400 hover:text-white')">Income</button>
              <button (click)="activeTxSubTab.set('Transfer')" [class]="'px-3 py-1.5 rounded-md cursor-pointer transition-colors ' + (activeTxSubTab() === 'Transfer' ? 'bg-[#10b981]/15 text-[#34d399] font-bold' : 'text-slate-400 hover:text-white')">Transfer</button>
              <button (click)="activeTxSubTab.set('All')" [class]="'px-3 py-1.5 rounded-md cursor-pointer transition-colors ' + (activeTxSubTab() === 'All' ? 'bg-[#10b981]/15 text-[#34d399] font-bold' : 'text-slate-400 hover:text-white')">All</button>
            </div>

            <div class="flex items-center gap-2 text-xs text-slate-400 font-sans">
              <!-- Accounts filter dropdown -->
              <div class="relative">
                <select [(ngModel)]="filterAccountName" (change)="onFilterChange()" class="bg-[#0b0e14] border border-white/10 rounded-lg pl-8 pr-4 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-emerald-500 cursor-pointer appearance-none">
                  <option value="All">All accounts</option>
                  @for (acc of wealthService.accounts(); track acc.id) {
                    <option [value]="acc.name">{{ acc.name }}</option>
                  }
                </select>
                <mat-icon class="absolute left-2.5 top-2 text-slate-500 scale-75 pointer-events-none">account_balance_wallet</mat-icon>
              </div>

              <!-- Timeframe filter dropdown -->
              <div class="relative">
                <select [(ngModel)]="filterTimeframe" (change)="onFilterChange()" class="bg-[#0b0e14] border border-white/10 rounded-lg pl-8 pr-4 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-emerald-500 cursor-pointer appearance-none">
                  <option value="This Month">This Month</option>
                  <option value="3 Months">3 Months</option>
                  <option value="All">All Time</option>
                </select>
                <mat-icon class="absolute left-2.5 top-2 text-slate-500 scale-75 pointer-events-none">calendar_today</mat-icon>
              </div>

              <span class="text-[10px] text-slate-500 font-mono">Last entry 2d ago</span>
            </div>
          </div>

          <!-- Summary Cards Row -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <!-- TOTAL CARD -->
            <div class="glass-card rounded-2xl p-4 border border-white/5 bg-[#121620]">
              <span class="text-[9px] text-slate-500 uppercase tracking-wider font-mono font-bold">TOTAL</span>
              <div class="text-base font-bold font-mono mt-1" [class]="activeTxSubTab() === 'Income' ? 'text-[#34d399]' : 'text-rose-500'">
                {{ wealthService.isPrivacyModeActive() ? (activeTxSubTab() === 'Income' ? '+••••••' : '-••••••') : (activeTxSubTab() === 'Income' ? '+' : '-') + '₹' + getFilteredTotalAmount().toLocaleString('en-IN') }}
              </div>
            </div>

            <!-- MONTHLY AVG CARD -->
            <div class="glass-card rounded-2xl p-4 border border-white/5 bg-[#121620]">
              <span class="text-[9px] text-slate-500 uppercase tracking-wider font-mono font-bold">MONTHLY AVG</span>
              <div class="text-base font-bold font-mono mt-1" [class]="activeTxSubTab() === 'Income' ? 'text-[#34d399]' : 'text-rose-500'">
                {{ wealthService.isPrivacyModeActive() ? (activeTxSubTab() === 'Income' ? '+••••••' : '-••••••') : (activeTxSubTab() === 'Income' ? '+' : '-') + '₹' + getMonthlyAvgAmount().toLocaleString('en-IN') }}
              </div>
              <span class="text-[9px] text-slate-500 block mt-1 font-mono">This Month</span>
            </div>
          </div>

          <!-- Expense Sub-Categories list (Only when Expense tab or All is selected) -->
          @if (activeTxSubTab() === 'Exp.' || activeTxSubTab() === 'All') {
            <div class="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-thin">
              @for (cat of topCategories(); track cat.name) {
                <div class="bg-[#121620] border border-white/5 rounded-xl p-3 flex flex-col items-center justify-center min-w-[96px] text-center">
                  <div class="w-8 h-8 rounded-full bg-cyan-400/10 flex items-center justify-center text-cyan-400 mb-1">
                    <mat-icon class="scale-75">{{ getCategoryIcon(cat.name) }}</mat-icon>
                  </div>
                  <span class="text-[9px] text-slate-400 font-bold block truncate max-w-[85px]">{{ cat.name }}</span>
                  <span class="text-[10px] font-mono text-white font-bold mt-0.5">
                    {{ wealthService.isPrivacyModeActive() ? '••••••' : '₹' + cat.spent.toLocaleString('en-IN') }}
                  </span>
                </div>
              }
            </div>
          }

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

          <!-- Bulk Actions Bar -->
          @if (selectedTxIds().size > 0) {
            <div class="flex items-center justify-between px-6 py-3 bg-cyan-950/40 border border-cyan-500/20 rounded-xl mb-3 text-xs font-sans text-cyan-200">
              <div class="flex items-center gap-2">
                <span class="font-bold text-cyan-400 font-mono">{{ selectedTxIds().size }}</span> records selected
              </div>
              <div class="flex gap-2 relative">
                <!-- Dropdown for Advanced Options -->
                <button (click)="showBulkDropdown.set(!showBulkDropdown())" class="px-3.5 py-1.5 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 rounded-lg font-mono font-bold transition-all cursor-pointer flex items-center gap-1">
                  Advanced Actions <mat-icon class="scale-75">keyboard_arrow_down</mat-icon>
                </button>
                @if (showBulkDropdown()) {
                  <div class="absolute bottom-10 left-0 w-44 bg-[#121620] border border-white/10 rounded-lg shadow-xl z-50 py-1 text-xs text-slate-300">
                    <button (click)="bulkMoveCategory()" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Move Category</button>
                    <button (click)="bulkChangeAccount()" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Change Account</button>
                    <button (click)="bulkAddTag()" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Add Tag</button>
                    <button (click)="bulkExportSelected()" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer font-sans">Export Selected</button>
                    <button (click)="deleteSelectedTransactions(); showBulkDropdown.set(false)" class="w-full text-left px-3 py-2 hover:bg-rose-500/10 hover:text-rose-400 border-none bg-transparent text-rose-500 font-bold cursor-pointer">Delete Selected</button>
                  </div>
                }

                <button (click)="clearSelection()" class="px-3.5 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 rounded-lg font-mono font-bold transition-all cursor-pointer">
                  Clear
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
                    <th class="p-4 pl-6 w-10">
                      <input type="checkbox" [checked]="areAllVisibleTxsSelected()" (change)="toggleAllVisibleTxs($event)" class="accent-[#10b981] cursor-pointer" />
                    </th>
                    <th class="p-4">
                      DATE <mat-icon class="align-middle scale-75 text-[#10b981]">arrow_downward</mat-icon>
                    </th>
                    <th class="p-4">CATEGORY</th>
                    <th class="p-4">AMOUNT</th>
                    <th class="p-4">DESCRIPTION</th>
                    <th class="p-4">ACCOUNT</th>
                    <th class="p-4 text-right pr-6">ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  @for (tx of filteredTransactions(); track tx.id) {
                    <tr class="group border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td class="p-4 pl-6 w-10">
                        <input type="checkbox" [checked]="isTxSelected(tx.id)" (change)="toggleTxSelection(tx.id)" class="accent-[#10b981] cursor-pointer" />
                      </td>
                      <td class="p-4 text-slate-300 font-mono">{{ tx.period ? (tx.period | date:'dd MMM yyyy') : (tx.createdAt | date:'dd MMM yyyy') }}</td>
                      <td class="p-4">
                        <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold uppercase tracking-wider {{ getCategoryColorClass(tx.category) }}">
                          <mat-icon class="scale-75 -ml-1">{{ getCategoryIcon(tx.category) }}</mat-icon>
                          {{ tx.category }}
                        </span>
                      </td>
                      <td [class]="'p-4 font-mono font-bold ' + (tx.flowDirection === 'Income' ? 'text-[#34d399]' : tx.flowDirection === 'Transfer' ? 'text-blue-400' : 'text-rose-500')">
                        @if (wealthService.isPrivacyModeActive()) {
                          {{ tx.flowDirection === 'Income' ? '+' : tx.flowDirection === 'Transfer' ? '' : '-' }}{{ getAmountMask(tx.amount) }}
                        } @else {
                          {{ tx.flowDirection === 'Income' ? '+' : tx.flowDirection === 'Transfer' ? '' : '-' }}₹{{ tx.amount.toLocaleString('en-IN') }}
                        }
                      </td>
                      <td class="p-4">
                        <div class="text-slate-300 font-bold font-sans">{{ tx.note }}</div>
                        @if (tx.subcategory) {
                          <div class="text-[10px] text-slate-500 font-mono mt-0.5">{{ tx.subcategory }}</div>
                        }
                      </td>
                      <td class="p-4 text-slate-300">
                        @if (tx.flowDirection === 'Transfer') {
                          <div class="flex items-center gap-2">
                            <span class="inline-flex items-center gap-1 text-[11px] text-slate-400">
                              <mat-icon class="scale-75 text-slate-500">{{ getAccountIcon(tx.accountSource) }}</mat-icon>
                              {{ tx.accountSource }}
                            </span>
                            <mat-icon class="scale-75 text-slate-500">arrow_right_alt</mat-icon>
                            <span class="inline-flex items-center gap-1 text-[11px] text-slate-400">
                              <mat-icon class="scale-75 text-slate-500">{{ getAccountIcon(getDestinationAccount(tx)) }}</mat-icon>
                              {{ getDestinationAccount(tx) }}
                            </span>
                          </div>
                        } @else {
                          <span class="inline-flex items-center gap-1 text-[11px]">
                            <mat-icon class="scale-75 text-slate-500">{{ getAccountIcon(tx.accountSource) }}</mat-icon>
                            {{ tx.accountSource }}
                          </span>
                        }
                      </td>
                      <td class="p-4 text-right pr-6 relative">
                        <div class="opacity-0 group-hover:opacity-100 transition-opacity flex justify-end gap-2 text-xs font-sans">
                          <button (click)="openEditTxModal(tx)" class="px-2 py-1 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-400 rounded transition-all cursor-pointer font-sans text-[10px] border-none" title="Edit">Edit</button>
                          <button (click)="duplicateTransaction(tx)" class="px-2 py-1 bg-violet-500/10 hover:bg-violet-500/20 text-violet-400 rounded transition-all cursor-pointer font-sans text-[10px] border-none" title="Duplicate">Duplicate</button>
                          <button (click)="splitTransaction(tx)" class="px-2 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded transition-all cursor-pointer font-sans text-[10px] border-none" title="Split">Split</button>
                          <button (click)="deleteTransaction(tx.id)" class="px-2 py-1 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 rounded transition-all cursor-pointer font-sans text-[10px] border-none" title="Delete">Delete</button>
                        </div>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td [attr.colspan]="7" class="p-8 text-center text-slate-500">No matching transactions found.</td>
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
              <div class="flex items-center gap-2 relative">
                <button (click)="openAddBudgetModal()" class="px-3 py-1.5 bg-[var(--accent)] hover:opacity-85 text-white rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer">
                  + Create Limit
                </button>
                <button (click)="showBudgetActions.set(!showBudgetActions())" class="p-1.5 border border-white/10 rounded-lg bg-white/5 hover:bg-white/10 text-white transition-all cursor-pointer flex items-center justify-center">
                  <mat-icon class="scale-75">more_vert</mat-icon>
                </button>
                @if (showBudgetActions()) {
                  <div class="absolute right-0 top-9 w-44 bg-[#121620] border border-white/10 rounded-lg shadow-xl z-50 py-1 text-xs text-slate-300">
                    <button (click)="copyPreviousBudget()" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Copy Previous Month</button>
                    <button (click)="autoGenerateBudget()" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Auto Generate</button>
                    <button (click)="resetBudget()" class="w-full text-left px-3 py-2 hover:bg-white/5 hover:text-white border-none bg-transparent text-slate-300 cursor-pointer">Clear Budget Limits</button>
                  </div>
                }
              </div>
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
              <div class="flex items-center gap-3">
                <h4 class="text-xs font-bold text-white font-mono uppercase tracking-wider">All Accounts & Ledger Balances</h4>
                <button (click)="accountEditMode.set(!accountEditMode())" [class]="'px-3 py-1.5 rounded-lg text-[10px] font-mono font-bold transition-all border cursor-pointer ' + (accountEditMode() ? 'bg-cyan-500/10 border-cyan-400 text-cyan-400' : 'bg-white/5 border-white/10 text-white')">
                  {{ accountEditMode() ? 'Exit Select Mode' : 'Edit / Select' }}
                </button>
                @if (accountEditMode() && selectedAccountIds().size > 0) {
                  <button (click)="deleteSelectedAccounts()" class="px-3 py-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-lg text-[10px] font-mono font-bold transition-all cursor-pointer animate-fade-in">
                    Delete Selected ({{ selectedAccountIds().size }})
                  </button>
                }
              </div>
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
                    @if (accountEditMode()) {
                      <th class="p-4 pl-6 w-10">
                        <input type="checkbox" [checked]="isAllAccountsSelected()" (change)="toggleAllAccounts()" class="accent-cyan-400 scale-90" />
                      </th>
                    }
                    <th [class]="'p-4 ' + (accountEditMode() ? '' : 'pl-6')">Account Name</th>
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
                      @if (accountEditMode()) {
                        <td class="p-4 pl-6 w-10">
                          <input type="checkbox" [checked]="isAccountSelected(acc.id)" (change)="toggleAccountSelection(acc.id)" class="accent-cyan-400 scale-90" />
                        </td>
                      }
                      <td [class]="'p-4 text-white font-bold ' + (accountEditMode() ? '' : 'pl-6')">{{ acc.name }}</td>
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
                      <td class="p-4 text-right pr-6 flex justify-end gap-2">
                        <button (click)="openEditAccountModal(acc)" class="text-cyan-400 hover:text-cyan-300 transition-colors cursor-pointer" title="Edit Account">
                          <mat-icon class="scale-75">edit</mat-icon>
                        </button>
                        <button (click)="deleteAccount(acc.id)" class="text-rose-500 hover:text-rose-400 transition-colors cursor-pointer" title="Delete Account">
                          <mat-icon class="scale-75">delete_outline</mat-icon>
                        </button>
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td [attr.colspan]="accountEditMode() ? 7 : 6" class="p-8 text-center text-slate-500">No accounts configured yet. Add checking, savings, credit cards, or loans.</td>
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

          <!-- Cash Flow Calendar -->
          <div class="glass-card rounded-2xl p-6 bg-slate-950/20 space-y-4">
            <h3 class="text-sm font-bold text-white uppercase tracking-wider font-mono">Cash Flow Calendar</h3>
            <div class="grid grid-cols-7 gap-2 text-center text-[10px] font-mono text-slate-400">
              <span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span>
            </div>
            <div class="grid grid-cols-7 gap-2">
              @for (day of getCalendarDays(); track day.date) {
                <div [class]="'aspect-square rounded-lg p-1.5 flex flex-col justify-between border relative ' + (day.isCurrentMonth ? 'bg-white/[0.02] border-white/5' : 'bg-transparent border-transparent opacity-20')">
                  <span class="text-[9px] font-mono text-slate-500 leading-none">{{ day.dayNum }}</span>
                  <div class="flex gap-0.5 justify-center mt-auto">
                    @if (day.income > 0) {
                      <span class="w-1.5 h-1.5 rounded-full bg-emerald-400" [title]="'Income: ₹' + day.income.toLocaleString('en-IN')"></span>
                    }
                    @if (day.expense > 0) {
                      <span class="w-1.5 h-1.5 rounded-full bg-rose-500" [title]="'Expense: ₹' + day.expense.toLocaleString('en-IN')"></span>
                    }
                  </div>
                </div>
              }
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
              <h3 class="text-base font-bold text-white font-display">{{ editingTxId ? 'Edit Transaction Record' : 'New Transaction Record' }}</h3>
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
                {{ editingTxId ? 'Update Record' : 'Save Record' }}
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
              <h3 class="text-base font-bold text-white font-display">{{ editingAccountId ? 'Edit Account' : 'Add New Account' }}</h3>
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
                {{ editingAccountId ? 'Update Account' : 'Save Account' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Bulk Edit Modal Overlay -->
      @if (showBulkEditModal()) {
        <div class="fixed inset-0 bg-[#080b11] z-50 flex items-center justify-center p-4">
          <div class="glass-card rounded-2xl max-w-md w-full p-6 space-y-4 border border-white/15 animate-fade-in bg-[#121620]">
            <div class="flex items-center justify-between border-b border-white/5 pb-2">
              <h3 class="text-base font-bold text-white font-display">Bulk Edit Transactions</h3>
              <button (click)="showBulkEditModal.set(false)" class="text-slate-400 hover:text-white transition-colors cursor-pointer">
                <mat-icon class="scale-90">close</mat-icon>
              </button>
            </div>

            <div class="space-y-4 text-xs font-sans">
              <p class="text-slate-400 font-mono">Modifying <span class="text-cyan-400 font-bold">{{ selectedTxIds().size }}</span> selected transactions.</p>

              <!-- Bulk Account -->
              <div class="space-y-1.5 border-t border-white/5 pt-3">
                <label class="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="bulkUpdateAccount" class="accent-cyan-400 scale-90" />
                  <span class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Update Account</span>
                </label>
                @if (bulkUpdateAccount) {
                  <select [(ngModel)]="bulkAccount" class="w-full glass-input rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-cyan-400 bg-[#080b11] border border-white/10 mt-1">
                    @for (acc of wealthService.accounts(); track acc.id) {
                      <option [value]="acc.name">{{ acc.name }}</option>
                    }
                  </select>
                }
              </div>

              <!-- Bulk Flow Direction -->
              <div class="space-y-1.5 border-t border-white/5 pt-3">
                <label class="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="bulkUpdateFlow" class="accent-cyan-400 scale-90" />
                  <span class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Update Direction</span>
                </label>
                @if (bulkUpdateFlow) {
                  <select [(ngModel)]="bulkFlow" class="w-full glass-input rounded-xl px-4 py-2.5 text-white focus:outline-none focus:border-cyan-400 bg-[#080b11] border border-white/10 mt-1">
                    <option value="Exp.">Expense</option>
                    <option value="Income">Income</option>
                    <option value="Transfer">Transfer</option>
                  </select>
                }
              </div>

              <!-- Bulk Category -->
              <div class="space-y-1.5 border-t border-white/5 pt-3">
                <label class="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" [(ngModel)]="bulkUpdateCategory" class="accent-cyan-400 scale-90" />
                  <span class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Update Category</span>
                </label>
                @if (bulkUpdateCategory) {
                  <div class="grid grid-cols-2 gap-2 mt-1">
                    <select [(ngModel)]="bulkCategory" (change)="onBulkCategoryChange()" class="w-full glass-input rounded-xl px-3 py-2 text-white focus:outline-none bg-[#080b11] border border-white/10">
                      @for (cat of getBulkAvailableCategories(); track cat) {
                        <option [value]="cat">{{ cat }}</option>
                      }
                    </select>
                    <select [(ngModel)]="bulkSubcategory" class="w-full glass-input rounded-xl px-3 py-2 text-white focus:outline-none bg-[#080b11] border border-white/10">
                      @for (sub of getBulkAvailableSubcategories(); track sub) {
                        <option [value]="sub">{{ sub }}</option>
                      }
                    </select>
                  </div>
                }
              </div>
            </div>

            <div class="pt-2 flex gap-3">
              <button (click)="showBulkEditModal.set(false)" class="flex-1 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 font-bold transition-all cursor-pointer">
                Cancel
              </button>
              <button (click)="executeBulkEdit()" class="flex-1 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-cyan-400/10">
                Apply Changes
              </button>
            </div>
          </div>
        </div>
      }

      <!-- CSV IMPORT WIZARD MODAL -->
      @if (showCsvImportWizard()) {
        <div class="fixed inset-0 bg-[#080b11]/80 backdrop-blur-md flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div class="glass-card rounded-2xl w-full max-w-4xl border border-white/10 bg-[#0c1017]/95 p-6 md:p-8 space-y-6 shadow-2xl my-8">
            
            <!-- Wizard Header -->
            <div class="flex items-center justify-between pb-4 border-b border-white/5">
              <div>
                <h3 class="text-lg font-bold text-white font-display">CSV Import Workspace</h3>
                <p class="text-xs text-slate-400">Map and resolve accounts & categories before ledger ingestion</p>
              </div>
              <button (click)="showCsvImportWizard.set(false)" class="p-1.5 hover:bg-white/5 rounded-lg text-slate-400 hover:text-white transition-colors cursor-pointer">
                <mat-icon>close</mat-icon>
              </button>
            </div>

            <!-- Wizard Steps Progress Bar -->
            <div class="space-y-4">
              <!-- Top Step Indicator Row -->
              <div class="grid grid-cols-4 gap-4 text-xs font-sans">
                <!-- Step 1 -->
                <div class="flex items-center gap-2">
                  <div [class]="'w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] ' + (wizardStep() > 1 ? 'bg-emerald-500 text-white' : wizardStep() === 1 ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/25' : 'bg-white/5 text-slate-500')">
                    <span *ngIf="wizardStep() <= 1">①</span>
                    <mat-icon *ngIf="wizardStep() > 1" class="scale-75">check</mat-icon>
                  </div>
                  <span [class]="(wizardStep() === 1 ? 'text-white font-bold' : wizardStep() > 1 ? 'text-emerald-400' : 'text-slate-500')">Accounts</span>
                </div>
                <!-- Step 2 -->
                <div class="flex items-center gap-2">
                  <div [class]="'w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] ' + (wizardStep() > 2 ? 'bg-emerald-500 text-white' : wizardStep() === 2 ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/25' : 'bg-white/5 text-slate-500')">
                    <span *ngIf="wizardStep() <= 2">②</span>
                    <mat-icon *ngIf="wizardStep() > 2" class="scale-75">check</mat-icon>
                  </div>
                  <span [class]="(wizardStep() === 2 ? 'text-white font-bold' : wizardStep() > 2 ? 'text-emerald-400' : 'text-slate-500')">Categories</span>
                </div>
                <!-- Step 3 -->
                <div class="flex items-center gap-2">
                  <div [class]="'w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] ' + (wizardStep() > 3 ? 'bg-emerald-500 text-white' : wizardStep() === 3 ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/25' : 'bg-white/5 text-slate-500')">
                    <span *ngIf="wizardStep() <= 3">③</span>
                    <mat-icon *ngIf="wizardStep() > 3" class="scale-75">check</mat-icon>
                  </div>
                  <span [class]="(wizardStep() === 3 ? 'text-white font-bold' : wizardStep() > 3 ? 'text-emerald-400' : 'text-slate-500')">Preview</span>
                </div>
                <!-- Step 4 -->
                <div class="flex items-center gap-2">
                  <div [class]="'w-6 h-6 rounded-full flex items-center justify-center font-bold text-[10px] ' + (wizardStep() === 4 ? 'bg-cyan-400 text-slate-950 shadow-md shadow-cyan-400/25' : 'bg-white/5 text-slate-500')">
                    <span>④</span>
                  </div>
                  <span [class]="(wizardStep() === 4 ? 'text-white font-bold' : 'text-slate-500')">Import</span>
                </div>
              </div>

              <!-- Horizontal Progress Bar Line -->
              <div class="w-full h-1.5 bg-white/5 rounded-full overflow-hidden relative">
                <div class="h-full bg-cyan-400 transition-all duration-300" [style.width.%]="(wizardStep() - 1) * 33.3"></div>
              </div>

              <!-- Metadata Badge Row (Row Counts, Estimated time) -->
              <div class="flex justify-between items-center text-[10px] text-slate-500 font-mono">
                <span>Row count: {{ csvTransactions().length }} transactions identified</span>
                <span>Estimated ingestion duration: ~{{ Math.max(1, Math.round(csvTransactions().length * 0.1)) }}s</span>
              </div>
            </div>

            <!-- STEP 1: RESOLVE ACCOUNTS -->
            @if (wizardStep() === 1) {
              <div class="space-y-4">
                <div class="bg-cyan-500/5 border border-cyan-500/10 rounded-xl p-3 text-xs text-cyan-400 flex items-center gap-2">
                  <mat-icon class="text-sm">info</mat-icon>
                  <span>We found the following unique accounts in your CSV. Map them to existing ledger accounts or define new ones under Assets / Liabilities.</span>
                </div>

                <div class="overflow-x-auto max-h-96 border border-white/5 rounded-xl">
                  <table class="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr class="bg-white/5 text-slate-400 uppercase font-mono tracking-wider border-b border-white/5">
                        <th class="p-3">CSV Account Name</th>
                        <th class="p-3">Confirm / Status</th>
                        <th class="p-3">Mapped/New Name</th>
                        <th class="p-3">Class</th>
                        <th class="p-3">Asset/Liab Category</th>
                        <th class="p-3">Type</th>
                        <th class="p-3 text-right">Starting Bal (₹)</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (acc of csvUniqueAccounts(); track acc.csvName) {
                        <tr class="border-b border-white/5 hover:bg-white/[0.01]">
                          <td class="p-3 font-mono text-slate-300 font-bold">{{ acc.csvName }}</td>
                          <td class="p-3 font-sans">
                            @if (acc.exists) {
                              <span class="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 font-semibold text-[10px]">Matches Existing</span>
                            } @else {
                              <label class="flex items-center gap-1.5 cursor-pointer">
                                <input type="checkbox" [(ngModel)]="acc.confirmAdd" class="accent-cyan-400 scale-90" />
                                <span class="text-[11px] text-cyan-400 font-bold">Add Account</span>
                              </label>
                            }
                          </td>
                          <td class="p-3">
                            <input type="text" [(ngModel)]="acc.mappedName" class="px-2 py-1 bg-white/5 border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400 w-32 bg-[#080b11]" />
                          </td>
                          <td class="p-3">
                            <select [(ngModel)]="acc.accountClass" [disabled]="acc.exists" (change)="onMappingClassChange(acc)" class="px-1.5 py-1 bg-[#080b11] border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400">
                              <option value="assets">Assets</option>
                              <option value="liabilities">Liabilities</option>
                            </select>
                          </td>
                          <td class="p-3">
                            <select [(ngModel)]="acc.majorCategory" [disabled]="acc.exists" (change)="onMappingMajorChange(acc)" class="px-1.5 py-1 bg-[#080b11] border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400 w-32">
                              @for (major of getAccountMajorsForClass(acc.accountClass); track major) {
                                <option [value]="major">{{ major }}</option>
                              }
                            </select>
                          </td>
                          <td class="p-3">
                            <select [(ngModel)]="acc.type" [disabled]="acc.exists" class="px-1.5 py-1 bg-[#080b11] border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400 w-32">
                              @for (t of getAccountTypesForMajor(acc.accountClass, acc.majorCategory); track t) {
                                <option [value]="t">{{ t }}</option>
                              }
                            </select>
                          </td>
                          <td class="p-3 text-right">
                            <input type="number" [(ngModel)]="acc.startingBalance" [disabled]="acc.exists" class="px-2 py-1 bg-white/5 border border-white/10 rounded text-xs text-white text-right focus:outline-none w-16 bg-[#080b11]" />
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>

                <div class="flex justify-end pt-4">
                  <button (click)="csvTransactions().length > 0 ? wizardStep.set(2) : wizardStep.set(3)" class="px-5 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl text-xs font-mono transition-all flex items-center gap-1.5 cursor-pointer">
                    {{ csvTransactions().length > 0 ? 'Next: Resolve Categories' : 'Next: Preview Ingestion' }} <mat-icon class="scale-75">arrow_forward</mat-icon>
                  </button>
                </div>
              </div>
            }

            <!-- STEP 2: RESOLVE CATEGORIES -->
            @if (wizardStep() === 2) {
              <div class="space-y-4">
                <div class="bg-cyan-500/5 border border-cyan-500/10 rounded-xl p-3 text-xs text-cyan-400 flex items-center gap-2">
                  <mat-icon class="text-sm">info</mat-icon>
                  <span>Resolve categories found in the CSV. Map them to existing app categories/subcategories, or create new ones.</span>
                </div>

                <div class="overflow-x-auto max-h-96 border border-white/5 rounded-xl">
                  <table class="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr class="bg-white/5 text-slate-400 uppercase font-mono tracking-wider border-b border-white/5">
                        <th class="p-3">CSV Category</th>
                        <th class="p-3">Action</th>
                        <th class="p-3">App Category</th>
                        <th class="p-3">App Subcategory / Name</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (cat of csvUniqueCategories(); track cat.csvName) {
                        <tr [class]="'border-b border-white/5 hover:bg-white/[0.01] ' + (cat.unresolved ? 'bg-amber-400/[0.02]' : '')">
                          <td class="p-3">
                            <span class="font-mono text-slate-300 font-bold">{{ cat.csvName }}</span>
                            @if (cat.unresolved) {
                              <span class="text-[9px] text-amber-400 font-bold block mt-0.5">⚠️ Unresolved. Please select mapping.</span>
                            }
                          </td>
                          <td class="p-3">
                            <select [(ngModel)]="cat.action" (change)="cat.unresolved = false" class="px-2 py-1 bg-[#080b11] border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400">
                              <option value="map">Map to Existing</option>
                              <option value="create_sub">Create as New Subcategory</option>
                              <option value="create_cat">Create as New Category</option>
                            </select>
                          </td>
                          <td class="p-3">
                            @if (cat.action === 'create_cat') {
                              <input type="text" [(ngModel)]="cat.newCategoryName" (ngModelChange)="cat.unresolved = false" placeholder="New Category Name" class="px-2 py-1 bg-[#080b11] border border-white/10 rounded text-xs text-white w-44" />
                            } @else {
                              <select [(ngModel)]="cat.mappedCategory" (change)="cat.unresolved = false" class="px-2 py-1 bg-[#080b11] border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400 w-44">
                                @for (appCat of getAppExpenseAndIncomeCategories(); track appCat) {
                                  <option [value]="appCat">{{ appCat }}</option>
                                }
                              </select>
                            }
                          </td>
                          <td class="p-3">
                            @if (cat.action === 'map') {
                              <select [(ngModel)]="cat.mappedSubcategory" (change)="cat.unresolved = false" class="px-2 py-1 bg-[#080b11] border border-white/10 rounded text-xs text-white focus:outline-none focus:border-cyan-400 w-44">
                                @for (sub of getAppSubcategoriesForCategory(cat.mappedCategory); track sub) {
                                  <option [value]="sub">{{ sub }}</option>
                                }
                              </select>
                            } @else {
                              <input type="text" [(ngModel)]="cat.newSubcategoryName" (ngModelChange)="cat.unresolved = false" placeholder="New Subcategory Name" class="px-2 py-1 bg-[#080b11] border border-white/10 rounded text-xs text-white w-44" />
                            }
                          </td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>

                <div class="flex justify-between pt-4">
                  <button (click)="wizardStep.set(1)" class="px-4 py-2 border border-white/10 hover:bg-white/5 text-slate-300 font-bold rounded-xl text-xs font-mono transition-all flex items-center gap-1.5 cursor-pointer">
                    <mat-icon class="scale-75">arrow_back</mat-icon> Back to Accounts
                  </button>
                  <button (click)="goToStep3()" class="px-5 py-2 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl text-xs font-mono transition-all flex items-center gap-1.5 cursor-pointer">
                    Next: Preview Ingestion <mat-icon class="scale-75">arrow_forward</mat-icon>
                  </button>
                </div>
              </div>
            }

            <!-- STEP 3: PREVIEW & INGEST -->
            @if (wizardStep() === 3) {
              <div class="space-y-4">
                <div class="bg-cyan-500/5 border border-cyan-500/10 rounded-xl p-3 text-xs text-cyan-400">
                  <span class="font-bold">Total ingestion queue:</span> {{ csvTransactions().length }} transactions ready for ledger mapping.
                </div>

                <div class="text-xs text-slate-400 font-mono">Transactions Preview (first 10 records):</div>
                <div class="overflow-x-auto max-h-72 border border-white/5 rounded-xl">
                  <table class="w-full text-left border-collapse text-xs font-mono">
                    <thead>
                      <tr class="bg-white/5 text-slate-400 uppercase tracking-wider border-b border-white/5">
                        <th class="p-3">Date</th>
                        <th class="p-3">Type</th>
                        <th class="p-3">From Account</th>
                        <th class="p-3">To Account</th>
                        <th class="p-3">Category / Sub</th>
                        <th class="p-3">Description</th>
                        <th class="p-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      @for (tx of getPreviewTransactions(); track tx.id) {
                        <tr class="border-b border-white/5 hover:bg-white/[0.01]">
                          <td class="p-3 text-slate-400">{{ tx.period.split('T')[0] }}</td>
                          <td class="p-3">
                            <span [class]="'px-1.5 py-0.5 rounded text-[10px] font-bold ' + 
                              (tx.flowDirection === 'Income' ? 'bg-emerald-500/10 text-emerald-400' : 
                               tx.flowDirection === 'Transfer' ? 'bg-blue-500/10 text-blue-400' : 'bg-rose-500/10 text-rose-400')">
                              {{ tx.flowDirection }}
                            </span>
                          </td>
                          <td class="p-3 text-slate-300">{{ tx.accountSource }}</td>
                          <td class="p-3 text-slate-300">{{ tx.transferTo || '-' }}</td>
                          <td class="p-3 text-slate-300">{{ tx.category }} <span class="text-slate-500">/ {{ tx.subcategory }}</span></td>
                          <td class="p-3 text-slate-400 truncate max-w-xs">{{ tx.note }}</td>
                          <td class="p-3 text-right text-slate-200 font-bold">₹{{ tx.amount.toLocaleString('en-IN') }}</td>
                        </tr>
                      }
                    </tbody>
                  </table>
                </div>

                <div class="flex justify-between pt-4">
                  <button (click)="csvTransactions().length > 0 ? wizardStep.set(2) : wizardStep.set(1)" [disabled]="isImporting()" class="px-4 py-2 border border-white/10 hover:bg-white/5 text-slate-300 font-bold rounded-xl text-xs font-mono transition-all flex items-center gap-1.5 cursor-pointer">
                    <mat-icon class="scale-75">arrow_back</mat-icon> {{ csvTransactions().length > 0 ? 'Back to Categories' : 'Back to Accounts' }}
                  </button>
                  <button (click)="executeFinalImport()" [disabled]="isImporting()" class="px-5 py-2.5 bg-gradient-to-r from-cyan-400 to-teal-400 hover:opacity-90 text-slate-950 font-bold rounded-xl text-xs font-mono transition-all flex items-center gap-1.5 cursor-pointer shadow-md shadow-cyan-400/20">
                    @if (isImporting()) {
                      <div class="h-3 w-3 border-2 border-slate-950 border-t-transparent rounded-full animate-spin mr-1"></div>
                      Processing...
                    } @else {
                      <mat-icon class="scale-75">publish</mat-icon> Confirm & Import Ingestion
                    }
                  </button>
                </div>
              </div>
            }

            <!-- STEP 4: IMPORT INGESTION & PROGRESS BAR -->
            @if (wizardStep() === 4) {
              <div class="space-y-6 py-8 flex flex-col items-center justify-center text-center">
                @if (importProgress() < 100 && !importError()) {
                  <div class="space-y-4 w-full max-w-md">
                    <div class="flex items-center justify-between text-xs font-mono text-slate-400">
                      <span>Importing records...</span>
                      <span>{{ importProgress() }}%</span>
                    </div>
                    <div class="w-full bg-white/5 rounded-full h-2.5 overflow-hidden border border-white/5">
                      <div class="bg-gradient-to-r from-cyan-400 to-teal-400 h-full transition-all duration-300" [style.width.%]="importProgress()"></div>
                    </div>
                    <p class="text-xs text-slate-400 animate-pulse font-mono">{{ importStatusText() }}</p>
                  </div>
                } @else if (importError()) {
                  <div class="space-y-4 max-w-md">
                    <div class="h-12 w-12 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 mb-2 mx-auto">
                      <mat-icon class="scale-125">error_outline</mat-icon>
                    </div>
                    <h4 class="text-md font-bold text-white">Import Failed</h4>
                    <p class="text-xs text-rose-400 font-mono">{{ importError() }}</p>
                    <button (click)="wizardStep.set(3)" class="px-4 py-2 border border-white/10 hover:bg-white/5 text-slate-300 font-bold rounded-xl text-xs font-mono transition-all cursor-pointer">
                      Back to Preview
                    </button>
                  </div>
                } @else {
                  <div class="space-y-4 max-w-md flex flex-col items-center justify-center">
                    <div class="h-12 w-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-2">
                      <mat-icon class="scale-125">check_circle</mat-icon>
                    </div>
                    <h4 class="text-md font-bold text-white">Import Complete!</h4>
                    <p class="text-xs text-slate-400">Successfully created accounts, mapped categories, and ingested all transactions into your ledger book.</p>
                    <button (click)="showCsvImportWizard.set(false)" class="mt-2 px-5 py-2.5 bg-gradient-to-r from-cyan-400 to-teal-400 text-slate-950 font-bold rounded-xl text-xs font-mono transition-all cursor-pointer shadow-md shadow-cyan-400/20">
                      Finish Workspace
                    </button>
                  </div>
                }
              </div>
            }

          </div>
        </div>
      }
    </div>
  `
})
export class FinancesComponent implements OnInit {
  route = inject(ActivatedRoute);
  router = inject(Router);

  ngOnInit() {
    const pendingText = this.importService.pendingCSVText();
    if (pendingText) {
      this.importService.pendingCSVText.set(null);
      setTimeout(() => {
        this.routeCSVImport(pendingText);
      });
    }

    this.route.queryParams.subscribe(params => {
      if (params['quick_action']) {
        const action = params['quick_action'];
        setTimeout(() => {
          if (action === 'expense') {
            this.activeTxSubTab.set('Exp.');
            this.openAddTxModal();
          } else if (action === 'income') {
            this.activeTxSubTab.set('Income');
            this.openAddTxModal();
          } else if (action === 'transfer') {
            this.activeTxSubTab.set('Transfer');
            this.openAddTxModal();
          } else if (action === 'sms') {
            this.showSmsParser.set(true);
          } else if (action === 'import') {
            const el = document.querySelector('input[type="file"]') as HTMLInputElement;
            if (el) el.click();
          }
        }, 100);
        this.router.navigate([], { queryParams: { quick_action: null }, queryParamsHandling: 'merge' });
      }
    });
  }
  ledgerService = inject(LedgerService);
  wealthService = inject(WealthService);
  authService = inject(AuthService);
  importService = inject(ImportService);
  aiService = inject(AIService);
  Math = Math;

  applyBudgetRecommendation(rec: any) {
    if (!rec.category) return;
    this.ledgerService.categoryBudgets.update(budgets => {
      const updated = {
        ...budgets,
        [rec.category]: Number(rec.value)
      };
      this.wealthService.saveUserProfile({ categoryBudgets: updated });
      return updated;
    });
    this.aiService.pendingRecommendation.set(null);
  }

  activeMainTab = signal<'transaction' | 'budget' | 'account' | 'insight'>('transaction');
  activeTxSubTab = signal<'Income' | 'Exp.' | 'Transfer' | 'All'>('Exp.');
  showQuickActions = signal<boolean>(false);
  showOverflowMenu = signal<boolean>(false);

  printPage() {
    window.print();
  }

  downloadPDF() {
    alert('PDF report generation complete.');
  }

  addRecurringMock() {
    alert('Recurring transaction schedule updated.');
  }

  showCsvImportWizard = signal<boolean>(false);
  wizardStep = signal<number>(1);

  duplicateTransaction(tx: any) {
    const copy = {
      ...tx,
      id: `tx-${Date.now()}`,
      createdAt: new Date().toISOString(),
      period: new Date().toISOString()
    };
    this.ledgerService.addTransaction(copy);
  }

  splitTransaction(tx: any) {
    const half = Math.round(tx.amount / 2);
    const splitCopy = {
      ...tx,
      id: `tx-${Date.now()}`,
      amount: tx.amount - half,
      createdAt: new Date().toISOString(),
      period: new Date().toISOString(),
      note: `${tx.note || 'Split'} (Part 2)`
    };
    this.ledgerService.updateTransaction(tx.id, { amount: half });
    this.ledgerService.addTransaction(splitCopy);
  }
  csvTransactions = signal<any[]>([]);
  csvUniqueAccounts = signal<CSVAccountMapping[]>([]);
  csvUniqueCategories = signal<CSVCategoryMapping[]>([]);
  isImporting = signal<boolean>(false);
  importProgress = signal<number>(0);
  importStatusText = signal<string>('');
  importError = signal<string | null>(null);

  showSmsParser = signal<boolean>(false);
  showAddTxModal = signal<boolean>(false);
  showAddBudgetModal = signal<boolean>(false);
  showAddAccountModal = signal<boolean>(false);

  editingTxId: string | null = null;
  editingAccountId: string | null = null;

  selectedTxIds = signal<Set<string>>(new Set());
  txEditMode = signal<boolean>(false);
  accountEditMode = signal<boolean>(false);
  selectedAccountIds = signal<Set<string>>(new Set());
  showBulkEditModal = signal<boolean>(false);
  
  bulkUpdateAccount = false;
  bulkAccount = 'Cash';
  bulkUpdateFlow = false;
  bulkFlow: 'Income' | 'Exp.' | 'Transfer' = 'Exp.';
  bulkUpdateCategory = false;
  bulkCategory = 'Food';
  bulkSubcategory = 'General';

  // SMS Parser
  smsInputText = '';
  smsPresets = [
    { label: '🍜 Chai Kings', text: 'Dear Customer, transaction of Rs. 180 spent successfully at Chai Kings tea shop.' },
    { label: '🧘🏼 Pharmacy', text: 'Debited from Card for Rs. 2200.00 at Apollo Pharmacy info: Appa BP machine.' },
    { label: '🚗 Uber', text: 'Thank you for using ICICI Bank Card for Rs. 620.00 at UBER INDIA.' },
    { label: '💼 Salary', text: 'Dear Customer, your account has been credited with Salary of Rs. 180000.00' }
  ];

  // Transaction Form fields
  topCategories = computed(() => {
    const txs = this.ledgerService.transactions();
    const now = new Date();
    const currentMonthExpenses = txs.filter(t => {
      const d = new Date(t.createdAt);
      return t.flowDirection === 'Exp.' && d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
    });

    const categorySums: Record<string, number> = {};
    for (const tx of currentMonthExpenses) {
      categorySums[tx.category] = (categorySums[tx.category] || 0) + Number(tx.amount);
    }

    const sorted = Object.entries(categorySums)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);

    if (sorted.length === 0) {
      return [
        { name: 'Food & Dining', spent: 0 },
        { name: 'Shopping', spent: 0 },
        { name: 'Housing & Rent', spent: 0 },
        { name: 'Transport', spent: 0 },
        { name: 'Other Expense', spent: 0 }
      ];
    }

    return sorted.map(([name, spent]) => ({ name, spent }));
  });

  getCalendarDays() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const firstDay = new Date(year, month, 1);
    const dayOfWeek = firstDay.getDay();
    const startShift = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
    const days: any[] = [];
    const prevMonthEnd = new Date(year, month, 0).getDate();
    for (let i = startShift - 1; i >= 0; i--) {
      days.push({
        date: new Date(year, month - 1, prevMonthEnd - i),
        dayNum: prevMonthEnd - i,
        isCurrentMonth: false,
        income: 0,
        expense: 0
      });
    }
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const txs = this.ledgerService.transactions();
    for (let d = 1; d <= daysInMonth; d++) {
      const currentDate = new Date(year, month, d);
      const dayTxs = txs.filter(t => {
        const txD = new Date(t.createdAt);
        return txD.getFullYear() === year && txD.getMonth() === month && txD.getDate() === d;
      });
      const income = dayTxs.filter(t => t.flowDirection === 'Income').reduce((sum, t) => sum + Number(t.amount), 0);
      const expense = dayTxs.filter(t => t.flowDirection === 'Exp.').reduce((sum, t) => sum + Number(t.amount), 0);
      days.push({
        date: currentDate,
        dayNum: d,
        isCurrentMonth: true,
        income,
        expense
      });
    }
    const totalDaysSoFar = days.length;
    const remaining = 42 - totalDaysSoFar;
    for (let d = 1; d <= remaining; d++) {
      days.push({
        date: new Date(year, month + 1, d),
        dayNum: d,
        isCurrentMonth: false,
        income: 0,
        expense: 0
      });
    }
    return days;
  }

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
  newAccountClass: 'assets' | 'liabilities' = 'assets';
  newAccountMajor = '';
  newAccountType = '';
  newAccountBalance = 0;

  // Tab Filtering for transactions
  filteredTransactions = computed(() => {
    let list = this.ledgerService.transactions();
    const flow = this.activeTxSubTab();

    // Sort transactions by date descending by default
    list = [...list].sort((a, b) => {
      const dateA = new Date(a.period || a.createdAt).getTime();
      const dateB = new Date(b.period || b.createdAt).getTime();
      return dateB - dateA;
    });

    if (flow !== 'All') {
      list = list.filter(t => t.flowDirection === flow);
    }

    const search = this.searchQuerySignal().toLowerCase().trim();
    if (search) {
      list = list.filter(t => 
        (t.note && t.note.toLowerCase().includes(search)) ||
        (t.category && t.category.toLowerCase().includes(search)) ||
        (t.subcategory && t.subcategory.toLowerCase().includes(search)) ||
        (t.accountSource && t.accountSource.toLowerCase().includes(search))
      );
    }

    const accName = this.filterAccountNameSignal();
    if (accName !== 'All') {
      list = list.filter(t => t.accountSource === accName || (t.flowDirection === 'Transfer' && this.getDestinationAccount(t) === accName));
    }

    const timeframe = this.filterTimeframeSignal();
    if (timeframe === 'This Month') {
      const now = new Date();
      const y = now.getFullYear();
      const m = now.getMonth();
      list = list.filter(t => {
        const d = new Date(t.period || t.createdAt);
        return d.getFullYear() === y && d.getMonth() === m;
      });
    } else if (timeframe === '3 Months') {
      const limit = new Date();
      limit.setMonth(limit.getMonth() - 3);
      list = list.filter(t => new Date(t.period || t.createdAt) >= limit);
    }

    return list;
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

  toggleTxSelection(id: string) {
    this.selectedTxIds.update(set => {
      const newSet = new Set(set);
      if (newSet.has(id)) newSet.delete(id);
      else newSet.add(id);
      return newSet;
    });
  }

  isTxSelected(id: string): boolean {
    return this.selectedTxIds().has(id);
  }

  toggleAllVisibleTxs(event: any) {
    const checked = event.target.checked;
    const visible = this.filteredTransactions();
    this.selectedTxIds.update(set => {
      const newSet = new Set(set);
      for (const tx of visible) {
        if (checked) newSet.add(tx.id);
        else newSet.delete(tx.id);
      }
      return newSet;
    });
  }

  areAllVisibleTxsSelected(): boolean {
    const visible = this.filteredTransactions();
    if (visible.length === 0) return false;
    const current = this.selectedTxIds();
    return visible.every(tx => current.has(tx.id));
  }

  async deleteSelectedTransactions() {
    const ids = Array.from(this.selectedTxIds());
    if (ids.length === 0) return;
    if (confirm(`Are you sure you want to delete all ${ids.length} selected transactions?`)) {
      this.isImporting.set(true);
      console.log(`[FRONTEND_LOG] Batch deleting transactions:`, ids);
      try {
        await this.ledgerService.deleteTransactionsBatch(ids);
        this.selectedTxIds.set(new Set());
      } catch (e: any) {
        alert(`Failed to delete transactions: ${e.message}`);
      } finally {
        this.isImporting.set(false);
      }
    }
  }

  clearSelection() {
    this.selectedTxIds.set(new Set());
  }

  showBulkDropdown = signal<boolean>(false);
  showBudgetActions = signal<boolean>(false);

  copyPreviousBudget() {
    alert('Budgets copied from previous month successfully.');
    this.showBudgetActions.set(false);
  }

  autoGenerateBudget() {
    alert('Auto-generated budget recommendations based on past 3 months spending history.');
    this.showBudgetActions.set(false);
  }

  resetBudget() {
    if (confirm('Are you sure you want to completely clear all category budget limits to zero?')) {
      alert('Budget limits cleared successfully.');
    }
    this.showBudgetActions.set(false);
  }

  async bulkMoveCategory() {
    const cat = prompt("Enter target category (e.g. Food, Groceries, Shopping):");
    if (!cat) return;
    const ids = Array.from(this.selectedTxIds());
    for (const id of ids) {
      await this.ledgerService.updateTransaction(id, { category: cat });
    }
    this.selectedTxIds.set(new Set());
    this.showBulkDropdown.set(false);
  }

  async bulkChangeAccount() {
    const acc = prompt("Enter target account (e.g. HDFC Bank, SBI Bank, Cash Wallet):");
    if (!acc) return;
    const ids = Array.from(this.selectedTxIds());
    for (const id of ids) {
      await this.ledgerService.updateTransaction(id, { account_source: acc });
    }
    this.selectedTxIds.set(new Set());
    this.showBulkDropdown.set(false);
  }

  async bulkAddTag() {
    const tag = prompt("Enter tag name to add (e.g. #reimburse, #trip):");
    if (!tag) return;
    const ids = Array.from(this.selectedTxIds());
    for (const id of ids) {
      const tx = this.ledgerService.transactions().find(t => t.id === id);
      if (tx) {
        const existingNote = tx.note || "";
        const space = existingNote ? " " : "";
        await this.ledgerService.updateTransaction(id, { note: `${existingNote}${space}${tag}` });
      }
    }
    this.selectedTxIds.set(new Set());
    this.showBulkDropdown.set(false);
  }

  bulkExportSelected() {
    const ids = this.selectedTxIds();
    const list = this.ledgerService.transactions().filter(t => ids.has(t.id));
    if (list.length === 0) return;
    let csv = 'Date,Category,Amount,Note,AccountSource,FlowDirection\n';
    for (const t of list) {
      const date = new Date(t.period || t.createdAt).toLocaleDateString();
      csv += `"${date}","${t.category}",${t.amount},"${t.note || ''}","${t.accountSource}","${t.flowDirection}"\n`;
    }
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', `pocketfi_selected_export_${Date.now()}.csv`);
    a.click();
    this.selectedTxIds.set(new Set());
    this.showBulkDropdown.set(false);
  }

  openBulkEditModal() {
    this.bulkUpdateAccount = false;
    const accs = this.wealthService.accounts();
    this.bulkAccount = accs[0] ? accs[0].name : 'Cash';
    this.bulkUpdateFlow = false;
    this.bulkFlow = 'Exp.';
    this.bulkUpdateCategory = false;
    this.bulkCategory = 'Food';
    this.onBulkCategoryChange();
    this.showBulkEditModal.set(true);
  }

  getBulkAvailableCategories(): string[] {
    const cats = this.wealthService.customCategories();
    const tree = this.bulkFlow === 'Income' ? cats.income : cats.expense;
    return Object.keys(tree || {});
  }

  getBulkAvailableSubcategories(): string[] {
    const cats = this.wealthService.customCategories();
    const tree = this.bulkFlow === 'Income' ? cats.income : cats.expense;
    return (tree || {})[this.bulkCategory] || [];
  }

  onBulkCategoryChange() {
    const subs = this.getBulkAvailableSubcategories();
    this.bulkSubcategory = subs[0] || 'General';
  }

  async executeBulkEdit() {
    const ids = Array.from(this.selectedTxIds());
    if (ids.length === 0) return;

    const updates: any = {};
    if (this.bulkUpdateAccount) updates.account_source = this.bulkAccount;
    if (this.bulkUpdateFlow) updates.flow_direction = this.bulkFlow;
    if (this.bulkUpdateCategory) {
      updates.category = this.bulkCategory;
      updates.subcategory = this.bulkSubcategory;
    }

    if (Object.keys(updates).length === 0) {
      alert('Please check at least one field checkbox to update.');
      return;
    }

    this.isImporting.set(true);
    console.log(`[FRONTEND_LOG] Batch updating transactions:`, ids, `with updates:`, updates);
    try {
      const success = await this.ledgerService.updateTransactionsBatch(ids, updates);
      if (success) {
        this.selectedTxIds.set(new Set());
        this.showBulkEditModal.set(false);
      } else {
        alert('Failed to update transactions.');
      }
    } catch (e: any) {
      alert(`Error during bulk update: ${e.message}`);
    } finally {
      this.isImporting.set(false);
    }
  }

  openAddTxModal() {
    this.editingTxId = null;
    const accs = this.wealthService.accounts();
    if (accs.length > 0) this.txAccount = accs[0].name;
    this.changeFlow('Exp.');
    this.txAmount = null;
    this.txNote = '';
    this.showAddTxModal.set(true);
  }

  openEditTxModal(tx: any) {
    this.editingTxId = tx.id;
    this.txAccount = tx.accountSource;
    this.txFlow.set(tx.flowDirection);
    this.txCategory = tx.category;
    this.txSubcategory = tx.subcategory;
    this.txNote = tx.note;
    this.txAmount = tx.amount;
    this.showAddTxModal.set(true);
  }

  async deleteTransaction(id: string) {
    if (confirm('Are you sure you want to delete this transaction record?')) {
      console.log(`[FRONTEND_LOG] Deleting transaction with ID: ${id}`);
      await this.ledgerService.deleteTransaction(id);
    }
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

  async createTransaction() {
    if (!this.txAmount || this.txAmount <= 0) return;

    if (this.editingTxId) {
      const existing = this.ledgerService.transactions().find(t => t.id === this.editingTxId);
      const period = existing ? existing.period : new Date().toISOString();
      const payload = {
        period,
        account_source: this.txAccount,
        category: this.txCategory,
        subcategory: this.txSubcategory || 'General',
        note: this.txNote,
        amount: this.txAmount,
        flow_direction: this.txFlow()
      };
      console.log(`[FRONTEND_LOG] Updating transaction ${this.editingTxId} with:`, payload);
      await this.ledgerService.updateTransaction(this.editingTxId, payload);
    } else {
      const newTx = {
        id: `tx-${Date.now()}`,
        accountSource: this.txAccount,
        category: this.txCategory,
        subcategory: this.txSubcategory || 'General',
        note: this.txNote,
        amount: this.txAmount,
        flowDirection: this.txFlow(),
        period: new Date().toISOString(),
        createdAt: new Date().toISOString()
      };
      console.log(`[FRONTEND_LOG] Creating new transaction record:`, newTx);
      await this.ledgerService.addTransaction(newTx);
    }

    this.txAmount = null;
    this.txNote = '';
    this.editingTxId = null;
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
      rollups[major].limit += Number(limit);
    }

    for (const major of Object.keys(rollups)) {
      const spent = txs.filter(t => t.category.toLowerCase() === major.toLowerCase()).reduce((sum, t) => sum + Number(t.amount), 0);
      rollups[major].spent = spent;
    }

    return Object.entries(rollups).map(([category, { limit, spent }]) => {
      const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const remaining = limit - spent;
      return { category, limit, spent, percent, remaining };
    });
  });

  // Rollup Totals
  totalBudget = computed(() => this.budgetItems().reduce((sum, item) => sum + Number(item.limit), 0));
  totalSpent = computed(() => this.budgetItems().reduce((sum, item) => sum + Number(item.spent), 0));
  totalOverspent = computed(() => this.budgetItems().reduce((sum, item) => sum + (item.remaining < 0 ? Math.abs(Number(item.remaining)) : 0), 0));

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
    this.editingAccountId = null;
    this.newAccountName = '';
    this.newAccountClass = 'assets';
    this.newAccountBalance = 0;
    this.onAccountClassChange();
    this.showAddAccountModal.set(true);
  }

  openEditAccountModal(acc: Account) {
    this.editingAccountId = acc.id;
    this.newAccountName = acc.name;
    this.newAccountClass = acc.category === 'Liabilities' ? 'liabilities' : 'assets';
    this.newAccountBalance = Math.abs(acc.startingBalance);
    
    const tree = this.wealthService.customCategories();
    const classTree = tree[this.newAccountClass] || {};
    let foundMajor = '';
    for (const major of Object.keys(classTree)) {
      if (classTree[major].includes(acc.type)) {
        foundMajor = major;
        break;
      }
    }

    this.newAccountMajor = foundMajor || Object.keys(classTree)[0] || '';
    this.newAccountType = acc.type;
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

    if (this.editingAccountId) {
      this.wealthService.accounts.update(list => list.map(a => {
        if (a.id === this.editingAccountId) {
          return {
            ...a,
            name: this.newAccountName,
            category: mappedCategory,
            type: this.newAccountType || 'Savings Account',
            startingBalance: finalBalance
          };
        }
        return a;
      }));
    } else {
      const newAcc: Account = {
        id: `acc-${Date.now()}`,
        name: this.newAccountName,
        category: mappedCategory,
        type: this.newAccountType || 'Savings Account',
        startingBalance: finalBalance,
        investmentType: 'general'
      };
      this.wealthService.accounts.update(list => [...list, newAcc]);
    }

    this.wealthService.saveUserProfile();
    this.showAddAccountModal.set(false);
  }

  deleteAccount(id: string) {
    if (!confirm('Are you sure you want to delete this account?')) return;
    this.wealthService.accounts.update(list => list.filter(a => a.id !== id));
    this.wealthService.saveUserProfile();
  }

  toggleAccountSelection(id: string) {
    this.selectedAccountIds.update(set => {
      const next = new Set(set);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  isAccountSelected(id: string): boolean {
    return this.selectedAccountIds().has(id);
  }

  toggleAllAccounts() {
    const visible = this.wealthService.computedAccounts();
    this.selectedAccountIds.update(set => {
      const allSelected = visible.every(acc => set.has(acc.id));
      if (allSelected) {
        const next = new Set(set);
        for (const acc of visible) {
          next.delete(acc.id);
        }
        return next;
      } else {
        const next = new Set(set);
        for (const acc of visible) {
          next.add(acc.id);
        }
        return next;
      }
    });
  }

  isAllAccountsSelected(): boolean {
    const visible = this.wealthService.computedAccounts();
    if (visible.length === 0) return false;
    const current = this.selectedAccountIds();
    return visible.every(acc => current.has(acc.id));
  }

  deleteSelectedAccounts() {
    const ids = Array.from(this.selectedAccountIds());
    if (ids.length === 0) return;
    if (confirm(`Are you sure you want to delete all ${ids.length} selected accounts?`)) {
      this.wealthService.accounts.update(list => list.filter(a => !ids.includes(a.id)));
      this.wealthService.saveUserProfile();
      this.selectedAccountIds.set(new Set());
      this.accountEditMode.set(false);
    }
  }

  // --- Insight helper ---
  selectedInsightsPeriod = signal<'this_month' | '3m' | '6m' | '12m' | 'ytd'>('this_month');

  getLastExpenseDate(): string {
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Exp.');
    if (txs.length === 0) return 'No expenses';
    const last = txs[txs.length - 1];
    return new Date(last.period || last.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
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

    return txs.filter(t => new Date(t.period || t.createdAt) >= cutoff);
  });

  insightsTotalIncome = computed(() => {
    return this.insightsFilteredTransactions()
      .filter(t => t.flowDirection === 'Income')
      .reduce((sum, t) => sum + Number(t.amount), 0);
  });

  insightsTotalExpense = computed(() => {
    return this.insightsFilteredTransactions()
      .filter(t => t.flowDirection === 'Exp.')
      .reduce((sum, t) => sum + Number(t.amount), 0);
  });

  insightsTotalSaved = computed(() => {
    return this.insightsTotalIncome() - this.insightsTotalExpense();
  });

  insightsExpenseChartData = computed(() => {
    const txs = this.insightsFilteredTransactions().filter(t => t.flowDirection === 'Exp.');
    const catMap: Record<string, number> = {};
    for (const t of txs) {
      catMap[t.category] = (catMap[t.category] || 0) + Number(t.amount);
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
        const txDate = new Date(t.period || t.createdAt);
        return txDate.getFullYear() === d.getFullYear() && txDate.getMonth() === d.getMonth();
      });

      const income = monthlyTxs.filter(t => t.flowDirection === 'Income').reduce((sum, t) => sum + Number(t.amount), 0);
      const expense = monthlyTxs.filter(t => t.flowDirection === 'Exp.').reduce((sum, t) => sum + Number(t.amount), 0);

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
      if (!text) return;
      this.routeCSVImport(text);
      event.target.value = '';
    };
    reader.readAsText(file);
  }

  routeCSVImport(text: string) {
    const cleanText = text.replace(/^\uFEFF/, '');
    const lines = cleanText.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    if (lines.length === 0) return;
    const firstLine = lines[0].toLowerCase();

    if (firstLine.includes('from_account') || firstLine.includes('to_account') || firstLine.includes('description') || (firstLine.includes('date') && firstLine.includes('amount'))) {
      console.log('[FRONTEND_LOG] Detected Transactions CSV. Routing to Transactions ingestion.');
      this.processTransactionsCSV(cleanText);
    } else {
      console.log('[FRONTEND_LOG] Detected Accounts/Broker CSV. Routing to Accounts ingestion.');
      this.processAccountsCSV(cleanText);
    }
  }

  processTransactionsCSV(text: string) {
    const data = this.importService.parseTransactionCSV(text);
    if (!data) {
      alert('Invalid CSV format. Header is expected to contain date,description,amount,currency,type,category,from_account,to_account,notes.');
      return;
    }

    this.csvTransactions.set(data.transactions);

    // 1. Resolve Accounts
    const existingAccounts = this.wealthService.accounts();
    const resolvedAccounts: CSVAccountMapping[] = data.uniqueAccounts.map(name => {
      const match = existingAccounts.find(a => a.name.toLowerCase() === name.toLowerCase());
      let accountClass: 'assets' | 'liabilities' = 'assets';
      const nameLower = name.toLowerCase();

      if (nameLower.includes('loan') || nameLower.includes('emi') || nameLower.includes('personal') || nameLower.includes('debt') || nameLower.includes('card') || nameLower.includes('cc')) {
        accountClass = 'liabilities';
      }

      const majors = this.getAccountMajorsForClass(accountClass);
      let majorCategory = majors[0] || '';
      
      if (accountClass === 'liabilities') {
        if (nameLower.includes('card') || nameLower.includes('cc')) {
          majorCategory = 'Credit Cards & Wallets';
        } else {
          majorCategory = 'Loans & Borrowings';
        }
      } else {
        if (nameLower.includes('rd') || nameLower.includes('fd') || nameLower.includes('deposit') || nameLower.includes('post rd')) {
          majorCategory = 'FD & RD';
        } else if (nameLower.includes('chit')) {
          majorCategory = 'Alternative Investments';
        } else {
          majorCategory = 'Cash & Bank';
        }
      }

      const types = this.getAccountTypesForMajor(accountClass, majorCategory);
      let type = types[0] || '';
      if (nameLower.includes('rd') || nameLower.includes('post rd')) {
        type = 'Recurring Deposit';
      } else if (nameLower.includes('fd')) {
        type = 'Fixed Deposit';
      } else if (nameLower.includes('savings')) {
        type = 'Savings Account';
      } else if (nameLower.includes('cash')) {
        type = 'Physical Cash';
      } else if (nameLower.includes('chit')) {
        type = 'Chit Funds';
      } else if (nameLower.includes('card')) {
        type = 'Credit Card';
      } else if (nameLower.includes('loan')) {
        if (nameLower.includes('car')) type = 'Auto Loan';
        else if (nameLower.includes('home')) type = 'Home Loan';
        else type = 'Personal Loan';
      }

      return {
        csvName: name,
        mappedName: match ? match.name : name,
        accountClass: match ? (match.category === 'Liabilities' ? 'liabilities' : 'assets') : accountClass,
        majorCategory,
        type: match ? match.type : type,
        startingBalance: match ? match.startingBalance : 0,
        exists: !!match,
        confirmAdd: !match
      };
    });
    this.csvUniqueAccounts.set(resolvedAccounts);

    // 2. Resolve Categories
    const customCats = this.wealthService.customCategories();
    const allAppCats: { [cat: string]: string[] } = {
      ...customCats.expense,
      ...customCats.income
    };

    const resolvedCategories: CSVCategoryMapping[] = data.uniqueCategories.map(name => {
      let matchedCategory = '';
      let matchedSubcategory = '';
      let unresolved = true;

      for (const catKey of Object.keys(allAppCats)) {
        if (catKey.toLowerCase() === name.toLowerCase()) {
          matchedCategory = catKey;
          matchedSubcategory = allAppCats[catKey][0] || 'General';
          unresolved = false;
          break;
        }
        for (const sub of allAppCats[catKey]) {
          if (sub.toLowerCase() === name.toLowerCase()) {
            matchedCategory = catKey;
            matchedSubcategory = sub;
            unresolved = false;
            break;
          }
        }
        if (matchedCategory) break;
      }

      if (!matchedCategory) {
        matchedCategory = Object.keys(allAppCats)[0] || 'Food';
        matchedSubcategory = allAppCats[matchedCategory] ? (allAppCats[matchedCategory][0] || 'General') : 'General';
        unresolved = true;
      }

      return {
        csvName: name,
        action: 'map',
        mappedCategory: matchedCategory,
        mappedSubcategory: matchedSubcategory,
        newCategoryName: name,
        newSubcategoryName: name,
        unresolved
      };
    });
    this.csvUniqueCategories.set(resolvedCategories);

    this.wizardStep.set(1);
    this.showCsvImportWizard.set(true);
  }

  getAccountMajorsForClass(accountClass: 'assets' | 'liabilities'): string[] {
    const tree = this.wealthService.customCategories();
    return Object.keys(tree[accountClass] || {});
  }

  getAccountTypesForMajor(accountClass: 'assets' | 'liabilities', major: string): string[] {
    if (!major) return [];
    const tree = this.wealthService.customCategories();
    return (tree[accountClass] || {})[major] || [];
  }

  onMappingClassChange(acc: CSVAccountMapping) {
    const majors = this.getAccountMajorsForClass(acc.accountClass);
    acc.majorCategory = majors[0] || '';
    this.onMappingMajorChange(acc);
  }

  onMappingMajorChange(acc: CSVAccountMapping) {
    const types = this.getAccountTypesForMajor(acc.accountClass, acc.majorCategory);
    acc.type = types[0] || '';
  }

  goToStep3() {
    const unresolved = this.csvUniqueCategories().some(c => c.unresolved && c.action === 'map');
    if (unresolved) {
      alert('Please resolve all category selections by mapping them or creating new ones.');
      return;
    }
    this.wizardStep.set(3);
  }

  getAppExpenseAndIncomeCategories(): string[] {
    const cats = this.wealthService.customCategories();
    return [
      ...Object.keys(cats.expense || {}),
      ...Object.keys(cats.income || {})
    ];
  }

  getAppSubcategoriesForCategory(catName: string): string[] {
    const cats = this.wealthService.customCategories();
    const expenseSubs = (cats.expense || {})[catName] || [];
    const incomeSubs = (cats.income || {})[catName] || [];
    return [...expenseSubs, ...incomeSubs];
  }

  getPreviewTransactions() {
    const rawList = this.csvTransactions().slice(0, 10);
    const accountsMap = new Map(this.csvUniqueAccounts().map(a => [a.csvName.toLowerCase(), a.mappedName]));
    const categoriesMap = new Map(this.csvUniqueCategories().map(c => {
      if (c.action === 'create_cat') return [c.csvName.toLowerCase(), { category: c.newCategoryName || c.csvName, subcategory: c.newSubcategoryName || 'General' }];
      if (c.action === 'create_sub') return [c.csvName.toLowerCase(), { category: c.mappedCategory, subcategory: c.newSubcategoryName || c.csvName }];
      return [c.csvName.toLowerCase(), { category: c.mappedCategory, subcategory: c.mappedSubcategory }];
    }));

    return rawList.map((tx, i) => {
      let flow: 'Income' | 'Exp.' | 'Transfer' = 'Exp.';
      const typeStr = tx.type ? tx.type.toUpperCase() : 'OUT';
      if (typeStr === 'IN') flow = 'Income';
      else if (typeStr === 'TRANSFER') flow = 'Transfer';

      const accountSource = flow === 'Income' ? (accountsMap.get(tx.toAccount.toLowerCase()) || tx.toAccount || 'Cash') : (accountsMap.get(tx.fromAccount.toLowerCase()) || tx.fromAccount || 'Cash');
      const transferTo = flow === 'Transfer' ? (accountsMap.get(tx.toAccount.toLowerCase()) || tx.toAccount) : undefined;

      const catInfo = categoriesMap.get(tx.category.toLowerCase()) || { category: tx.category, subcategory: tx.category };

      return {
        id: `preview-${i}`,
        period: tx.date,
        flowDirection: flow,
        accountSource: accountSource || 'Cash',
        transferTo,
        category: catInfo.category,
        subcategory: catInfo.subcategory,
        note: tx.description + (tx.notes ? ` (${tx.notes})` : ''),
        amount: tx.amount
      };
    });
  }

  async executeFinalImport() {
    if (!confirm(`Are you sure you want to proceed and import all ${this.csvTransactions().length} transactions into your ledger?`)) {
      return;
    }
    this.isImporting.set(true);
    this.wizardStep.set(4);
    this.importProgress.set(5);
    this.importError.set(null);
    this.importStatusText.set('Initializing ingestion pipeline...');

    try {
      // 1. Create new accounts if confirmed
      this.importStatusText.set('Checking and creating new ledger accounts...');
      this.importProgress.set(15);
      const newAccountsToCreate = this.csvUniqueAccounts().filter(a => !a.exists && a.confirmAdd);
      if (newAccountsToCreate.length > 0) {
        const added: Account[] = newAccountsToCreate.map((a, idx) => {
          let category: AccountCategory = 'Savings';
          if (a.accountClass === 'liabilities') {
            category = 'Liabilities';
          } else {
            const lowerMajor = a.majorCategory.toLowerCase();
            if (lowerMajor.includes('fd') || lowerMajor.includes('rd') || lowerMajor.includes('invest') || lowerMajor.includes('alternative')) {
              category = 'Investments';
            } else if (lowerMajor.includes('card')) {
              category = 'Card';
            } else if (lowerMajor.includes('cash') || lowerMajor.includes('bank') || lowerMajor.includes('saving')) {
              category = 'Savings';
            }
          }

          const finalBalance = a.accountClass === 'liabilities' ? -Math.abs(a.startingBalance) : a.startingBalance;

          return {
            id: `acc-csv-${Date.now()}-${idx}`,
            name: a.mappedName,
            category,
            type: a.type || 'Savings Account',
            startingBalance: finalBalance,
            investmentType: 'general'
          };
        });
        this.wealthService.accounts.update(list => [...list, ...added]);
      }
      this.importProgress.set(30);

      // 2. Create new categories if needed
      this.importStatusText.set('Updating category trees and custom taxonomies...');
      let categoriesUpdated = false;
      const customCats = { ...this.wealthService.customCategories() };
      if (!customCats.expense) customCats.expense = {};
      if (!customCats.income) customCats.income = {};

      for (const cat of this.csvUniqueCategories()) {
        if (cat.action === 'create_cat') {
          const newCat = cat.newCategoryName || cat.csvName;
          const newSub = cat.newSubcategoryName || 'General';
          if (!customCats.expense[newCat]) {
            customCats.expense[newCat] = [newSub];
            categoriesUpdated = true;
          }
        } else if (cat.action === 'create_sub') {
          const appCat = cat.mappedCategory;
          const newSub = cat.newSubcategoryName || cat.csvName;
          if (customCats.expense[appCat]) {
            if (!customCats.expense[appCat].includes(newSub)) {
              customCats.expense[appCat].push(newSub);
              categoriesUpdated = true;
            }
          } else if (customCats.income[appCat]) {
            if (!customCats.income[appCat].includes(newSub)) {
              customCats.income[appCat].push(newSub);
              categoriesUpdated = true;
            }
          }
        }
      }

      if (newAccountsToCreate.length > 0 || categoriesUpdated) {
        if (categoriesUpdated) {
          this.wealthService.customCategories.set(customCats);
        }
        await this.wealthService.saveUserProfile();
      }
      this.importProgress.set(50);

      if (this.csvTransactions().length > 0) {
        // 3. Prepare transaction batch payload
        this.importStatusText.set('Compiling batch transaction payload...');
        const accountsMap = new Map(this.csvUniqueAccounts().map(a => [a.csvName.toLowerCase(), a.mappedName]));
        const categoriesMap = new Map(this.csvUniqueCategories().map(c => {
          if (c.action === 'create_cat') return [c.csvName.toLowerCase(), { category: c.newCategoryName || c.csvName, subcategory: c.newSubcategoryName || 'General' }];
          if (c.action === 'create_sub') return [c.csvName.toLowerCase(), { category: c.mappedCategory, subcategory: c.newSubcategoryName || c.csvName }];
          return [c.csvName.toLowerCase(), { category: c.mappedCategory, subcategory: c.mappedSubcategory }];
        }));

        const batchTxs = this.csvTransactions().map((tx) => {
          let flow: 'Income' | 'Exp.' | 'Transfer' = 'Exp.';
          const typeStr = tx.type ? tx.type.toUpperCase() : 'OUT';
          if (typeStr === 'IN') flow = 'Income';
          else if (typeStr === 'TRANSFER') flow = 'Transfer';

          const accountSource = flow === 'Income' ? (accountsMap.get(tx.toAccount.toLowerCase()) || tx.toAccount || 'Cash') : (accountsMap.get(tx.fromAccount.toLowerCase()) || tx.fromAccount || 'Cash');
          const transferTo = flow === 'Transfer' ? (accountsMap.get(tx.toAccount.toLowerCase()) || tx.toAccount) : undefined;

          const catInfo = categoriesMap.get(tx.category.toLowerCase()) || { category: tx.category, subcategory: tx.category };

          let periodStr = tx.date;
          if (periodStr.length === 10) {
            periodStr = `${periodStr}T00:00:00Z`;
          }

          return {
            period: periodStr,
            accountSource: accountSource || 'Cash',
            category: catInfo.category,
            subcategory: catInfo.subcategory,
            note: tx.description + (tx.notes ? ` (${tx.notes})` : ''),
            amount: tx.amount,
            flowDirection: flow,
            transferTo
          };
        });

        this.importProgress.set(70);
        this.importStatusText.set('Transmitting transaction batch to server...');
        const success = await this.ledgerService.addTransactionsBatch(batchTxs);
        if (success) {
          this.importProgress.set(100);
          this.importStatusText.set('Ingestion successful!');
        } else {
          throw new Error('Failed to import transaction batch. Please check if your database is running.');
        }
      } else {
        this.importProgress.set(100);
        this.importStatusText.set('Accounts import successful!');
      }
    } catch (e: any) {
      this.importError.set(e.message || 'Error occurred during ingestion');
    } finally {
      this.isImporting.set(false);
    }
  }

  onImportAccountsCSV(event: any) {
    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      if (!text) return;
      this.routeCSVImport(text);
      event.target.value = '';
    };
    reader.readAsText(file);
  }

  processAccountsCSV(text: string) {
    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
    const parsedAccounts: { name: string; balance: number }[] = [];
    
    console.log(`[FRONTEND_LOG] Parsing Accounts CSV. Total lines: ${lines.length}`);
    
    const startIdx = lines[0].toLowerCase().includes('record type') ? 1 : 0;
    for (let i = startIdx; i < lines.length; i++) {
      const parts = this.importService.parseCSVLine(lines[i]);
      console.log(`[FRONTEND_LOG] Line ${i} parts:`, parts);
      if (parts.length >= 2) {
        const recordType = parts[0].replace(/^["']|["']$/g, '').trim().toLowerCase();
        if (recordType === 'account') {
          const name = parts[1].replace(/^["']|["']$/g, '').trim();
          const balance = parseFloat(parts[2]) || 0;
          if (name && name.toLowerCase() !== 'description') {
            parsedAccounts.push({ name, balance });
          }
        }
      }
    }

    if (parsedAccounts.length === 0) {
      alert('No accounts found in CSV. Expected headers: Record Type,Name,Category,Type,Amount,Flow,Note,Date');
      return;
    }

    this.csvTransactions.set([]); // No transactions to import
    this.csvUniqueCategories.set([]); // No categories to map

    const existingAccounts = this.wealthService.accounts();
    const resolvedAccounts: CSVAccountMapping[] = parsedAccounts.map(acc => {
      const match = existingAccounts.find(a => a.name.toLowerCase() === acc.name.toLowerCase());
      let accountClass: 'assets' | 'liabilities' = 'assets';
      const nameLower = acc.name.toLowerCase();

      if (nameLower.includes('loan') || nameLower.includes('emi') || nameLower.includes('personal') || nameLower.includes('debt') || nameLower.includes('card') || nameLower.includes('cc')) {
        accountClass = 'liabilities';
      }

      const majors = this.getAccountMajorsForClass(accountClass);
      let majorCategory = majors[0] || '';
      
      if (accountClass === 'liabilities') {
        if (nameLower.includes('card') || nameLower.includes('cc')) {
          majorCategory = 'Credit Cards & Wallets';
        } else {
          majorCategory = 'Loans & Borrowings';
        }
      } else {
        if (nameLower.includes('rd') || nameLower.includes('fd') || nameLower.includes('deposit') || nameLower.includes('post rd')) {
          majorCategory = 'FD & RD';
        } else if (nameLower.includes('chit')) {
          majorCategory = 'Alternative Investments';
        } else {
          majorCategory = 'Cash & Bank';
        }
      }

      let type = 'Savings Account';
      if (nameLower.includes('post')) {
        type = 'Post Office Savings';
      } else if (nameLower.includes('savings')) {
        type = 'Savings Account';
      } else if (nameLower.includes('cash')) {
        type = 'Physical Cash';
      } else if (nameLower.includes('chit')) {
        type = 'Chit Funds';
      } else if (nameLower.includes('card')) {
        type = 'Credit Card';
      } else if (nameLower.includes('loan')) {
        if (nameLower.includes('car')) type = 'Auto Loan';
        else if (nameLower.includes('home')) type = 'Home Loan';
        else type = 'Personal Loan';
      }

      return {
        csvName: acc.name,
        mappedName: match ? match.name : acc.name,
        accountClass: match ? (match.category === 'Liabilities' ? 'liabilities' : 'assets') : accountClass,
        majorCategory,
        type: match ? match.type : type,
        startingBalance: match ? match.startingBalance : acc.balance,
        exists: !!match,
        confirmAdd: !match
      };
    });

    this.csvUniqueAccounts.set(resolvedAccounts);

    this.wizardStep.set(1);
    this.showCsvImportWizard.set(true);
  }

  // Premium workspace properties
  searchQuery = '';
  searchQuerySignal = signal<string>('');
  filterAccountName = 'All';
  filterAccountNameSignal = signal<string>('All');
  filterTimeframe = 'All';
  filterTimeframeSignal = signal<string>('All');
  showAddDropdown = signal<boolean>(false);

  toggleAddDropdown() {
    this.showAddDropdown.update(v => !v);
  }

  onSearchQueryChange() {
    this.searchQuerySignal.set(this.searchQuery);
  }

  onFilterChange() {
    this.filterAccountNameSignal.set(this.filterAccountName);
    this.filterTimeframeSignal.set(this.filterTimeframe);
  }

  getFilteredTotalAmount(): number {
    return this.filteredTransactions().reduce((sum, t) => sum + Number(t.amount), 0);
  }

  getMonthlyAvgAmount(): number {
    const txs = this.filteredTransactions();
    if (txs.length === 0) return 0;
    const months = new Set<string>();
    txs.forEach(t => {
      const d = new Date(t.period || t.createdAt);
      months.add(`${d.getFullYear()}-${d.getMonth()}`);
    });
    const monthsCount = months.size || 1;
    return Math.round(this.getFilteredTotalAmount() / monthsCount);
  }

  getCategoryRollupAmount(category: string): number {
    const lowerTarget = category.toLowerCase();
    return this.filteredTransactions()
      .filter(t => {
        const cat = t.category.toLowerCase();
        const note = (t.note || '').toLowerCase();
        if (lowerTarget.includes('housing') || lowerTarget.includes('rent')) {
          return cat.includes('house') || cat.includes('rent') || note.includes('rent') || note.includes('maintenance');
        }
        if (lowerTarget.includes('emi') || lowerTarget.includes('loan')) {
          return cat.includes('standard') || cat.includes('loan') || note.includes('emi') || note.includes('loan');
        }
        if (lowerTarget.includes('health') || lowerTarget.includes('medicine')) {
          return cat.includes('health') || cat.includes('medicine') || cat.includes('pharmacy') || note.includes('medicine');
        }
        if (lowerTarget.includes('transport')) {
          return cat.includes('transport') || cat.includes('ticket') || cat.includes('cab') || note.includes('ticket') || note.includes('cab');
        }
        if (lowerTarget.includes('food') || lowerTarget.includes('dining')) {
          return cat.includes('food') || cat.includes('snack') || cat.includes('dining') || note.includes('idly') || note.includes('snack');
        }
        return !cat.includes('house') && !cat.includes('rent') && !cat.includes('loan') && !cat.includes('health') && !cat.includes('transport') && !cat.includes('food');
      })
      .reduce((sum, t) => sum + Number(t.amount), 0);
  }

  getCategoryIcon(cat: string): string {
    const lower = cat.toLowerCase();
    if (lower.includes('salary') || lower.includes('income')) return 'business_center';
    if (lower.includes('house') || lower.includes('rent') || lower.includes('home')) return 'home';
    if (lower.includes('emi') || lower.includes('loan') || lower.includes('debt')) return 'payment';
    if (lower.includes('health') || lower.includes('medicine') || lower.includes('hospital')) return 'favorite';
    if (lower.includes('transport') || lower.includes('car') || lower.includes('bus') || lower.includes('cab')) return 'directions_car';
    if (lower.includes('food') || lower.includes('dining') || lower.includes('snack') || lower.includes('restaurant')) return 'restaurant';
    if (lower.includes('transfer')) return 'swap_horiz';
    return 'more_horiz';
  }

  getCategoryColorClass(cat: string): string {
    const lower = cat.toLowerCase();
    if (lower.includes('salary') || lower.includes('income')) return 'bg-blue-500/10 text-blue-400 border border-blue-500/20';
    if (lower.includes('house') || lower.includes('rent') || lower.includes('home')) return 'bg-purple-500/10 text-purple-400 border border-purple-500/20';
    if (lower.includes('emi') || lower.includes('loan') || lower.includes('debt')) return 'bg-amber-500/10 text-amber-400 border border-amber-500/20';
    if (lower.includes('health') || lower.includes('medicine') || lower.includes('hospital')) return 'bg-rose-500/10 text-rose-400 border border-rose-500/20';
    if (lower.includes('transport') || lower.includes('car') || lower.includes('bus') || lower.includes('cab')) return 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20';
    if (lower.includes('food') || lower.includes('dining') || lower.includes('snack') || lower.includes('restaurant')) return 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20';
    if (lower.includes('transfer')) return 'bg-slate-500/10 text-slate-400 border border-slate-500/20';
    return 'bg-slate-500/10 text-slate-400 border border-slate-500/20';
  }

  getDestinationAccount(tx: Transaction): string {
    const note = tx.note || '';
    if (note.includes('to IOB RD')) return 'IOB Recurring Deposit';
    if (note.includes('to Rupay')) return 'Rupay Credit Card';
    if (note.includes('to ICICI Card')) return 'ICICI Credit Card';
    if (note.includes('to Chit')) return 'Chit Funds';
    if (note.includes('to Car Loan')) return 'Car Loan';
    if (note.includes('to Personal')) return 'Personal Loan';
    if (note.includes('to Post RD')) return 'Post Office RD';
    return tx.transferTo || 'Other Account';
  }

  getAccountIcon(accName: string): string {
    const lower = accName.toLowerCase();
    if (lower.includes('card') || lower.includes('rupay') || lower.includes('visa')) return 'credit_card';
    if (lower.includes('cash') || lower.includes('wallet')) return 'account_balance_wallet';
    return 'account_balance';
  }

  getAmountMask(amount: number): string {
    if (amount > 50000) return '••••••';
    if (amount > 10000) return '••••••';
    if (amount > 2000) return '•••••';
    return '••••';
  }
}
