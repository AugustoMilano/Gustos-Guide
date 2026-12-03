import { Link } from 'react-router-dom'
import { cityPath } from '../lib/city.ts'
import { saveOpenNow } from '../lib/hours.ts'

export function ClockGlyph({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="8.25" fill="none" stroke="currentColor" strokeWidth="2.1" />
      <path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * City-home quick action beside Near me: the city map with Open now already on. Hours come from
 * each place's published periods, read on that city's own clock. Near me and price filters stack.
 */
export function OpenNowCta() {
  return (
    <Link
      to={cityPath('/explore?open=1')}
      className="near-cta-btn open-cta-btn"
      onClick={() => saveOpenNow(true)}
    >
      <span className="near-cta-icon" aria-hidden="true">
        <ClockGlyph />
      </span>
      <span className="near-cta-copy">
        <strong>Open now</strong>
        <small>What&rsquo;s open, on the map</small>
      </span>
      <svg className="near-cta-arrow" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
        <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  )
}
