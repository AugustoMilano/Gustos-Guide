import { test as base, expect, type BrowserContext } from '@playwright/test'

// Headless WebKit on Linux without a GPU stops producing frames when many
// backdrop-filter blurs are on screen (the glass cards). Playwright then waits
// out the actionability timeout for a target to be stable. Chromium and real
// devices keep the glass; this only runs for the WebKit project.
const NO_BACKDROP_FILTER =
  '*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}'

export async function disableWebKitBackdropFilters(context: BrowserContext, browserName: string) {
  if (browserName !== 'webkit') return
  await context.addInitScript((css) => {
    // Init scripts also run in service workers, where document does not exist.
    // A throw there aborts the worker and leaves it stuck in "installing".
    if (typeof document === 'undefined') return
    const apply = () => {
      const parent = document.head || document.documentElement
      if (!parent || document.getElementById('pw-no-backdrop')) return
      const style = document.createElement('style')
      style.id = 'pw-no-backdrop'
      style.textContent = css
      parent.appendChild(style)
    }
    apply()
    document.addEventListener('DOMContentLoaded', apply)
  }, NO_BACKDROP_FILTER)
}

export const test = base.extend({
  context: async ({ context, browserName }, ready) => {
    await disableWebKitBackdropFilters(context, browserName)
    await ready(context)
  },
})

export { expect }
