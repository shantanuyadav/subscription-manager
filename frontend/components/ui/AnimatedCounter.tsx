'use client'

import { useEffect, useRef, useState } from 'react'
import { motion, useSpring, useTransform, useInView } from 'framer-motion'

interface AnimatedCounterProps {
  value: number
  prefix?: string
  suffix?: string
  duration?: number
  decimals?: number
  className?: string
  formatNumber?: boolean
}

export function AnimatedCounter({
  value,
  prefix = '',
  suffix = '',
  duration = 1.5,
  decimals = 0,
  className = '',
  formatNumber = true,
}: AnimatedCounterProps) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: '-50px' })
  const [hasAnimated, setHasAnimated] = useState(false)

  const spring = useSpring(0, {
    duration: duration * 1000,
    bounce: 0,
  })

  const display = useTransform(spring, (current) => {
    // Ensure current is a valid number before calling toFixed/Math.floor
    const numValue = typeof current === 'number' && !isNaN(current) ? current : 0
    const num = decimals > 0 ? numValue.toFixed(decimals) : Math.floor(numValue)
    const formatted = formatNumber
      ? new Intl.NumberFormat('en-US').format(Number(num))
      : num.toString()
    return `${prefix}${formatted}${suffix}`
  })

  useEffect(() => {
    if (isInView && !hasAnimated) {
      spring.set(value)
      setHasAnimated(true)
    }
  }, [spring, value, isInView, hasAnimated])

  // Update value if it changes after initial animation
  useEffect(() => {
    if (hasAnimated) {
      spring.set(value)
    }
  }, [value, spring, hasAnimated])

  return (
    <motion.span ref={ref} className={className}>
      {display}
    </motion.span>
  )
}

// Percentage Counter with animated bar
interface PercentageBarProps {
  value: number
  label?: string
  color?: 'primary' | 'success' | 'warning' | 'danger'
  showValue?: boolean
  size?: 'sm' | 'md' | 'lg'
}

export function PercentageBar({
  value,
  label,
  color = 'primary',
  showValue = true,
  size = 'md',
}: PercentageBarProps) {
  const ref = useRef(null)
  const isInView = useInView(ref, { once: true, margin: '-20px' })

  const colors = {
    primary: 'bg-primary-500',
    success: 'bg-success-500',
    warning: 'bg-warning-500',
    danger: 'bg-danger-500',
  }

  const bgColors = {
    primary: 'bg-primary-500/20',
    success: 'bg-success-500/20',
    warning: 'bg-warning-500/20',
    danger: 'bg-danger-500/20',
  }

  const heights = {
    sm: 'h-1.5',
    md: 'h-2',
    lg: 'h-3',
  }

  return (
    <div ref={ref} className="space-y-1.5">
      {(label || showValue) && (
        <div className="flex items-center justify-between">
          {label && <span className="text-sm text-gray-400">{label}</span>}
          {showValue && (
            <span className="text-sm font-medium text-white">
              <AnimatedCounter value={value} suffix="%" decimals={0} />
            </span>
          )}
        </div>
      )}
      <div className={`w-full rounded-full overflow-hidden ${bgColors[color]} ${heights[size]}`}>
        <motion.div
          className={`h-full rounded-full ${colors[color]}`}
          initial={{ width: 0 }}
          animate={{ width: isInView ? `${Math.min(value, 100)}%` : 0 }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
        />
      </div>
    </div>
  )
}

// Stat Display with trend indicator
interface StatDisplayProps {
  value: number
  label: string
  prefix?: string
  suffix?: string
  trend?: number
  trendLabel?: string
  icon?: React.ReactNode
  color?: 'primary' | 'success' | 'warning' | 'danger'
}

export function StatDisplay({
  value,
  label,
  prefix,
  suffix,
  trend,
  trendLabel,
  icon,
  color = 'primary',
}: StatDisplayProps) {
  const isPositive = trend && trend > 0
  const isNegative = trend && trend < 0

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {icon && (
          <div className={`p-2 rounded-lg bg-${color}-500/20 text-${color}-400`}>
            {icon}
          </div>
        )}
        <span className="text-sm text-gray-400">{label}</span>
      </div>
      <div className="flex items-end gap-2">
        <span className="text-3xl font-bold text-white">
          <AnimatedCounter value={value} prefix={prefix} suffix={suffix} />
        </span>
        {trend !== undefined && (
          <motion.span
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            className={`flex items-center text-sm font-medium ${
              isPositive ? 'text-success-400' : isNegative ? 'text-danger-400' : 'text-gray-400'
            }`}
          >
            {isPositive ? '↑' : isNegative ? '↓' : '→'}
            {Math.abs(trend)}%
            {trendLabel && <span className="ml-1 text-gray-500">{trendLabel}</span>}
          </motion.span>
        )}
      </div>
    </div>
  )
}
