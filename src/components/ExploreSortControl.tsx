import { hapticSelection } from '../lib/haptics.ts'
import { priceSortAria, priceSortLabel, type ExploreSort } from '../lib/explore-sort.ts'

export function ExploreSortControl({
  sort,
  locating,
  onScore,
  onDistance,
  onPrice,
  onNewest,
}: {
  sort: ExploreSort
  locating: boolean
  onScore: () => void
  onDistance: () => void
  onPrice: () => void
  onNewest: () => void
}) {
  const priceOn = sort === 'price-asc' || sort === 'price-desc'
  const tap = (run: () => void) => {
    hapticSelection()
    run()
  }
  return (
    <div className="explore-sort panel-pad" role="group" aria-label="Sort places">
      <button type="button" className="sort-chip" data-sort="score" aria-pressed={sort === 'score' ? 'true' : 'false'} aria-label="Gusto's Score, highest first" onClick={() => tap(onScore)}>
        Score
      </button>
      <button
        type="button"
        className="sort-chip"
        data-sort="distance"
        aria-pressed={sort === 'distance' ? 'true' : 'false'}
        aria-busy={locating || undefined}
        aria-label="Distance, closest first"
        onClick={() => tap(onDistance)}
      >
        {locating ? 'Locating' : 'Distance'}
      </button>
      <button
        type="button"
        className="sort-chip"
        data-sort="price"
        aria-pressed={priceOn ? 'true' : 'false'}
        aria-label={priceSortAria(sort)}
        onClick={() => tap(onPrice)}
      >
        {priceSortLabel(sort)}
      </button>
      <button type="button" className="sort-chip" data-sort="newest" aria-pressed={sort === 'newest' ? 'true' : 'false'} aria-label="Newest, most recently added first" onClick={() => tap(onNewest)}>
        Newest
      </button>
    </div>
  )
}
