import { useState } from 'react'
import { PlaceArt } from './PlaceArt.tsx'
import { displayPhotos, type DisplayPhoto, type LivePhoto } from '../lib/gallery.ts'
import { responsivePhoto } from '../lib/responsivePhoto.ts'
import type { SlimPlace } from '../types.ts'

function HeroPhoto({ url, sizes, className, first, onError }: { url: string; sizes: string; className: string; first?: boolean; onError: () => void }) {
  const picture = responsivePhoto(url, sizes)
  return (
    <picture>
      {picture.avifSrcSet ? <source type="image/avif" srcSet={picture.avifSrcSet} sizes={picture.sizes} /> : null}
      {picture.webpSrcSet ? <source type="image/webp" srcSet={picture.webpSrcSet} sizes={picture.sizes} /> : null}
      <img src={picture.src} srcSet={picture.srcSet} sizes={picture.sizes} alt="" className={className} loading={first ? 'eager' : 'lazy'} decoding="async" fetchPriority={first ? 'high' : undefined} onError={onError} />
    </picture>
  )
}

export function GuideHero({
  title,
  places,
  uploads,
  area = 'Seattle',
}: {
  title: string
  places: SlimPlace[]
  uploads: LivePhoto[]
  area?: string
}) {
  const [failed, setFailed] = useState<string[]>([])
  function markFailed(url: string | undefined) {
    if (!url) return
    setFailed((current) => (current.includes(url) ? current : [...current, url]))
  }
  const photos: DisplayPhoto[] = []
  for (const place of places) {
    const shot = displayPhotos(place, uploads).find((photo) => photo.url && !photo.illustration && !failed.includes(photo.url))
    if (shot) photos.push(shot)
    if (photos.length === 3) break
  }
  return (
    <div className="guide-hero relative mt-4 overflow-hidden bg-navy text-on-hero">
      {photos.length >= 2 ? (
        <div className="grid h-64 grid-cols-3 sm:h-80">
          <HeroPhoto url={photos[0].url ?? ''} sizes="(min-width: 640px) 520px, 66vw" className="col-span-2 h-full w-full object-cover" first onError={() => markFailed(photos[0].url)} />
          <div className="grid grid-rows-2">
            <HeroPhoto url={photos[1].url ?? ''} sizes="(min-width: 640px) 260px, 34vw" className="h-full w-full object-cover" onError={() => markFailed(photos[1].url)} />
            {photos[2] ? <HeroPhoto url={photos[2].url ?? ''} sizes="(min-width: 640px) 260px, 34vw" className="h-full w-full object-cover" onError={() => markFailed(photos[2].url)} /> : <div className="bg-coral" />}
          </div>
        </div>
      ) : (
        <div className="h-64 sm:h-80 [&_.place-art]:h-full">
          <PlaceArt id={places[0]?.id ?? 'guide'} cuisine={places[0]?.cuisine[0] ?? ''} neighborhood={places[0]?.neighborhood ?? ''} />
        </div>
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-navy via-navy/40 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
        <p className="area-kicker text-white">{area}</p>
        <h1 className="mt-1 max-w-4xl font-serif text-4xl italic leading-none text-white sm:text-6xl">{title}</h1>
      </div>
    </div>
  )
}
