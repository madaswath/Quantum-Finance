import {Injectable, inject, signal} from '@angular/core';
import {TelemetryService} from '../core/telemetry/telemetry.service';
import {NotificationService} from './notification.service';

export type ActivityDrawerTrigger = 'dashboard' | 'header' | 'unknown';

@Injectable({providedIn: 'root'})
export class ActivityDrawerService {
  private readonly telemetry = inject(TelemetryService);
  private readonly notifications = inject(NotificationService);

  readonly isOpen = signal(false);
  readonly trigger = signal<ActivityDrawerTrigger>('unknown');

  async open(source: ActivityDrawerTrigger = 'header'): Promise<void> {
    this.trigger.set(source);
    this.isOpen.set(true);
    await this.notifications.load();
    this.telemetry.track('activity_drawer_opened', {trigger: source}, 'dashboard');
  }

  close(): void {
    this.isOpen.set(false);
  }
}
