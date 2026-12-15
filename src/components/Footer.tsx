import { Link, useLocation } from 'react-router-dom'
import { CITY_PHOTOS } from '../content/city-photos.ts'
import { areaTitle, cityPath, isCityPicker, type CityId } from '../lib/city.ts'
import { useCityId } from '../lib/use-city-id.ts'

function footerLine(city: CityId): string {
  if (city === 'la') return 'Los Angeles, from Abbot Kinney to the last stool on Sunset.'
  if (city === 'sf') return 'San Francisco, from the places on this list.'
  if (city === 'eastbay') return 'The East Bay, from Berkeley to Pleasanton.'
  if (city === 'peninsula') return 'The Peninsula and South Bay, from Palo Alto to San Jose.'
  if (city === 'northbay') return 'The North Bay, from Sausalito to Larkspur.'
  if (city === 'vancouver') return 'Vancouver, from the places on this list.'
  if (city === 'portland') return 'Portland, from the places on this list.'
  if (city === 'nyc') return 'New York, from the places on this list.'
  if (city === 'denver') return 'Denver and Boulder, from the places on this list.'
  if (city === 'chicago') return 'Chicago, from the places on this list.'
  if (city === 'nashville') return 'Nashville, from the places on this list.'
  if (city === 'boston') return 'Boston, from the places on this list.'
  if (city === 'pullman') return 'Pullman, WA, with Moscow, ID across the state line.'
  if (city === 'moscow') return 'Moscow, ID, with Pullman, WA across the state line.'
  if (city === 'sandiego') return 'San Diego, La Jolla, Coronado, Chula Vista, and North County, on one list.'
  if (city === 'eastside') return 'Seattle’s Eastside, from Old Bellevue to the lake.'
  return 'Seattle, from the first coffee to the last stool.'
}

export function Footer() {
  const city = useCityId()
  const { pathname } = useLocation()
  const line = isCityPicker(pathname)
    ? 'Seattle, Los Angeles, San Francisco with the East Bay, the Peninsula, and the North Bay, San Diego, Vancouver, Portland, New York, Denver and Boulder, Chicago, Nashville, Boston, or Pullman and Moscow.'
    : footerLine(city)
  return (
    <footer className="site-footer on-navy mt-16 bg-navy text-on-hero">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="font-serif text-6xl italic leading-none sm:text-8xl">Go eat.</p>
          <p className="mt-4 max-w-md text-on-hero">
            {line}
          </p>
        </div>
        <div>
          <p className="text-xs font-bold tracking-[0.14em] uppercase">Around the guide</p>
          <ul className="mt-3 space-y-2">
            <li><Link to={cityPath('/explore')} className="font-serif text-2xl italic">Explore the map</Link></li>
            <li><Link to={cityPath('/guides')} className="font-serif text-2xl italic">All guides</Link></li>
            <li><Link to={cityPath('/new')} className="font-serif text-2xl italic">New this week</Link></li>
            <li><Link to={cityPath('/tonight')} className="font-serif text-2xl italic">Tonight</Link></li>
            <li><Link to={cityPath('/feed')} className="font-serif text-2xl italic">Friend feed</Link></li>
            <li><Link to={cityPath('/rank')} className="font-serif text-2xl italic">Rank a place</Link></li>
            <li><Link to="/cities" className="font-serif text-2xl italic">Choose a city</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-on-hero/20 px-4 py-4 text-sm">
        <div className="mx-auto max-w-6xl">
          <details className="photo-credits">
            <summary>Photo credits</summary>
            <ul>
              {(Object.keys(CITY_PHOTOS) as CityId[]).map((id) => {
                const photo = CITY_PHOTOS[id]
                return (
                  <li key={id}>
                    <a href={photo.sourceUrl}>{areaTitle(id)}</a>
                    {' · '}
                    <a href={photo.sourceUrl}>{photo.author}</a>
                    {' · '}
                    <a href={photo.licenseUrl} rel="license">{photo.license}</a>
                  </li>
                )
              })}
            </ul>
          </details>
        </div>
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2">
          <p>House notes, still being eaten through.</p>
          <p className="footer-legal flex flex-wrap gap-x-2">
            <a href="/terms/">Terms</a>
            <a href="/privacy/">Privacy</a>
          </p>
          <p>
            Maps © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © <a href="https://openfreemap.org">OpenFreeMap</a>
          </p>
        </div>
      </div>
      <p className="made-in">Made in Seattle</p>
    </footer>
  )
}
