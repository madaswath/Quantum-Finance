import {Component, input} from '@angular/core';
import {CommonModule} from '@angular/common';
import {InsightSeverity} from '../../core/models/insight';

@Component({
  selector: 'pf-severity-badge',
  standalone: true,
  imports: [CommonModule],
  template: `
    <span [class]="badgeClass()">{{ label() }}</span>
  `,
})
export class SeverityBadgeComponent {
  readonly severity = input.required<InsightSeverity>();

  label() {
    const map: Record<InsightSeverity, string> = {
      high: 'High',
      medium: 'Medium',
      low: 'Low',
      info: 'Info',
      warning: 'Warning',
      success: 'Positive',
    };
    return map[this.severity()] ?? 'Info';
  }

  badgeClass() {
    const base = 'text-[9px] font-bold font-mono uppercase tracking-wider px-2 py-0.5 rounded-md';
    const map: Record<InsightSeverity, string> = {
      high: 'bg-rose-500/15 text-rose-400 border border-rose-500/20',
      medium: 'bg-amber-500/15 text-amber-400 border border-amber-500/20',
      low: 'bg-slate-500/15 text-slate-400 border border-slate-500/20',
      info: 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/20',
      warning: 'bg-amber-500/15 text-amber-400 border border-amber-500/20',
      success: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20',
    };
    return `${base} ${map[this.severity()] ?? map.info}`;
  }
}
