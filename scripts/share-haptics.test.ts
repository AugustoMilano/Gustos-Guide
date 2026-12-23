import assert from 'node:assert/strict'
import test from 'node:test'
import { hapticImpact, hapticSelection } from '../src/lib/haptics.ts'
import { shareLink } from '../src/lib/share.ts'

test('haptics no-op on the website', async () => {
  hapticImpact()
  hapticSelection()
  await Promise.resolve()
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
