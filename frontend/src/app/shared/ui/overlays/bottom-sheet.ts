import {Component, input, output} from '@angular/core';
import {MatIconModule} from '@angular/material/icon';

/**
 * Mobile-first bottom sheet overlay.
 *
 * Usage:
 * ```html
 * <pf-bottom-sheet [open]="sheetOpen()" title="Transaction" (closed)="sheetOpen.set(false)">
 *   <p>Body content</p>
 *   <div actions class="flex gap-2 justify-end">
 *     <button type="button">Save</button>
 *   </div>
 * </pf-bottom-sheet>
 * ```
 */
@Component({
  selector: 'pf-bottom-sheet',
  standalone: true,
  imports: [MatIconModule],
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-50 flex items-end justify-center"
        role="dialog"
        [attr.aria-modal]="true"
        [attr.aria-label]="title() || 'Bottom sheet'"
      >
        <button
          type="button"
          class="absolute inset-0 bg-slate-950/80 backdrop-blur-sm border-none cursor-default"
          [attr.aria-label]="'Close ' + (title() || 'sheet')"
          (click)="onBackdropClick()"
        ></button>

        <div
          class="relative w-full max-w-lg border border-white/10 border-b-0 rounded-t-2xl bg-[var(--card-bg,#121620)] shadow-2xl pf-bottom-sheet-enter max-h-[min(90vh,720px)] flex flex-col"
          (click)="$event.stopPropagation()"
        >
          <div class="flex justify-center pt-3 pb-1 shrink-0" aria-hidden="true">
            <span class="h-1 w-10 rounded-full bg-white/20"></span>
          </div>

          @if (title() || showClose()) {
            <div class="flex items-start justify-between gap-3 px-6 pb-3 shrink-0">
              <div class="min-w-0 space-y-0.5">
                @if (title()) {
                  <h2 class="text-sm font-bold text-white font-display">{{ title() }}</h2>
                }
                @if (subtitle()) {
                  <p class="text-[10px] text-slate-400 font-mono">{{ subtitle() }}</p>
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

          <div class="px-6 pb-6 overflow-y-auto custom-scrollbar flex-1">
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
export class BottomSheetComponent {
  readonly open = input(false);
  readonly title = input<string>();
  readonly subtitle = input<string>();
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
