let guideTask: Promise<void> | null = null
let placeTask: Promise<void> | null = null

/** Starts the guide screen download so a tap can morph without waiting on the network. */
export function prefetchGuidePage() {
  guideTask ??= import('../pages/GuidePage.tsx').then(() => undefined)
  return guideTask
}

/** Starts the place screen download so a tap can morph without waiting on the network. */
export function prefetchPlacePage() {
  placeTask ??= import('../pages/PlacePage.tsx').then(() => undefined)
  return placeTask
}
