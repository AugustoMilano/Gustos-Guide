import { useState } from 'react'

type State = 'idle' | 'busy' | 'shared' | 'saved' | 'copied' | 'error'

/**
 * Share an image card. Uses the Web Share API with the image file where the browser allows it;
 * otherwise downloads the image and copies the page link, so there is always a way out.
 */
export function ShareCardButton({
  filename,
  title,
  text,
  url,
  build,
  label = 'Share',
  className = 'btn text-sm',
}: {
  filename: string
  title: string
  text: string
  url: string
  build: () => Promise<Blob>
  label?: string
  className?: string
}) {
  const [state, setState] = useState<State>('idle')
  const reset = () => window.setTimeout(() => setState('idle'), 2200)

  async function share() {
    if (state === 'busy') return
    setState('busy')
    try {
      const blob = await build()
      const file = new File([blob], filename, { type: 'image/png' })
      const payload: ShareData = { files: [file], title, text: `${text} ${url}` }
      if (typeof navigator.share === 'function' && typeof navigator.canShare === 'function' && navigator.canShare(payload)) {
        try {
          await navigator.share(payload)
          setState('shared')
          reset()
          return
        } catch (reason) {
          if (reason instanceof DOMException && reason.name === 'AbortError') {
            setState('idle')
            return
          }
        }
      }
      const href = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = href
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(href), 4000)
      let copied = false
      try {
        await navigator.clipboard.writeText(url)
        copied = true
      } catch {
        copied = false
      }
      setState(copied ? 'copied' : 'saved')
      reset()
    } catch {
      setState('error')
      reset()
    }
  }

  const shown =
    state === 'busy' ? 'Making card…'
      : state === 'shared' ? 'Shared'
        : state === 'copied' ? 'Image saved · link copied'
          : state === 'saved' ? 'Image saved'
            : state === 'error' ? 'Try again'
              : label
  return (
    <button type="button" className={className} disabled={state === 'busy'} data-share-card={state} onClick={() => void share()}>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false" className="mr-1.5 inline-block align-[-2px]">
        <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span aria-live="polite">{shown}</span>
    </button>
  )
}
