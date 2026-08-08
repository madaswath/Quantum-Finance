import {Injectable, signal} from '@angular/core';
import {AccountCategory} from '../core/models';

@Injectable({providedIn: 'root'})
export class OnboardingStore {
  readonly step = signal(1);
  readonly pin = signal('');
  readonly selectedAssetTypes = signal<Set<string>>(new Set());
  readonly startedAt = signal<number | null>(null);
  readonly totalSteps = 3;

  toggleAssetType(type: string): void {
    const next = new Set(this.selectedAssetTypes());
    if (next.has(type)) next.delete(type);
    else next.add(type);
    this.selectedAssetTypes.set(next);
  }

  reset(): void {
    this.step.set(1);
    this.pin.set('');
    this.selectedAssetTypes.set(new Set());
    this.startedAt.set(null);
  }

  mapAssetCategory(type: string): AccountCategory {
    if (type === 'Real Estate') return 'Investments';
    if (type === 'Equity' || type === 'Commodities' || type === 'Crypto' || type === 'Alternatives') {
      return 'Investments';
    }
    if (type === 'Debt') return 'Liabilities';
    return 'Savings';
  }
}
