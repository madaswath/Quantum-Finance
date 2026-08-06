import {Component, input} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {ArthurExecutiveSummary} from '../../../../core/models/arthur-workspace';
import {GlassPanelComponent} from '../../../../shared/ui/glass-panel';

@Component({
  selector: 'pf-arthur-executive-summary',
  standalone: true,
  imports: [MatIconModule, GlassPanelComponent],
  template: `
    <pf-glass-panel [highlighted]="true" className="space-y-5 briefing-enter">
      <div>
        <p class="text-lg font-display text-white">
          <span class="text-slate-300">{{ summary().greeting }},</span>
          {{ summary().userName }}.
        </p>
        <p class="text-xs text-slate-400 mt-1 font-sans">Arthur Financial Command Center</p>
      </div>
      <div class="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs">
        <div class="p-3 rounded-xl bg-white/5 border border-white/10">
          <span class="text-slate-400 block mb-1 font-mono uppercase tracking-wider">Financial Health</span>
          <span class="text-2xl font-bold text-cyan-400 font-display">{{ summary().healthScore }}</span>
        </div>
        <div class="p-3 rounded-xl bg-white/5 border border-white/10">
          <span class="text-slate-400 block mb-1 font-mono uppercase tracking-wider">Savings Rate</span>
          <span class="text-2xl font-bold text-emerald-400 font-display">{{ summary().savingsRate }}%</span>
        </div>
        <div class="p-3 rounded-xl bg-white/5 border border-white/10">
          <span class="text-slate-400 block mb-1 font-mono uppercase tracking-wider">Today's Status</span>
          <span [class]="statusClass()">{{ summary().statusLabel }}</span>
        </div>
        <div class="p-3 rounded-xl bg-white/5 border border-white/10">
          <span class="text-slate-400 block mb-1 font-mono uppercase tracking-wider">Net Worth</span>
          <span class="text-lg font-bold text-white font-mono">₹{{ summary().netWorth.toLocaleString('en-IN') }}</span>
        </div>
      </div>
    </pf-glass-panel>
  `,
})
export class ArthurExecutiveSummaryComponent {
  readonly summary = input.required<ArthurExecutiveSummary>();

  statusClass() {
    const label = this.summary().statusLabel;
    const base = 'text-sm font-bold font-mono ';
    if (label === 'Stable') return base + 'text-emerald-400';
    if (label === 'Caution') return base + 'text-amber-400';
    return base + 'text-rose-400';
  }
}
