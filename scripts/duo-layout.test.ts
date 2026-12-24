import assert from 'node:assert/strict'
import test from 'node:test'
import { watchDuoLayout } from '../src/lib/duo.ts'

type DuoWindow = {
  innerWidth: number
  innerHeight: number
  Capacitor?: { isNativePlatform?: () => boolean }
  matchMedia: (query: string) => {
    matches: boolean
    addEventListener: (type: string, listener: () => void) => void
  }
  addEventListener: (type: string, listener: () => void) => void
}

function installWindow(options: {
  width: number
  height: number
  native: boolean
  segmented: boolean
}) {
  const dataset: { duo?: string } = {}
  const media = {
    matches: options.segmented,
    addEventListener() {},
  }
  const win: DuoWindow = {
    innerWidth: options.width,
    innerHeight: options.height,
    Capacitor: options.native ? { isNativePlatform: () => true } : undefined,
    matchMedia: () => media,
    addEventListener() {},
  }
  const root = globalThis as typeof globalThis & {
    window: DuoWindow
    document: { documentElement: { dataset: { duo?: string } } }
  }
  root.window = win
  root.document = { documentElement: { dataset } }
  return dataset
}

test('native unfolded Duo landscape sets the crease fallback', () => {
  const dataset = installWindow({ width: 951, height: 669, native: true, segmented: false })
  watchDuoLayout()
  assert.equal(dataset.duo, 'unfolded-landscape')
})

test('large iPhone landscape does not match the Duo fallback', () => {
  const dataset = installWindow({ width: 932, height: 430, native: true, segmented: false })
  watchDuoLayout()
  assert.equal(dataset.duo, undefined)
})

test('split viewports leave crease layout to segment rules', () => {
  const dataset = installWindow({ width: 951, height: 669, native: true, segmented: true })
  watchDuoLayout()
  assert.equal(dataset.duo, undefined)
})

test('website windows do not get the native Duo fallback', () => {
  const dataset = installWindow({ width: 951, height: 669, native: false, segmented: false })
  watchDuoLayout()
  assert.equal(dataset.duo, undefined)
})
