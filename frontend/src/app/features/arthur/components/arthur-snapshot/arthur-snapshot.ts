import {Component, input} from '@angular/core';
import {RouterModule} from '@angular/router';
import {MatIconModule} from '@angular/material/icon';
import {ArthurSnapshot} from '../../../../core/models/arthur-workspace';
import {GlassPanelComponent} from '../../../../shared/ui/glass-panel';

@Component({
  selector: 'pf-arthur-snapshot',
  standalone: true,
  imports: [RouterModule, MatIconModule, GlassPanelComponent],
  template: `
    @if (snapshot(); as snap) {
      <pf-glass-panel className="space-y-4" padding="sm">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <mat-icon class="text-cyan-400 scale-90">smart_toy</mat-icon>
            <span class="text-sm font-bold text-white font-display">Arthur Snapshot</span>
          </div>
          <span [class]="statusClass(snap.statusLabel)">{{ snap.statusLabel }}</span>
        </div>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div>
            <span class="text-slate-500 block font-mono">Health</span>
            <span class="text-lg font-bold text-cyan-400">{{ snap.healthScore }}</span>
          </div>
          <div>
            <span class="text-slate-500 block font-mono">Recommendations</span>
            <span class="text-lg font-bold text-white">{{ snap.recommendationCount }}</span>
          </div>
          <div>
            <span class="text-slate-500 block font-mono">Risks</span>
            <span class="text-lg font-bold text-amber-400">{{ snap.riskCount }}</span>
          </div>
          <div>
            <span class="text-slate-500 block font-mono">Upcoming</span>
            <span class="text-lg font-bold text-white">{{ snap.upcomingCount }}</span>
          </div>
        </div>
        <a routerLink="/arthur" class="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-cyan-400/10 hover:bg-cyan-400/20 text-cyan-400 border border-cyan-400/20 text-xs font-bold font-mono no-underline transition-all">
          Open Workspace
          <mat-icon class="scale-75">arrow_forward</mat-icon>
        </a>
      </pf-glass-panel>
    }
  `,
})
export class ArthurSnapshotComponent {
  readonly snapshot = input.required<ArthurSnapshot | null>();

  statusClass(label: ArthurSnapshot['statusLabel']) {
    const base = 'text-[10px] font-bold font-mono uppercase px-2 py-0.5 rounded-md ';
    if (label === 'Stable') return base + 'bg-emerald-500/15 text-emerald-400';
    if (label === 'Caution') return base + 'bg-amber-500/15 text-amber-400';
    return base + 'bg-rose-500/15 text-rose-400';
  }
}
