import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './fonts.css';
import './index.css';
import { getApiBaseUrl, getConfigError, loadRuntimeConfig } from './config/runtimeConfig';

// MSAL silently renews tokens by loading a redirect URI into a hidden iframe. If this app's
// bootstrap runs inside that iframe, MSAL's own initialize()/handleRedirectPromise() detects
// it and throws BrowserAuthError "block_iframe_reload". Never initialize MSAL or render the
// app in that hidden-iframe context; let MSAL's own iframe handling finish and postMessage
// the result back to the parent window.
const isHiddenIframe = window !== window.parent && !window.opener;

async function bootstrap() {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;

  // Environment values come from /config.json, loaded before anything that reads them
  // (msalConfig builds the MSAL instance, App -> store -> baseApi runs createApi) is imported.
  // Those modules read runtime config at module evaluation, so they are imported dynamically.
  await loadRuntimeConfig();

  const configError = getConfigError();
  if (configError) {
    const p = document.createElement('p');
    p.setAttribute('role', 'alert');
    p.style.cssText = 'font-family:system-ui,sans-serif;padding:2rem;text-align:center';
    p.textContent = configError;
    rootEl.replaceChildren(p);
    return;
  }
  console.info('[config] API base URL:', getApiBaseUrl());

  const { msalInstance } = await import('./auth/msalConfig.ts');
  await msalInstance.initialize();
  const { default: App } = await import('./App.tsx');

  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

if (!isHiddenIframe) {
  void bootstrap();
}
