import { isNativeApp } from './native.ts'

const SEGMENTS = '(horizontal-viewport-segments: 2)'

function unfoldedLandscape(): boolean {
  const width = window.innerWidth
  const height = window.innerHeight
  // Unfolded Duo landscape is 951×669. Large iPhones in landscape are ~932×430.
  return width >= 920 && width <= 980 && height >= 600 && height <= 720 && width > height
}

/** Mark the document when the unfolded Duo crease is actually present. */
export function watchDuoLayout() {
  const apply = () => {
    const segmented = window.matchMedia(SEGMENTS).matches
    const nativeDuo = isNativeApp() && unfoldedLandscape()
    // Segment CSS owns split viewports. data-duo is only the native fallback.
    if (!segmented && nativeDuo) document.documentElement.dataset.duo = 'unfolded-landscape'
    else delete document.documentElement.dataset.duo
  }
  apply()
  window.addEventListener('resize', apply)
  window.addEventListener('orientationchange', apply)
  window.matchMedia(SEGMENTS).addEventListener('change', apply)
}
