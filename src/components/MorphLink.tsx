import type { ReactNode } from 'react'
import { useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'

/** Cross-fades the route. The next screen's module starts loading on press, before the transition snapshots it. */
export function MorphLink({
  to,
  className,
  prefetch,
  label,
  children,
}: {
  to: string
  className?: string
  prefetch: () => Promise<unknown>
  label?: string
  children: ReactNode
}) {
  const reduce = useReducedMotion()
  return (
    <Link
      to={to}
      className={className}
      aria-label={label}
      viewTransition={!reduce}
      onPointerDown={() => { void prefetch() }}
      onFocus={() => { void prefetch() }}
    >
      {children}
    </Link>
  )
}
