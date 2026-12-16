import type { CityId } from '../lib/city.ts'
import photos from './city-photos.json'

export type CityPhoto = {
  src: string
  src720: string
  focal: string
  focalMobile: string
  /** Phone landmark aligned to the hero photo. Omitted for Eastside, Denver, and Moscow. */
  cutout?: string
  alt: string
  author: string
  license: string
  licenseUrl: string
  sourceUrl: string
}

/** One Commons photograph per area. Region ids use the area of the same name. */
export const CITY_PHOTOS: Record<CityId, CityPhoto> = photos
