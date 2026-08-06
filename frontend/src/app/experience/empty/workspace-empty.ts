import {Component, input, output} from '@angular/core';
import {RouterModule} from '@angular/router';
import {WorkspaceEmptyState} from '../models/workspace-context';
import {EmptyStateComponent} from '../../shared/ui';

@Component({
  selector: 'pxf-workspace-empty',
  standalone: true,
  imports: [EmptyStateComponent, RouterModule],
  template: `
    <div class="py-8">
      <pf-empty-state
        [message]="empty().message"
        [emoji]="empty().emoji || '📋'"
        [actionLabel]="empty().actionLabel"
        (actionClick)="actionClick.emit()"
      />
      @if (empty().actionRoute) {
        <div class="text-center -mt-4">
          <a [routerLink]="empty().actionRoute!" class="text-cyan-400 text-xs font-mono no-underline">
            {{ empty().actionLabel || 'Get started' }}
          </a>
        </div>
      }
    </div>
  `,
})
export class WorkspaceEmptyComponent {
  readonly empty = input.required<WorkspaceEmptyState>();

  readonly actionClick = output<void>();
}
