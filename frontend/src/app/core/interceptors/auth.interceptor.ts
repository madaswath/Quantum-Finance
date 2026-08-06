import {HttpErrorResponse, HttpInterceptorFn} from '@angular/common/http';
import {inject} from '@angular/core';
import {catchError, throwError} from 'rxjs';
import {SKIP_AUTH} from '../api/api-context';
import {AuthStore} from '../../store/auth.store';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authStore = inject(AuthStore);
  const skipAuth = req.context.get(SKIP_AUTH);
  const token = authStore.token();

  let authReq = req;
  if (!skipAuth && token) {
    authReq = req.clone({
      setHeaders: {Authorization: `Bearer ${token}`},
    });
  }

  return next(authReq).pipe(
    catchError((error: HttpErrorResponse) => {
      if (!skipAuth && (error.status === 401 || error.status === 403)) {
        authStore.clearSession();
      }
      return throwError(() => error);
    })
  );
};
