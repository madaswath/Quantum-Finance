import {Injectable} from '@angular/core';
import {Capacitor} from '@capacitor/core';

@Injectable({providedIn: 'root'})
export class ApiConfigService {
  readonly isNative = Capacitor.isNativePlatform();

  resolve(path: string): string {
    if (path.startsWith('http://') || path.startsWith('https://')) {
      return path;
    }
    const base = this.getBaseUrl();
    return `${base}${path}`;
  }

  getBaseUrl(): string {
    if (this.isNative) {
      if (typeof localStorage !== 'undefined') {
        const devApi = localStorage.getItem('POCKETFI_DEV_API');
        if (devApi) {
          return devApi.replace(/\/$/, '');
        }
      }
      return 'https://api.pocketfi.in';
    }

    if (typeof window !== 'undefined') {
      const host = window.location.hostname;
      if (host !== 'pocketfi.in' && host !== 'api.pocketfi.in' && !host.endsWith('.pocketfi.in')) {
        return `http://${host}:8000`;
      }
    }

    return '';
  }
}
