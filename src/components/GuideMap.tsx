import { useEffect, useRef, useState } from 'react'
import { MapContainer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import { circleMarker, divIcon, latLngBounds, marker, polyline, type Layer, type CircleMarker, type MarkerClusterGroup } from 'leaflet'
import { readPosition } from '../lib/geo.ts'
import '../lib/setup-leaflet.ts'
import 'leaflet.markercluster'
import { cityPath } from '../lib/city.ts'
import { escapeHtml } from '../lib/format.ts'
import { loadMapLibraries } from '../lib/load-maplibre.ts'
import { appleDirectionsUrl, applePlaceUrl, googleDirectionsUrl, googleMapsUrl, prefersAppleMaps } from '../lib/maps.ts'
import type { VisitStatus } from '../types.ts'

type MapPlace = { id: string; name: string; neighborhood: string; lat: number; lng: number; address?: string }

const SEATTLE = latLngBounds(
  [47.495, -122.445],
  [47.745, -122.245],
)
const LOS_ANGELES = latLngBounds(
  [33.7, -118.72],
  [34.34, -118.1],
)
const SAN_FRANCISCO = latLngBounds(
  [37.7, -122.52],
  [37.83, -122.35],
)
const EAST_BAY = latLngBounds(
  [37.5, -122.35],
  [37.95, -121.8],
)
const PENINSULA = latLngBounds(
  [37.15, -122.55],
  [37.7, -121.75],
)
const NORTH_BAY = latLngBounds(
  [37.82, -122.58],
  [38.0, -122.42],
)

function fallbackBounds(places: MapPlace[]) {
  const place = places.find((item) => Number.isFinite(item.lat) && Number.isFinite(item.lng))
  if (place && place.lat < 36) return LOS_ANGELES
  if (place && place.lat < 42) {
    if (place.lat >= 37.84 && place.lng <= -122.4) return NORTH_BAY
    if (place.lng > -122.35 && place.lat > 37.55) return EAST_BAY
    if (place.lat < 37.7 || place.lng > -122.25) return PENINSULA
    return SAN_FRANCISCO
  }
  return SEATTLE
}

export type MapBounds = { south: number; north: number; west: number; east: number }
export type MapCamera = { lat: number; lng: number; zoom: number }

const BASEMAP_LIGHT = 'https://tiles.openfreemap.org/styles/positron'
const BASEMAP_DARK = 'https://tiles.openfreemap.org/styles/dark'

function basemapStyle() {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? BASEMAP_DARK : BASEMAP_LIGHT
}

const CITY_CENTER: Record<string, [number, number]> = {
  seattle: [47.6062, -122.3321],
  eastside: [47.6101, -122.2015],
  bainbridge: [47.6262, -122.5210],
  la: [34.0522, -118.2437],
  santamonica: [34.0195, -118.4912],
  beverlyhills: [34.0736, -118.4004],
  malibu: [34.0259, -118.7798],
  sf: [37.7749, -122.4194],
  eastbay: [37.8044, -122.2712],
  peninsula: [37.4419, -122.143],
  northbay: [37.9735, -122.5311],
  vancouver: [49.2827, -123.1207],
  portland: [45.5152, -122.6784],
  nyc: [40.7128, -74.006],
  denver: [39.9, -105.1],
  chicago: [41.8781, -87.6298],
  nashville: [36.1627, -86.7816],
  boston: [42.3601, -71.0589],
  cambridge: [42.3736, -71.1097],
  pullman: [46.7298, -117.1817],
  moscow: [46.7324, -117.0002],
  sandiego: [32.7157, -117.1611],
}

function ZoomButtons() {
  const map = useMap()
  const here = useRef<CircleMarker | null>(null)
  const [note, setNote] = useState('')

  useEffect(() => () => {
    here.current?.remove()
  }, [])

  async function locate() {
    setNote('')
    try {
      const position = await readPosition()
      const at: [number, number] = [position.lat, position.lng]
      if (!here.current) {
        here.current = circleMarker(at, {
          radius: 8,
          color: '#141f4d',
          weight: 3,
          fillColor: '#ff5330',
          fillOpacity: 1,
        }).addTo(map)
      } else {
        here.current.setLatLng(at)
      }
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (reduce) map.setView(at, 15, { animate: false })
      else map.flyTo(at, 15, { duration: 0.7 })
    } catch (reason) {
      setNote(reason instanceof Error ? reason.message : 'Location unavailable.')
    }
  }

  return (
    <>
      <div className="leaflet-top leaflet-right">
        <div className="leaflet-control map-zoom">
          <button type="button" aria-label="Zoom in" onClick={() => map.zoomIn()}>+</button>
          <button type="button" aria-label="Zoom out" onClick={() => map.zoomOut()}>−</button>
          <button type="button" aria-label="Show my location" onClick={() => void locate()}>
            <span aria-hidden="true">⌖</span>
          </button>
        </div>
      </div>
      {note ? <p className="map-locate-note" role="status">{note}</p> : null}
    </>
  )
}

function Basemap({ onReady }: { onReady?: () => void }) {
  const map = useMap()
  const [ready, setReady] = useState(false)
  const readyRef = useRef(onReady)
  readyRef.current = onReady

  useEffect(() => {
    let layer: Layer | null = null
    let cancelled = false

    void (async () => {
      try {
      const { maplibreGL } = await loadMapLibraries()
      if (cancelled) return
      const created = maplibreGL({ style: basemapStyle(), preserveDrawingBuffer: true } as object)
      // The bridge reads the Leaflet zoom inside a frame callback with no map check.
      // Opening a place mid-zoom used to throw after the map was already gone.
      const bridge = created as unknown as {
        _map: {
          getZoom: () => number
          getCenter: () => { lng: number; lat: number }
          getBounds: () => { getNorthWest: () => { lat: number; lng: number } }
          latLngToContainerPoint: (latlng: { lat: number; lng: number }) => unknown
        } | null
        _glMap: {
          _actualCanvas: HTMLElement
          once: (event: string, fn: () => void) => void
          jumpTo: (options: { center: { lng: number; lat: number }; zoom: number }) => void
        } | null
        _resizeContainer: () => void
        _zoomEnd: () => void
        _transitionEnd: () => void
      }
      const zoomEnd = bridge._zoomEnd
      bridge._zoomEnd = function () {
        if (!bridge._map) return
        zoomEnd.call(bridge)
      }
      bridge._transitionEnd = function () {
        window.L.Util.requestAnimFrame(() => {
          const live = bridge._map
          const gl = bridge._glMap
          if (!live || !gl?._actualCanvas) return
          const zoom = live.getZoom()
          const center = live.getCenter()
          const offset = live.latLngToContainerPoint(live.getBounds().getNorthWest())
          bridge._resizeContainer()
          window.L.DomUtil.setTransform(gl._actualCanvas, offset as Parameters<typeof window.L.DomUtil.setTransform>[1], 1)
          gl.once('moveend', () => {
            if (bridge._map) bridge._zoomEnd()
          })
          gl.jumpTo({ center, zoom: zoom - 1 })
        })
      }
      created.addTo(map)
      layer = created
      const gl = (created as { getMaplibreMap?: () => { resize: () => void; loaded?: () => boolean; once: (event: string, fn: () => void) => void } }).getMaplibreMap?.()
      const nudge = () => {
        try {
          map.invalidateSize()
          gl?.resize()
        } catch {
          // The map can already be gone when a tile load finishes.
        }
      }
      const markReady = () => {
        if (cancelled) return
        setReady(true)
        readyRef.current?.()
      }
      gl?.once('load', () => { nudge(); markReady() })
      gl?.once('idle', () => { nudge(); markReady() })
      if (gl?.loaded?.()) markReady()
      nudge()
      } catch {
        // A basemap failure leaves the list up.
      }
    })()

    const observer = new ResizeObserver(() => {
      try {
        map.invalidateSize()
        const gl = (layer as { getMaplibreMap?: () => { resize: () => void } } | null)?.getMaplibreMap?.()
        gl?.resize()
      } catch {
        // The map can already be gone when the sheet resizes.
      }
    })
    observer.observe(map.getContainer())
    const onViewport = () => {
      try {
        map.invalidateSize()
        const gl = (layer as { getMaplibreMap?: () => { resize: () => void } } | null)?.getMaplibreMap?.()
        gl?.resize()
      } catch {
        // Folding or rotating can land after the map is gone.
      }
    }
    window.addEventListener('resize', onViewport)
    window.addEventListener('orientationchange', onViewport)

    const scheme = window.matchMedia('(prefers-color-scheme: dark)')
    const onScheme = () => {
      try {
        const gl = (layer as { getMaplibreMap?: () => { setStyle?: (style: string) => void } } | null)?.getMaplibreMap?.()
        gl?.setStyle?.(basemapStyle())
      } catch {
        // The map can already be gone when the scheme changes.
      }
    }
    scheme.addEventListener('change', onScheme)

    return () => {
      cancelled = true
      scheme.removeEventListener('change', onScheme)
      window.removeEventListener('resize', onViewport)
      window.removeEventListener('orientationchange', onViewport)
      observer.disconnect()
      if (!layer) return
      try {
        map.removeLayer(layer)
      } catch {
        // The map can already be gone when the route changes.
      }
    }
  }, [map])

  if (ready) return null
  return <p className="map-loading" role="status">Loading the map</p>
}

const COLORS: Record<VisitStatus | 'none', string> = {
  togo: '#FF5330',
  been: '#38BA46',
  none: '#141F4D',
}

function pinColor(status: VisitStatus | 'none') {
  if (status === 'none' && window.matchMedia('(prefers-color-scheme: dark)').matches) return '#F4EFE8'
  return COLORS[status]
}

function pinIcon(color: string, hot = false) {
  return divIcon({
    className: `gusto-pin-wrap${hot ? ' is-hot' : ''}`,
    html: `<span class="gusto-pin${hot ? ' is-hot' : ''}" style="color:${color}"><svg viewBox="0 0 32 42" aria-hidden="true"><path fill="currentColor" d="M16 1.6C8.6 1.6 2.6 7.5 2.6 14.8 2.6 24.4 16 40.4 16 40.4S29.4 24.4 29.4 14.8C29.4 7.5 23.4 1.6 16 1.6z"/><circle cx="16" cy="14.8" r="5" fill="#eee3d6"/></svg></span>`,
    iconSize: [44, 44],
    iconAnchor: [22, 42],
  })
}

function popupHtml(place: MapPlace, addable = false): string {
  const apple = prefersAppleMaps()
  const placeUrl = applePlaceUrl(place.id)
  const links = apple
    ? `${placeUrl ? `<a href="${escapeHtml(placeUrl)}">Open in Apple Maps</a><br/>` : ''}<a href="${escapeHtml(appleDirectionsUrl(place))}">Directions</a>`
    : `<a href="${escapeHtml(googleMapsUrl(place))}">Open in Google Maps</a><br/><a href="${escapeHtml(googleDirectionsUrl(place))}">Directions</a>`
  const href = `#/place/${place.id}`
  const add = addable ? `<button type="button" class="pop-add" data-add-guide="${escapeHtml(place.id)}">+ Add to a guide</button>` : ''
  // The add button sits right under the name so it stays reachable on a short phone map.
  return `<strong>${escapeHtml(place.name)}</strong><br/><span>${escapeHtml(place.neighborhood)}</span>${add}<br/><a href="${href}">Open ${escapeHtml(place.name)}</a><br/>${links}`
}

function phoneMap(): boolean {
  return window.matchMedia('(max-width: 767px)').matches
}

function popupPadding(): { top: number; right: number; bottom: number; left: number } {
  if (!phoneMap()) return { top: 24, right: 24, bottom: 40, left: 24 }
  const map = document.querySelector('.explore-map')
  const sheet = document.querySelector('.explore-list')
  const mapBox = map instanceof HTMLElement ? map.getBoundingClientRect() : null
  const sheetBox = sheet instanceof HTMLElement ? sheet.getBoundingClientRect() : null
  const obscured = mapBox && sheetBox ? Math.max(0, mapBox.bottom - sheetBox.top) : 200
  // Keep the white card above the peek sheet, with a little room for the popup tip.
  return { top: 16, right: 20, bottom: Math.round(obscured + 16), left: 20 }
}

function popupOptions() {
  const pad = popupPadding()
  return {
    autoPan: true,
    autoPanPaddingTopLeft: [pad.left, pad.top] as [number, number],
    autoPanPaddingBottomRight: [pad.right, pad.bottom] as [number, number],
  }
}

function panPopupIntoView(map: ReturnType<typeof useMap>, popup: { getElement: () => HTMLElement | undefined; options?: { autoPanPaddingTopLeft?: unknown; autoPanPaddingBottomRight?: unknown } }) {
  const el = popup.getElement()
  if (!el) return
  const pad = popupPadding()
  if (popup.options) {
    popup.options.autoPanPaddingTopLeft = [pad.left, pad.top]
    popup.options.autoPanPaddingBottomRight = [pad.right, pad.bottom]
  }
  const mapBox = map.getContainer().getBoundingClientRect()
  const popBox = el.getBoundingClientRect()
  const topLimit = mapBox.top + pad.top
  const bottomLimit = mapBox.bottom - pad.bottom
  let dx = 0
  let dy = 0
  if (popBox.left < mapBox.left + pad.left) dx = popBox.left - (mapBox.left + pad.left)
  else if (popBox.right > mapBox.right - pad.right) dx = popBox.right - (mapBox.right - pad.right)
  // If the card cannot fit above the sheet, keep the name and add button on screen
  // instead of alternating top and bottom corrections.
  if (popBox.height > bottomLimit - topLimit) dy = popBox.top - topLimit
  else if (popBox.top < topLimit) dy = popBox.top - topLimit
  else if (popBox.bottom > bottomLimit) dy = popBox.bottom - bottomLimit
  if (!dx && !dy) return
  try {
    map.panBy([dx, dy], { animate: false })
  } catch {
    // The map can unmount while the popup is opening.
  }
}

function FitPins({
  places,
  statuses,
  activeId,
  onHover,
  onSelect,
  camera,
  hold,
  city,
  onAddToGuide,
}: {
  places: MapPlace[]
  statuses: Record<string, VisitStatus>
  activeId?: string | null
  onHover?: (id: string | null) => void
  onSelect?: (id: string) => void
  camera?: MapCamera | null
  hold?: boolean
  city?: string
  onAddToGuide?: (id: string) => void
}) {
  const map = useMap()
  const addRef = useRef(onAddToGuide)
  addRef.current = onAddToGuide
  const addable = Boolean(onAddToGuide)
  // Leaflet stops clicks inside a popup from bubbling, so wire the popup's own button when it opens.
  useEffect(() => {
    const onOpen = (event: { popup: { getElement: () => HTMLElement | undefined } }) => {
      const button = event.popup.getElement()?.querySelector<HTMLButtonElement>('[data-add-guide]')
      if (!button || button.dataset.wired) return
      button.dataset.wired = '1'
      button.addEventListener('click', (click) => {
        click.preventDefault()
        click.stopPropagation()
        const id = button.dataset.addGuide
        if (id) addRef.current?.(id)
      })
    }
    const onOpenPad = (event: { popup: { getElement: () => HTMLElement | undefined; options?: { autoPanPaddingTopLeft?: unknown; autoPanPaddingBottomRight?: unknown } } }) => {
      window.requestAnimationFrame(() => {
        panPopupIntoView(map, event.popup)
        window.requestAnimationFrame(() => panPopupIntoView(map, event.popup))
      })
    }
    map.on('popupopen', onOpen as never)
    map.on('popupopen', onOpenPad as never)
    return () => {
      map.off('popupopen', onOpen as never)
      map.off('popupopen', onOpenPad as never)
    }
  }, [map])
  const seenIds = useRef('')
  const markers = useRef(new Map<string, ReturnType<typeof marker>>())
  const groupRef = useRef<MarkerClusterGroup | null>(null)
  const hoverRef = useRef(onHover)
  const selectRef = useRef(onSelect)
  const focusRef = useRef<string | null>(null)
  hoverRef.current = onHover
  selectRef.current = onSelect
  const cameraRef = useRef(camera ?? null)
  const cameraApplied = useRef(false)
  // Keep the latest camera until the first real fit. A catalog that is still
  // loading must not freeze an unvalidated saved view in this ref.
  if (!cameraApplied.current) cameraRef.current = camera ?? null
  const holdRef = useRef(Boolean(hold))
  holdRef.current = Boolean(hold)
  const idKey = places.map((place) => place.id).join('|')
  const colorKey = places.map((place) => statuses[place.id] ?? 'none').join('|')

  useEffect(() => {
    const group: MarkerClusterGroup = window.L.markerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 80,
      spiderfyOnMaxZoom: true,
      iconCreateFunction: (cluster) => {
        const count = cluster.getChildCount()
        return divIcon({
          className: 'gusto-cluster',
          html: `<span class="${count >= 100 ? 'is-wide' : ''}">${count}</span>`,
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        })
      },
    })
    markers.current = new Map()
    groupRef.current = group
    map.addLayer(group)
    let cancelled = false
    const finite = places.filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng))
    let cursor = 0
    let pump = 0
    const addBatch = () => {
      if (cancelled) return
      const end = Math.min(cursor + 50, finite.length)
      for (; cursor < end; cursor += 1) {
        const place = finite[cursor]
        const status = statuses[place.id] ?? 'none'
        const pin = marker([place.lat, place.lng], {
          icon: pinIcon(pinColor(status), place.id === activeId),
          title: place.name,
          keyboard: true,
          alt: place.name,
        })
        pin.bindPopup(popupHtml(place, addable), popupOptions())
        pin.on('mouseover', () => hoverRef.current?.(place.id))
        pin.on('mouseout', () => hoverRef.current?.(null))
        pin.on('focus', () => hoverRef.current?.(place.id))
        pin.on('click', () => {
          focusRef.current = place.id
          hoverRef.current?.(place.id)
          selectRef.current?.(place.id)
        })
        markers.current.set(place.id, pin)
        group.addLayer(pin)
      }
      if (cursor < finite.length) pump = window.requestAnimationFrame(addBatch)
    }
    pump = window.requestAnimationFrame(addBatch)
    const fit = () => {
      if (cancelled) return
      try {
        map.invalidateSize()
        const size = map.getSize()
        if (size.y < 200 || size.x < 200) return
        const key = `${idKey}:${size.x}x${size.y}`
        if (seenIds.current === key) return
        if (holdRef.current) {
          // Near me owns this fit. Drop the saved camera so a later filter or
          // resize cannot jump the map back after the reader has moved on.
          cameraApplied.current = true
          cameraRef.current = null
          seenIds.current = key
          return
        }
        const saved = cameraRef.current
        if (saved) {
          cameraRef.current = null
          cameraApplied.current = true
          seenIds.current = key
          map.setView([saved.lat, saved.lng], saved.zoom, { animate: false })
          return
        }
        // An empty catalog can fit the fallback city box before pins arrive.
        // Leave the camera unlocked so the validated view can still apply.
        if (!places.some((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng))) {
          seenIds.current = key
          const center = CITY_CENTER[city ?? ''] ?? CITY_CENTER.seattle
          map.setView(center, 12, { animate: false })
          return
        }
        cameraApplied.current = true
        seenIds.current = key
        const finite = places.filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng))
        if (finite.length === 1) {
          map.setView([finite[0].lat, finite[0].lng], 15)
        } else if (finite.length > 1) {
          map.fitBounds(latLngBounds(finite.map((place) => [place.lat, place.lng])), {
            padding: [36, 36],
            maxZoom: 14,
            animate: false,
          })
        } else {
          map.fitBounds(fallbackBounds(places), { padding: [28, 28], maxZoom: 12, animate: false })
        }
      } catch {
        // Leaflet throws from getZoom when the map is removed mid-fit.
      }
    }
    map.on('resize', fit)
    const frame = window.requestAnimationFrame(fit)
    const timer = window.setTimeout(fit, 400)

    return () => {
      cancelled = true
      window.cancelAnimationFrame(frame)
      window.cancelAnimationFrame(pump)
      window.clearTimeout(timer)
      markers.current.clear()
      groupRef.current = null
      try {
        map.off('resize', fit)
        map.removeLayer(group)
      } catch {
        // The map can already be gone when the route changes.
      }
    }
    // Refit when the place set changes. Color changes rebuild pins without a new dependency split
    // because both keys are listed; fitBounds on a color change stays at street-or-city zoom.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, idKey, colorKey])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const repaint = () => {
      for (const [id, pin] of markers.current) {
        pin.setIcon(pinIcon(pinColor(statuses[id] ?? 'none'), id === activeId))
      }
    }
    media.addEventListener('change', repaint)
    return () => media.removeEventListener('change', repaint)
  }, [activeId, statuses])

  useEffect(() => {
    for (const [id, pin] of markers.current) {
      const status = statuses[id] ?? 'none'
      const hot = id === activeId
      pin.setIcon(pinIcon(pinColor(status), hot))
      pin.setZIndexOffset(hot ? 1000 : 0)
    }
    const pin = activeId ? markers.current.get(activeId) : undefined
    const parent = pin && groupRef.current ? groupRef.current.getVisibleParent(pin) : null
    const element = parent?.getElement?.() ?? pin?.getElement?.() ?? null
    element?.classList.add('is-hot')
    if (!pin) return () => element?.classList.remove('is-hot')
    const latlng = pin.getLatLng()
    const focused = focusRef.current === activeId
    if (focused) focusRef.current = null
    try {
      const inView = map.getBounds().pad(-0.08).contains(latlng)
      if (!focused && inView) return () => element?.classList.remove('is-hot')
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const zoom = focused ? Math.max(map.getZoom(), 15) : map.getZoom()
      if (reduce) map.setView(latlng, zoom, { animate: false })
      else map.flyTo(latlng, zoom, { duration: focused ? 0.75 : 0.45 })
      if (focused) {
        map.once('moveend', () => {
          try {
            pin.openPopup()
            const popup = pin.getPopup()
            if (popup) panPopupIntoView(map, popup)
          } catch {
            // The pin can already be gone when the camera settles.
          }
        })
      }
    } catch {
      // The map can unmount while a pin is still active.
    }
    return () => element?.classList.remove('is-hot')
  }, [activeId, map, statuses])

  return null
}

