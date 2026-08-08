import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {INBOX_FILTER_CHIPS, InboxFilterChip, InboxFilterId} from '../../utils/inbox.utils';

@Component({
  selector: 'pf-smart-filter-chips',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div class="flex items-center gap-2">
      <span class="text-xs font-mono font-bold text-slate-400 uppercase">Filter:</span>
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
  `,
})
export class SmartFilterChipsComponent {
  readonly activeFilter = input<InboxFilterId>('all');
  readonly reviewCount = input(0);
  readonly chips = input<InboxFilterChip[]>(INBOX_FILTER_CHIPS);

  readonly filterChange = output<InboxFilterId>();

  onSelectChange(event: Event): void {
    const val = (event.target as HTMLSelectElement).value as InboxFilterId;
    this.filterChange.emit(val);
  }
}
