import assert from 'node:assert/strict'
import test from 'node:test'
import { hapticImpact, hapticSelection, setHapticsPluginLoader } from '../src/lib/haptics.ts'
import { shareLink } from '../src/lib/share.ts'

type NativeWindow = {
  Capacitor?: { isNativePlatform?: () => boolean }
}

function setNative(on: boolean) {
  const root = globalThis as typeof globalThis & { window?: NativeWindow }
  if (!on) {
    delete root.window
    return
  }
  root.window = { Capacitor: { isNativePlatform: () => true } }
}

async function flushHaptics() {
  for (let i = 0; i < 12; i += 1) await Promise.resolve()
}

test('haptics no-op on the website', async () => {
  const calls: string[] = []
  setNative(false)
  setHapticsPluginLoader(async () => ({
    Haptics: {
      impact: async () => { calls.push('impact') },
      selectionStart: async () => { calls.push('selectionStart') },
      selectionChanged: async () => { calls.push('selectionChanged') },
      selectionEnd: async () => { calls.push('selectionEnd') },
    },
    ImpactStyle: { Light: 'LIGHT' },
  }) as never)
  hapticImpact()
  hapticSelection()
  await flushHaptics()
  assert.deepEqual(calls, [])
  setHapticsPluginLoader(null)
})

test('hapticSelection starts, ticks, then ends on native', async () => {
  const calls: string[] = []
  setNative(true)
  setHapticsPluginLoader(async () => ({
    Haptics: {
      impact: async () => { calls.push('impact') },
      selectionStart: async () => { calls.push('selectionStart') },
      selectionChanged: async () => { calls.push('selectionChanged') },
      selectionEnd: async () => { calls.push('selectionEnd') },
    },
    ImpactStyle: { Light: 'LIGHT' },
  }) as never)
  try {
    hapticSelection()
    await flushHaptics()
    assert.deepEqual(calls, ['selectionStart', 'selectionChanged', 'selectionEnd'])
  } finally {
    setNative(false)
    setHapticsPluginLoader(null)
  }
})

test('hapticSelection swallows native plugin errors', async () => {
  setNative(true)
  setHapticsPluginLoader(async () => ({
    Haptics: {
      impact: async () => undefined,
      selectionStart: async () => { throw new Error('no haptics') },
      selectionChanged: async () => undefined,
      selectionEnd: async () => undefined,
    },
    ImpactStyle: { Light: 'LIGHT' },
  }) as never)
  try {
    hapticSelection()
    await flushHaptics()
  } finally {
    setNative(false)
    setHapticsPluginLoader(null)
  }
})

test('share copies the link when navigator.share is missing', async () => {
  const written: string[] = []
  const originalShare = Object.getOwnPropertyDescriptor(Navigator.prototype, 'share')
  const originalClipboard = Object.getOwnPropertyDescriptor(Navigator.prototype, 'clipboard')
  Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: {
      writeText: async (value: string) => {
        written.push(value)
      },
    },
  })
  try {
    const result = await shareLink('Night plan', 'https://gustosguide.com/#/seattle/night?stops=canlis')
    assert.equal(result, 'copied')
    assert.deepEqual(written, ['https://gustosguide.com/#/seattle/night?stops=canlis'])
  } finally {
    if (originalShare) Object.defineProperty(Navigator.prototype, 'share', originalShare)
    else delete (navigator as { share?: unknown }).share
    if (originalClipboard) Object.defineProperty(Navigator.prototype, 'clipboard', originalClipboard)
  }
})
