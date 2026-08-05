import {Component, input, output, computed, inject, signal} from '@angular/core';
import {CommonModule} from '@angular/common';
import {MatIconModule} from '@angular/material/icon';
import {Transaction} from '../../app';
import {LedgerService} from '../../services/ledger.service';

export interface TransactionGroup {
  label: string;
  items: Transaction[];
}

@Component({
  selector: 'app-transaction-list',
  standalone: true,
  imports: [CommonModule, MatIconModule],
  template: `
    <div class="space-y-4">
      @for (group of grouped(); track group.label) {
        <div class="space-y-2">
          <h4 class="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-500 px-1">{{ group.label }}</h4>
          <div class="space-y-2">
            @for (tx of group.items; track tx.id) {
              <div class="relative overflow-hidden rounded-2xl border border-white/5 bg-white/[0.02]"
                (touchstart)="onTouchStart($event, tx.id)"
                (touchmove)="onTouchMove($event, tx.id)"
                (touchend)="onTouchEnd(tx.id)">
                <!-- Swipe actions (revealed on mobile swipe) -->
                <div class="absolute inset-y-0 right-0 flex items-stretch z-0">
                  <button type="button" (click)="onEdit(tx)" class="w-16 bg-cyan-500/20 text-cyan-400 flex items-center justify-center cursor-pointer border-l border-white/5">
                    <mat-icon class="scale-90">edit</mat-icon>
                  </button>
                  <button type="button" (click)="onDelete(tx.id)" class="w-16 bg-rose-500/20 text-rose-400 flex items-center justify-center cursor-pointer">
                    <mat-icon class="scale-90">delete</mat-icon>
                  </button>
                </div>
                <!-- Card content -->
                <div class="relative z-10 flex items-center gap-3 p-4 bg-[#121620] transition-transform duration-300 ease-out"
                  [style.transform]="'translateX(' + (swipeOffset()[tx.id] ?? 0) + 'px)'">
                  <div [class]="'w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ' + categoryStyle(tx.category)">
                    <mat-icon class="scale-90">{{ categoryIcon(tx.category) }}</mat-icon>
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="flex items-start justify-between gap-2">
                      <div class="min-w-0">
                        <p class="text-sm font-semibold text-white truncate">{{ tx.note || tx.category }}</p>
                        <p class="text-[10px] text-slate-500 font-mono truncate">{{ tx.accountSource }} · {{ tx.category }}</p>
                      </div>
                      <p [class]="'text-sm font-bold font-mono shrink-0 ' + amountClass(tx.flowDirection)">
                        {{ tx.flowDirection === 'Income' ? '+' : tx.flowDirection === 'Transfer' ? '' : '-' }}₹{{ tx.amount.toLocaleString('en-IN') }}
                      </p>
                    </div>
                    <div class="flex items-center gap-2 mt-1.5 flex-wrap">
                      <span class="text-[9px] font-mono text-slate-600">{{ formatDate(tx) }}</span>
                      @if (categorizationConfidence(tx) >= 85) {
                        <span class="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
                          AI {{ categorizationConfidence(tx) }}%
                        </span>
                      } @else if (categorizationConfidence(tx) >= 60) {
                        <span class="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 font-mono">
                          AI {{ categorizationConfidence(tx) }}%
                        </span>
                      }
                      @if (tx.subcategory) {
                        <span class="text-[9px] text-slate-500 font-mono">{{ tx.subcategory }}</span>
                      }
                    </div>
                  </div>
                  <!-- Desktop actions -->
                  <div class="hidden sm:flex items-center gap-1 shrink-0">
                    <button type="button" (click)="onEdit(tx)" class="p-2 rounded-lg hover:bg-white/5 text-slate-400 hover:text-cyan-400 cursor-pointer">
                      <mat-icon class="scale-75">edit</mat-icon>
                    </button>
                    <button type="button" (click)="onDelete(tx.id)" class="p-2 rounded-lg hover:bg-white/5 text-slate-400 hover:text-rose-400 cursor-pointer">
                      <mat-icon class="scale-75">delete</mat-icon>
                    </button>
                  </div>
                </div>
              </div>
            }
          </div>
        </div>
      } @empty {
        <div class="premium-card rounded-2xl p-10 text-center text-slate-500 text-sm">
          No transactions in this view. Tap <strong class="text-white">+ New Record</strong> to add one.
        </div>
      }
    </div>
  `,
})
export class TransactionListComponent {
  transactions = input.required<Transaction[]>();
  editTransaction = output<Transaction>();
  deleteTransaction = output<string>();

