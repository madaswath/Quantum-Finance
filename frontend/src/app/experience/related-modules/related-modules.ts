import {Component, input} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';
import {RouterModule} from '@angular/router';
import {RelatedModule} from '../models/workspace-context';

@Component({
  selector: 'pxf-related-modules',
  standalone: true,
  imports: [MatIconModule, RouterModule],
  template: `
    @if (modules().length > 0) {
      <div class="space-y-3">
        <p class="text-[10px] font-mono text-slate-500 uppercase tracking-wider">Related Workspaces</p>
        <div class="grid grid-cols-2 md:grid-cols-4 gap-3">
          @for (mod of modules(); track mod.id) {
            <a
              [routerLink]="mod.route"
              class="p-4 rounded-xl bg-white/[0.03] border border-white/10 hover:border-cyan-400/30 hover:bg-white/[0.05] transition-all no-underline group"
            >
              <mat-icon class="text-slate-400 group-hover:text-cyan-400 scale-90 mb-2">{{ mod.icon }}</mat-icon>
              <span class="text-xs font-bold text-white block">{{ mod.label }}</span>
              @if (mod.description) {
                <span class="text-[10px] text-slate-500 line-clamp-2 mt-0.5 block">{{ mod.description }}</span>
              }
            </a>
          }
        </div>
      </div>
    }
  `,
})
export class RelatedModulesComponent {
  readonly modules = input.required<RelatedModule[]>();
}