function FocusSpot({ spot }: { spot?: MapCamera | null }) {
  const map = useMap()
  const seen = useRef('')

  useEffect(() => {
    if (!spot) return
    const key = `${spot.lat.toFixed(4)},${spot.lng.toFixed(4)}`
    if (seen.current === key) return
    seen.current = key
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    try {
      if (reduce) map.setView([spot.lat, spot.lng], 14, { animate: false })
      else map.flyTo([spot.lat, spot.lng], 14, { duration: 0.7 })
    } catch {
      // The map can unmount while the camera is moving.
    }
  }, [spot, map])

  return null
}

function WatchBounds({ onMoveEnd, onCamera }: { onMoveEnd?: (box: MapBounds) => void; onCamera?: (camera: MapCamera) => void }) {
  const map = useMap()
  const callback = useRef(onMoveEnd)
  const cameraCallback = useRef(onCamera)

  useEffect(() => {
    callback.current = onMoveEnd
    cameraCallback.current = onCamera
  })

  useEffect(() => {
    const report = () => {
      try {
        const bounds = map.getBounds()
        callback.current?.({
          south: bounds.getSouth(),
          north: bounds.getNorth(),
          west: bounds.getWest(),
          east: bounds.getEast(),
        })
        const center = map.getCenter()
        cameraCallback.current?.({ lat: center.lat, lng: center.lng, zoom: map.getZoom() })
      } catch {
        // The map can already be gone when the route changes.
      }
    }
    map.on('moveend', report)
    return () => {
      try {
        map.off('moveend', report)
      } catch {
        // The map can already be gone when the route changes.
      }
    }
  }, [map])

  return null
}

