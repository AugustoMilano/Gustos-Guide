import { useEffect, useMemo, useState, useTransition } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Link, useNavigate } from 'react-router-dom'
import { NearMeCta } from '../components/NearMeCta.tsx'
import { OpenNowCta } from '../components/OpenNowCta.tsx'
import { NewThisWeekSection } from '../components/NewThisWeekSection.tsx'
import { NightBox } from '../components/NightBox.tsx'
import { RecentlyViewedSection } from '../components/RecentlyViewedSection.tsx'
import { SmartResults } from '../components/SmartResults.tsx'
import { HOME_FEATURED } from '../content/home-featured.ts'
import { catalog, ensureRegion } from '../content/load.ts'
import { areaName, areaPhrase, cityOgCard, cityPath, regionOf, type CityId } from '../lib/city.ts'
import { countPlaces } from '../lib/format.ts'
import { isPlaceOpen } from '../lib/hours.ts'
import { regionBoard } from '../lib/top25.ts'
import { usePageMeta } from '../lib/meta.ts'
import { MorphLink } from '../components/MorphLink.tsx'
import { viewTransition } from '../lib/motion.ts'
import { prefetchGuidePage } from '../lib/route-ready.ts'
import { nightExamples, nightPlaceholder, planTitle } from '../lib/night-plan.ts'
import { recentPlacesForCity } from '../lib/recent-places.ts'
import { smartSearch } from '../lib/smart-search.ts'
import { useApp } from '../state/AppState.tsx'
import { useCityCatalog } from '../lib/use-city.ts'

function openNowLine(count: number): string {
  if (count === 0) return 'Nothing open right now'
  return `${count} ${count === 1 ? 'place' : 'places'} open now`
}

function topLine(count: number): string {
  return `${count} ranked by Gusto's Score`
}

