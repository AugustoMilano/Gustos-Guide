import { useState } from 'react'

/** Share a generated night plan. Native sheet when the browser has one; otherwise copy the link. */
export function NightShareButton({ title, url }: { title: string; url: string }) {
  const [status, setStatus] = useState('')

  async function share() {
    setStatus('')
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, url })
        return
      } catch (reason) {
        if (reason instanceof DOMException && reason.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setStatus('Link copied')
    } catch {
      setStatus('Copy the link')
    }
    window.setTimeout(() => setStatus(''), 2400)
  }

  return (
    <div className="night-share">
      <button type="button" className="btn text-sm" data-night-share onClick={() => void share()}>
        Share
      </button>
      {status ? <p className="night-share-status text-sm" role="status">{status}</p> : null}
    </div>
  )
}
