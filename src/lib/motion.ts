/** Route paints cross-fade when the browser can, and stay instant when motion is reduced. */
export function viewTransition(): { viewTransition: true } | undefined {
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  return { viewTransition: true }
}

export function bounceMark(event: { currentTarget: HTMLElement }) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const button = event.currentTarget
  // Add the class after React re-renders the button (its className changes on toggle), or it gets wiped.
  requestAnimationFrame(() => {
    button.classList.remove('is-pop')
    void button.offsetWidth
    button.classList.add('is-pop')
    button.addEventListener('animationend', () => button.classList.remove('is-pop'), { once: true })
  })
}

// Same spring the Explore sheet uses, so a released sign-in or notifications sheet settles instead of jumping.
const SHEET_SPRING = 'transform 220ms cubic-bezier(0.22, 1.28, 0.36, 1)'
const DISMISS_PX = 80
const DISMISS_VELOCITY = 0.45
const sheetDragGen = new WeakMap<HTMLElement, number>()

export function dragSheet(
  event: { button: number; clientY: number },
  panel: HTMLElement | null,
  onClose: () => void,
) {
  if (event.button !== 0 || !panel) return
  const gen = (sheetDragGen.get(panel) ?? 0) + 1
  sheetDragGen.set(panel, gen)
  const startY = event.clientY
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let lastY = startY
  let lastT = performance.now()
  let velocity = 0
  let travel = 0
  let finished = false

  const stop = () => {
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', cancel)
  }

  const clearMotion = () => {
    panel.style.transition = ''
    panel.style.transform = ''
  }

  const snapBack = () => {
    const shifted = travel > 0 && Boolean(panel.style.transform) && panel.style.transform !== 'translateY(0px)'
    if (reduce || !shifted) {
      clearMotion()
      return
    }
    panel.style.transition = SHEET_SPRING
    panel.style.transform = 'translateY(0px)'
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      panel.removeEventListener('transitionend', done)
      window.clearTimeout(timer)
      if (sheetDragGen.get(panel) !== gen) return
      clearMotion()
    }
    const done = (ev: TransitionEvent) => {
      if (ev.target !== panel || ev.propertyName !== 'transform') return
      finish()
    }
    panel.addEventListener('transitionend', done)
    const timer = window.setTimeout(finish, 260)
  }

  const move = (ev: PointerEvent) => {
    travel = Math.max(0, ev.clientY - startY)
    const now = performance.now()
    const dt = Math.max(1, now - lastT)
    velocity = 0.8 * ((ev.clientY - lastY) / dt) + 0.2 * velocity
    lastY = ev.clientY
    lastT = now
    if (!reduce) {
      panel.style.transition = 'none'
      panel.style.transform = `translateY(${travel}px)`
    }
  }

  const end = (ev: PointerEvent) => {
    if (finished) return
    finished = true
    stop()
    travel = Math.max(travel, ev.clientY - startY)
    if (travel > DISMISS_PX || (travel > 12 && velocity > DISMISS_VELOCITY)) {
      clearMotion()
      onClose()
      return
    }
    snapBack()
  }

  const cancel = () => {
    if (finished) return
    finished = true
    stop()
    snapBack()
  }

  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', cancel)
}
