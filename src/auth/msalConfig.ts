import { PublicClientApplication } from '@azure/msal-browser';
import type { Configuration, RedirectRequest } from '@azure/msal-browser';
import {
  getMsalApiScope,
  getMsalAuthority,
  getMsalClientId,
  getMsalTenantId,
  getMsalTenantName,
} from '../config/runtimeConfig';

// ORDERING REQUIREMENT: `msalInstance`, `msalConfig` and `apiRequest` below are built at module
// evaluation, from runtime config. This module must therefore be imported for the first time
// only AFTER `loadRuntimeConfig()` has resolved: main.tsx does so with a dynamic `import()`.
// It is imported by App.tsx, services/baseApi.ts and several pages, so main.tsx must defer ALL
// of those behind that one dynamic import. Never add a static top-level import of this module
// (or of App, store, router, services/baseApi) to main.tsx or to anything main.tsx imports statically.

/**
 * Platform operators sign in through our workforce tenant, which lives on
 * login.microsoftonline.com. Set MSAL_AUTHORITY (config.json) to that authority, e.g.
 * https://login.microsoftonline.com/<workforce-tenant-id>.
 *
 * When it is not set we fall back to the CIAM (customer) tenant form the
 * customer-facing apps use, so a deployment that has not been switched over yet
 * keeps working exactly as before.
 */
const authority =
  getMsalAuthority() || `https://${getMsalTenantName()}.ciamlogin.com/${getMsalTenantId()}`;

const msalConfig: Configuration = {
  auth: {
    clientId: getMsalClientId(),
    authority,
    redirectUri: window.location.origin,
    postLogoutRedirectUri: window.location.origin,
  },
  // sessionStorage, not localStorage: MSAL tokens (id/access/refresh) in localStorage are readable
  // by any XSS and persist indefinitely. sessionStorage confines them to the current tab and clears
  // them when the tab closes (standard MSAL hardening). Tradeoff: a sign-in no longer carries over
  // to new tabs or survives a browser restart.
  cache: { cacheLocation: 'sessionStorage' },
};

export const msalInstance = new PublicClientApplication(msalConfig);

export const loginRequest: RedirectRequest = {
  scopes: ['openid', 'profile', 'offline_access'],
};

export const apiRequest = {
  scopes: [getMsalApiScope()],
};
