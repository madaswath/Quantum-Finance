import {Component} from '@angular/core';

/** Desktop: sidebar + workspace + optional context panel (shell handled by app layout) */
@Component({
  selector: 'pxf-desktop-layout',
  standalone: true,
  template: `<ng-content />`,
})
export class DesktopLayoutComponent {}
