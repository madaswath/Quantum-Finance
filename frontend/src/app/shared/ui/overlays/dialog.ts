import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

/**
 * Centered dialog overlay for desktop and tablet.
 *
 * Usage:
 * ```html
 * <pf-dialog [open]="dialogOpen()" title="Add account" (closed)="dialogOpen.set(false)">
 *   <p>Form fields</p>
 *   <div actions class="flex gap-2 justify-end">
 *     <button type="button">Cancel</button>
 *     <button type="button">Save</button>
 *   </div>
 * </pf-dialog>
 * ```
 */
@Component({
  selector: 'pf-dialog',
  standalone: true,
  imports: [MatIconModule],
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex items-center justify-center p-4"
        role="dialog"
        [attr.aria-modal]="true"
        [attr.aria-label]="title() || 'Dialog'"
      >
        <button
          type="button"
          class="absolute inset-0 bg-[#080b11]/80 backdrop-blur-md border-none cursor-default"
          [attr.aria-label]="'Close ' + (title() || 'dialog')"
          (click)="onBackdropClick()"
        ></button>

        <div
          class="relative w-full glass-card rounded-2xl border border-white/15 bg-[var(--card-bg,#121620)] shadow-2xl pf-dialog-enter overflow-hidden flex flex-col"
          [class.max-w-sm]="size() === 'sm'"
          [class.max-w-md]="size() === 'md'"
          [class.max-w-lg]="size() === 'lg'"
          [class.max-h-[min(90vh,720px)]]="scrollable()"
          (click)="$event.stopPropagation()"
        >
          @if (title() || showClose()) {
            <div class="flex items-start justify-between gap-3 p-6 pb-4 shrink-0 border-b border-white/5">
              <div class="min-w-0 space-y-0.5">
                @if (title()) {
                  <h2 class="text-base font-bold text-white font-display">{{ title() }}</h2>
                }
                @if (subtitle()) {
                  <p class="text-xs text-slate-400 font-sans">{{ subtitle() }}</p>
                }
              </div>
              @if (showClose()) {
                <button
                  type="button"
                  class="p-1.5 rounded-lg border border-white/10 bg-white/5 text-slate-400 hover:text-white cursor-pointer shrink-0"
                  aria-label="Close"
                  (click)="close()"
                >
                  <mat-icon class="!text-base !w-4 !h-4">close</mat-icon>
                </button>
              }
            </div>
          }

          <div
            class="px-6 py-4 flex-1"
            [class.overflow-y-auto]="scrollable()"
            [class.custom-scrollbar]="scrollable()"
            [class.p-6]="!title() && !showClose()"
          >
            <ng-content />
          </div>

          <div class="px-6 pb-6 pt-2 border-t border-white/5 shrink-0 empty:hidden">
            <ng-content select="[actions]" />
          </div>
        </div>
      </div>
    }
  `,
})
export class DialogComponent {
  readonly open = input(false);
  readonly title = input<string>();
  readonly subtitle = input<string>();
  readonly size = input<'sm' | 'md' | 'lg'>('md');
  readonly scrollable = input(true);
  readonly dismissOnBackdrop = input(true);
  readonly showClose = input(true);

  readonly closed = output<void>();

  onBackdropClick(): void {
    if (this.dismissOnBackdrop()) {
      this.close();
    }
  }

  close(): void {
    this.closed.emit();
  }
}
