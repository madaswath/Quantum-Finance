import {Component, input} from '@angular/core';
import {WorkspaceLoadingState} from '../models/workspace-context';
import {SkeletonComponent} from '../../shared/ui';

@Component({
  selector: 'pxf-workspace-loading',
  standalone: true,
  imports: [SkeletonComponent],
  template: `
    @if (state().loading) {
      <div class="space-y-4 py-4">
        @if (state().message) {
          <p class="text-xs text-slate-400 font-mono text-center">{{ state().message }}</p>
        }
        @if (state().skeleton === 'hero' || state().skeleton === 'full') {
          <pf-skeleton height="10rem" />
        }
        @if (state().skeleton === 'full') {
          <div class="grid grid-cols-4 gap-3">
            @for (i of [1, 2, 3, 4]; track i) {
              <pf-skeleton height="4rem" />
            }
          </div>
        }
        @if (state().skeleton === 'content' || state().skeleton === 'full') {
          <pf-skeleton height="16rem" />
        }
      </div>
    }
  `,
})
export class WorkspaceLoadingComponent {
  readonly state = input.required<WorkspaceLoadingState>();
}
