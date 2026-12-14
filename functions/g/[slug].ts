import { sharePage, type AssetsEnv } from '../_lib/share.ts'

export function onRequest(context: { request: Request; env: AssetsEnv; params: Record<string, string | string[]> }): Promise<Response> {
  return sharePage(context.request, context.env, 'guide', String(context.params.slug))
}
