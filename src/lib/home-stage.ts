import { cougArea } from './coug.ts'
import { isCityHome } from './city.ts'

/**
 * The first-paint hero is shown only when `data-area` matches the city.
 * Client navigations update the hash with pushState, which does not fire
 * `hashchange`, so the area has to be written from the router location.
 */
export function syncHomeStage(pathname: string) {
  if (typeof document === 'undefined') return
  const path = (pathname.split('?')[0] || '/').replace(/\/$/, '') || '/'
  const area = path.match(/^\/([a-z]+)(?=\/|$)/)?.[1] ?? ''
  const root = document.documentElement
  if (root.dataset.area !== area) {
    root.dataset.area = area
    cougArea(area)
  }
  if (isCityHome(path)) root.dataset.homeLive = '1'
  else delete root.dataset.homeLive
  // The static rules and the live rules both show the hero. Drop the static
  // flag once React owns the page, or a later route would keep the old hero.
  if (root.dataset.prerender === 'home') delete root.dataset.prerender
}
