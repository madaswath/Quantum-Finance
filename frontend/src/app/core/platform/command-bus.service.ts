import { Injectable, inject } from '@angular/core';
import { EventBusService } from './event-bus.service';

export interface Command<T = any> {
  type: string;
  payload: T;
}

export type CommandHandler<T = any> = (command: Command<T>) => Promise<any>;

@Injectable({
  providedIn: 'root'
})
export class CommandBusService {
  private eventBus = inject(EventBusService);
  private handlers = new Map<string, CommandHandler>();

  registerHandler<T>(commandType: string, handler: CommandHandler<T>): void {
    this.handlers.set(commandType, handler);
  }

  async execute<T>(command: Command<T>): Promise<any> {
    const handler = this.handlers.get(command.type);
    if (!handler) {
      console.warn(`No handler registered for command: ${command.type}`);
      return null;
    }
    
    // Log command execution
    this.eventBus.dispatch('Platform', `COMMAND_START_${command.type}`, command.payload);
    
    try {
      const result = await handler(command);
      this.eventBus.dispatch('Platform', `COMMAND_SUCCESS_${command.type}`, result);
      return result;
    } catch (error) {
      this.eventBus.dispatch('Platform', `COMMAND_FAILED_${command.type}`, error);
      throw error;
    }
  }
}
