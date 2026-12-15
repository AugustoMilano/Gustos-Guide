import { CITY_PHOTOS } from '../content/city-photos.ts'
import { cougArea } from './coug.ts'
import { isCityHome, type CityId } from './city.ts'

/** Give the open city's hero its src. Hidden cities stay unset so they are not downloaded. */
function primeCityHero(area: string) {
  if (!area || !(area in CITY_PHOTOS)) return
  const photo = CITY_PHOTOS[area as CityId]
  const img = document.querySelector<HTMLImageElement>(`.pre-home-city[data-city="${area}"] .hero-city`)
  if (!img || img.getAttribute('src')) return
  img.srcset = `${photo.src720} 720w, ${photo.src} 1600w`
  img.sizes = '100vw'
  img.src = photo.src
}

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
  if (isCityHome(path)) {
    primeCityHero(area)
    root.dataset.homeLive = '1'
  } else delete root.dataset.homeLive
  // The static rules and the live rules both show the hero. Drop the static
  // flag once React owns the page, or a later route would keep the old hero.
  if (root.dataset.prerender === 'home') delete root.dataset.prerender
}
