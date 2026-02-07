'use client'

import { cn } from '@/lib/utils'

interface SkeletonProps {
  className?: string
  variant?: 'text' | 'circular' | 'rectangular' | 'rounded'
  width?: string | number
  height?: string | number
  animation?: 'pulse' | 'shimmer' | 'none'
}

export function Skeleton({
  className,
  variant = 'rectangular',
  width,
  height,
  animation = 'shimmer',
}: SkeletonProps) {
  const variants = {
    text: 'rounded',
    circular: 'rounded-full',
    rectangular: '',
    rounded: 'rounded-lg',
  }

  const animations = {
    pulse: 'animate-pulse',
    shimmer: 'animate-shimmer bg-gradient-to-r from-gray-700 via-gray-600 to-gray-700 bg-[length:200%_100%]',
    none: '',
  }

  return (
    <div
      className={cn(
        'bg-gray-700/50',
        variants[variant],
        animations[animation],
        className
      )}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
      }}
    />
  )
}

// Skeleton Card Component
export function SkeletonCard() {
  return (
    <div className="p-6 rounded-xl bg-gray-800/50 border border-gray-700/50 space-y-4">
      <div className="flex items-center gap-4">
        <Skeleton variant="circular" width={48} height={48} />
        <div className="flex-1 space-y-2">
          <Skeleton variant="text" height={16} width="60%" />
          <Skeleton variant="text" height={12} width="40%" />
        </div>
      </div>
      <Skeleton variant="rounded" height={100} />
      <div className="flex gap-2">
        <Skeleton variant="rounded" height={32} width={80} />
        <Skeleton variant="rounded" height={32} width={80} />
      </div>
    </div>
  )
}

// Skeleton Table Row Component
export function SkeletonTableRow({ columns = 5 }: { columns?: number }) {
  return (
    <tr className="border-b border-gray-700/50">
      {Array.from({ length: columns }).map((_, i) => (
        <td key={i} className="px-4 py-4">
          <Skeleton
            variant="text"
            height={16}
            width={i === 0 ? '80%' : i === columns - 1 ? 60 : '60%'}
          />
        </td>
      ))}
    </tr>
  )
}

// Skeleton Stat Card Component
export function SkeletonStatCard() {
  return (
    <div className="p-6 rounded-xl bg-gray-800/50 border border-gray-700/50">
      <div className="flex items-center justify-between mb-4">
        <Skeleton variant="circular" width={40} height={40} />
        <Skeleton variant="rounded" width={60} height={20} />
      </div>
      <Skeleton variant="text" height={32} width="50%" className="mb-2" />
      <Skeleton variant="text" height={14} width="70%" />
    </div>
  )
}

// Skeleton List Component
export function SkeletonList({ items = 5 }: { items?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: items }).map((_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 p-3 rounded-lg bg-gray-800/30"
        >
          <Skeleton variant="circular" width={40} height={40} />
          <div className="flex-1 space-y-2">
            <Skeleton variant="text" height={14} width="70%" />
            <Skeleton variant="text" height={12} width="50%" />
          </div>
          <Skeleton variant="rounded" width={24} height={24} />
        </div>
      ))}
    </div>
  )
}

// Skeleton Chart Component
export function SkeletonChart({ height = 200 }: { height?: number }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton variant="text" height={20} width={120} />
        <div className="flex gap-2">
          <Skeleton variant="rounded" width={60} height={24} />
          <Skeleton variant="rounded" width={60} height={24} />
        </div>
      </div>
      <Skeleton variant="rounded" height={height} />
    </div>
  )
}

// Full Page Loading Skeleton
export function PageSkeleton() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <Skeleton variant="text" height={28} width={200} />
          <Skeleton variant="text" height={16} width={300} />
        </div>
        <Skeleton variant="rounded" height={40} width={120} />
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <SkeletonStatCard key={i} />
        ))}
      </div>

      {/* Content */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <SkeletonChart height={300} />
        </div>
        <div>
          <SkeletonList items={4} />
        </div>
      </div>
    </div>
  )
}
