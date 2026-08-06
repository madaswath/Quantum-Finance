import { Injectable, signal } from '@angular/core';

export type EventCategory = 'UI' | 'Domain' | 'Platform';

export interface AppEvent<T = any> {
  category: EventCategory;
  type: string;
  payload: T;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class EventBusService {
  // Last dispatched event signal for reactive subscribers
  latestEvent = signal<AppEvent | null>(null);
  
  // Event history log for diagnostics & Arthur memory
  private eventLog: AppEvent[] = [];

  dispatch<T>(category: EventCategory, type: string, payload: T): void {
    const event: AppEvent<T> = {
      category,
      type,
      payload,
      timestamp: new Date()
    };
    this.eventLog.push(event);
    if (this.eventLog.length > 200) {
      this.eventLog.shift(); // Keep latest 200 events in memory
    }
    this.latestEvent.set(event);
  }

  getEventHistory(): readonly AppEvent[] {
    return this.eventLog;
  }
}
