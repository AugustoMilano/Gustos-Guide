import { lazy, Suspense, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { InstallSheetHost } from './components/AddToHome.tsx'
import { CollectionErrorBoundary } from './components/CollectionErrorBoundary.tsx'
import { Footer } from './components/Footer.tsx'
import { Header } from './components/Header.tsx'
import { ImportLocalSheet } from './components/ImportLocalSheet.tsx'
import { SaveFailureBar } from './components/SaveFailureBar.tsx'
import { ProfileSheet } from './components/ProfileSheet.tsx'
import { Modal } from './components/Modal.tsx'
import { CitiesPage } from './pages/CitiesPage.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { LegalPage } from './pages/LegalPage.tsx'
import { NotFoundPage } from './pages/NotFoundPage.tsx'
import { TabBar } from './components/TabBar.tsx'
import { bootPending, bootPlace, bootSettled, catalogPhase, ensureCity, subscribeCatalog } from './content/load.ts'
import { barePath, CITY_PREFIXES, cityFromPath } from './lib/city.ts'
import { applyWindowScroll, captureMark, imagesAffectingScroll, locateInWindow, readScrollMark, readWindowScroll, restoreScrollWhenReady, subscribeToLayout, type ScrollMark } from './lib/scroll-restore.ts'
import { directLegalSlug } from './lib/site.ts'
import { useApp } from './state/AppState.tsx'

const GuidePage = lazy(() => import('./pages/GuidePage.tsx').then((module) => ({ default: module.GuidePage })))
const PlacePage = lazy(() => import('./pages/PlacePage.tsx').then((module) => ({ default: module.PlacePage })))
const GuideIndexPage = lazy(() => import('./pages/GuideIndexPage.tsx').then((module) => ({ default: module.GuideIndexPage })))
const EastsideCityPage = lazy(() => import('./pages/EastsideCityPage.tsx').then((module) => ({ default: module.EastsideCityPage })))
const SearchPage = lazy(() => import('./pages/SearchPage.tsx').then((module) => ({ default: module.SearchPage })))
const FeedPage = lazy(() => import('./pages/FeedPage.tsx').then((module) => ({ default: module.FeedPage })))
const PlansPage = lazy(() => import('./pages/PlanPage.tsx').then((module) => ({ default: module.PlansPage })))
const PlanDetailPage = lazy(() => import('./pages/PlanPage.tsx').then((module) => ({ default: module.PlanDetailPage })))
const RankPage = lazy(() => import('./pages/RankPage.tsx').then((module) => ({ default: module.RankPage })))
const TopPage = lazy(() => import('./pages/TopPage.tsx').then((module) => ({ default: module.TopPage })))
const MyGuidesPage = lazy(() => import('./pages/MyGuidesPage.tsx').then((module) => ({ default: module.MyGuidesPage })))
const ProfilePage = lazy(() => import('./pages/ProfilePage.tsx').then((module) => ({ default: module.ProfilePage })))
const ExplorePage = lazy(() => import('./pages/ExplorePage.tsx').then((module) => ({ default: module.ExplorePage })))
const PlanWizardPage = lazy(() => import('./pages/PlanPage.tsx').then((module) => ({ default: module.PlanWizardPage })))
const ListPage = lazy(() => import('./pages/ListPage.tsx').then((module) => ({ default: module.ListPage })))
const JoinPage = lazy(() => import('./pages/JoinPage.tsx').then((module) => ({ default: module.JoinPage })))
const TonightPage = lazy(() => import('./pages/TonightPage.tsx').then((module) => ({ default: module.TonightPage })))
const NightPage = lazy(() => import('./pages/NightPage.tsx').then((module) => ({ default: module.NightPage })))
const ScoreQueuePage = lazy(() => import('./pages/ScoreQueuePage.tsx').then((module) => ({ default: module.ScoreQueuePage })))
const QuickScorePage = lazy(() => import('./pages/QuickScorePage.tsx').then((module) => ({ default: module.QuickScorePage })))
const PhotoQueuePage = lazy(() => import('./pages/PhotoQueuePage.tsx').then((module) => ({ default: module.PhotoQueuePage })))
const OwnerPage = lazy(() => import('./pages/OwnerPage.tsx').then((module) => ({ default: module.OwnerPage })))
const NewThisWeekPage = lazy(() => import('./pages/NewThisWeekPage.tsx').then((module) => ({ default: module.NewThisWeekPage })))
const CollectionPage = lazy(() => import('./pages/CollectionPage.tsx').then((module) => ({ default: module.CollectionPage })))

function CollectionRoute() {
  const { pathname } = useLocation()
  return (
    <CollectionErrorBoundary key={pathname}>
      <CollectionPage />
    </CollectionErrorBoundary>
  )
}

function ScrollManager() {
  const location = useLocation()
  const positions = useRef(new Map<string, ScrollMark>())
  useEffect(() => {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual'
  }, [])
  useEffect(() => {
    const key = location.key
    // The profile's Top 10 picker swaps area in place; stay where the reader is.
    const keep = (location.state as { keepScroll?: boolean } | null)?.keepScroll
    const saved: ScrollMark = positions.current.get(key) ?? { y: keep ? window.scrollY : 0 }
    let last = saved
    let left = false
    let restoring = saved.y > 0 || Boolean(saved.selector)
    let userMoved = false
    const onUserMove = () => {
      userMoved = true
    }
    const restore = restoreScrollWhenReady({
      target: saved,
      read: readWindowScroll,
      write: applyWindowScroll,
      locate: locateInWindow,
      subscribe: subscribeToLayout,
      shouldCancel: () => userMoved,
      isBusy: () => imagesAffectingScroll(saved.y),
      onDone: () => {
        restoring = false
      },
    })
    let frozen = false
    const save = () => {
      if (frozen) return
      const mark = readScrollMark()
      if (mark.y > 0) {
        last = mark
        positions.current.set(key, last)
        return
      }
      // A jump to 0 during restore or unmount is the browser resetting, not the reader.
      if (restoring || left) return
      requestAnimationFrame(() => {
        if (left || restoring || frozen || window.scrollY > 0) return
        last = { y: 0 }
        positions.current.set(key, last)
      })
    }
    const freezeIfLeaving = (event: Event) => {
      save()
      const target = event.target
      if (!(target instanceof Element)) return
      const href = target.closest('a[href]')?.getAttribute('href') ?? ''
      // In-page jumps such as #entry- remain on this list; a hash route does not.
      if (href.includes('#/') || href.includes('/place/')) frozen = true
    }
    const layout = typeof ResizeObserver === 'function' ? new ResizeObserver(save) : null
    layout?.observe(document.documentElement)
    window.addEventListener('scroll', save, { passive: true })
    document.addEventListener('scroll', save, { passive: true })
    // Record, then freeze, before a place link resets the window offset.
    document.addEventListener('pointerdown', freezeIfLeaving, true)
    document.addEventListener('click', freezeIfLeaving, true)
    window.addEventListener('wheel', onUserMove, { passive: true })
    window.addEventListener('touchmove', onUserMove, { passive: true })
    return () => {
      left = true
      restore.stop()
      // WebKit can jump back to 0 before cleanup, without a scroll event.
      positions.current.set(key, frozen ? last : captureMark(readScrollMark(), last))
      layout?.disconnect()
      window.removeEventListener('scroll', save)
      document.removeEventListener('scroll', save)
      document.removeEventListener('pointerdown', freezeIfLeaving, true)
      document.removeEventListener('click', freezeIfLeaving, true)
      window.removeEventListener('wheel', onUserMove)
      window.removeEventListener('touchmove', onUserMove)
    }
  }, [location.key])
  return null
}

function EdgeBack() {
  const navigate = useNavigate()
  useEffect(() => {
    let tracking = false
    let startX = 0
    let startY = 0
    const down = (event: PointerEvent) => {
      if (event.clientX > 24) return
      const target = event.target
      if (target instanceof Element && target.closest('input, textarea, select, .lightbox, [data-noswipe]')) return
      tracking = true
      startX = event.clientX
      startY = event.clientY
    }
    const up = (event: PointerEvent) => {
      if (!tracking) return
      tracking = false
      if (document.querySelector('.lightbox')) return
      const dx = event.clientX - startX
      const dy = event.clientY - startY
      if (dx < 72 || Math.abs(dy) > 48) return
      if (window.history.length <= 1) return
      navigate(-1)
    }
    window.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    return () => {
      window.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
    }
  }, [navigate])
  return null
}

function BackToTop() {
  const { pathname } = useLocation()
  const [show, setShow] = useState(false)
  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 700)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [pathname])
  const bare = barePath(pathname)
  if (!show || bare === '/explore' || bare.startsWith('/collection/')) return null
  return (
    <button
      type="button"
      className="back-to-top"
      onClick={() => {
        const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' })
      }}
    >
      Top
    </button>
  )
}

