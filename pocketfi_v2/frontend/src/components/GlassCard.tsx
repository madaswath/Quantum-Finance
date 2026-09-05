import React from 'react'

interface GlassCardProps {
  children: React.ReactNode
  className?: string
  elevated?: boolean
  onClick?: () => void
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = '',
  elevated = false,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`rounded-3xl p-6 transition-all duration-300 ${
        elevated ? 'glass-card-elevated' : 'glass-card'
      } ${className}`}
    >
      {children}
    </div>
  )
}
