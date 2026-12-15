import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type ComponentType } from 'react'
import { createHashRouter, Outlet, useLocation, useNavigate, type RouteObject } from 'react-router-dom'
import { InstallSheetHost } from './components/AddToHome.tsx'
import { CollectionErrorBoundary } from './components/CollectionErrorBoundary.tsx'
import { Footer } from './components/Footer.tsx'
import { Header } from './components/Header.tsx'
import { HomeStage } from './components/HomeStage.tsx'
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
import { barePath, CITY_PREFIXES, cityFromPath, isCityHome } from './lib/city.ts'
import { applyWindowScroll, captureMark, imagesAffectingScroll, locateInWindow, readScrollMark, readWindowScroll, restoreScrollWhenReady, subscribeToLayout, type ScrollMark } from './lib/scroll-restore.ts'
import { directLegalSlug } from './lib/site.ts'
import { useApp } from './state/AppState.tsx'

const CollectionPage = lazy(() => import('./pages/CollectionPage.tsx').then((module) => ({ default: module.CollectionPage })))

function screen(path: string, load: () => Promise<{ Component: ComponentType }>): RouteObject {
  return { path, lazy: load }
}

function cityRoutes(prefix: string): RouteObject[] {
  const base = prefix.replace(/^\//, '')
  const path = (rest: string) => (base ? `${base}/${rest}` : rest)
  const routes: RouteObject[] = []
  if (prefix) routes.push({ path: base, element: <HomePage /> })
  routes.push(
    screen(path('explore'), () => import('./pages/ExplorePage.tsx').then((m) => ({ Component: m.ExplorePage }))),
    screen(path('guides'), () => import('./pages/GuideIndexPage.tsx').then((m) => ({ Component: m.GuideIndexPage }))),
    screen(path('city/:slug'), () => import('./pages/EastsideCityPage.tsx').then((m) => ({ Component: m.EastsideCityPage }))),
    screen(path('guide/:slug'), () => import('./pages/GuidePage.tsx').then((m) => ({ Component: m.GuidePage }))),
    { path: path('collection/:slug'), element: <CollectionRoute /> },
    screen(path('place/:slug'), () => import('./pages/PlacePage.tsx').then((m) => ({ Component: m.PlacePage }))),
    screen(path('search'), () => import('./pages/SearchPage.tsx').then((m) => ({ Component: m.SearchPage }))),
    screen(path('new'), () => import('./pages/NewThisWeekPage.tsx').then((m) => ({ Component: m.NewThisWeekPage }))),
    screen(path('feed'), () => import('./pages/FeedPage.tsx').then((m) => ({ Component: m.FeedPage }))),
    screen(path('tonight'), () => import('./pages/TonightPage.tsx').then((m) => ({ Component: m.TonightPage }))),
    screen(path('night'), () => import('./pages/NightPage.tsx').then((m) => ({ Component: m.NightPage }))),
    screen(path('score'), () => import('./pages/ScoreQueuePage.tsx').then((m) => ({ Component: m.ScoreQueuePage }))),
    screen(path('score/quick'), () => import('./pages/QuickScorePage.tsx').then((m) => ({ Component: m.QuickScorePage }))),
    screen(path('photos'), () => import('./pages/PhotoQueuePage.tsx').then((m) => ({ Component: m.PhotoQueuePage }))),
    screen(path('plans'), () => import('./pages/PlanPage.tsx').then((m) => ({ Component: m.PlansPage }))),
    screen(path('plans/wizard'), () => import('./pages/PlanPage.tsx').then((m) => ({ Component: m.PlanWizardPage }))),
    screen(path('plan/:id'), () => import('./pages/PlanPage.tsx').then((m) => ({ Component: m.PlanDetailPage }))),
    screen(path('list/:id'), () => import('./pages/ListPage.tsx').then((m) => ({ Component: m.ListPage }))),
    screen(path('join/:token'), () => import('./pages/JoinPage.tsx').then((m) => ({ Component: m.JoinPage }))),
    screen(path('rank'), () => import('./pages/RankPage.tsx').then((m) => ({ Component: m.RankPage }))),
    screen(path('top'), () => import('./pages/TopPage.tsx').then((m) => ({ Component: m.TopPage }))),
    screen(path('my'), () => import('./pages/MyGuidesPage.tsx').then((m) => ({ Component: m.MyGuidesPage }))),
    screen(path('u/:handle'), () => import('./pages/ProfilePage.tsx').then((m) => ({ Component: m.ProfilePage }))),
  )
  return routes
}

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
  useLayoutEffect(() => {
    const key = location.key && location.key !== 'default' ? location.key : `url:${location.pathname}${location.search}`
    const saved = positions.current.get(key)
    if ((saved?.y ?? 0) === 0 && isCityHome(location.pathname) && window.scrollY > 1) applyWindowScroll(0)
  }, [location.pathname, location.search, location.key])
  useEffect(() => {
    // Hash visits that skip history.pushState all report key "default". Keying
    // those by the URL keeps one page's scroll from landing on the next.
    const key = location.key && location.key !== 'default' ? location.key : `url:${location.pathname}${location.search}`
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
    window.addEventListener('keydown', onUserMove)
    if (saved.y === 0 && isCityHome(location.pathname) && window.scrollY > 1) applyWindowScroll(0)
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
      window.removeEventListener('keydown', onUserMove)
    }
  }, [location.pathname, location.search, location.key])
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
  return <Outlet />
}

function Shell() {
  const { announcement, importOffer, acceptImport, dismissImport, needsProfile, skipProfile } = useApp()
  const { pathname } = useLocation()
  const legal = directLegalSlug()
  return (
    <>
      <HomeStage />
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

export const router = createHashRouter([
  {
    path: '/',
    element: <Shell />,
    children: [
      { index: true, element: <CitiesPage landing /> },
      { path: 'cities', element: <CitiesPage /> },
      ...['', ...CITY_PREFIXES].flatMap((prefix) => cityRoutes(prefix)),
      screen('owner', () => import('./pages/OwnerPage.tsx').then((m) => ({ Component: m.OwnerPage }))),
      { path: 'terms', element: <LegalPage slug="terms" /> },
      { path: 'privacy', element: <LegalPage slug="privacy" /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
