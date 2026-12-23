import { useState } from 'react'
import { shareLink } from '../lib/share.ts'

/** Share a generated night plan. Native sheet when the browser has one; otherwise copy the link. */
export function NightShareButton({ title, url }: { title: string; url: string }) {
  const [status, setStatus] = useState('')

  async function share() {
    setStatus('')
    const result = await shareLink(title, url)
    if (result === 'shared' || result === 'aborted') return
    setStatus(result === 'copied' ? 'Link copied' : 'Copy the link')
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
