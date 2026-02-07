'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { motion } from 'framer-motion'
import {
  Tv,
  Film,
  CreditCard,
  Phone,
  AlertTriangle,
  DollarSign,
  Users,
  TrendingUp,
  FileText,
  Ticket,
  BarChart3,
  Server,
  Shield,
  Zap,
  ChevronRight,
  Play,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { Button } from '@/components/ui/Button'
import { fadeInUp, staggerContainer, scaleIn } from '@/lib/animations'

const features = [
  {
    icon: FileText,
    title: 'Subscription Management',
    description: 'Track IPTV and Plex subscriptions with start/end dates, auto-renewal, and payment status.',
    color: 'primary',
  },
  {
    icon: Ticket,
    title: 'Discord Integration',
    description: 'Import tickets from Discord, track sales opportunities, and never lose a potential client.',
    color: 'warning',
  },
  {
    icon: BarChart3,
    title: 'Sales Analytics',
    description: 'Track revenue, monitor expiring subscriptions, and get alerts for important follow-ups.',
    color: 'success',
  },
]

const capabilities = [
  { icon: Tv, label: 'Multiple IPTV Servers', color: 'text-primary-400' },
  { icon: Film, label: 'Multiple Plex Servers', color: 'text-warning-400' },
  { icon: CreditCard, label: 'Payment Tracking', color: 'text-success-400' },
  { icon: Phone, label: 'Follow-up Reminders', color: 'text-primary-400' },
  { icon: AlertTriangle, label: 'Expiry Alerts', color: 'text-danger-400' },
  { icon: DollarSign, label: 'Sales Opportunities', color: 'text-warning-400' },
  { icon: Users, label: 'Client Management', color: 'text-primary-400' },
  { icon: TrendingUp, label: 'Revenue Analytics', color: 'text-success-400' },
]

export default function HomePage() {
  const { user, isLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && user) {
      router.push('/admin')
    }
  }, [user, isLoading, router])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900">
        <motion.div
          className="flex flex-col items-center gap-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <div className="relative">
            <div className="w-16 h-16 border-4 border-primary-500/30 rounded-full" />
            <div className="absolute inset-0 w-16 h-16 border-4 border-primary-500 border-t-transparent rounded-full animate-spin" />
          </div>
          <p className="text-gray-400">Loading...</p>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-900 flex flex-col overflow-hidden">
      {/* Animated Background */}
      <div className="fixed inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary-500/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-warning-500/10 rounded-full blur-3xl animate-pulse-slow" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-primary-600/5 rounded-full blur-3xl" />
      </div>

      {/* Header */}
      <motion.header
        className="relative z-10 py-6 px-4"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
      >
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="w-10 h-10 bg-gradient-to-br from-primary-500 to-primary-600 rounded-xl flex items-center justify-center shadow-lg shadow-primary-500/25">
                <Tv className="w-5 h-5 text-white" />
              </div>
              <div className="absolute -top-1 -right-1 w-3 h-3 bg-success-500 rounded-full animate-pulse" />
            </div>
            <span className="text-xl font-bold text-white">SubManager</span>
          </div>
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-gray-400 hover:text-white transition-colors font-medium"
            >
              Sign In
            </Link>
            <Link href="/register">
              <Button variant="primary" size="sm" icon={<ChevronRight className="w-4 h-4" />}>
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </motion.header>

      {/* Hero Section */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-4 py-16">
        <motion.div
          className="text-center max-w-4xl"
          variants={staggerContainer}
          initial="initial"
          animate="animate"
        >
          {/* Badge */}
          <motion.div
            variants={fadeInUp}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary-500/10 border border-primary-500/20 mb-8"
          >
            <Sparkles className="w-4 h-4 text-primary-400" />
            <span className="text-sm text-primary-300">Streamline your subscription business</span>
          </motion.div>

          {/* Hero Icon */}
          <motion.div
            variants={scaleIn}
            className="relative inline-block mb-8"
          >
            <div className="w-24 h-24 bg-gradient-to-br from-primary-500/20 to-warning-500/20 rounded-3xl flex items-center justify-center backdrop-blur-xl border border-white/10 shadow-2xl">
              <div className="relative">
                <Tv className="w-12 h-12 text-primary-400" />
                <motion.div
                  className="absolute -top-2 -right-2"
                  animate={{ scale: [1, 1.2, 1], opacity: [1, 0.8, 1] }}
                  transition={{ duration: 2, repeat: Infinity }}
                >
                  <Play className="w-5 h-5 text-success-400 fill-success-400" />
                </motion.div>
              </div>
            </div>
            <div className="absolute inset-0 bg-gradient-to-br from-primary-500/20 to-warning-500/20 rounded-3xl blur-xl -z-10" />
          </motion.div>

          {/* Title */}
          <motion.h1
            variants={fadeInUp}
            className="text-5xl md:text-6xl lg:text-7xl font-bold text-white mb-6"
          >
            <span className="bg-gradient-to-r from-white via-gray-100 to-gray-300 text-transparent bg-clip-text">
              SubManager
            </span>
          </motion.h1>

          {/* Description */}
          <motion.p
            variants={fadeInUp}
            className="text-xl md:text-2xl text-gray-400 mb-10 max-w-2xl mx-auto leading-relaxed"
          >
            The ultimate dashboard for managing your{' '}
            <span className="text-primary-400 font-medium">IPTV</span> &{' '}
            <span className="text-warning-400 font-medium">Plex</span> subscriptions,
            Discord tickets, and sales tracking.
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            variants={fadeInUp}
            className="flex flex-col sm:flex-row gap-4 justify-center"
          >
            <Link href="/login">
              <Button
                variant="primary"
                size="lg"
                icon={<Zap className="w-5 h-5" />}
                className="shadow-xl shadow-primary-500/25 hover:shadow-2xl hover:shadow-primary-500/30 transition-all"
              >
                Sign In
              </Button>
            </Link>
            <Link href="/register">
              <Button
                variant="outline"
                size="lg"
                icon={<Shield className="w-5 h-5" />}
              >
                Create Account
              </Button>
            </Link>
          </motion.div>

          {/* Features */}
          <motion.div
            variants={fadeInUp}
            className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                className="group relative bg-gray-800/50 backdrop-blur-sm rounded-2xl p-6 border border-gray-700/50 hover:border-primary-500/50 transition-all duration-300 hover:shadow-xl hover:shadow-primary-500/10"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 + index * 0.1 }}
                whileHover={{ y: -4 }}
              >
                <div className="absolute inset-0 bg-gradient-to-br from-primary-500/5 to-transparent opacity-0 group-hover:opacity-100 rounded-2xl transition-opacity" />
                <div className={`relative w-14 h-14 rounded-xl bg-${feature.color}-500/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform`}>
                  <feature.icon className={`w-7 h-7 text-${feature.color}-400`} />
                </div>
                <h3 className="relative text-lg font-bold text-white mb-2">{feature.title}</h3>
                <p className="relative text-gray-400 text-sm leading-relaxed">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </motion.div>

          {/* Capabilities Grid */}
          <motion.div
            variants={fadeInUp}
            className="mt-16"
          >
            <p className="text-gray-500 text-sm uppercase tracking-wider mb-6">Everything you need</p>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {capabilities.map((capability, index) => (
                <motion.div
                  key={capability.label}
                  className="group bg-gray-800/30 backdrop-blur-sm rounded-xl p-4 border border-gray-700/30 hover:border-gray-600/50 transition-all"
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.6 + index * 0.05 }}
                  whileHover={{ scale: 1.02 }}
                >
                  <div className="flex items-center gap-3">
                    <capability.icon className={`w-5 h-5 ${capability.color} group-hover:scale-110 transition-transform`} />
                    <p className="text-gray-300 text-sm font-medium">{capability.label}</p>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Stats */}
          <motion.div
            variants={fadeInUp}
            className="mt-20 flex flex-wrap justify-center gap-12"
          >
            {[
              { value: 'IPTV', label: 'Server Support' },
              { value: 'Plex', label: 'Integration' },
              { value: 'Discord', label: 'Ticket Import' },
            ].map((stat, index) => (
              <motion.div
                key={stat.label}
                className="text-center"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8 + index * 0.1 }}
              >
                <div className="text-3xl font-bold bg-gradient-to-r from-primary-400 to-warning-400 text-transparent bg-clip-text">
                  {stat.value}
                </div>
                <div className="text-gray-500 text-sm mt-1">{stat.label}</div>
              </motion.div>
            ))}
          </motion.div>
        </motion.div>
      </main>

      {/* Footer */}
      <motion.footer
        className="relative z-10 py-8 text-center border-t border-gray-800"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1 }}
      >
        <div className="flex items-center justify-center gap-2 text-gray-500 text-sm">
          <Tv className="w-4 h-4" />
          <span>SubManager - Your IPTV & Plex Subscription Dashboard</span>
        </div>
      </motion.footer>
    </div>
  )
}