function PageSkeleton() {
  return (
    <main id="main" className="mx-auto min-h-dvh max-w-6xl px-4 pt-24" aria-busy="true" aria-live="polite">
      <p className="sr-only">Loading</p>
      <div className="skeleton h-12 w-2/3 max-w-md" />
      <div className="skeleton mt-4 h-6 w-1/2 max-w-sm" />
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="skeleton h-40" />
        <div className="skeleton h-40" />
      </div>
    </main>
  )
}

function AuthErrorSheet() {
  const { authError, clearAuthError } = useApp()
  if (!authError) return null
  return (
    <Modal onClose={clearAuthError} label="Sign-in problem">
      <div className="p-5">
        <h2 className="font-serif text-4xl italic">Couldn't sign in</h2>
        <p className="mt-3 text-sm">The link came back without a session. This is the note from sign-in, so it can be matched to the auth log:</p>
        <p className="mt-3 break-words glass p-3 text-sm" role="alert">{authError}</p>
        <button type="button" className="btn btn-coral mt-4" onClick={clearAuthError}>
          Close
        </button>
      </div>
    </Modal>
  )
}

function CatalogRoutes() {
  const phase = useSyncExternalStore(subscribeCatalog, catalogPhase, catalogPhase)
  const { pathname } = useLocation()
  const [, setBootTick] = useState(0)
  useEffect(() => {
    void bootSettled().then(() => setBootTick((n) => n + 1))
  }, [])
  // The city picker loads no city. Leaving it for any other page starts that page's city download.
  useEffect(() => {
    if (pathname !== '/') void ensureCity(cityFromPath(pathname)).catch(() => undefined)
  }, [pathname])
  // A place deep link renders from its own record while the catalog waits (C1).
  const bootId = /^\/place\/([a-z0-9-]+)/.exec(barePath(pathname))?.[1] ?? ''
  const fromBoot = phase === 0 && bootId !== '' && bootPlace(bootId) !== undefined
  if (barePath(pathname) !== '/' && phase <= 0 && !fromBoot) {
    if (phase === 0 && bootId !== '' && bootPending(bootId)) return <PageSkeleton />
    if (phase < 0) {
      return (
        <main id="main" tabIndex={-1} className="mx-auto min-h-dvh max-w-3xl px-4 pt-28 outline-none">
          <h1 className="font-serif text-5xl italic">The guide list didn't load.</h1>
          {typeof navigator !== 'undefined' && !navigator.onLine ? (
            <p className="mt-3 max-w-xl">You are offline. Open the guide once with a connection and it stays on this device.</p>
          ) : null}
          <p className="mt-4"><button type="button" className="btn" onClick={() => window.location.reload()}>Try again</button></p>
        </main>
      )
    }
    return <PageSkeleton />
  }
  return (
        <Routes>
          <Route path="/cities" element={<CitiesPage />} />
          <Route path="/" element={<CitiesPage landing />} />
          {['', ...CITY_PREFIXES].flatMap((prefix) => [
            ...(prefix ? [<Route key={`${prefix}-home`} path={prefix} element={<HomePage />} />] : []),
            <Route key={`${prefix}-explore`} path={`${prefix}/explore`} element={<ExplorePage />} />,
            <Route key={`${prefix}-guides`} path={`${prefix}/guides`} element={<GuideIndexPage />} />,
            <Route key={`${prefix}-city`} path={`${prefix}/city/:slug`} element={<EastsideCityPage />} />,
            <Route key={`${prefix}-guide`} path={`${prefix}/guide/:slug`} element={<GuidePage />} />,
            <Route key={`${prefix}-collection`} path={`${prefix}/collection/:slug`} element={<CollectionRoute />} />,
            <Route key={`${prefix}-place`} path={`${prefix}/place/:slug`} element={<PlacePage />} />,
            <Route key={`${prefix}-search`} path={`${prefix}/search`} element={<SearchPage />} />,
            <Route key={`${prefix}-new`} path={`${prefix}/new`} element={<NewThisWeekPage />} />,
            <Route key={`${prefix}-feed`} path={`${prefix}/feed`} element={<FeedPage />} />,
            <Route key={`${prefix}-tonight`} path={`${prefix}/tonight`} element={<TonightPage />} />,
            <Route key={`${prefix}-night`} path={`${prefix}/night`} element={<NightPage />} />,
            <Route key={`${prefix}-score`} path={`${prefix}/score`} element={<ScoreQueuePage />} />,
            <Route key={`${prefix}-quick`} path={`${prefix}/score/quick`} element={<QuickScorePage />} />,
            <Route key={`${prefix}-photos`} path={`${prefix}/photos`} element={<PhotoQueuePage />} />,
            <Route key={`${prefix}-plans`} path={`${prefix}/plans`} element={<PlansPage />} />,
            <Route key={`${prefix}-wizard`} path={`${prefix}/plans/wizard`} element={<PlanWizardPage />} />,
            <Route key={`${prefix}-plan`} path={`${prefix}/plan/:id`} element={<PlanDetailPage />} />,
            <Route key={`${prefix}-list`} path={`${prefix}/list/:id`} element={<ListPage />} />,
            <Route key={`${prefix}-join`} path={`${prefix}/join/:token`} element={<JoinPage />} />,
            <Route key={`${prefix}-rank`} path={`${prefix}/rank`} element={<RankPage />} />,
            <Route key={`${prefix}-top`} path={`${prefix}/top`} element={<TopPage />} />,
            <Route key={`${prefix}-my`} path={`${prefix}/my`} element={<MyGuidesPage />} />,
            <Route key={`${prefix}-profile`} path={`${prefix}/u/:handle`} element={<ProfilePage />} />,
          ])}
          <Route path="/owner" element={<OwnerPage />} />
          <Route path="/terms" element={<LegalPage slug="terms" />} />
          <Route path="/privacy" element={<LegalPage slug="privacy" />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
  )
}

function Shell() {
  const { announcement, importOffer, acceptImport, dismissImport, needsProfile, skipProfile } = useApp()
  const { pathname } = useLocation()
  const legal = directLegalSlug()
  return (
    <>
      <ScrollManager />
      <EdgeBack />
      <button
        type="button"
        className="skip"
        onClick={() => {
          const main = document.getElementById('main')
          main?.focus()
          main?.scrollIntoView()
        }}
      >
        Skip to content
      </button>
      <Header />
      <Suspense fallback={<PageSkeleton />}>
        {legal ? (
          <LegalPage slug={legal} />
        ) : (
          <CatalogRoutes />
        )}
      </Suspense>
      {barePath(pathname) === '/explore' || barePath(pathname).startsWith('/collection/') ? null : <Footer />}
      <BackToTop />
      <TabBar />
      <InstallSheetHost />
      {importOffer ? <ImportLocalSheet offer={importOffer} onAccept={() => void acceptImport()} onDismiss={dismissImport} /> : null}
      {needsProfile ? <ProfileSheet mode="welcome" onClose={skipProfile} /> : null}
      <AuthErrorSheet />
      <SaveFailureBar />
      <div className="sr-only" aria-live="polite">{announcement}</div>
    </>
  )
}

export function App() {
  return <Shell />
}
