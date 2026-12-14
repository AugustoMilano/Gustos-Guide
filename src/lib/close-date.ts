/** A place that is still open today but has a published last day. Dates are plain YYYY-MM-DD, read on Pacific time. */
const zone = 'America/Los_Angeles'
let format: Intl.DateTimeFormat | null = null

export function todayIso(now = new Date()): string {
  format ??= new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' })
  return format.format(now)
}

/** True from the first day named in `closesOn` onward (the day after the last day it serves). */
export function closedByDate(closesOn: string | undefined, now = new Date()): boolean {
  return Boolean(closesOn && /^\d{4}-\d{2}-\d{2}$/.test(closesOn) && todayIso(now) >= closesOn)
}

/** Marks a place closed once its date has passed. Returns the same object. */
export function withCloseDate<T extends { closed?: boolean; closesOn?: string }>(place: T, now = new Date()): T {
  if (!place.closed && closedByDate(place.closesOn, now)) place.closed = true
  return place
}
