import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Link, useSearchParams } from 'react-router-dom'
import type { MapBounds, MapCamera } from '../components/GuideMap.tsx'
import { readExploreMemory, saveExploreMemory, type ExploreMemory } from '../lib/explore-memory.ts'

const GuideMap = lazy(() => import('../components/GuideMap.tsx').then((module) => ({ default: module.GuideMap })))
import { CuisinePicker } from '../components/CuisinePicker.tsx'
import { ExploreSortControl } from '../components/ExploreSortControl.tsx'
import { PlaceMeta, PlaceName, placeCardMeta } from '../components/PlaceName.tsx'
import { PriceFilter } from '../components/PriceFilter.tsx'
import { MapLinks } from '../components/MapLinks.tsx'
import { PlaceThumb } from '../components/PlaceThumb.tsx'
import { GoldenFork } from '../components/GoldenFork.tsx'
import { ScoreBadge, scoreBand } from '../components/ScoreBadge.tsx'
import { areaName as cityName, areaPhrase, areaTitle, cityPath, regionOf } from '../lib/city.ts'
import { useCityCatalog } from '../lib/use-city.ts'
import { hasHours, isPlaceOpen, placeHoursPhrase, readOpenNow, saveOpenNow } from '../lib/hours.ts'
import { AddToGuideSheet } from '../components/AddToGuideSheet.tsx'
import { hapticImpact, hapticSelection } from '../lib/haptics.ts'
import { distanceKm, formatDistance, isFarFromCity, locate, readNearMe, saveNearMe, shouldFocusNearMe, type Spot } from '../lib/near-me.ts'
import { insideArea, shownPlaceCount, usableArea, usableCamera } from '../lib/explore-area.ts'
import { countPlaces } from '../lib/format.ts'
import { sortExplorePlaces, type ExploreSort } from '../lib/explore-sort.ts'
import { hasUnknownPrice, matchesPrice, type PriceChoice } from '../lib/price-filter.ts'
import { usePageMeta } from '../lib/meta.ts'
import { useApp } from '../state/AppState.tsx'
import { useBottomSheet, type Detent } from '../lib/use-bottom-sheet.ts'
import type { Price } from '../types.ts'

const BANDS = [
  { id: 'any', label: 'Any score' },
  { id: 'best', label: 'Best of the best' },
  { id: 'great', label: 'Great' },
  { id: 'good', label: 'Good' },
  { id: 'fine', label: "It's fine" },
  { id: 'skip', label: 'Skip' },
  { id: 'unrated', label: 'Not yet rated' },
] as const

const VISITS = [
  { value: 'any', label: 'Any' },
  { value: 'togo', label: 'To go' },
  { value: 'been', label: 'Been' },
  { value: 'unmarked', label: 'Unmarked' },
] as const

function bandId(score: number | null): string {
  if (score == null) return 'unrated'
  if (score >= 9) return 'best'
  return scoreBand(score).tone
}

function usePhoneSheet() {
  return useSyncExternalStore(
    (notify) => {
      const query = window.matchMedia('(max-width: 767px)')
      query.addEventListener('change', notify)
      return () => query.removeEventListener('change', notify)
    },
    () => window.matchMedia('(max-width: 767px)').matches,
    () => false,
  )
}

