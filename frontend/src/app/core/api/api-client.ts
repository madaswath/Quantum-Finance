import {Injectable, inject} from '@angular/core';
import {HttpClient, HttpContext} from '@angular/common/http';
import {firstValueFrom} from 'rxjs';
import {ApiConfigService} from '../config/api.config';
import {SKIP_AUTH} from './api-context';

interface RequestOptions {
  skipAuth?: boolean;
}

@Injectable({providedIn: 'root'})
export class ApiClient {
  private readonly http = inject(HttpClient);
  private readonly apiConfig = inject(ApiConfigService);

  get<T>(path: string, options?: RequestOptions): Promise<T> {
    return firstValueFrom(
      this.http.get<T>(this.apiConfig.resolve(path), {context: this.context(options)})
    );
  }

  post<T>(path: string, body: unknown, options?: RequestOptions): Promise<T> {
    return firstValueFrom(
      this.http.post<T>(this.apiConfig.resolve(path), body, {context: this.context(options)})
    );
  }

  put<T>(path: string, body: unknown, options?: RequestOptions): Promise<T> {
    return firstValueFrom(
      this.http.put<T>(this.apiConfig.resolve(path), body, {context: this.context(options)})
    );
  }

  delete<T>(path: string, options?: RequestOptions): Promise<T> {
    return firstValueFrom(
      this.http.delete<T>(this.apiConfig.resolve(path), {context: this.context(options)})
    );
  }

  /** @deprecated Use ApiConfigService.resolve via ApiClient — kept for gradual migration */
  resolveUrl(path: string): string {
    return this.apiConfig.resolve(path);
  }

  private context(options?: RequestOptions): HttpContext {
    return options?.skipAuth ? new HttpContext().set(SKIP_AUTH, true) : new HttpContext();
  }
}
