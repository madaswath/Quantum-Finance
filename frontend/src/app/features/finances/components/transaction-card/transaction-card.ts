import {Component, inject, input, output} from '@angular/core';
import {DatePipe} from '@angular/common';
import {MatIconModule} from '@angular/material/icon';
import {Transaction} from '../../../../core/models/transaction';
import {WealthService} from '../../../../services/wealth.service';
import {GlassPanelComponent} from '../../../../shared/ui';

@Component({
  selector: 'pf-transaction-card',
  standalone: true,
  imports: [MatIconModule, GlassPanelComponent, DatePipe],
  template: `
    <pf-glass-panel padding="sm" className="space-y-3 hover:border-white/20 transition-all">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0 flex-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-sm font-bold text-white truncate">{{ displayName() }}</span>
            <span class="text-[9px] font-mono uppercase text-slate-500 px-1.5 py-0.5 rounded bg-white/5">
              {{ transaction().category || 'Uncategorized' }}
            </span>
          </div>
          <p class="text-[10px] text-slate-500 font-mono mt-0.5">
            {{ transaction().accountSource }} · {{ transaction().createdAt | date: 'short' }}
          </p>
        </div>
        <span [class]="amountClass()">
          {{ wealthService.isPrivacyModeActive() ? '••••••' : (amountPrefix() + '₹' + transaction().amount.toLocaleString('en-IN')) }}
        </span>
      </div>

      @if (arthurHint()) {
        <div class="p-2.5 rounded-lg bg-cyan-500/5 border border-cyan-400/15 flex gap-2">
          <mat-icon class="text-cyan-400 !text-sm shrink-0">smart_toy</mat-icon>
          <p class="text-[11px] text-slate-300 leading-relaxed">{{ arthurHint() }}</p>
        </div>
      }

      <div class="flex flex-wrap gap-2">
        @if (showReviewActions()) {
          <button
            type="button"
            class="px-2.5 py-1.5 text-[10px] font-mono font-bold rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-400/20 cursor-pointer"
            (click)="categorizeClick.emit(transaction())"
          >
            Categorize
          </button>
        }
        <button
          type="button"
          class="px-2.5 py-1.5 text-[10px] font-mono rounded-lg bg-white/5 text-slate-300 border border-white/10 cursor-pointer hover:text-white"
          (click)="explainClick.emit(transaction())"
        >
          Explain
        </button>
        @if (transaction().flowDirection === 'Income') {
          <button
            type="button"
            class="px-2.5 py-1.5 text-[10px] font-mono rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-400/20 cursor-pointer"
            (click)="allocateClick.emit(transaction())"
          >
            Allocate
          </button>
        }
        <button
          type="button"
          class="px-2.5 py-1.5 text-[10px] font-mono rounded-lg text-slate-500 border border-transparent cursor-pointer hover:text-slate-300"
          (click)="ignoreClick.emit(transaction())"
        >
          Archive
        </button>
      </div>
    </pf-glass-panel>
  `,
})
export class TransactionCardComponent {
  readonly wealthService = inject(WealthService);

  readonly transaction = input.required<Transaction>();
  readonly arthurHint = input<string>();
  readonly needsReview = input(false);

  readonly categorizeClick = output<Transaction>();
  readonly explainClick = output<Transaction>();
  readonly allocateClick = output<Transaction>();
  readonly ignoreClick = output<Transaction>();

  displayName(): string {
    const tx = this.transaction();
    return tx.note?.trim() || tx.subcategory?.trim() || tx.category || 'Transaction';
  }

  showReviewActions(): boolean {
    return this.needsReview() || !this.transaction().category;
  }

  amountClass(): string {
    const dir = this.transaction().flowDirection;
    const base = 'text-base font-bold font-mono shrink-0 ';
    if (dir === 'Income') return base + 'text-emerald-400';
    if (dir === 'Transfer') return base + 'text-cyan-400';
    return base + 'text-rose-400';
  }

  amountPrefix(): string {
    const dir = this.transaction().flowDirection;
    if (dir === 'Income') return '+';
    if (dir === 'Transfer') return '';
    return '-';
  }
}