function Chevron() {
  return (
    <svg className="home-shortcut-arrow" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function HomePage() {
  const { city, places, ready, failed } = useCityCatalog()
  const navigate = useNavigate()
  const [drafts, setDrafts] = useState<Partial<Record<CityId, string>>>({})
  const [queries, setQueries] = useState<Partial<Record<CityId, string>>>({})
  const [pending, startTransition] = useTransition()
  const draft = drafts[city] ?? ''
  const query = (queries[city] ?? '').trim()
  const setDraft = (value: string) => {
    setDrafts((current) => ({ ...current, [city]: value }))
    startTransition(() => setQueries((current) => ({ ...current, [city]: value })))
  }
  const [night, setNight] = useState('')
  const title = planTitle()
  const examples = nightExamples(city)
  const placeholder = nightPlaceholder()
  // Per-city title and share card (C5); sub-areas use their region's card.
  usePageMeta(`${areaName(city)} · Gusto's Guide`, `${areaName(city)} restaurants and places.`, `./og/cities/${cityOgCard(city)}.png`)
  const typed = draft.trim()
  const { gustoScore } = useApp()
  useEffect(() => { void ensureRegion(city) }, [city])
  useEffect(() => { if (typed) void ensureRegion(city) }, [typed, city])
  useEffect(() => { void prefetchGuidePage() }, [])
  // Same rule as the Tonight page: a place is open when its published hours say so right now.
  const openCount = useMemo(() => (ready ? places.filter((place) => isPlaceOpen(place, undefined, city)).length : 0), [places, ready, city])
  const topCount = useMemo(() => regionBoard(regionOf(city), gustoScore).shown.length, [city, gustoScore, catalog.places.length])
  const result = useMemo(
    () => (query && ready ? smartSearch(query, city, catalog.places, catalog.guides, gustoScore) : null),
    [query, city, ready, gustoScore, catalog.places.length, catalog.guides.length],
  )
  const featured = HOME_FEATURED[city]
  const reduce = useReducedMotion()
  const recent = useMemo(() => (ready ? recentPlacesForCity(places) : []), [ready, places, city])

  return (
    <main id="main" tabIndex={-1} className="home-main outline-none">
      <div className="mx-auto max-w-6xl px-4 pt-4 pb-8">
        <NearMeCta city={city}>
          <OpenNowCta />
        </NearMeCta>
        <form className="mt-4" role="search" onSubmit={(event) => event.preventDefault()}>
          <label className="field home-search" htmlFor="home-search">
            <span>Search guides and places</span>
            <input
              id="home-search"
              className="glass-input w-full"
              value={draft}
              autoComplete="off"
              placeholder="Place or neighborhood"
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
        </form>
        {typed && !result ? (
          <div className="mt-6 grid gap-2" aria-busy="true">
            <p className="sr-only">Loading</p>
            <div className="skeleton home-pending" />
            <div className="skeleton home-pending" />
            <div className="skeleton home-pending" />
          </div>
        ) : typed && result ? (
          <div aria-busy={pending}>
            <SmartResults query={query} result={result} />
          </div>
        ) : (
          <>
            <section className="home-plan" aria-labelledby="plan-night">
              <h2 id="plan-night" className="font-serif text-4xl italic">{title}</h2>
              <p className="mt-2 max-w-xl text-sm">Say what you want, or the stops in order. Picks stay inside this guide.</p>
              <div className="mt-4 max-w-xl">
                <NightBox
                  id="home-night"
                  value={night}
                  onChange={setNight}
                  examples={examples}
                  placeholder={placeholder}
                  onSubmit={(value) => {
                    const next = value.trim()
                    if (!next) return
                    navigate(cityPath(`/night?q=${encodeURIComponent(next)}`), viewTransition())
                  }}
                />
              </div>
            </section>
            <RecentlyViewedSection places={recent} />
            <section className="mt-8" aria-labelledby="featured-guides">
              <h2 id="featured-guides" className="font-serif text-4xl italic">Featured guides</h2>
              {failed ? <p className="mt-4">The guide list didn't load. <button type="button" className="btn" onClick={() => window.location.reload()}>Try again</button></p> : null}
              <div className="home-featured mt-4">
                {featured.map((guide) => (
                  <MorphLink key={guide.slug} to={cityPath(`/guide/${guide.slug}`)} className={`guide-card${guide.photo ? ' guide-photo-card' : ''}`} prefetch={prefetchGuidePage}>
                    {guide.photo ? (
                      <span className="guide-photo" style={reduce ? undefined : { viewTransitionName: `guide-photo-${guide.slug}` }}>
                        <img
                          src={guide.photo.src}
                          srcSet={guide.photo.srcSet || (guide.photo.src720 ? `${guide.photo.src} 400w, ${guide.photo.src720} 720w` : undefined)}
                          sizes="(max-width: 767px) 78vw, 30vw"
                          alt={guide.photo.alt || ''}
                          width={400}
                          height={300}
                          decoding="async"
                          loading="lazy"
                        />
                      </span>
                    ) : null}
                    <span className="guide-card-copy">
                      <p className="text-xs font-bold uppercase tracking-[0.14em] tabular-nums">{countPlaces(guide.count)}</p>
                      <h3 className="mt-2 font-serif text-3xl italic" style={reduce ? undefined : { viewTransitionName: `guide-${guide.slug}` }}>{guide.title}</h3>
                    </span>
                  </MorphLink>
                ))}
              </div>
            </section>
            {ready ? <NewThisWeekSection places={places} area={areaPhrase(city)} /> : null}
            <section className="home-shortcuts mt-6" aria-label="Tonight and Top 25">
              <Link to={cityPath('/tonight')} className="guide-card home-shortcut">
                <span className="home-shortcut-copy">
                  <p className="text-xs font-bold uppercase tracking-[0.14em]">Open now</p>
                  <h2 className="mt-2 font-serif text-3xl italic">Tonight</h2>
                  {ready ? <p className="mt-2 text-sm tabular-nums">{openNowLine(openCount)}</p> : null}
                </span>
                <Chevron />
              </Link>
              <Link to={cityPath('/top')} className="guide-card home-shortcut">
                <span className="home-shortcut-copy">
                  <p className="text-xs font-bold uppercase tracking-[0.14em]">Ranked</p>
                  <h2 className="mt-2 font-serif text-3xl italic">Top 25</h2>
                  {topCount ? <p className="mt-2 text-sm tabular-nums">{topLine(topCount)}</p> : null}
                </span>
                <Chevron />
              </Link>
            </section>
            <p className="mt-8">
              <Link to={cityPath('/guides')} className="btn btn-coral">Browse all guides</Link>
            </p>
          </>
        )}
      </div>
    </main>
  )
}
