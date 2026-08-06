import {HttpContextToken} from '@angular/common/http';

/** Skip attaching JWT — used for login/register/public endpoints */
export const SKIP_AUTH = new HttpContextToken<boolean>(() => false);
