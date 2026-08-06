import {Component, input} from '@angular/core';

@Component({
  selector: 'pf-skeleton',
  standalone: true,
  template: `
    <div [class]="'skeleton-shimmer rounded-lg ' + (className() || '')" [style.height]="height()" [style.width]="width()"></div>
  `,
})
export class SkeletonComponent {
  readonly className = input<string>('');
  readonly height = input<string>('1rem');
  readonly width = input<string>('100%');
}
