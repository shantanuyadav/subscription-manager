'use client'

import { forwardRef, HTMLAttributes, ReactNode } from 'react'
import { motion, HTMLMotionProps } from 'framer-motion'
import { cn } from '@/lib/utils'
import { fadeInUp, cardHover } from '@/lib/animations'

type CardGradient = 'none' | 'primary' | 'success' | 'warning' | 'danger' | 'purple' | 'cyan'

interface CardProps extends Omit<HTMLMotionProps<'div'>, 'children'> {
  children: ReactNode
  glass?: boolean
  gradient?: CardGradient
  hover?: boolean
  glow?: boolean
  padding?: 'none' | 'sm' | 'md' | 'lg'
  animated?: boolean
}

const gradients: Record<CardGradient, string> = {
  none: '',
  primary: 'bg-gradient-to-br from-primary-500/10 via-primary-600/5 to-transparent border-primary-500/20',
  success: 'bg-gradient-to-br from-success-500/10 via-success-600/5 to-transparent border-success-500/20',
  warning: 'bg-gradient-to-br from-warning-500/10 via-warning-600/5 to-transparent border-warning-500/20',
  danger: 'bg-gradient-to-br from-danger-500/10 via-danger-600/5 to-transparent border-danger-500/20',
  purple: 'bg-gradient-to-br from-purple-500/10 via-purple-600/5 to-transparent border-purple-500/20',
  cyan: 'bg-gradient-to-br from-cyan-500/10 via-cyan-600/5 to-transparent border-cyan-500/20',
}

const glowStyles: Record<CardGradient, string> = {
  none: 'hover:shadow-glow',
  primary: 'hover:shadow-glow',
  success: 'hover:shadow-glow-success',
  warning: 'hover:shadow-glow-warning',
  danger: 'hover:shadow-glow-danger',
  purple: 'hover:shadow-[0_0_20px_rgba(168,85,247,0.3)]',
  cyan: 'hover:shadow-[0_0_20px_rgba(34,211,238,0.3)]',
}

const paddings = {
  none: '',
  sm: 'p-4',
  md: 'p-6',
  lg: 'p-8',
}

export const Card = forwardRef<HTMLDivElement, CardProps>(
  (
    {
      children,
      className,
      glass = false,
      gradient = 'none',
      hover = false,
      glow = false,
      padding = 'md',
      animated = true,
      ...props
    },
    ref
  ) => {
    const Component = animated ? motion.div : 'div'
    const animationProps = animated
      ? {
          variants: fadeInUp,
          initial: 'initial',
          animate: 'animate',
          whileHover: hover ? cardHover.hover : undefined,
          whileTap: hover ? cardHover.tap : undefined,
        }
      : {}

    return (
      <Component
        ref={ref}
        className={cn(
          'rounded-xl border transition-all duration-300',
          glass
            ? 'bg-gray-800/40 backdrop-blur-md border-gray-700/50'
            : 'bg-gray-800/80 border-gray-700/60',
          gradient !== 'none' && gradients[gradient],
          hover && 'cursor-pointer hover:border-gray-600',
          glow && glowStyles[gradient],
          paddings[padding],
          className
        )}
        {...animationProps}
        {...props}
      >
        {children}
      </Component>
    )
  }
)

Card.displayName = 'Card'

// Card Header Component
interface CardHeaderProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

export const CardHeader = forwardRef<HTMLDivElement, CardHeaderProps>(
  ({ children, className, ...props }, ref) => (
    <div
      ref={ref}
      className={cn('flex items-center justify-between mb-4', className)}
      {...props}
    >
      {children}
    </div>
  )
)

CardHeader.displayName = 'CardHeader'

// Card Title Component
interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  children: ReactNode
  as?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6'
}

export const CardTitle = forwardRef<HTMLHeadingElement, CardTitleProps>(
  ({ children, className, as: Tag = 'h3', ...props }, ref) => (
    <Tag
      ref={ref}
      className={cn('text-lg font-semibold text-white', className)}
      {...props}
    >
      {children}
    </Tag>
  )
)

CardTitle.displayName = 'CardTitle'

// Card Content Component
interface CardContentProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
}

export const CardContent = forwardRef<HTMLDivElement, CardContentProps>(
  ({ children, className, ...props }, ref) => (
    <div ref={ref} className={cn('', className)} {...props}>
      {children}
    </div>
  )
)

CardContent.displayName = 'CardContent'