export function GuideMap({
  places,
  statuses,
  onMoveEnd,
  onCamera,
  activeId,
  onHover,
  onSelect,
  camera,
  focus,
  pending = false,
  city,
  onAddToGuide,
}: {
  places: MapPlace[]
  statuses: Record<string, VisitStatus>
  onAddToGuide?: (id: string) => void
  onMoveEnd?: (box: MapBounds) => void
  onCamera?: (camera: MapCamera) => void
  activeId?: string | null
  onHover?: (id: string | null) => void
  onSelect?: (id: string) => void
  camera?: MapCamera | null
  focus?: MapCamera | null
  pending?: boolean
  city?: string
}) {
  const [based, setBased] = useState(false)
  if (!pending && !places.length) {
    return (
      <div className="map-frame grid h-full min-h-0 place-items-center p-6 text-center">
        <p className="font-serif text-2xl italic">No pins in this view.</p>
      </div>
    )
  }

  const first = places[0]
  const center = first ? [first.lat, first.lng] as [number, number] : CITY_CENTER[city ?? 'seattle'] ?? CITY_CENTER.seattle
  return (
    <div className={`map-frame h-full min-h-0${based ? ' is-based' : ' is-booting'}`}>
      <p className="sr-only">
        Map of {places.length === 1 ? '1 place' : `${places.length} places`}. Pins cluster when zoomed out. Coral means to go, green means been, navy means
        unmarked.
      </p>
      <MapContainer
        center={center}
        zoom={12}
        zoomSnap={0}
        minZoom={1}
        maxZoom={18}
        zoomControl={false}
        scrollWheelZoom
        className="h-full w-full"
      >
        <ZoomButtons />
        <Basemap onReady={() => setBased(true)} />
        <FitPins places={places} statuses={statuses} activeId={activeId} onHover={onHover} onSelect={onSelect} camera={camera} hold={Boolean(focus)} city={city} onAddToGuide={onAddToGuide} />
        <FocusSpot spot={focus} />
        <WatchBounds onMoveEnd={onMoveEnd} onCamera={onCamera} />
      </MapContainer>
      <div className="map-legend">
        <span>
          <i style={{ background: COLORS.togo }} aria-hidden="true" /> To go
        </span>
        <span>
          <i style={{ background: COLORS.been }} aria-hidden="true" /> Been
        </span>
        <span>
          <i style={{ background: COLORS.none }} aria-hidden="true" /> Unmarked
        </span>
      </div>
    </div>
  )
}

