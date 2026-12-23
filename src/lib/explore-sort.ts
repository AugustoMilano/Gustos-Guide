import type { SlimPlace } from '../types.ts'

/** Explore list order. `guide` keeps the catalog order the map already uses. */
export type ExploreSort = 'guide' | 'score' | 'distance' | 'price-asc' | 'price-desc' | 'newest'

export const EXPLORE_SORTS: ExploreSort[] = ['guide', 'score', 'distance', 'price-asc', 'price-desc', 'newest']

export function isExploreSort(value: unknown): value is ExploreSort {
  return typeof value === 'string' && (EXPLORE_SORTS as string[]).includes(value)
}

type ScoreOf = (id: string) => number | null
type DistanceOf = (place: SlimPlace) => number | null

function byName(a: SlimPlace, b: SlimPlace): number {
  return a.name.localeCompare(b.name)
}

/** Highest Gusto's Score first. Places with no score sit after scored ones. */
export function compareByScore(a: SlimPlace, b: SlimPlace, scoreOf: ScoreOf): number {
  const sa = scoreOf(a.id)
  const sb = scoreOf(b.id)
  const aScored = typeof sa === 'number'
  const bScored = typeof sb === 'number'
  if (aScored && bScored && sa !== sb) return sb - sa
  if (aScored !== bScored) return aScored ? -1 : 1
  return byName(a, b)
}

/** Closest first. Places with no distance sit at the end. */
export function compareByDistance(a: SlimPlace, b: SlimPlace, distanceOf: DistanceOf): number {
  const da = distanceOf(a)
  const db = distanceOf(b)
  const aKnown = typeof da === 'number' && Number.isFinite(da)
  const bKnown = typeof db === 'number' && Number.isFinite(db)
  if (aKnown && bKnown && da !== db) return da - db
  if (aKnown !== bKnown) return aKnown ? -1 : 1
  return byName(a, b)
}

/**
 * Price order. Places with no published price sit at the end in both directions.
 * `dir` is 1 for lowest first and -1 for highest first.
 */
export function compareByPrice(a: SlimPlace, b: SlimPlace, dir: 1 | -1): number {
  const pa = a.price
  const pb = b.price
  const aPriced = pa === 1 || pa === 2 || pa === 3 || pa === 4
  const bPriced = pb === 1 || pb === 2 || pb === 3 || pb === 4
  if (aPriced && bPriced && pa !== pb) return (pa - pb) * dir
  if (aPriced !== bPriced) return aPriced ? -1 : 1
  return byName(a, b)
}

/** Most recently added first, using `addedOn`. Places with no date sit at the end. */
export function compareByNewest(a: SlimPlace, b: SlimPlace): number {
  const da = a.addedOn ?? ''
  const db = b.addedOn ?? ''
  if (da && db && da !== db) return db.localeCompare(da)
  if (Boolean(da) !== Boolean(db)) return da ? -1 : 1
  return byName(a, b)
}

export function sortExplorePlaces(
  places: SlimPlace[],
  sort: ExploreSort,
  scoreOf: ScoreOf,
  distanceOf: DistanceOf = () => null,
): SlimPlace[] {
  if (sort === 'guide' || places.length < 2) return places
  const next = places.slice()
  if (sort === 'score') next.sort((a, b) => compareByScore(a, b, scoreOf))
  else if (sort === 'distance') next.sort((a, b) => compareByDistance(a, b, distanceOf))
  else if (sort === 'price-asc') next.sort((a, b) => compareByPrice(a, b, 1))
  else if (sort === 'price-desc') next.sort((a, b) => compareByPrice(a, b, -1))
  else if (sort === 'newest') next.sort(compareByNewest)
  return next
}

export function priceSortLabel(sort: ExploreSort): string {
  return sort === 'price-desc' ? 'Price: high' : 'Price'
}

export function priceSortAria(sort: ExploreSort): string {
  if (sort === 'price-desc') return 'Price, highest first'
  if (sort === 'price-asc') return 'Price, lowest first'
  return 'Price, lowest first'
}
