/** Viewport box reported by the explore map after a pan or zoom. */
export type AreaBox = { south: number; north: number; west: number; east: number }
export type AreaSpot = { lat: number; lng: number }

export function insideArea(place: AreaSpot, box: AreaBox): boolean {
  return place.lat >= box.south && place.lat <= box.north && place.lng >= box.west && place.lng <= box.east
}

function pinBox(places: readonly AreaSpot[]): AreaBox | null {
  let south = Infinity
  let north = -Infinity
  let west = Infinity
  let east = -Infinity
  for (const place of places) {
    if (!Number.isFinite(place.lat) || !Number.isFinite(place.lng)) continue
    if (place.lat < south) south = place.lat
    if (place.lat > north) north = place.lat
    if (place.lng < west) west = place.lng
    if (place.lng > east) east = place.lng
  }
  if (!Number.isFinite(south)) return null
  return { south, north, west, east }
}

function boxesOverlap(a: AreaBox, b: AreaBox): boolean {
  return a.south <= b.north && a.north >= b.south && a.west <= b.east && a.east >= b.west
}

/**
 * A saved "Search this area" box belongs to this city when it overlaps the
 * city's pins. An empty catalog (still loading) keeps the box until places arrive.
 * Seattle's box does not overlap the Eastside, so a leftover Seattle viewport
 * cannot blank the Eastside list.
 */
export function areaFitsCity(area: AreaBox | null | undefined, places: readonly AreaSpot[]): boolean {
  if (!area) return false
  if (!places.length) return true
  if (places.some((place) => insideArea(place, area))) return true
  const bounds = pinBox(places)
  return bounds != null && boxesOverlap(area, bounds)
}

/** Drop a restored area that belongs to another city or a stale viewport. */
export function usableArea(area: AreaBox | null | undefined, places: readonly AreaSpot[]): AreaBox | null {
  if (!area) return null
  return areaFitsCity(area, places) ? area : null
}

export type AreaCamera = { lat: number; lng: number; zoom: number }

/**
 * A saved camera belongs to this city when its center is among the city's pins.
 * A Redmond camera left over from an earlier Near me fly must not reopen the
 * Seattle map on the Eastside.
 */
export function usableCamera(camera: AreaCamera | null | undefined, places: readonly AreaSpot[], fits: (spot: AreaSpot, places: readonly AreaSpot[]) => boolean): AreaCamera | null {
  if (!camera) return null
  if (!places.length) return camera
  return fits(camera, places) ? camera : null
}

/**
 * Header count for the explore sheet. The list can still render a pinned card
 * when "Search this area" left `listed` empty, so the count follows what is
 * actually on screen.
 */
export function shownPlaceCount(listedCount: number, pinnedVisible: boolean, pinnedInListed: boolean): number {
  if (pinnedVisible && !pinnedInListed) return listedCount + 1
  return listedCount
}
