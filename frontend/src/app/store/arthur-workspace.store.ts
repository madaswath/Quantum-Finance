import {Injectable, signal} from '@angular/core';
import {ArthurWorkspace} from '../core/models/arthur-workspace';

@Injectable({providedIn: 'root'})
export class ArthurWorkspaceStore {
  readonly workspace = signal<ArthurWorkspace | null>(null);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);
}
