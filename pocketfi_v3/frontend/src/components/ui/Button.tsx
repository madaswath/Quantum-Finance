import React from 'react'
import { cn } from '../../utils/cn'

type Variant = 'primary' | 'secondary' | 'tertiary' | 'destructive'

const VARIANT_CLASS: Record<Variant, string> = {
  primary: 'pf-btn pf-btn-primary',
  secondary: 'pf-btn pf-btn-secondary',
  tertiary: 'pf-btn pf-btn-tertiary',
  destructive: 'pf-btn pf-btn-destructive',
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant
  children: React.ReactNode
}

export const Button: React.FC<ButtonProps> = ({ variant = 'primary', className, children, ...props }) => (
  <button type="button" className={cn(VARIANT_CLASS[variant], className)} {...props}>
    {children}
  </button>
)
