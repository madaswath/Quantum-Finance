import {Component} from '@angular/core';

/** Mobile: hero → metrics → feed → FAB (composition via PageShell slots) */
@Component({
  selector: 'pxf-mobile-layout',
  standalone: true,
  template: `
    <div class="space-y-4">
      <ng-content select="[hero]" />
      <ng-content select="[metrics]" />
      <ng-content />
      <ng-content select="[fab]" />
    </div>
  `,
})
export class MobileLayoutComponent {}
