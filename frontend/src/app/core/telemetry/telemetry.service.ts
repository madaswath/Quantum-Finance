import {Injectable, inject} from '@angular/core';
import {EventBusService} from '../platform/event-bus.service';

export interface TelemetryLog {
  level: 'info' | 'warn' | 'error';
  message: string;
  context?: unknown;
  timestamp: Date;
}

export interface ProductEvent {
  name: string;
  timestamp: string;
  sessionId: string;
  workspace?: string;
  properties?: Record<string, string | number | boolean>;
  durationMs?: number;
}

@Injectable({
  providedIn: 'root',
})
export class TelemetryService {
  private readonly eventBus = inject(EventBusService);
  private readonly logs: TelemetryLog[] = [];
  private readonly productEvents: ProductEvent[] = [];
  private readonly sessionId =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `sess-${Date.now()}`;

  logInfo(message: string, context?: unknown): void {
    this.record('info', message, context);
  }

  logWarn(message: string, context?: unknown): void {
    this.record('warn', message, context);
  }

  logError(message: string, context?: unknown): void {
    this.record('error', message, context);
  }

  track(
    name: string,
    properties?: Record<string, string | number | boolean>,
    workspace?: string,
    durationMs?: number
  ): void {
    const event: ProductEvent = {
      name,
      timestamp: new Date().toISOString(),
      sessionId: this.sessionId,
      workspace,
      properties,
      durationMs,
    };
    this.productEvents.push(event);
    if (this.productEvents.length > 500) {
      this.productEvents.shift();
    }
    this.eventBus.dispatch('Platform', 'TELEMETRY_PRODUCT_EVENT', event);
    this.logInfo(`track:${name}`, {workspace, ...properties, durationMs});
  }

  getProductEvents(): readonly ProductEvent[] {
    return this.productEvents;
  }

  private record(level: 'info' | 'warn' | 'error', message: string, context?: unknown): void {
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
