import { settleAuthUrl } from './auth-callback.ts'

/**
 * Imported by main.tsx ahead of App.tsx: createHashRouter reads the hash when App.tsx is evaluated,
 * and it does not see a later history.replaceState, so the callback URL has to be settled first.
 */
if (window.location.hostname !== 'www.gustosguide.com') settleAuthUrl()
