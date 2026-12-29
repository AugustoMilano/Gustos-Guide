;(function () {
  if (location.hostname === 'www.gustosguide.com') {
    var apex = new URL(location.href)
    apex.hostname = 'gustosguide.com'
    location.replace(apex.toString())
    return
  }
  // Skip is static HTML and the first Tab stop. This file runs in <head>, before
  // the delayed app bundle, and production CSP allows the same-origin script.
  var skipShown = function (node) {
    if (!node || node.nodeType !== 1) return false
    var style = getComputedStyle(node)
    if (style.display === 'none' || style.visibility === 'hidden') return false
    return node.getClientRects().length > 0
  }
  var skipTarget = function () {
    var main = document.getElementById('main')
    if (skipShown(main)) return main
    var home = document.querySelector('.pre-home')
    if (skipShown(home)) return home
    var nodes = document.querySelectorAll('main, .home-main')
    for (var i = 0; i < nodes.length; i++) {
      if (skipShown(nodes[i])) return nodes[i]
    }
    return null
  }
  document.addEventListener('click', function (event) {
    var node = event.target
    if (!node || typeof node.closest !== 'function') return
    if (!node.closest('#skip-to-content')) return
    var dest = skipTarget()
    if (!dest) return
    if (!dest.hasAttribute('tabindex')) dest.tabIndex = -1
    dest.focus()
    dest.scrollIntoView()
  })
  var path = (location.hash.replace(/^#/, '') || '/').split('?')[0].replace(/\/$/, '') || '/'
  var homes = { '/': 1, '/seattle': 1, '/eastside': 1, '/bainbridge': 1, '/la': 1, '/santamonica': 1, '/beverlyhills': 1, '/malibu': 1, '/sf': 1, '/eastbay': 1, '/peninsula': 1, '/northbay': 1, '/sandiego': 1, '/vancouver': 1, '/portland': 1, '/nyc': 1, '/denver': 1, '/chicago': 1, '/nashville': 1, '/boston': 1, '/cambridge': 1, '/pullman': 1, '/moscow': 1 }
  var navy = homes[path] === 1
  // The landing heading ships as static HTML in index.html; it only shows on the landing route.
  var cityM = path.match(/^\/(seattle|eastside|bainbridge|la|santamonica|beverlyhills|malibu|sf|eastbay|peninsula|northbay|sandiego|vancouver|portland|nyc|denver|chicago|nashville|boston|cambridge|pullman|moscow)(?=\/|$)/)
  var cityId = cityM ? cityM[1] : 'seattle'
  if (path === '/') document.documentElement.dataset.prerender = '1'
  if (homes[path] === 1 && path !== '/') {
    var homeRegion = { la: 'la', santamonica: 'la', beverlyhills: 'la', malibu: 'la', sandiego: 'sandiego', vancouver: 'vancouver', portland: 'portland', nyc: 'nyc', denver: 'denver', chicago: 'chicago', nashville: 'nashville', boston: 'boston', cambridge: 'boston', pullman: 'pullman', moscow: 'pullman', sf: 'sf', eastbay: 'sf', peninsula: 'sf', northbay: 'sf' }[cityId] || 'seattle'
    var home = document.documentElement
    home.dataset.prerender = 'home'
    home.dataset.preRegion = homeRegion
    home.dataset.header = homeRegion === 'sandiego' || homeRegion === 'vancouver' || homeRegion === 'portland' || homeRegion === 'nyc' || homeRegion === 'denver' || homeRegion === 'chicago' || homeRegion === 'nashville' ? 'single' : 'areas'
    var homeHeroes = /*HOME_HEROES*/{"seattle":"/photos/city-seattle.1600.webp","eastside":"/photos/city-eastside.1600.webp","bainbridge":"/photos/city-seattle.1600.webp","la":"/photos/city-la.1600.webp","santamonica":"/photos/city-la.1600.webp","beverlyhills":"/photos/city-la.1600.webp","malibu":"/photos/city-la.1600.webp","sf":"/photos/city-sf.1600.webp","eastbay":"/photos/city-eastbay.1600.webp","peninsula":"/photos/city-peninsula.1600.webp","northbay":"/photos/city-northbay.1600.webp","sandiego":"/photos/city-sandiego.1600.webp","vancouver":"/photos/city-vancouver.1600.webp","portland":"/photos/city-portland.1600.webp","nyc":"/photos/city-nyc.1600.webp","denver":"/photos/city-denver.1600.webp","chicago":"/photos/city-chicago.1600.webp","nashville":"/photos/city-nashville.1600.webp","boston":"/photos/city-boston.1600.webp","cambridge":"/photos/city-boston.1600.webp","pullman":"/photos/city-pullman.1600.webp","moscow":"/photos/city-moscow.1600.webp"}
    var heroSrc = homeHeroes[cityId]
    if (heroSrc) {
      var preload = document.createElement('link')
      preload.rel = 'preload'
      preload.as = 'image'
      preload.href = heroSrc
      var heroCard = heroSrc.replace('.1600.webp', '.720.webp')
      preload.setAttribute('imagesrcset', heroCard + ' 720w, ' + heroSrc + ' 1600w')
      preload.setAttribute('imagesizes', '100vw')
      preload.setAttribute('fetchpriority', 'high')
      document.head.appendChild(preload)
    }
    var homeCutouts = /*HOME_CUTOUTS*/{"seattle":"/photos/city-seattle-cutout.webp","la":"/photos/city-la-cutout.webp","sf":"/photos/city-sf-cutout.webp","eastbay":"/photos/city-eastbay-cutout.webp","peninsula":"/photos/city-peninsula-cutout.webp","northbay":"/photos/city-northbay-cutout.webp","sandiego":"/photos/city-sandiego-cutout.webp","vancouver":"/photos/city-vancouver-cutout.webp","portland":"/photos/city-portland-cutout.webp","nyc":"/photos/city-nyc-cutout.webp","chicago":"/photos/city-chicago-cutout.webp","nashville":"/photos/city-nashville-cutout.webp","boston":"/photos/city-boston-cutout.webp","pullman":"/photos/city-pullman-cutout.webp"}
    var phoneHero = window.matchMedia('(max-width: 767px)').matches
    var cutoutHref = phoneHero ? homeCutouts[cityId] : ''
    if (cutoutHref) {
      var preloadCut = document.createElement('link')
      preloadCut.rel = 'preload'
      preloadCut.as = 'image'
      preloadCut.href = cutoutHref
      preloadCut.setAttribute('media', '(max-width: 767px)')
      preloadCut.setAttribute('fetchpriority', 'high')
      document.head.appendChild(preloadCut)
    }
    // Promote the open city's hero from data-src. An inline script cannot do this:
    // script-src is 'self' only. The head script runs before the hero exists, so watch
    // until the parser inserts it. home-stage covers a later in-app city change.
    // The landmark cutout uses the same watch, and only on a phone, so desktop never
    // requests it and the other cities' cutouts stay unset.
    var primeOpenHero = function () {
      var img = document.querySelector('.pre-home-city[data-city="' + cityId + '"] .hero-city')
      if (!img || img.getAttribute('src')) return !!img
      var set = img.getAttribute('data-srcset')
      var src = img.getAttribute('data-src')
      if (set) img.setAttribute('srcset', set)
      if (src) img.src = src
      return !!img.getAttribute('src')
    }
    var primeOpenCutout = function () {
      if (!phoneHero) return true
      var shell = document.querySelector('.pre-home-city[data-city="' + cityId + '"]')
      if (!shell) return false
      var source = shell.querySelector('.hero-cutout-picture source')
      if (!source) return true
      if (!source.getAttribute('srcset')) {
        var pending = source.getAttribute('data-srcset')
        if (pending) source.setAttribute('srcset', pending)
      }
      return !!source.getAttribute('srcset')
    }
    var primeOpen = function () {
      return primeOpenHero() && primeOpenCutout()
    }
    if (!primeOpen()) {
      var heroWatch = new MutationObserver(function () {
        if (primeOpen()) heroWatch.disconnect()
      })
      heroWatch.observe(document.documentElement, { childList: true, subtree: true })
      document.addEventListener('DOMContentLoaded', function () {
        primeOpen()
        heroWatch.disconnect()
      })
    }
    document.addEventListener('DOMContentLoaded', function () {
      var hour = new Date().getHours()
      var title = hour < 11 ? 'Plan my morning' : hour < 17 ? 'Plan my afternoon' : 'Plan my night'
      var ph = hour < 11 ? 'brunch, then coffee' : hour < 17 ? 'lunch, then a bakery' : 'drinks, then dinner, then dessert'
      var titles = document.querySelectorAll('.pre-plan-title')
      for (var p = 0; p < titles.length; p++) titles[p].textContent = title
      var fields = document.querySelectorAll('.pre-plan-input')
      for (var q = 0; q < fields.length; q++) fields[q].setAttribute('placeholder', ph)
    })
  }
  // Top 25 deep links: show the static intro shipped in index.html (fix77) until React replaces it.
  if ((path.replace(/^\/[a-z]+(?=\/top$)/, '')) === '/top') {
    var region = { la: 'la', santamonica: 'la', beverlyhills: 'la', malibu: 'la', sandiego: 'sandiego', vancouver: 'vancouver', portland: 'portland', nyc: 'nyc', denver: 'denver', chicago: 'chicago', nashville: 'nashville', boston: 'boston', cambridge: 'boston', pullman: 'pullman', moscow: 'pullman', sf: 'sf', eastbay: 'sf', peninsula: 'sf', northbay: 'sf' }[cityId] || 'seattle'
    var de = document.documentElement
    de.dataset.prerender = 'top'
    de.dataset.preRegion = region
    de.dataset.header = region === 'sandiego' || region === 'vancouver' || region === 'portland' || region === 'nyc' || region === 'denver' || region === 'chicago' || region === 'nashville' ? 'single' : 'areas'
    document.addEventListener('DOMContentLoaded', function () {
      var areas = { seattle: 'Seattle', eastside: 'Seattle\u2019s Eastside', bainbridge: 'Bainbridge Island', la: 'Los Angeles', santamonica: 'Santa Monica & Venice', beverlyhills: 'Beverly Hills', malibu: 'Malibu', sf: 'San Francisco', eastbay: 'The East Bay', peninsula: 'The Peninsula', northbay: 'The North Bay', sandiego: 'San Diego', vancouver: 'Vancouver', portland: 'Portland', nyc: 'New York', denver: 'Denver', chicago: 'Chicago', nashville: 'Nashville', boston: 'Boston', cambridge: 'Cambridge', pullman: 'Pullman, WA', moscow: 'Moscow, ID' }
      var kicker = document.querySelector('.pre-top-area')
      if (kicker) kicker.textContent = areas[cityId]
      var ranks = document.querySelectorAll('.pre-top-rank')
      for (var k = 0; k < ranks.length; k++) ranks[k].setAttribute('href', cityM ? '#/' + cityId + '/rank' : '#/rank')
    })
  }
  document.documentElement.dataset.area = cityM ? cityId : ''
  var dark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches
  var brand = cityId === 'pullman' && cityM ? '#981E32' : '#141F4D'
  var color = navy ? brand : (dark ? '#1E1B18' : '#FFFAF3')
  document.documentElement.dataset.status = navy ? 'navy' : 'cream'
  document.documentElement.style.setProperty('--status-bar', color)
  document.documentElement.style.backgroundColor = color
  var nodes = document.querySelectorAll('meta[name="theme-color"]')
  for (var i = 0; i < nodes.length; i++) {
    var media = nodes[i].getAttribute('media') || ''
    var schemeDark = media.indexOf('dark') !== -1 ? true : media.indexOf('light') !== -1 ? false : dark
    nodes[i].setAttribute('content', navy ? brand : (schemeDark ? '#1E1B18' : '#FFFAF3'))
  }
  var paint = function () {
    document.body.style.backgroundColor = color
    var bar = document.getElementById('top-chrome')
    if (!bar) return
    bar.dataset.color = color
    bar.style.backgroundColor = color
  }
  if (document.body) paint()
  else document.addEventListener('DOMContentLoaded', paint)
  // Deep links to heavy routes: fetch their chunks alongside the entry bundle (list stamped at build).
  var routes = /*ROUTE_PRELOADS*/{}
  var bare = path.replace(/^\/(seattle|eastside|bainbridge|la|santamonica|beverlyhills|malibu|sf|eastbay|peninsula|northbay|sandiego|vancouver|portland|nyc|denver|chicago|nashville|boston|cambridge|pullman|moscow)(?=\/|$)/, '') || '/'
  // Place deep links skip chunk preloads: the static hero is the first paint there, and its photo
  // needs the bandwidth more than code the app fetches a moment later anyway (C1).
  var guideSlug = bare.indexOf('/guide/') === 0 ? bare.slice(7).split('/')[0] : ''
  var mapRoute = bare === '/explore'
  var want = bare === '/top' ? routes.top : guideSlug ? routes.guide : null
  // The map route is the only first paint that needs the tile server, so only it warms that up.
  if (mapRoute) {
    var mapStyle = (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) ? 'https://tiles.openfreemap.org/styles/dark' : 'https://tiles.openfreemap.org/styles/positron'
    var tiles = [['preconnect', 'https://tiles.openfreemap.org'], ['preload', mapStyle], ['preload', 'https://tiles.openfreemap.org/planet']]
    for (var t = 0; t < tiles.length; t++) {
      var tile = document.createElement('link')
      tile.rel = tiles[t][0]
      if (tiles[t][0] === 'preload') tile.as = 'fetch'
      tile.href = tiles[t][1]
      tile.crossOrigin = 'anonymous'
      document.head.appendChild(tile)
    }
  }
  if (want) {
    for (var j = 0; j < want.length; j++) {
      var link = document.createElement('link')
      link.rel = 'modulepreload'
      link.href = '/' + want[j]
      document.head.appendChild(link)
    }
  }
  // Place deep links (C1): fetch the place's own small record so the page renders before the
  // catalog and region data, and preload its hero photo the moment the record lands.
  var placeId = bare.indexOf('/place/') === 0 ? bare.slice(7).split('/')[0] : ''
  // D2: start the app (stamped at build: entry script and its modulepreloads). A module script
  // added during parsing could run before #root exists, so the script waits for the document.
  var bootFiles = /*BOOT*/null
  var booted = false
  var startApp = function () {
    if (booted || !bootFiles) return
    booted = true
    var addScript = function () {
      var script = document.createElement('script')
      script.type = 'module'
      script.crossOrigin = 'anonymous'
      script.src = '/' + bootFiles.entry
      document.head.appendChild(script)
    }
    for (var k = 0; k < bootFiles.preloads.length; k++) {
      var mod = document.createElement('link')
      mod.rel = 'modulepreload'
      mod.crossOrigin = 'anonymous'
      mod.href = '/' + bootFiles.preloads[k]
      document.head.appendChild(mod)
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addScript)
    else addScript()
  }
  window.__gustoStartApp = startApp
  // Safety net: the app starts within 2.5 s even if anything below throws.
  setTimeout(startApp, 2500)
  var waitForHero = false
  var catalogIndex = /*CATALOG_INDEX*/''
  var catalogs = /*CATALOGS*/{}
  var catalogHref = catalogs[cityId] || ''
  var preloadFetch = function (href) {
    if (!href || placeId) return
    var pre = document.createElement('link')
    pre.rel = 'preload'
    pre.as = 'fetch'
    pre.href = href
    pre.crossOrigin = 'anonymous'
    pre.setAttribute('fetchpriority', 'low')
    document.head.appendChild(pre)
  }
  preloadFetch(catalogIndex)
  // The city picker lists no places, so it skips the Seattle download (the app starts that city when you leave the picker).
  preloadFetch(path === '/' ? '' : catalogHref)
  // Guide deep links: the guide's own small file, which the app reads before the region bundle.
  if (guideSlug && /^[a-z0-9-]+$/.test(guideSlug)) {
    var gd = document.createElement('link')
    gd.rel = 'preload'
    gd.as = 'fetch'
    gd.href = '/gd/' + guideSlug + '.json'
    gd.crossOrigin = 'anonymous'
    document.head.appendChild(gd)
  }
  if (placeId && window.fetch && /^[a-z0-9-]+$/.test(placeId)) {
    var placeRegion = { la: 'la', santamonica: 'la', beverlyhills: 'la', malibu: 'la', sandiego: 'sandiego', vancouver: 'vancouver', portland: 'portland', nyc: 'nyc', denver: 'denver', chicago: 'chicago', nashville: 'nashville', boston: 'boston', cambridge: 'boston', pullman: 'pullman', moscow: 'pullman', sf: 'sf', eastbay: 'sf', peninsula: 'sf', northbay: 'sf' }[cityId] || 'seattle'
    var root = document.documentElement
    root.dataset.preRegion = placeRegion
    root.dataset.header = placeRegion === 'sandiego' || placeRegion === 'vancouver' || placeRegion === 'portland' || placeRegion === 'nyc' || placeRegion === 'denver' || placeRegion === 'chicago' || placeRegion === 'nashville' ? 'single' : 'areas'
    var heroes = /*HEROES*/{}
    // Entry: 1 = the standard /photos/<id>.<w>.webp set; 2 = the same with .avif files too; else
    // [webp srcset, avif srcset or '']. AVIF only where the browser decodes it (Safari 16+, Chrome 85+, Firefox 93+).
    var ua = navigator.userAgent
    var avifOk = /Chrome\/(8[5-9]|9\d|\d{3})/.test(ua) || /Firefox\/(9[3-9]|\d{3})/.test(ua) || (/Version\/(1[6-9]|[2-9]\d)/.test(ua) && /Safari/.test(ua)) || /(iPhone|iPad); CPU( iPhone)? OS (1[6-9]|[2-9]\d)_/.test(ua)
    var entry = heroes[placeId]
    var std = function (ext) { return [200, 400, 720, 960].map(function (w) { return '/photos/' + placeId + '.' + w + '.' + ext + ' ' + w + 'w' }).join(', ') }
    var webpSet = entry === 1 || entry === 2 ? std('webp') : entry ? entry[0] : ''
    var avifSet = entry === 2 ? std('avif') : entry && entry !== 1 ? entry[1] : ''
    var useAvif = avifOk && !!avifSet
    var hero = useAvif ? avifSet : webpSet
    if (hero) {
      // Same srcset and sizes as PhotoFrame, so the page reuses this download.
      var hint = document.createElement('link')
      hint.rel = 'preload'
      hint.as = 'image'
      hint.type = useAvif ? 'image/avif' : 'image/webp'
      hint.setAttribute('imagesrcset', hero)
      hint.setAttribute('imagesizes', '(min-width: 1024px) 36rem, calc(100vw - 2rem)')
      hint.setAttribute('fetchpriority', 'high')
      // The app's code waits for this photo (or the 2.5 s safety net).
      waitForHero = true
      hint.onload = startApp
      hint.onerror = startApp
      document.head.appendChild(hint)
      // Paint the hero from static HTML in the exact box the gallery will use; the app replaces it.
      // Nothing sits above the photo on this route, so nothing can shift.
      // DOMContentLoaded waits for the app's module script, so watch for the static markup instead.
      var tries = 0
      var showHero = function () {
        var img = document.querySelector('.pre-place-img')
        if (!img) {
          if (++tries < 600 && !document.querySelector('#root [data-reactroot], #root > :not(.pre-landing):not(.pre-top):not(.pre-place):not(.pre-home)')) setTimeout(showHero, 16)
          return
        }
        if (!document.querySelector('#root > main.pre-place')) return
        img.setAttribute('sizes', '(min-width: 1024px) 37rem, calc(100vw - 1.5rem)')
        img.setAttribute('srcset', hero)
        root.dataset.prerender = 'place'
      }
      showHero()
    }
    var placeBoot = { id: placeId, done: false, value: null }
    placeBoot.data = fetch('/pd/' + placeId + '.json', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null })
      .catch(function () { return null })
      .then(function (file) {
        var v = file && file.place ? file.place : null
        placeBoot.value = v
        placeBoot.done = true
        return v
      })
    window.__placeBoot = placeBoot
  }
  if (!waitForHero) startApp()
})()
