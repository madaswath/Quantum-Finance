import React from 'react'
import type { NavigateFn } from '../routing/navigation'

type PublicLinkProps = React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string
  navigate?: NavigateFn
}

/** Client-side navigation for the public marketing site (no full reload). */
export const PublicLink: React.FC<PublicLinkProps> = ({ href, navigate, onClick, children, ...rest }) => (
  <a
    href={href}
    onClick={(event) => {
      if (event.defaultPrevented) return
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      if (href.startsWith('http')) return
      event.preventDefault()
      navigate?.(href)
      onClick?.(event)
    }}
    {...rest}
  >
    {children}
  </a>
)
