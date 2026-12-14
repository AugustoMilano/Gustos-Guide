import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ListShareCard } from '../components/ListShareCard.tsx'
import { PlaceThumb } from '../components/PlaceThumb.tsx'
import { PlaceMeta, PlaceName } from '../components/PlaceName.tsx'
import { GoldenFork } from '../components/GoldenFork.tsx'
import { ScoreBadge } from '../components/ScoreBadge.tsx'
import { ShareCardButton } from '../components/ShareCardButton.tsx'
import { StoryShareButton } from '../components/StoryShareButton.tsx'
import { PriceFilter } from '../components/PriceFilter.tsx'
import { SlidingRow } from '../components/SlidingRow.tsx'
import { catalogPhase, ensureAllCities, slimById, subscribeCatalog } from '../content/load.ts'
import { demoFriendsEnabled } from '../lib/demo.ts'
import { countPlaces, milesBetween, priceLabel } from '../lib/format.ts'
import { hasUnknownPrice, matchesPrice } from '../lib/price-filter.ts'
import { readPosition } from '../lib/geo.ts'
import { isPlaceOpen } from '../lib/hours.ts'
import { listColor, listOgSvg } from '../lib/lists.ts'
import { renderGuideStory } from '../lib/story-card.ts'
import { awardFor } from '../lib/top25.ts'
import { usePageMeta } from '../lib/meta.ts'
import { useApp } from '../state/AppState.tsx'
import type { Price, SlimPlace, UserGuide } from '../types.ts'

type SortKey = 'order' | 'score' | 'recent' | 'neighborhood' | 'distance'

