import {Component, inject, OnInit, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {ImportService} from '../../../services/import.service';
import {FinancialInboxPage} from './financial-inbox.page';
import {FinancesComponent} from '../finances';

/** Spreadsheet-only quick actions handled by `FinancesComponent`. */
const SPREADSHEET_QUICK_ACTIONS = new Set(['expense', 'income', 'transfer', 'sms', 'import']);

@Component({
  selector: 'app-finances-shell',
  standalone: true,
  imports: [FinancialInboxPage, FinancesComponent],
  template: `
    @if (viewMode() === 'inbox') {
      <app-financial-inbox (spreadsheetMode)="viewMode.set('spreadsheet')" />
    } @else {
      <div class="space-y-4">
        <div class="flex justify-end">
          <button
            type="button"
            (click)="viewMode.set('inbox')"
            class="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[10px] font-bold font-mono border border-cyan-400/30 bg-cyan-500/10 text-cyan-300 cursor-pointer"
          >
            ← Back to Inbox
          </button>
        </div>
        <app-finances />
      </div>
    }
  `,
})
export class FinancesShellPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly importService = inject(ImportService);

  readonly viewMode = signal<'inbox' | 'spreadsheet'>('inbox');

  ngOnInit(): void {
    if (this.importService.pendingCSVText()) {
      this.viewMode.set('spreadsheet');
    }

    this.route.queryParams.subscribe(params => {
      const action = params['quick_action'];
      if (action && SPREADSHEET_QUICK_ACTIONS.has(action)) {
        this.viewMode.set('spreadsheet');
      }
    });
  }
}
