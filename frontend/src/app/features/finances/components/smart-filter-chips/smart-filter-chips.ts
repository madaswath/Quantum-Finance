import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {INBOX_FILTER_CHIPS, InboxFilterChip, InboxFilterId} from '../../utils/inbox.utils';

@Component({
  selector: 'pf-smart-filter-chips',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/5 pb-3">
      <!-- Sub-Tabs: All, Expense, Income, Transfer -->
      <div class="flex items-center gap-1.5 bg-white/5 border border-white/10 p-1 rounded-xl text-xs font-mono">
        <button
          type="button"
          (click)="filterChange.emit('all')"
          [class]="subTabClass('all')"
        >
          All
        </button>
        <button
          type="button"
          (click)="filterChange.emit('expense')"
          [class]="subTabClass('expense')"
        >
          Expense
        </button>
        <button
          type="button"
          (click)="filterChange.emit('income')"
          [class]="subTabClass('income')"
        >
          Income
        </button>
        <button
          type="button"
          (click)="filterChange.emit('transfers')"
          [class]="subTabClass('transfers')"
        >
          Transfer
        </button>
      </div>

      <!-- Specific Category Filter Dropdown -->
      <div class="flex items-center gap-2">
        <span class="text-xs font-mono font-bold text-slate-400 uppercase">Category:</span>
        <select
          [value]="activeFilter()"
          (change)="onSelectChange($event)"
          class="bg-[#0b0e14] border border-white/15 rounded-xl px-3 py-1.5 text-xs text-white focus:outline-none focus:border-cyan-400 font-mono cursor-pointer"
        >
          @for (chip of chips(); track chip.id) {
            <option [value]="chip.id" class="bg-slate-900 text-white">
              {{ chip.label }} {{ chip.id === 'needs_review' && reviewCount() > 0 ? '(' + reviewCount() + ')' : '' }}
            </option>
          }
        </select>
      </div>
    </div>
  `,
})
export class SmartFilterChipsComponent {
  readonly activeFilter = input<InboxFilterId>('all');
  readonly reviewCount = input(0);
  readonly chips = input<InboxFilterChip[]>(INBOX_FILTER_CHIPS);

  readonly filterChange = output<InboxFilterId>();

  subTabClass(id: InboxFilterId): string {
    const active = this.activeFilter() === id;
    return (
      'px-3 py-1.5 rounded-lg transition-all cursor-pointer border-none ' +
      (active ? 'bg-cyan-500/20 text-cyan-300 font-bold' : 'text-slate-400 hover:text-white')
    );
  }

  onSelectChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as InboxFilterId;
    this.filterChange.emit(val);
  }
}
