import React from 'react'
import { cn } from '../../utils/cn'

type SectionProps = {
  title: string
  action?: React.ReactNode
  children: React.ReactNode
  className?: string
  divider?: boolean
  id?: string
}

export const Section: React.FC<SectionProps> = ({ title, action, children, className, divider = true, id }) => (
  <section id={id} className={cn(divider && 'border-t border-border-subtle pt-6', className)}>
    <div className="flex items-center justify-between gap-2 mb-3">
      <h2 className="text-xs font-bold uppercase tracking-wider pf-text-muted">{title}</h2>
      {action}
    </div>
    {children}
  </section>
)
