import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {INBOX_FILTER_CHIPS, InboxFilterChip, InboxFilterId} from '../../utils/inbox.utils';

@Component({
  selector: 'pf-smart-filter-chips',
  standalone: true,
  imports: [MatIconModule],
  template: `
    <div class="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x snap-mandatory">
      @for (chip of chips(); track chip.id) {
        <button
          type="button"
          (click)="filterChange.emit(chip.id)"
          [class]="chipClass(chip.id)"
        >
          @if (chip.icon) {
            <mat-icon class="!text-sm !w-3.5 !h-3.5">{{ chip.icon }}</mat-icon>
          }
          {{ chip.label }}
          @if (chip.id === 'needs_review' && reviewCount() > 0) {
            <span class="ml-1 px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[9px] font-mono">
              {{ reviewCount() }}
            </span>
          }
        </button>
      }
    </div>
  `,
})
export class SmartFilterChipsComponent {
  readonly activeFilter = input<InboxFilterId>('all');
  readonly reviewCount = input(0);
  readonly chips = input<InboxFilterChip[]>(INBOX_FILTER_CHIPS);

  readonly filterChange = output<InboxFilterId>();

  chipClass(id: InboxFilterId): string {
    const base =
      'flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[10px] font-bold font-mono border transition-all cursor-pointer shrink-0 snap-start ';
    const active = this.activeFilter() === id;
    return (
      base +
      (active
        ? 'bg-cyan-500/20 border-cyan-400/40 text-cyan-300'
        : 'bg-white/5 border-white/10 text-slate-400 hover:text-white hover:bg-white/10')
    );
  }
}
