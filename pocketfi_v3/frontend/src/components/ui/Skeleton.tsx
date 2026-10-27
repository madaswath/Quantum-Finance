import React from 'react'

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string
  variant?: 'text' | 'rectangular' | 'circular' | 'card' | 'metric' | 'chart'
  width?: string | number
  height?: string | number
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  variant = 'rectangular',
  width,
  height,
  style,
  ...props
}) => {
  const baseStyle = {
    width: width ? (typeof width === 'number' ? `${width}px` : width) : undefined,
    height: height ? (typeof height === 'number' ? `${height}px` : height) : undefined,
    ...style,
  }

  if (variant === 'circular') {
    return (
      <div
        className={`animate-pulse rounded-full bg-surface-muted ${className}`}
        style={baseStyle}
        {...props}
      />
    )
  }

  if (variant === 'text') {
    return (
      <div
        className={`animate-pulse rounded h-4 bg-surface-muted ${className}`}
        style={baseStyle}
        {...props}
      />
    )
  }

  if (variant === 'metric') {
    return (
      <div
        className={`animate-pulse rounded-2xl p-5 border border-border bg-surface flex flex-col justify-between h-[120px] ${className}`}
        style={baseStyle}
        {...props}
      >
        <div className="flex items-center justify-between">
          <div className="h-3.5 w-24 bg-surface-muted rounded" />
          <div className="h-6 w-6 bg-surface-muted rounded-full" />
        </div>
        <div>
          <div className="h-7 w-32 bg-surface-muted rounded mb-2" />
          <div className="h-3 w-20 bg-surface-muted rounded" />
        </div>
      </div>
    )
  }

  if (variant === 'card') {
    return (
      <div
        className={`animate-pulse rounded-2xl p-6 border border-border bg-surface ${className}`}
        style={baseStyle}
        {...props}
      >
        <div className="h-5 w-1/3 bg-surface-muted rounded mb-4" />
        <div className="h-3.5 w-2/3 bg-surface-muted rounded mb-3" />
        <div className="h-3.5 w-1/2 bg-surface-muted rounded" />
      </div>
    )
  }

  if (variant === 'chart') {
    return (
      <div
        className={`animate-pulse rounded-2xl p-6 border border-border bg-surface flex flex-col justify-between h-[300px] ${className}`}
        style={baseStyle}
        {...props}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="h-5 w-32 bg-surface-muted rounded" />
          <div className="h-4 w-20 bg-surface-muted rounded" />
        </div>
        <div className="flex items-end gap-3 h-48 w-full pt-4">
          {[40, 65, 30, 85, 55, 95, 70].map((h, i) => (
            <div
              key={i}
              className="flex-1 bg-surface-muted rounded-t"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div
      className={`animate-pulse rounded-xl bg-surface-muted ${className}`}
      style={baseStyle}
      {...props}
    />
  )
}
