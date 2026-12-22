/** The iOS app's custom URL scheme. Supabase must list NATIVE_AUTH_CALLBACK under Redirect URLs. */
export const NATIVE_SCHEME = 'gustosguide:'
export const NATIVE_AUTH_CALLBACK = 'gustosguide://auth/callback'

type CapacitorGlobal = { isNativePlatform?: () => boolean }

/**
 * True inside the iOS app. The native bridge defines window.Capacitor before any page script runs,
 * so this needs no import and costs the website nothing.
 */
export function isNativeApp(): boolean {
  if (typeof window === 'undefined') return false
  const cap = (window as Window & { Capacitor?: CapacitorGlobal }).Capacitor
  return Boolean(cap?.isNativePlatform?.())
}
