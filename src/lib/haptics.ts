import { isNativeApp } from './native.ts'

type HapticsModule = typeof import('@capacitor/haptics')

let loading: Promise<HapticsModule | null> | null = null
let loadPlugin = (): Promise<HapticsModule> => import('@capacitor/haptics')
let selectionChain = Promise.resolve()

async function nativeHaptics(): Promise<HapticsModule | null> {
  if (!isNativeApp()) return null
  if (!loading) {
    loading = loadPlugin().catch(() => null)
  }
  return loading
}

/** Unit tests stub the native plugin through this loader. */
export function setHapticsPluginLoader(loader: (() => Promise<HapticsModule>) | null): void {
  loadPlugin = loader ?? (() => import('@capacitor/haptics'))
  loading = null
  selectionChain = Promise.resolve()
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
  // Capacitor keeps one native selection generator. Queue taps so a later
  // selectionEnd cannot clear the generator before the earlier tick.
  selectionChain = selectionChain.then(async () => {
    const plugin = await nativeHaptics()
    if (!plugin) return
    try {
      // Capacitor ignores selectionChanged until a selection has started.
      await plugin.Haptics.selectionStart()
      await plugin.Haptics.selectionChanged()
      await plugin.Haptics.selectionEnd()
    } catch {
      // Native plugin errors stay silent.
    }
  }).catch(() => undefined)
}
