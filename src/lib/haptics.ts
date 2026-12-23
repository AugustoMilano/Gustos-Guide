import { isNativeApp } from './native.ts'

type HapticsModule = typeof import('@capacitor/haptics')

let loading: Promise<HapticsModule | null> | null = null

async function nativeHaptics(): Promise<HapticsModule | null> {
  if (!isNativeApp()) return null
  if (!loading) {
    loading = import('@capacitor/haptics').catch(() => null)
  }
  return loading
}

/** Light tap. No-ops on the website and when the native plugin is missing. */
export function hapticImpact(): void {
  void nativeHaptics().then((plugin) => {
    if (!plugin) return
    return plugin.Haptics.impact({ style: plugin.ImpactStyle.Light })
  }).catch(() => undefined)
}

/** Selection tick for chips, tabs, and filters. No-ops on the website. */
export function hapticSelection(): void {
  void nativeHaptics().then(async (plugin) => {
    if (!plugin) return
    // Capacitor ignores selectionChanged until a selection has started.
    await plugin.Haptics.selectionStart()
    await plugin.Haptics.selectionChanged()
    await plugin.Haptics.selectionEnd()
  }).catch(() => undefined)
}
