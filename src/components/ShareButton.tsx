import { useState } from 'react'
import { shareLink } from '../lib/share.ts'

export function ShareButton({ title, url, className = 'btn text-sm' }: { title: string; url: string; className?: string }) {
  const [label, setLabel] = useState('Share')

  async function share() {
    const result = await shareLink(title, url)
    if (result === 'shared' || result === 'aborted') return
    setLabel(result === 'copied' ? 'Copied' : 'Copy the link')
    window.setTimeout(() => setLabel('Share'), 1600)
  }

  return (
    <button type="button" className={className} onClick={() => void share()}>
      {label}
    </button>
  )
}
