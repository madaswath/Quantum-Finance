import { Injectable, inject } from '@angular/core';
import { EventBusService } from '../platform/event-bus.service';

export interface TelemetryLog {
  level: 'info' | 'warn' | 'error';
  message: string;
  context?: any;
  timestamp: Date;
}

@Injectable({
  providedIn: 'root'
})
export class TelemetryService {
  private eventBus = inject(EventBusService);
  private logs: TelemetryLog[] = [];

  logInfo(message: string, context?: any): void {
    this.record('info', message, context);
  }

  logWarn(message: string, context?: any): void {
    this.record('warn', message, context);
  }

  logError(message: string, context?: any): void {
    this.record('error', message, context);
  }

  private record(level: 'info' | 'warn' | 'error', message: string, context?: any): void {
    const log: TelemetryLog = {
      level,
      message,
      context,
      timestamp: new Date()
    };
    this.logs.push(log);
    if (this.logs.length > 500) {
      this.logs.shift();
    }
    this.eventBus.dispatch('Platform', `TELEMETRY_${level.toUpperCase()}`, log);
  }

  getLogs(): readonly TelemetryLog[] {
    return this.logs;
  }
}
