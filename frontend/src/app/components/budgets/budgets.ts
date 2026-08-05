import {Component, inject, signal, computed} from '@angular/core';
import {CommonModule} from '@angular/common';
import {FormsModule} from '@angular/forms';
import {MatIconModule} from '@angular/material/icon';
import {LedgerService} from '../../services/ledger.service';
import {WealthService} from '../../services/wealth.service';

@Component({
  selector: 'app-budgets',
  standalone: true,
  imports: [CommonModule, FormsModule, MatIconModule],
  template: `
    <div class="space-y-6">
      <!-- Title -->
      <div class="flex items-center justify-between">
        <div>
          <h2 class="text-2xl font-bold font-display text-white">Budgets</h2>
          <p class="text-xs text-slate-400 font-sans">Set spending thresholds per category</p>
        </div>
        <button (click)="openAddModal()" class="px-4 py-2 bg-[var(--accent)] hover:opacity-85 text-white rounded-xl text-xs font-bold font-mono transition-all cursor-pointer shadow-md shadow-[var(--accent)]/10">
          + Add Limit
        </button>
      </div>

      <!-- Category Progress Cards -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        @for (item of budgetItems(); track item.category) {
          <div class="glass-card rounded-2xl p-6 space-y-4 border border-white/10 relative overflow-hidden bg-[#121620]">
            <div class="flex justify-between items-start">
              <div>
                <h4 class="text-sm font-bold text-white font-display">{{ item.category }}</h4>
                <p class="text-[10px] text-slate-500 font-mono">Monthly Category Limit</p>
              </div>

              <!-- Right Actions: Edit or Display -->
              <div class="flex items-center gap-3">
                @if (editingCategory() === item.category) {
                  <div class="flex items-center gap-1.5">
                    <span class="text-xs font-mono text-slate-400">₹</span>
                    <input type="number" [(ngModel)]="editLimitValue" class="w-20 bg-white/5 border border-white/10 rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono" />
                    <button (click)="saveEdit(item.category)" class="text-emerald-400 hover:text-emerald-300 cursor-pointer">
                      <mat-icon class="scale-75">check</mat-icon>
                    </button>
                    <button (click)="cancelEdit()" class="text-slate-400 hover:text-white cursor-pointer">
                      <mat-icon class="scale-75">close</mat-icon>
                    </button>
                  </div>
                } @else {
                  <div class="text-right">
                    <span class="text-xs font-mono font-bold text-slate-300">₹{{ item.spent.toLocaleString('en-IN') }}</span>
                    <span class="text-slate-500 text-[10px] font-mono"> / ₹{{ item.limit.toLocaleString('en-IN') }}</span>
                  </div>

                  <div class="flex items-center gap-1 ml-2 border-l border-white/5 pl-2">
                    <button (click)="startEdit(item.category, item.limit)" class="text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer">
                      <mat-icon class="scale-75">edit</mat-icon>
                    </button>
                    <button (click)="deleteBudget(item.category)" class="text-rose-500 hover:text-rose-400 transition-colors cursor-pointer">
                      <mat-icon class="scale-75">delete_outline</mat-icon>
                    </button>
                  </div>
                }
              </div>
            </div>

            <!-- Progress Bar -->
            <div class="space-y-1">
              <div class="w-full h-2 rounded-full bg-white/5 overflow-hidden">
                <div [class]="'h-full rounded-full ' + (item.percent >= 90 ? 'bg-rose-500' : item.percent >= 75 ? 'bg-amber-500' : 'bg-cyan-400')" 
                     [style.width.%]="Math.min(100, item.percent)"></div>
              </div>
              <div class="flex justify-between text-[10px] font-mono">
                <span class="text-slate-500">{{ item.percent }}% spent</span>
                <span [class]="item.remaining >= 0 ? 'text-emerald-400' : 'text-rose-400'">
                  {{ item.remaining >= 0 ? '₹' + item.remaining.toLocaleString('en-IN') + ' left' : 'Over by ₹' + Math.abs(item.remaining).toLocaleString('en-IN') }}
                </span>
              </div>
            </div>
          </div>
        }
      </div>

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
              <!-- Category dropdown -->
              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Category</label>
                <select [(ngModel)]="newCategory" (change)="onCategoryChange()" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-slate-900 border border-white/10">
                  <option value="" disabled selected>Select category...</option>
                  @for (cat of getMajorCategories(); track cat) {
                    <option [value]="cat">{{ cat }}</option>
                  }
                </select>
              </div>

              <!-- Subcategory optional select dropdown -->
              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Subcategory (Optional)</label>
                <select [(ngModel)]="newSubcategory" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-slate-900 border border-white/10">
                  <option value="">All Subcategories (Global Category Limit)</option>
                  @for (sub of getSubcategories(); track sub) {
                    <option [value]="sub">{{ sub }}</option>
                  }
                </select>
              </div>

              <div class="space-y-1">
                <label class="text-[10px] text-slate-400 uppercase tracking-wider font-mono font-bold">Limit Amount (₹)</label>
                <input type="number" [(ngModel)]="newLimit" placeholder="e.g. 10000" class="w-full glass-input rounded-xl px-4 py-3 text-white focus:outline-none focus:border-cyan-400 bg-white/5 border border-white/10" />
              </div>
            </div>

            <div class="pt-2 flex gap-3">
              <button (click)="showAddBudgetModal.set(false)" class="flex-1 py-2.5 rounded-xl border border-white/10 hover:bg-white/5 text-slate-300 font-bold transition-all cursor-pointer">
                Cancel
              </button>
              <button (click)="saveBudget()" [disabled]="!newCategory || newLimit <= 0" class="flex-1 py-2.5 bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-cyan-400/10 disabled:opacity-50">
                Save Budget
              </button>
            </div>
          </div>
        </div>
      }
    </div>
  `
})
export class BudgetsComponent {
  ledgerService = inject(LedgerService);
  wealthService = inject(WealthService);
  Math = Math;

