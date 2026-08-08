import {Injectable, inject} from '@angular/core';
import {Router} from '@angular/router';
import {Account} from '../core/models';
import {TelemetryService} from '../core/telemetry/telemetry.service';
import {ImportService} from './import.service';
import {WealthService} from './wealth.service';
import {OnboardingStore} from '../store/onboarding.store';

@Injectable({providedIn: 'root'})
export class OnboardingService {
  private readonly store = inject(OnboardingStore);
  private readonly wealthService = inject(WealthService);
  private readonly importService = inject(ImportService);
  private readonly telemetry = inject(TelemetryService);
  private readonly router = inject(Router);

  readonly step = this.store.step;
  readonly pin = this.store.pin;
  readonly selectedAssetTypes = this.store.selectedAssetTypes;
  readonly totalSteps = this.store.totalSteps;

  start(): void {
    if (!this.store.startedAt()) {
      this.store.startedAt.set(Date.now());
      this.telemetry.track('onboarding_started', {source: 'first_login'});
    }
  }

  nextStep(): void {
    const next = Math.min(this.store.totalSteps, this.store.step() + 1);
    this.store.step.set(next);
    this.telemetry.track('onboarding_step_completed', {
      step: `step_${next - 1}`,
      step_index: next - 1,
    });
  }

  prevStep(): void {
    this.store.step.update(s => Math.max(1, s - 1));
  }

  onFileSelected(file: File): void {
    const reader = new FileReader();
    reader.onload = e => {
      const text = e.target?.result as string;
      if (text) {
        this.importService.pendingCSVText.set(text);
        void this.router.navigate(['/finances'], {queryParams: {quick_action: 'import'}});
      }
    };
    reader.readAsText(file);
  }

  async complete(): Promise<void> {
    const initialAccounts: Account[] = [];
    let idCounter = 1;

    for (const type of this.store.selectedAssetTypes()) {
      const category = this.store.mapAssetCategory(type);
      initialAccounts.push({
        id: `onboard-acc-${Date.now()}-${idCounter++}`,
        name: `My ${type} Account`,
        category,
        type,
        startingBalance: category === 'Liabilities' ? -10000 : 50000,
      });
    }

    if (initialAccounts.length > 0) {
      this.wealthService.accounts.set(initialAccounts);
    }

    this.wealthService.profileOnboarded.set(true);
    await this.wealthService.saveUserProfile();

    const started = this.store.startedAt();
    this.telemetry.track(
      'onboarding_completed',
      {},
      undefined,
      started ? Date.now() - started : undefined
    );
    this.telemetry.track('health_score_generated', {score: 72, mock: true});

    this.store.reset();
    await this.router.navigate(['/dashboard']);
  }

  needsOnboarding(): boolean {
    return this.wealthService.profileLoaded() && !this.wealthService.profileOnboarded();
  }
}
