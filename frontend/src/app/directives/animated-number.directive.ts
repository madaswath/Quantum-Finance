import {Directive, ElementRef, Input, OnChanges, inject} from '@angular/core';

@Directive({
  selector: '[appAnimatedNumber]',
  standalone: true,
})
export class AnimatedNumberDirective implements OnChanges {
  @Input('appAnimatedNumber') value = 0;
  @Input() animatedNumberPrefix = '';
  @Input() animatedNumberSuffix = '';
  @Input() animatedNumberDuration = 450;

  private el = inject(ElementRef<HTMLElement>);
  private raf = 0;

  ngOnChanges() {
    this.animateTo(this.value);
  }

  private animateTo(target: number) {
    cancelAnimationFrame(this.raf);
    const start = performance.now();
    const from = this.parseCurrent() ?? target;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / this.animatedNumberDuration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = from + (target - from) * eased;
      this.el.nativeElement.textContent =
        `${this.animatedNumberPrefix}${Math.round(current).toLocaleString('en-IN')}${this.animatedNumberSuffix}`;
      if (t < 1) this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  private parseCurrent(): number | null {
    const raw = this.el.nativeElement.textContent?.replace(/[^\d.-]/g, '') ?? '';
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : null;
  }
}
