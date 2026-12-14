/**
 * "New this week": places that went on the guide recently, read from each place's `addedOn` day
 * (YYYY-MM-DD, Pacific). A place with no `addedOn` is never listed; no date is guessed.
 */

export const NEW_DAYS = 7
/** How many places "Recently added" shows when nothing is that new. */
export const RECENT_COUNT = 12

export type Dated = {
  id: string
  name: string
  addedOn?: string
  closed?: boolean
  publicRating?: { value: number; count: number; source: string }
}

export type NewList<T extends Dated> = {
  /** week: added inside the window. recent: the window was empty, so the latest additions. */
  mode: 'week' | 'recent'
  places: T[]
  /** First day of the window (YYYY-MM-DD). */
  since: string
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function isDay(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

/** The plain date `days` before `day`, with no time zone involved. */
export function daysBefore(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

/** "Dec 14". Adds the year when it is not the current one. */
export function dayLabel(day: string, today: string): string {
  const [year, month, date] = day.split('-').map(Number)
  const label = `${MONTHS[(month ?? 1) - 1]} ${date}`
  return String(year) === today.slice(0, 4) ? label : `${label}, ${year}`
}

export function addedLabel(day: string, today: string): string {
  if (day === today) return 'Added today'
  if (day === daysBefore(today, 1)) return 'Added yesterday'
  return `Added ${dayLabel(day, today)}`
}

function byNewest<T extends Dated>(score: (id: string) => number | null) {
  return (a: T, b: T) => {
    if (a.addedOn !== b.addedOn) return (b.addedOn ?? '').localeCompare(a.addedOn ?? '')
    // Same day: scored places first, then the public Yelp rating, then the name. Never random.
    const sa = score(a.id)
    const sb = score(b.id)
    if ((sa ?? -1) !== (sb ?? -1)) return (sb ?? -1) - (sa ?? -1)
    const ra = a.publicRating?.value ?? 0
    const rb = b.publicRating?.value ?? 0
    if (ra !== rb) return rb - ra
    return a.name.localeCompare(b.name)
  }
}

/**
 * Places added in the last `NEW_DAYS` days, newest first. When none were, the latest additions: whole
 * days at a time, newest first, up to `RECENT_COUNT` places. A launch day that is bigger than that is
 * cut to the best `RECENT_COUNT` of it. Closed places and undated places are left out. Never empty
 * unless the city has no dated places at all.
 */
export function newThisWeek<T extends Dated>(
  places: T[],
  today: string,
  score: (id: string) => number | null = () => null,
): NewList<T> {
  const since = daysBefore(today, NEW_DAYS - 1)
  const dated = places
    .filter((place) => place.closed !== true && isDay(place.addedOn) && place.addedOn <= today)
    .sort(byNewest<T>(score))
  const week = dated.filter((place) => (place.addedOn as string) >= since)
  if (week.length || !dated.length) return { mode: 'week', places: week, since }
  const picked: T[] = []
  let index = 0
  while (index < dated.length) {
    const day = dated[index]?.addedOn
    let end = index
    while (end < dated.length && dated[end]?.addedOn === day) end += 1
    const group = dated.slice(index, end)
    if (picked.length + group.length > RECENT_COUNT) {
      if (!picked.length) picked.push(...group.slice(0, RECENT_COUNT))
      break
    }
    picked.push(...group)
    index = end
  }
  return { mode: 'recent', places: picked, since }
}

export function newHeading(mode: 'week' | 'recent'): string {
  return mode === 'week' ? 'New this week' : 'Recently added'
}

export function newNote(mode: 'week' | 'recent', area: string): string {
  return mode === 'week'
    ? `Added to ${area} in the last ${NEW_DAYS} days.`
    : `Nothing is new in the last ${NEW_DAYS} days, so these are the latest additions to ${area}.`
}
