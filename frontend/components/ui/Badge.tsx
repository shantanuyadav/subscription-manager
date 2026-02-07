'use client'

import { forwardRef, HTMLAttributes, ReactNode } from 'react'
import { motion, HTMLMotionProps } from 'framer-motion'
import { cn } from '@/lib/utils'

type BadgeVariant = 'default' | 'primary' | 'success' | 'warning' | 'danger' | 'info' | 'outline'
type BadgeSize = 'sm' | 'md' | 'lg'

interface BadgeProps extends Omit<HTMLMotionProps<'span'>, 'children'> {
  children: ReactNode
  variant?: BadgeVariant
  size?: BadgeSize
  icon?: ReactNode
  animated?: boolean
  pulse?: boolean
  dot?: boolean
}

const variants: Record<BadgeVariant, string> = {
  default: 'bg-gray-700/80 text-gray-300 border-gray-600/50',
  primary: 'bg-primary-500/20 text-primary-400 border-primary-500/30',
  success: 'bg-success-500/20 text-success-400 border-success-500/30',
  warning: 'bg-warning-500/20 text-warning-400 border-warning-500/30',
  danger: 'bg-danger-500/20 text-danger-400 border-danger-500/30',
  info: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
  outline: 'bg-transparent text-gray-300 border-gray-500/50',
}

const sizes: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-xs',
  md: 'px-2.5 py-1 text-xs',
  lg: 'px-3 py-1.5 text-sm',
}

const dotColors: Record<BadgeVariant, string> = {
  default: 'bg-gray-400',
  primary: 'bg-primary-400',
  success: 'bg-success-400',
  warning: 'bg-warning-400',
  danger: 'bg-danger-400',
  info: 'bg-cyan-400',
  outline: 'bg-gray-400',
}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(
  (
    {
      children,
      className,
      variant = 'default',
      size = 'md',
      icon,
      animated = false,
      pulse = false,
      dot = false,
      ...props
    },
    ref
  ) => {
    const content = (
      <>
        {dot && (
          <span className="relative flex h-2 w-2 mr-1.5">
            {pulse && (
              <span
                className={cn(
                  'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
                  dotColors[variant]
                )}
              />
            )}
            <span
              className={cn(
                'relative inline-flex rounded-full h-2 w-2',
                dotColors[variant]
              )}
            />
          </span>
        )}
        {icon && <span className="mr-1.5 flex-shrink-0">{icon}</span>}
        {children}
      </>
    )

    if (animated) {
      return (
        <motion.span
          ref={ref}
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0 }}
          className={cn(
            'inline-flex items-center justify-center rounded-full font-medium border',
            'transition-colors duration-200',
            variants[variant],
            sizes[size],
            className
          )}
          {...props}
        >
          {content}
        </motion.span>
      )
    }

    return (
      <span
        ref={ref as any}
        className={cn(
          'inline-flex items-center justify-center rounded-full font-medium border',
          'transition-colors duration-200',
          variants[variant],
          sizes[size],
          className
        )}
      >
        {content}
      </span>
    )
  }
)

Badge.displayName = 'Badge'

// Status Badge Component with predefined statuses
type StatusType = 'active' | 'inactive' | 'pending' | 'expired' | 'cancelled' | 'completed' | 'open' | 'closed'

interface StatusBadgeProps extends Omit<BadgeProps, 'variant' | 'dot' | 'pulse'> {
  status: StatusType
  showDot?: boolean
}

const statusConfig: Record<StatusType, { variant: BadgeVariant; label: string; showPulse: boolean }> = {
  active: { variant: 'success', label: 'Active', showPulse: true },
  inactive: { variant: 'default', label: 'Inactive', showPulse: false },
  pending: { variant: 'warning', label: 'Pending', showPulse: true },
  expired: { variant: 'danger', label: 'Expired', showPulse: false },
  cancelled: { variant: 'danger', label: 'Cancelled', showPulse: false },
  completed: { variant: 'success', label: 'Completed', showPulse: false },
  open: { variant: 'info', label: 'Open', showPulse: true },
  closed: { variant: 'default', label: 'Closed', showPulse: false },
}

export function StatusBadge({ status, showDot = true, children, ...props }: StatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.inactive

  return (
    <Badge
      variant={config.variant}
      dot={showDot}
      pulse={config.showPulse}
      {...props}
    >
      {children || config.label}
    </Badge>
  )
}
