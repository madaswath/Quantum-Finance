import {Component, input, output} from '@angular/core';
import {Transaction} from '../../../../core/models/transaction';
import {FeedGroup} from '../../utils/inbox.utils';
import {TransactionCardComponent} from '../transaction-card/transaction-card';
import {EmptyStateComponent} from '../../../../shared/ui';
import {needsReview} from '../../utils/inbox.utils';

@Component({
  selector: 'pf-financial-feed',
  standalone: true,
  imports: [TransactionCardComponent, EmptyStateComponent],
  template: `
    @if (groups().length === 0) {
      <pf-empty-state
        message="Your inbox is clear — no transactions match this filter."
        emoji="✨"
      />
    } @else {
      <div class="space-y-6">
        @for (group of groups(); track group.id) {
          <div class="space-y-3">
            <div class="flex items-center justify-between border-b border-white/5 pb-2">
              <span class="text-xs font-bold text-white uppercase tracking-wider font-mono">{{ group.label }}</span>
              <span class="text-[10px] text-slate-500 font-mono">{{ group.transactions.length }} items</span>
            </div>
            <div class="space-y-3">
              @for (tx of group.transactions; track tx.id) {
                <pf-transaction-card
                  [transaction]="tx"
                  [needsReview]="needsReview(tx)"
                  [arthurHint]="hintFor(tx)"
                  (categorizeClick)="categorizeClick.emit($event)"
                  (explainClick)="explainClick.emit($event)"
                  (allocateClick)="allocateClick.emit($event)"
                  (ignoreClick)="ignoreClick.emit($event)"
                />
              }
            </div>
          </div>
        }
      </div>
    }
  `,
})
export class FinancialFeedComponent {
  readonly groups = input.required<FeedGroup[]>();
  readonly hints = input<Record<string, string>>({});

  readonly categorizeClick = output<Transaction>();
  readonly explainClick = output<Transaction>();
  readonly allocateClick = output<Transaction>();
  readonly ignoreClick = output<Transaction>();

  needsReview = needsReview;

  hintFor(tx: Transaction): string | undefined {
    return this.hints()[tx.id];
  }
}