  showAddBudgetModal = signal<boolean>(false);
  newCategory = '';
  newSubcategory = '';
  newLimit = 0;

  editingCategory = signal<string | null>(null);
  editLimitValue = 0;

  getMajorCategories(): string[] {
    const tree = this.wealthService.customCategories().expense;
    return Object.keys(tree);
  }

  getSubcategories(): string[] {
    if (!this.newCategory) return [];
    const tree = this.wealthService.customCategories().expense;
    return tree[this.newCategory] || [];
  }

  onCategoryChange() {
    this.newSubcategory = '';
  }

  budgetItems = computed(() => {
    const budgets = this.ledgerService.categoryBudgets();
    const txs = this.ledgerService.transactions().filter(t => t.flowDirection === 'Exp.');

    const rollups: Record<string, { limit: number; spent: number }> = {};

    // sum up budget limits by major category
    for (const [key, limit] of Object.entries(budgets)) {
      const major = key.includes(' - ') ? key.split(' - ')[0] : key;
      if (!rollups[major]) {
        rollups[major] = { limit: 0, spent: 0 };
      }
      rollups[major].limit += Number(limit);
    }

    // sum up spent amounts by major category
    for (const major of Object.keys(rollups)) {
      const spent = txs.filter(t => {
        const txCat = t.category.toLowerCase();
        return txCat === major.toLowerCase();
      }).reduce((sum, t) => sum + Number(t.amount), 0);

      rollups[major].spent = spent;
    }

    return Object.entries(rollups).map(([category, { limit, spent }]) => {
      const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const remaining = limit - spent;

      return {
        category,
        limit,
        spent,
        percent,
        remaining
      };
    });
  });

  openAddModal() {
    this.newCategory = '';
    this.newSubcategory = '';
    this.newLimit = 0;
    this.showAddBudgetModal.set(true);
  }

  startEdit(category: string, limit: number) {
    this.editingCategory.set(category);
    this.editLimitValue = limit;
  }

  cancelEdit() {
    this.editingCategory.set(null);
  }

  saveEdit(category: string) {
    if (this.editLimitValue <= 0) return;
    this.ledgerService.categoryBudgets.update(budgets => {
      const updated = {
        ...budgets,
        [category]: this.editLimitValue
      };
      this.wealthService.saveUserProfile({ categoryBudgets: updated });
      return updated;
    });
    this.editingCategory.set(null);
  }

  deleteBudget(category: string) {
    if (!confirm(`Are you sure you want to delete the budget limit for "${category}"?`)) return;
    this.ledgerService.categoryBudgets.update(budgets => {
      const updated = { ...budgets };
      delete updated[category];
      this.wealthService.saveUserProfile({ categoryBudgets: updated });
      return updated;
    });
  }

  saveBudget() {
    if (!this.newCategory || this.newLimit <= 0) return;
    const key = this.newSubcategory ? `${this.newCategory} - ${this.newSubcategory}` : this.newCategory;
    this.ledgerService.categoryBudgets.update(budgets => {
      const updated = {
        ...budgets,
        [key]: this.newLimit
      };
      this.wealthService.saveUserProfile({ categoryBudgets: updated });
      return updated;
    });
    this.newCategory = '';
    this.newSubcategory = '';
    this.newLimit = 0;
    this.showAddBudgetModal.set(false);
  }
}
