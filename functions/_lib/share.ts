/**
 * Clean share links: gustosguide.com/p/<place id> and /g/<guide slug>.
 * Link-preview crawlers (iMessage, Slack, X, WhatsApp, Facebook, Discord, Google...) get the
 * prebuilt OG page from /share/**. People get a 302 into the app's hash route.
 * The OG pages are static files written at build time by scripts/write-share-pages.mjs.
 */

export type AssetsEnv = { ASSETS: { fetch: (request: Request | string | URL) => Promise<Response> } }

const CRAWLER = /bot|crawl|spider|slurp|facebookexternalhit|facebot|embedly|whatsapp|telegram|discord|slack|linkedin|pinterest|skypeuripreview|vkshare|mastodon|signal|iframely|preview|quora|redditbot|applebot|googleother|google-inspectiontool|yahoo|bingpreview|headlesschrome|lighthouse/i

import { placeAlias } from '../../src/lib/place-aliases.ts'

const SAFE_ID = /^[a-z0-9][a-z0-9._-]{0,120}$/i

export function isCrawler(userAgent: string | null): boolean {
  return CRAWLER.test(userAgent ?? '')
}

export async function sharePage(request: Request, env: AssetsEnv, kind: 'place' | 'guide', id: string): Promise<Response> {
  const url = new URL(request.url)
  const missing = async () => {
    const page = await env.ASSETS.fetch(new URL('/404.html', url))
    return new Response(page.ok ? page.body : 'Not found', { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60' } })
  }
  if (!SAFE_ID.test(id)) return missing()
  if (kind === 'place') id = placeAlias(id) ?? id
  const asset = await env.ASSETS.fetch(new URL(`/share/${kind}/${id}/`, url))
  if (!asset.ok) return missing()
  const html = await asset.text()
  const vary = { vary: 'user-agent' }
  if (isCrawler(request.headers.get('user-agent'))) {
    const body = html
    return new Response(request.method === 'HEAD' ? null : body, {
      status: 200,
      headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=600', ...vary },
    })
  }
  const refresh = /http-equiv="refresh"[^>]*content="[^"]*url=([^"]+)"/i.exec(html)
  const hash = refresh ? refresh[1].slice(refresh[1].indexOf('#')) : `#/${kind}/${id}`
  const target = new URL(url.origin + '/')
  target.hash = hash.startsWith('#') ? hash.slice(1) : hash
  return new Response(null, { status: 302, headers: { location: target.toString(), 'cache-control': 'no-store', ...vary } })
}