export function ExplorePage() {
  const { city, places, ready } = useCityCatalog()
  const areaName = areaPhrase(city)
  usePageMeta(`Explore ${cityName(city)} · Gusto's Guide`, `Every ${areaName} place on the guide, on one map.`, `./og/cities/${regionOf(city)}.png`)
  const app = useApp()
  const reduceMotion = useReducedMotion()
  const phoneSheet = usePhoneSheet()
  const cuisines = useMemo(() => {
    const set = new Set<string>()
    for (const place of places) for (const cuisine of place.cuisine) set.add(cuisine)
    return [...set].sort((a, b) => a.localeCompare(b))
  }, [places])
  const neighborhoods = useMemo(
    () => [...new Set(places.map((place) => place.neighborhood))].sort((a, b) => a.localeCompare(b)),
    [places],
  )
  const remembered = useRef<ExploreMemory | null>(null)
  if (remembered.current === null) remembered.current = readExploreMemory(city)
  const restored = remembered.current
  const [cuisine, setCuisine] = useState(restored?.cuisine ?? 'any')
  const [neighborhood, setNeighborhood] = useState(restored?.neighborhood ?? 'any')
  const [prices, setPrices] = useState<Price[]>(restored?.prices ?? [])
  const [unknownPrice, setUnknownPrice] = useState(restored?.unknown ?? false)
  const [band, setBand] = useState(restored?.band ?? 'any')
  const [visit, setVisit] = useState(restored?.visit ?? 'any')
  const [sort, setSort] = useState<ExploreSort>(restored?.sort && restored.sort !== 'guide' ? restored.sort : (readNearMe() ? 'distance' : (restored?.sort ?? 'guide')))
  const [friendsOnly, setFriendsOnly] = useState(false)
  const [surprise, setSurprise] = useState<string | null>(null)
  const [surpriseNote, setSurpriseNote] = useState('')
  // Open now (E2): from the city-home quick button (?open=1) or this tab's last choice.
  const [params, setParams] = useSearchParams()
  const [openNow, setOpenNow] = useState(() => params.get('open') === '1' || readOpenNow())
  useEffect(() => {
    if (params.get('open') !== '1') return
    saveOpenNow(true)
    setOpenNow(true)
    const next = new URLSearchParams(params)
    next.delete('open')
    setParams(next, { replace: true })
  }, [params, setParams])
  // Re-read the clock every minute while Open now is on, so a place drops off when it closes.
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    if (!openNow) return
    setNow(new Date())
    const timer = window.setInterval(() => setNow(new Date()), 60_000)
    return () => window.clearInterval(timer)
  }, [openNow])
  // Near me (E1): the reader's last fix this session, or null for the guide's own order.
  const [nearFix, setNear] = useState<Spot | null>(() => readNearMe())
  // A fix taken in another city is kept for the tab but does not sort or centre this city.
  const near = nearFix && !isFarFromCity(nearFix, places) ? nearFix : null
  const [locating, setLocating] = useState(false)
  const [nearNote, setNearNote] = useState('')
  const region = regionOf(city)

  function toggleOpenNow() {
    const next = !openNow
    saveOpenNow(next)
    setOpenNow(next)
    resetArea()
  }

  function clearOpenNow() {
    saveOpenNow(false)
    setOpenNow(false)
  }

  async function toggleNear() {
    hapticImpact()
    if (near) {
      setNear(null)
      saveNearMe(null)
      setNearNote('')
      if (sort === 'distance') setSort('guide')
      return
    }
    setLocating(true)
    setNearNote('')
    const result = await locate()
    setLocating(false)
    if ('spot' in result && isFarFromCity(result.spot, places)) {
      setNearNote('You are too far from this city to sort by distance, so the list keeps its usual order.')
    } else if ('spot' in result) {
      setNear(result.spot)
      saveNearMe(result.spot)
      setSort('distance')
    } else {
      setNearNote(result.error === 'denied' ? 'Location is off for this site, so the list keeps its usual order.' : 'Your location is not available right now, so the list keeps its usual order.')
    }
  }

  async function chooseDistance() {
    if (near) {
      setSort('distance')
      setNearNote('')
      return
    }
    await toggleNear()
  }

  function choosePrice() {
    setSort((current) => (current === 'price-asc' ? 'price-desc' : 'price-asc'))
  }
  const [area, setArea] = useState<MapBounds | null>(() => usableArea(restored?.area ?? null, places))
  const [pending, setPending] = useState(false)
  const [detent, setDetent] = useState<Detent>(restored?.detent ?? 'peek')
  const [pinnedId, setPinnedId] = useState<string | null>(restored?.pinnedId ?? null)
  const [guideFor, setGuideFor] = useState<string | null>(null)
  const [boundCity, setBoundCity] = useState(city)
  const camera = useRef<MapCamera | null>(usableCamera(restored?.camera ?? null, places, shouldFocusNearMe))
  const openedAt = useRef(camera.current)
  const sheet = detent !== 'peek'
  const setSheet = (next: boolean | ((value: boolean) => boolean)) => {
    const open = typeof next === 'function' ? next(sheet) : next
    setDetent(open ? 'full' : 'peek')
  }
  const [filtersOpen, setFiltersOpen] = useState(false)
  const cuisineLabelId = useId()
  const neighborhoodLabelId = useId()
  const scoreLabelId = useId()
  const visitLabelId = useId()
  const sheetEl = useRef<HTMLElement>(null)
  const headEl = useRef<HTMLDivElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useBottomSheet(sheetEl, headEl, scroller, detent, setDetent)
  const [activeId, setActiveId] = useState<string | null>(restored?.pinnedId ?? null)
  const armedAt = useRef(Number.POSITIVE_INFINITY)
  const latest = useRef<MapBounds | null>(null)

  useEffect(() => {
    armedAt.current = Date.now() + 900
  }, [])

  if (boundCity !== city) {
    const next = readExploreMemory(city)
    remembered.current = next
    setBoundCity(city)
    setCuisine(next?.cuisine ?? 'any')
    setNeighborhood(next?.neighborhood ?? 'any')
    setPrices(next?.prices ?? [])
    setUnknownPrice(next?.unknown ?? false)
    setBand(next?.band ?? 'any')
    setVisit(next?.visit ?? 'any')
    setSort(next?.sort && next.sort !== 'guide' ? next.sort : (readNearMe() ? 'distance' : (next?.sort ?? 'guide')))
    setFriendsOnly(false)
    setSurprise(null)
    setSurpriseNote('')
    setArea(usableArea(next?.area ?? null, places))
    setPending(false)
    setDetent(next?.detent ?? 'peek')
    setPinnedId(next?.pinnedId ?? null)
    setActiveId(next?.pinnedId ?? null)
    camera.current = usableCamera(next?.camera ?? null, places, shouldFocusNearMe)
    openedAt.current = camera.current
    armedAt.current = Date.now() + 900
  }

  useEffect(() => {
    if (!places.length) return
    setArea((current) => usableArea(current, places))
    camera.current = usableCamera(camera.current, places, shouldFocusNearMe)
    openedAt.current = usableCamera(openedAt.current, places, shouldFocusNearMe)
  }, [places, city])

  function remember() {
    saveExploreMemory(city, {
      cuisine,
      neighborhood,
      prices,
      unknown: unknownPrice,
      band,
      visit,
      sort,
      detent,
      pinnedId,
      scroll: pinnedId ? 0 : (scroller.current?.scrollTop ?? 0),
      area,
      camera: camera.current,
    })
  }

  useEffect(() => {
    remember()
    return () => remember()
    // remember reads the latest sheet scroll and camera from refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, cuisine, neighborhood, prices, unknownPrice, band, visit, sort, detent, pinnedId, area])

  useEffect(() => {
    const node = scroller.current
    if (!node) return
    if (pinnedId) {
      node.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' })
      return
    }
    const y = remembered.current?.scroll ?? 0
    if (y) node.scrollTop = y
  }, [pinnedId, reduceMotion])

  function resetArea() {
    armedAt.current = Date.now() + 900
    setArea(null)
    setPending(false)
  }

  // Want to go and Friends' picks read marks the account already holds. Nothing new is stored, and
  // each chip stays hidden until there is something behind it (signed out, or no marks yet).
  const wantCount = places.filter((place) => app.statuses[place.id] === 'togo').length
  const friendIds = useMemo(() => {
    const out = new Set<string>()
    if (!app.user) return out
    for (const friend of app.friends) {
      const lists = app.friendLists[friend.id]
      if (!lists) continue
      for (const id of lists.been) out.add(id)
      for (const id of lists.togo) out.add(id)
    }
    for (const place of places) if (app.friendScore(place.id).count > 0) out.add(place.id)
    return out
  }, [app.user, app.friends, app.friendLists, app.friendScore, places])
  const showWant = wantCount > 0 || visit === 'togo'
  const showFriends = friendIds.size > 0 || friendsOnly

  const pool = places.filter((place) => {
    if (friendsOnly && !friendIds.has(place.id)) return false
    if (cuisine !== 'any' && !place.cuisine.includes(cuisine)) return false
    if (neighborhood !== 'any' && place.neighborhood !== neighborhood) return false
    if (!matchesPrice(place, { prices, unknown: unknownPrice })) return false
    if (band !== 'any' && bandId(app.gustoScore(place.id)) !== band) return false
    if (visit === 'togo' || visit === 'been') {
      if (app.statuses[place.id] !== visit) return false
    }
    if (visit === 'unmarked' && app.statuses[place.id]) return false
    return true
  })
  // Open now uses published hours only; places without hours are left out and counted (E2).
  const unknownHours = openNow ? pool.filter((place) => !hasHours(place)).length : 0
  const filtered = openNow ? pool.filter((place) => isPlaceOpen(place, now, city)) : pool
  // How many places in this view are closed right now (hours known), for the nothing-open state.
  const closedHere = openNow ? (area ? pool.filter((place) => insideArea(place, area)) : pool).filter((place) => hasHours(place)).length : 0
  const inView = area ? filtered.filter((place) => insideArea(place, area)) : filtered
  const distances = new Map(near ? inView.map((place) => [place.id, distanceKm(near, place)]) : [])
  const activeSort: ExploreSort = sort === 'distance' && !near ? 'guide' : near && sort === 'guide' ? 'distance' : sort
  const listed = sortExplorePlaces(inView, activeSort, app.gustoScore, (place) => distances.get(place.id) ?? null)
  // When Open now leaves nothing on the phone map, lift the sheet once so the reason and the way out are visible.
  const openEmpty = phoneSheet && openNow && listed.length === 0 && closedHere > 0
  useEffect(() => {
    if (openEmpty) setDetent((value) => (value === 'peek' ? 'half' : value))
  }, [openEmpty])
  const picked = pinnedId ? filtered.find((place) => place.id === pinnedId) : undefined
  const rows = picked ? [picked, ...listed.filter((place) => place.id !== picked.id)].slice(0, 80) : listed.slice(0, 80)
  const shownCount = shownPlaceCount(listed.length, Boolean(picked), Boolean(picked && listed.some((place) => place.id === picked.id)))

  // Surprise me picks one place at random from exactly what the filters, the map area and Open now leave.
  function surpriseMe() {
    const options = listed.length > 1 ? listed.filter((place) => place.id !== surprise) : listed
    if (!options.length) {
      setSurprise(null)
      setSurpriseNote(openNow ? 'Nothing open matches, so there is nothing to pick from.' : 'Nothing matches these filters, so there is nothing to pick from.')
      if (phoneSheet) setDetent((value) => (value === 'peek' ? 'half' : value))
      return
    }
    const choice = options[Math.floor(Math.random() * options.length)]
    setSurpriseNote('')
    setSurprise(choice.id)
    setPinnedId(choice.id)
    setActiveId(choice.id)
    if (phoneSheet) setDetent('half')
  }

  function searchThisArea() {
    if (latest.current) setArea(latest.current)
    setPending(false)
    if (phoneSheet) setDetent('half')
  }

  return (
    <main id="main" tabIndex={-1} className="explore-shell outline-none">
      <h1 className="sr-only">Explore {areaName}</h1>
      <section ref={sheetEl} className={`explore-list map-sheet is-${detent}${detent === 'peek' ? '' : ' is-open'}`} aria-label="Places in this view">
        <div ref={headEl} className="explore-head">
        <button type="button" className="explore-grab" aria-expanded={sheet} onClick={() => setSheet((value) => !value)}>
          <span aria-hidden="true" />
          <span className="sr-only">{sheet ? 'Show the map' : 'Show the list'}</span>
        </button>
        <div className="explore-bar panel-pad flex items-center justify-between gap-2 border-b border-ink/10 py-2">
          <p className="min-w-0">
            <span className="area-kicker">{areaTitle(city)}</span>
            <span className="mt-0.5 block font-serif text-2xl italic leading-none">{countPlaces(shownCount)}</span>
          </p>
          <div className="explore-chips" role="group" aria-label="Sort and filter">
            <button type="button" className="chip glass-chip" aria-pressed={near ? 'true' : 'false'} aria-busy={locating || undefined} onClick={() => void toggleNear()}>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M14 2 2 7l5 2 2 5 5-12Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
              {locating ? 'Locating' : 'Near me'}
            </button>
            <button type="button" className="chip glass-chip" aria-pressed={openNow ? 'true' : 'false'} onClick={() => { hapticSelection(); toggleOpenNow() }}>
              Open now
            </button>
            <button type="button" className="chip glass-chip" data-surprise onClick={() => { hapticSelection(); surpriseMe() }}>
              Surprise me
            </button>
          </div>
          <button
            type="button"
            className="btn text-sm md:hidden"
            aria-expanded={sheet}
            onClick={() => setSheet((value) => !value)}
          >
            {sheet ? 'Map' : 'List'}
          </button>
        </div>
        </div>
        <div
          ref={scroller}
          className="explore-scroll"
          aria-hidden={phoneSheet && !sheet ? true : undefined}
        >
          {showWant || showFriends ? (
          <div className="explore-quick panel-pad" role="group" aria-label="Quick picks">
            {showWant ? (
              <button type="button" className="chip glass-chip" aria-pressed={visit === 'togo' ? 'true' : 'false'} data-chip="want-to-go" onClick={() => { hapticSelection(); setVisit(visit === 'togo' ? 'any' : 'togo'); resetArea() }}>
                Want to go{wantCount ? ' · ' + wantCount : ''}
              </button>
            ) : null}
            {showFriends ? (
              <button type="button" className="chip glass-chip" aria-pressed={friendsOnly ? 'true' : 'false'} data-chip="friends-picks" onClick={() => { hapticSelection(); setFriendsOnly(!friendsOnly); resetArea() }}>
                Friends' picks · {friendIds.size}
              </button>
            ) : null}
          </div>
          ) : null}
          {surprise && picked && picked.id === surprise ? (
            <p className="explore-surprise panel-pad" role="status">
              Your pick: <Link to={cityPath('/place/' + picked.id)} className="font-bold underline">{picked.name}</Link>.{' '}
              <button type="button" className="btn text-sm" onClick={surpriseMe}>Another</button>
            </p>
          ) : surpriseNote ? <p className="explore-surprise panel-pad" role="status">{surpriseNote}</p> : null}
          <button
            type="button"
            className="explore-filter-toggle btn mx-3 mt-3 text-sm md:hidden"
            aria-expanded={filtersOpen}
            aria-controls="explore-filters"
            onClick={() => setFiltersOpen((value) => !value)}
          >
            {filtersOpen ? 'Hide filters' : 'Filters'}
          </button>
          <form id="explore-filters" className={`explore-filters panel-pad grid grid-cols-2 gap-2 py-3 ${filtersOpen ? '' : 'max-md:hidden'}`} aria-label="Map filters">
            <div className="field">
              <span id={cuisineLabelId}>Cuisine</span>
              <CuisinePicker labelId={cuisineLabelId} value={cuisine} options={cuisines} onChange={(next) => { hapticSelection(); setCuisine(next); resetArea() }} />
            </div>
            <div className="field">
              <span id={neighborhoodLabelId}>Neighborhood</span>
              <CuisinePicker labelId={neighborhoodLabelId} value={neighborhood} options={neighborhoods} searchLabel="Find a neighborhood" emptyLabel="No neighborhoods match." onChange={(next) => { hapticSelection(); setNeighborhood(next); resetArea() }} />
            </div>
            <PriceFilter
              choice={{ prices, unknown: unknownPrice }}
              showUnknown={hasUnknownPrice(places)}
              onChange={(next: PriceChoice) => { setPrices(next.prices); setUnknownPrice(next.unknown); resetArea() }}
            />
            <div className="field">
              <span id={scoreLabelId}>Gusto's Score</span>
              <CuisinePicker labelId={scoreLabelId} value={band} choices={BANDS.map((item) => ({ value: item.id, label: item.label }))} searchLabel="Find a score" emptyLabel="No scores match." onChange={(next) => { hapticSelection(); setBand(next); resetArea() }} />
            </div>
            <div className="field">
              <span id={visitLabelId}>To go / Been</span>
              <CuisinePicker labelId={visitLabelId} value={visit} choices={VISITS} searchLabel="Find a status" emptyLabel="No statuses match." onChange={(next) => { hapticSelection(); setVisit(next); resetArea() }} />
            </div>
          </form>
          {pending && phoneSheet && detent === 'full' ? (
            <p className="px-3 pt-3">
              <button type="button" className="btn btn-coral" onClick={searchThisArea}>Search this area</button>
            </p>
          ) : null}
          {area ? (
            <p className="px-3 pb-2 text-sm">
              Searching this area.{' '}
              <button type="button" className="btn text-sm" onClick={resetArea}>Clear</button>
            </p>
          ) : null}
          <ExploreSortControl
            sort={activeSort}
            locating={locating}
            onScore={() => setSort('score')}
            onDistance={() => void chooseDistance()}
            onPrice={choosePrice}
            onNewest={() => setSort('newest')}
          />
          {nearNote ? <p className="px-3 pb-2 text-sm" role="status">{nearNote}</p> : null}
          {openNow && unknownHours ? (
            <p className="px-3 pb-2 text-sm" role="status">{unknownHours === 1 ? 'Hours unknown for 1 place, so it is left out (not marked closed).' : `Hours unknown for ${unknownHours} places, so they are left out (not marked closed).`}</p>
          ) : null}
          <ul className="panel-pad space-y-3 pb-4">
            {rows.map((place) => (
              <li
                key={place.id}
                id={`explore-${place.id}`}
                className={`explore-card relative border-2 bg-card ${activeId === place.id ? 'is-hot border-coral' : 'border-ink'}`}
                aria-current={pinnedId === place.id ? 'true' : undefined}
                onMouseEnter={() => setActiveId(place.id)}
                onMouseLeave={() => setActiveId(pinnedId)}
              >
                <Link to={cityPath(`/place/${place.id}`)} className="place-row after:absolute after:inset-0" viewTransition={!reduceMotion}>
                  <span className="place-row-shot" style={reduceMotion ? undefined : { viewTransitionName: `place-${place.id}` }}>
                    <PlaceThumb place={place} uploads={app.photos} sizes="64px" />
                  </span>
                  <span className="place-row-copy">
                    <PlaceName name={place.name} className="italic" />
                    <span className="place-row-sub">
                      <PlaceMeta parts={placeCardMeta(place)} className="text-xs font-bold tracking-wide uppercase" />
                      <GoldenFork placeId={place.id} inline />
                    </span>
                    {near ? <span className="mt-1 block text-sm">{formatDistance(distances.get(place.id) ?? 0, region)} away</span> : null}
                    {openNow ? <span className="open-line">{(placeHoursPhrase(place, now, city) ?? '').replace('Open now · until', 'Open until')}</span> : null}
                  </span>
                  <span className="score-col">
                    <ScoreBadge score={app.gustoScore(place.id)} size="sm" />
                  </span>
                </Link>
                <div className="action-row relative z-10 mt-2">
                  <MapLinks place={place} />
                </div>
                {pinnedId === place.id ? (
                  // The tapped pin's card. On a phone the sheet covers the map popup, so the add lives here too.
                  <button type="button" className="btn btn-coral pin-add relative z-10 mt-2 w-full text-sm" onClick={() => setGuideFor(place.id)}>
                    + Add to a guide
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
          {listed.length > rows.length ? <p className="px-3 pb-4 text-sm">Showing {rows.length} of {listed.length}. Zoom in and search this area to narrow it.</p> : null}
          {shownCount === 0 && openNow && closedHere > 0 ? (
            <div className="open-empty px-3 pb-6" role="status">
              <p className="font-serif text-2xl italic">Nothing is open right now.</p>
              <p className="text-sm">
                {closedHere === 1 ? 'The 1 place' : `All ${closedHere} places`} {near || area || pool.length !== places.length ? 'that match here' : 'in this guide'} {closedHere === 1 ? 'is' : 'are'} closed at this hour.
                {unknownHours ? ` ${unknownHours === 1 ? '1 more has' : `${unknownHours} more have`} no published hours.` : ''}
              </p>
              <div className="open-empty-actions">
                <button type="button" className="btn btn-coral" onClick={clearOpenNow}>Show all places</button>
              </div>
            </div>
          ) : shownCount === 0 ? (
            <div className="px-3 pb-6">
              <p className="font-serif text-2xl italic">{openNow ? 'Nothing open matches.' : 'Nothing in this view.'}</p>
              <button
                type="button"
                className="btn mt-3"
                onClick={() => {
                  setCuisine('any')
                  setNeighborhood('any')
                  setPrices([])
                  setUnknownPrice(false)
                  setBand('any')
                  setVisit('any')
                  setSort('guide')
                  setFriendsOnly(false)
                  setSurprise(null)
                  setSurpriseNote('')
                  clearOpenNow()
                  setPinnedId(null)
                  resetArea()
                }}
              >
                Clear filters
              </button>
            </div>
          ) : null}
        </div>
      </section>
      <div className="explore-map">
        <Suspense fallback={<div className="map-frame skeleton h-full" aria-hidden="true" />}>
        <GuideMap
          key={city}
          places={filtered}
          pending={!ready}
          city={city}
          statuses={app.statuses}
          activeId={activeId}
          camera={usableCamera(openedAt.current, places, shouldFocusNearMe)}
          focus={near && shouldFocusNearMe(near, places) ? { lat: near.lat, lng: near.lng, zoom: 14 } : null}
          onHover={(id) => setActiveId(id ?? pinnedId)}
          onAddToGuide={(id) => setGuideFor(id)}
          onSelect={(id) => {
            setActiveId(id)
            setPinnedId(id)
            // Keep the sheet at peek so the white map popup and its add button stay fully visible.
            if (phoneSheet) setDetent('peek')
          }}
          onMoveEnd={(box) => {
            latest.current = box
            if (Date.now() < armedAt.current) return
            setPending(true)
          }}
          onCamera={(next) => {
            camera.current = next
          }}
        />
        </Suspense>
        {pending && (!phoneSheet || detent !== 'full') ? (
          <button type="button" className="btn btn-coral search-area" onClick={searchThisArea}>
            Search this area
          </button>
        ) : null}
      </div>
      {guideFor ? (() => {
        const target = places.find((place) => place.id === guideFor)
        return target ? <AddToGuideSheet placeId={target.id} placeName={target.name} onClose={() => setGuideFor(null)} /> : null
      })() : null}
    </main>
  )
}