export function ListPage() {
  const { id = '' } = useParams()
  useSyncExternalStore(subscribeCatalog, catalogPhase, catalogPhase)
  useEffect(() => { void ensureAllCities() }, [])
  const app = useApp()
  const own = app.guides.find((item) => item.id === id)
  // Someone else's list is no longer preloaded at sign-in. Read it when this page opens.
  const [remoteList, setRemoteList] = useState<{ id: string; guide: UserGuide | null; failed?: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (own || !id) return
    let live = true
    void app.loadList(id).then((found) => { if (live) setRemoteList({ id, guide: found }) }).catch(() => { if (live) setRemoteList({ id, guide: null, failed: true }) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, own, app.user?.id, attempt])
  const fetched = remoteList?.id === id ? remoteList : null
  const guide = own ?? fetched?.guide ?? undefined
  const listLoading = !own && !fetched && app.supabase
  const title = guide?.title ?? 'List'
  const [sort, setSort] = useState<SortKey>('order')
  const [openNow, setOpenNow] = useState(false)
  const [prices, setPrices] = useState<Price[]>([])
  const [unknownPrice, setUnknownPrice] = useState(false)
  const [origin, setOrigin] = useState<{ lat: number; lng: number } | null>(null)
  const [whereError, setWhereError] = useState('')
  const [copied, setCopied] = useState(false)
  const detail = guide ? `${countPlaces(guide.placeIds.length)} on this list` : 'A list on Gusto’s Guide.'
  usePageMeta(
    `${title} · Gusto's Guide`,
    detail,
    guide ? listOgSvg(guide.title, detail, guide.emoji ?? '🍽', listColor(guide.color)) : './og/og.png',
  )

  const rows = useMemo(() => {
    if (!guide) return []
    const places = guide.placeIds
      .map((placeId, index) => {
        const place = slimById(placeId)
        if (!place) return null
        return { place, index, note: guide.notes?.[placeId] ?? '' }
      })
      .filter((row): row is { place: SlimPlace; index: number; note: string } => row != null)
    const filtered = places.filter((row) => {
      if (openNow && !isPlaceOpen(row.place)) return false
      if (!matchesPrice(row.place, { prices, unknown: unknownPrice })) return false
      return true
    })
    const scored = filtered.slice()
    if (sort === 'score') {
      scored.sort((a, b) => (app.gustoScore(b.place.id) ?? -1) - (app.gustoScore(a.place.id) ?? -1))
    } else if (sort === 'recent') {
      scored.sort((a, b) => (guide.addedAt?.[b.place.id] ?? '').localeCompare(guide.addedAt?.[a.place.id] ?? ''))
    } else if (sort === 'neighborhood') {
      scored.sort((a, b) => a.place.neighborhood.localeCompare(b.place.neighborhood) || a.index - b.index)
    } else if (sort === 'distance' && origin) {
      scored.sort((a, b) => milesBetween(origin, a.place) - milesBetween(origin, b.place))
    } else {
      scored.sort((a, b) => a.index - b.index)
    }
    return scored
  }, [guide, openNow, prices, unknownPrice, sort, origin, app])

  if (!guide && listLoading) {
    return <main id="main" tabIndex={-1} className="mx-auto min-h-dvh max-w-3xl px-4 pt-28 outline-none" aria-busy="true"><p className="sr-only">Loading</p><div className="skeleton h-12 w-48" /></main>
  }
  if (!guide) {
    return <main id="main" tabIndex={-1} className="mx-auto min-h-dvh max-w-3xl px-4 pt-28 outline-none"><h1 className="font-serif text-5xl italic">{fetched?.failed ? 'That list did not load.' : 'That list is not here.'}</h1>{fetched?.failed ? <button type="button" className="btn mt-4" onClick={() => { setRemoteList(null); setAttempt((n) => n + 1) }}>Try again</button> : null}</main>
  }
  const visibility = guide.visibility ?? (guide.isPublic === false ? 'private' : 'public')
  const owner = Boolean(app.user && guide.ownerId === app.user.id)
  const collab = Boolean(app.user && guide.collaboratorIds.includes(app.user.id))
  const allowed = visibility === 'public' || owner || collab || (demoFriendsEnabled && guide.demo) || (!app.supabase && owner)
  if (!allowed) {
    return (
      <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 pt-28 outline-none">
        <h1 className="font-serif text-5xl italic">This list is private.</h1>
        <p className="mt-3">Sign in as the owner, or open an invite, on this browser.</p>
      </main>
    )
  }

  const cover = slimById(guide.coverPlaceId ?? guide.placeIds[0] ?? '')

  async function sortByDistance() {
    setWhereError('')
    try {
      const next = origin ?? await readPosition()
      setOrigin(next)
      setSort('distance')
    } catch (reason) {
      setWhereError(reason instanceof Error ? reason.message : 'Location is off.')
    }
  }

  async function copyLink() {
    await navigator.clipboard.writeText(app.inviteLink('guide', guide!.id))
    setCopied(true)
  }

  return (
    <main id="main" tabIndex={-1} className="mx-auto max-w-3xl px-4 pt-24 pb-16 outline-none">
      <p className="text-xs font-bold uppercase tracking-wide">{demoFriendsEnabled && guide.demo ? 'Seeded list' : visibility === 'public' ? 'Public list' : visibility === 'friends' ? 'Friends list' : 'Private list'} · {rows.length === guide.placeIds.length ? countPlaces(guide.placeIds.length) : `${rows.length} of ${countPlaces(guide.placeIds.length)}`}</p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-5xl italic">{guide.emoji ? `${guide.emoji} ` : ''}{guide.title}</h1>
        <ShareCardButton
          className="btn btn-coral text-sm"
          label="Share as image"
          filename={`gustos-guide-${guide.id}.png`}
          title={`${guide.title} · Gusto's Guide`}
          text={`${guide.title}, a guide on Gusto's Guide.`}
          url={app.inviteLink('guide', guide.id)}
          build={async () => {
            const { renderListCard } = await import('../lib/story-card.ts')
            return renderListCard({
              title: guide.title,
              rows: guide.placeIds.flatMap((placeId) => {
                const place = slimById(placeId)
                return place ? [{ name: place.name, neighborhood: place.neighborhood, score: app.gustoScore(place.id) }] : []
              }),
            })
          }}
        />
        <StoryShareButton
          filename={`${guide.id}-story.png`}
          title={guide.title}
          build={() => renderGuideStory({
            title: guide.title,
            items: guide.placeIds.flatMap((placeId) => {
              const place = slimById(placeId)
              if (!place) return []
              const award = awardFor(place.id, app.gustoScore)
              return [{ name: place.name, neighborhood: place.neighborhood, score: app.gustoScore(place.id), metal: award?.metal ?? null }]
            }),
          })}
        />
      </div>
      {guide.collaboratorIds.length ? <p className="mt-2 text-sm">{app.supabase ? 'Collaborative.' : 'Collaborative. Edits stay in this browser.'}</p> : null}
      <div className="mt-4">
        <ListShareCard guide={guide} cover={cover} uploads={app.photos} copied={copied} onCopy={() => void copyLink()} />
      </div>
      <div className="mt-4">
        <SlidingRow label="Sort this list">
          <button type="button" className="chip" aria-pressed={sort === 'order'} onClick={() => setSort('order')}>Your order</button>
          <button type="button" className="chip" aria-pressed={sort === 'score'} onClick={() => setSort('score')}>Score</button>
          <button type="button" className="chip" aria-pressed={sort === 'recent'} onClick={() => setSort('recent')}>Recently added</button>
          <button type="button" className="chip" aria-pressed={sort === 'neighborhood'} onClick={() => setSort('neighborhood')}>Neighborhood</button>
          <button type="button" className="chip" aria-pressed={sort === 'distance'} onClick={() => void sortByDistance()}>Distance</button>
        </SlidingRow>
      </div>
      <div className="mt-2">
        <SlidingRow label="Filter this list">
          <button type="button" className="chip" aria-pressed={openNow} onClick={() => setOpenNow((value) => !value)}>Open now</button>
        </SlidingRow>
      </div>
      <div className="mt-2">
        <PriceFilter
          choice={{ prices, unknown: unknownPrice }}
          showUnknown={hasUnknownPrice(guide.placeIds.map((id) => slimById(id)).filter((place): place is SlimPlace => place != null))}
          onChange={(next) => { setPrices(next.prices); setUnknownPrice(next.unknown) }}
        />
      </div>
      {whereError ? <p className="mt-2 text-sm">{whereError}</p> : null}
      {rows.length === 0 ? (
        <div className="mt-6">
          <p>Nothing in this list matches.</p>
          <button type="button" className="btn mt-3" onClick={() => { setPrices([]); setUnknownPrice(false); setOpenNow(false) }}>Clear filters</button>
        </div>
      ) : null}
      <ol className="mt-6 space-y-3">
        {rows.map(({ place, note }, index) => {
          const editable = (owner || collab) && sort === 'order'
          const at = guide.placeIds.indexOf(place.id)
          return (
            <li key={place.id} className="list-row">
              <Link to={`/place/${place.id}`} className="plan-pick place-row min-w-0 flex-1">
                <span className="place-row-shot"><PlaceThumb place={place} uploads={app.photos} sizes="64px" /></span>
                <span className="place-row-copy">
                  <PlaceName name={`${index + 1}. ${place.name}`} className="italic leading-tight" />
                  <span className="place-row-sub">
                    <PlaceMeta parts={[place.neighborhood, priceLabel(place.price)]} className="text-sm" />
                    <GoldenFork placeId={place.id} inline />
                  </span>
                  {note ? <span className="mt-1 block text-sm italic">{note}</span> : null}
                </span>
                <span className="score-col"><ScoreBadge score={app.gustoScore(place.id)} size="sm" /></span>
              </Link>
              {editable ? (
                <span className="list-row-actions">
                  <button type="button" className="sheet-icon" aria-label={`Move ${place.name} up`} disabled={at <= 0} onClick={() => app.moveInGuide(guide.id, place.id, -1)}>↑</button>
                  <button type="button" className="sheet-icon" aria-label={`Move ${place.name} down`} disabled={at < 0 || at >= guide.placeIds.length - 1} onClick={() => app.moveInGuide(guide.id, place.id, 1)}>↓</button>
                </span>
              ) : null}
            </li>
          )
        })}
      </ol>
    </main>
  )
}