  private ledger = inject(LedgerService);
  swipeOffset = signal<Record<string, number>>({});
  private touchStartX = new Map<string, number>();
  private touchStartOffset = new Map<string, number>();

  grouped = computed(() => this.groupByDate(this.transactions()));

  groupByDate(txs: Transaction[]): TransactionGroup[] {
    const sorted = [...txs].sort((a, b) =>
      new Date(b.period || b.createdAt).getTime() - new Date(a.period || a.createdAt).getTime()
    );
    const buckets = new Map<string, Transaction[]>();
    const order = ['Today', 'Yesterday', 'This Week', 'This Month', 'Earlier'];

    for (const tx of sorted) {
      const label = this.dateGroupLabel(tx);
      if (!buckets.has(label)) buckets.set(label, []);
      buckets.get(label)!.push(tx);
    }

    return order.filter(l => buckets.has(l)).map(label => ({ label, items: buckets.get(label)! }));
  }

  dateGroupLabel(tx: Transaction): string {
    const d = new Date(tx.period || tx.createdAt);
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfTx = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diffDays = Math.floor((startOfToday.getTime() - startOfTx.getTime()) / 86400000);
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return 'This Week';
    if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) return 'This Month';
    return 'Earlier';
  }

  formatDate(tx: Transaction): string {
    return new Date(tx.period || tx.createdAt).toLocaleDateString('en-IN', {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    });
  }

  categoryIcon(category: string): string {
    const c = category.toLowerCase();
    if (c.includes('food')) return 'restaurant';
    if (c.includes('transport') || c.includes('car')) return 'directions_car';
    if (c.includes('health')) return 'medical_services';
    if (c.includes('house') || c.includes('rent')) return 'home';
    if (c.includes('invest') || c.includes('sip')) return 'trending_up';
    if (c.includes('salary') || c.includes('income')) return 'payments';
    if (c.includes('entertain') || c.includes('social')) return 'celebration';
    return 'receipt_long';
  }

  categoryStyle(category: string): string {
    const c = category.toLowerCase();
    if (c.includes('food')) return 'bg-amber-500/15 text-amber-400';
    if (c.includes('transport')) return 'bg-blue-500/15 text-blue-400';
    if (c.includes('health')) return 'bg-rose-500/15 text-rose-400';
    if (c.includes('invest')) return 'bg-emerald-500/15 text-emerald-400';
    return 'bg-slate-500/15 text-slate-400';
  }

  amountClass(flow: string): string {
    if (flow === 'Income') return 'text-emerald-400';
    if (flow === 'Transfer') return 'text-blue-400';
    return 'text-rose-400';
  }

  categorizationConfidence(tx: Transaction): number {
    if (tx.note?.toLowerCase().includes('sms')) return 72;
    const rules = this.ledger.rules();
    const note = (tx.note || '').toLowerCase();
    for (const r of rules) {
      if (note.includes(r.keyword.toLowerCase())) return 94;
    }
    if (tx.subcategory && tx.subcategory !== 'General') return 88;
    if (tx.category && !tx.category.includes('General')) return 78;
    return 55;
  }

  onTouchStart(e: TouchEvent, id: string) {
    this.touchStartX.set(id, e.touches[0].clientX);
    this.touchStartOffset.set(id, this.swipeOffset()[id] ?? 0);
  }

  onTouchMove(e: TouchEvent, id: string) {
    const startX = this.touchStartX.get(id);
    if (startX === undefined) return;
    const delta = e.touches[0].clientX - startX;
    const base = this.touchStartOffset.get(id) ?? 0;
    const next = Math.max(-128, Math.min(0, base + delta));
    this.swipeOffset.update(m => ({ ...m, [id]: next }));
  }

  onTouchEnd(id: string) {
    const off = this.swipeOffset()[id] ?? 0;
    this.swipeOffset.update(m => ({ ...m, [id]: off < -64 ? -128 : 0 }));
  }

  onEdit(tx: Transaction) {
    this.swipeOffset.update(m => ({ ...m, [tx.id]: 0 }));
    this.editTransaction.emit(tx);
  }

  onDelete(id: string) {
    if (!confirm('Delete this transaction?')) return;
    this.swipeOffset.update(m => ({ ...m, [id]: 0 }));
    this.deleteTransaction.emit(id);
  }
}