function numberIcon(n: number, hot: boolean) {
  return divIcon({
    className: 'night-pin-wrap',
    html: `<span class="night-pin${hot ? ' is-hot' : ''}">${n}</span>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  })
}

function stopPopup(place: MapPlace, index: number): string {
  const href = `#${cityPath(`/place/${place.id}`)}`
  return `<strong>${index}. ${escapeHtml(place.name)}</strong><br/><span>${escapeHtml(place.neighborhood)}</span><br/><a href="${href}">Open ${escapeHtml(place.name)}</a>`
}

function NumberedPins({
  places,
  activeId,
  onSelect,
}: {
  places: MapPlace[]
  activeId?: string | null
  onSelect?: (id: string) => void
}) {
  const map = useMap()
  const markers = useRef(new Map<string, ReturnType<typeof marker>>())
  const selectRef = useRef(onSelect)
  const skipFly = useRef(true)
  selectRef.current = onSelect
  const idKey = places.map((place) => place.id).join('|')

  useEffect(() => {
    const finite = places.filter((place) => Number.isFinite(place.lat) && Number.isFinite(place.lng))
    const pins = finite.map((place, index) => {
      const pin = marker([place.lat, place.lng], {
        icon: numberIcon(index + 1, place.id === activeId),
        title: `${index + 1}. ${place.name}`,
        keyboard: true,
        alt: `${index + 1}. ${place.name}`,
        zIndexOffset: place.id === activeId ? 1000 : index,
      })
      pin.bindPopup(stopPopup(place, index + 1))
      pin.on('click', () => selectRef.current?.(place.id))
      pin.addTo(map)
      return pin
    })
    markers.current = new Map(finite.map((place, index) => [place.id, pins[index]]))
    const line = finite.length > 1
      ? polyline(finite.map((place) => [place.lat, place.lng]), { color: '#ff5330', weight: 3, opacity: 0.9 }).addTo(map)
      : null
    const fit = () => {
      try {
        map.invalidateSize()
        if (finite.length === 1) map.setView([finite[0].lat, finite[0].lng], 15, { animate: false })
        else if (finite.length > 1) {
          map.fitBounds(latLngBounds(finite.map((place) => [place.lat, place.lng])), { padding: [42, 42], maxZoom: 16, animate: false })
        }
      } catch {
        // Leaflet throws when the map is removed mid-fit.
      }
    }
    const frame = window.requestAnimationFrame(fit)
    const timer = window.setTimeout(fit, 350)
    return () => {
      window.cancelAnimationFrame(frame)
      window.clearTimeout(timer)
      markers.current.clear()
      for (const pin of pins) pin.remove()
      line?.remove()
    }
    // The active pin is restyled below so a hover does not refit the map.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, idKey])

  useEffect(() => {
    for (const [id, pin] of markers.current) {
      const index = places.findIndex((place) => place.id === id)
      pin.setIcon(numberIcon(index + 1, id === activeId))
      pin.setZIndexOffset(id === activeId ? 1200 : index)
    }
    if (skipFly.current) {
      skipFly.current = false
      return
    }
    const pin = activeId ? markers.current.get(activeId) : undefined
    if (!pin) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    try {
      const zoom = Math.max(map.getZoom(), 15)
      if (reduce) map.setView(pin.getLatLng(), zoom, { animate: false })
      else map.flyTo(pin.getLatLng(), zoom, { duration: 0.45 })
    } catch {
      // The map can unmount while a pin is still active.
    }
  }, [activeId, map, places])

  return null
}

/** Numbered stops for a night plan. The explore map's status pins and clusters stay as they are. */
export function ItineraryMap({
  places,
  activeId,
  onSelect,
}: {
  places: MapPlace[]
  activeId?: string | null
  onSelect?: (id: string) => void
}) {
  if (!places.length) return null
  const first = places[0]
  const list = places.map((place, index) => `${index + 1}. ${place.name}`).join(', ')
  return (
    <div className="map-frame h-full min-h-0">
      <p className="sr-only">Map of the stops in order: {list}.</p>
      <MapContainer
        center={[first.lat, first.lng]}
        zoom={14}
        zoomSnap={0}
        minZoom={1}
        maxZoom={18}
        zoomControl={false}
        scrollWheelZoom
        className="h-full w-full"
      >
        <ZoomButtons />
        <Basemap />
        <NumberedPins places={places} activeId={activeId} onSelect={onSelect} />
      </MapContainer>
    </div>
  )
}
