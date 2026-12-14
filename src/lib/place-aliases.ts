/**
 * Old place ids that now point at another listing, so saved links and share links keep working.
 * sabine -> bar-sabine: the same Ballard spot (5307 Ballard Ave NW, one website) was listed twice; merged Dec 14, 2026.
 */
export const PLACE_ALIASES: Readonly<Record<string, string>> = { sabine: 'bar-sabine' }

export function placeAlias(id: string): string | null {
  return Object.hasOwn(PLACE_ALIASES, id) ? PLACE_ALIASES[id] : null
}
