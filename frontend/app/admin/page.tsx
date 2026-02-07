'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import {
  DollarSign,
  FileText,
  Users,
  Ticket,
  Tv,
  Film,
  Server,
  Database,
  UserPlus,
  CreditCard,
  Download,
  Phone,
  AlertTriangle,
  AlertCircle,
  Info,
  TrendingUp,
  TrendingDown,
  Clock,
  ChevronRight,
  Plus,
  ArrowUpRight,
} from 'lucide-react'
import {
  getDashboardStats,
  getAlerts,
  getExpiringSubscriptions,
  getOpenTickets,
  getPendingFollowUps,
  type DashboardStats,
  type Alert,
  type Subscription,
  type DiscordTicket,
  type FollowUp,
} from '@/lib/api'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { AnimatedCounter } from '@/components/ui/AnimatedCounter'
import { SkeletonStatCard, SkeletonList, SkeletonChart } from '@/components/ui/Skeleton'
import { RevenueChart } from '@/components/charts/RevenueChart'
import { ServicePieChart } from '@/components/charts/ServicePieChart'
import { ClientModal } from '@/components/modals/ClientModal'
import { SubscriptionModal } from '@/components/modals/SubscriptionModal'
import { PaymentModal } from '@/components/modals/PaymentModal'
import { FollowUpModal } from '@/components/modals/FollowUpModal'
import { ServerModal } from '@/components/modals/ServerModal'
import { ImportTicketsModal } from '@/components/modals/ImportTicketsModal'
import { cn } from '@/lib/utils'
import { staggerContainer, fadeInUp, listItem } from '@/lib/animations'

// Stat Card Component
function StatCard({
  title,
  value,
  icon: Icon,
  change,
  changeType,
  href,
  gradient = 'primary',
  prefix = '',
  suffix = '',
  decimals = 0,
}: {
  title: string
  value: number
  icon: React.ElementType
  change?: string
  changeType?: 'positive' | 'negative' | 'neutral'
  href?: string
  gradient?: 'primary' | 'success' | 'warning' | 'danger' | 'purple' | 'cyan'
  prefix?: string
  suffix?: string
  decimals?: number
}) {
  const content = (
    <Card gradient={gradient} hover glow className="relative overflow-hidden group">
      <div className="flex items-start justify-between">
        <div className="space-y-3">
          <p className="text-gray-400 text-sm font-medium">{title}</p>
          <p className="text-3xl font-bold text-white">
            <AnimatedCounter value={value} prefix={prefix} suffix={suffix} decimals={decimals} />
          </p>
          {change && (
            <div
              className={cn(
                'flex items-center gap-1 text-sm',
                changeType === 'positive' && 'text-success-400',
                changeType === 'negative' && 'text-danger-400',
                changeType === 'neutral' && 'text-gray-400'
              )}
            >
              {changeType === 'positive' && <TrendingUp className="w-3.5 h-3.5" />}
              {changeType === 'negative' && <TrendingDown className="w-3.5 h-3.5" />}
              <span>{change}</span>
            </div>
          )}
        </div>
        <motion.div
          whileHover={{ scale: 1.1, rotate: 5 }}
          className={cn(
            'p-3 rounded-xl transition-all',
            gradient === 'primary' && 'bg-primary-500/20 text-primary-400',
            gradient === 'success' && 'bg-success-500/20 text-success-400',
            gradient === 'warning' && 'bg-warning-500/20 text-warning-400',
            gradient === 'danger' && 'bg-danger-500/20 text-danger-400',
            gradient === 'purple' && 'bg-purple-500/20 text-purple-400',
            gradient === 'cyan' && 'bg-cyan-500/20 text-cyan-400'
          )}
        >
          <Icon className="w-6 h-6" />
        </motion.div>
      </div>
      {href && (
        <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
          <ArrowUpRight className="w-4 h-4 text-gray-400" />
        </div>
      )}
    </Card>
  )

  return href ? <Link href={href}>{content}</Link> : content
}

// Alert Component
function AlertCard({ alert }: { alert: Alert }) {
  const config = {
    error: {
      icon: AlertCircle,
      bg: 'bg-danger-500/10 border-danger-500/30',
      iconColor: 'text-danger-400',
    },
    warning: {
      icon: AlertTriangle,
      bg: 'bg-warning-500/10 border-warning-500/30',
      iconColor: 'text-warning-400',
    },
    info: {
      icon: Info,
      bg: 'bg-primary-500/10 border-primary-500/30',
      iconColor: 'text-primary-400',
    },
  }[alert.type]

  const Icon = config.icon

  return (
    <motion.div variants={listItem}>
      <Link
        href={alert.action}
        className={cn(
          'flex items-start gap-4 p-4 rounded-xl border transition-all',
          'hover:scale-[1.01] hover:shadow-lg',
          config.bg
        )}
      >
        <div className={cn('p-2 rounded-lg bg-gray-800/50', config.iconColor)}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1">
          <p className="text-white font-medium">{alert.message}</p>
          <div className="flex items-center gap-2 mt-1">
            <Badge variant="default" size="sm">
              {alert.count} items
            </Badge>
            <span className="text-gray-400 text-sm">Click to view details</span>
          </div>
        </div>
        <ChevronRight className="w-5 h-5 text-gray-500" />
      </Link>
    </motion.div>
  )
}

// Expiring Subscription Card
function ExpiringSubCard({ sub }: { sub: Subscription }) {
  const daysLeft = Math.ceil(
    (new Date(sub.end_date).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  )
  const variant = daysLeft <= 2 ? 'danger' : daysLeft <= 5 ? 'warning' : 'success'

  return (
    <motion.div
      variants={listItem}
      whileHover={{ x: 4 }}
      className="flex items-center justify-between p-3 bg-gray-700/30 rounded-xl border border-gray-700/50 hover:border-gray-600/50 transition-all"
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            'p-2 rounded-lg',
            sub.service_type === 'iptv' ? 'bg-primary-500/20 text-primary-400' : 'bg-warning-500/20 text-warning-400'
          )}
        >
          {sub.service_type === 'iptv' ? <Tv className="w-4 h-4" /> : <Film className="w-4 h-4" />}
        </div>
        <div>
          <p className="text-white font-medium text-sm">{sub.client?.name || 'Unknown Client'}</p>
          <p className="text-gray-400 text-xs">{sub.service_type.toUpperCase()}</p>
        </div>
      </div>
      <div className="text-right">
        <Badge variant={variant} size="sm" animated>
          {daysLeft} days
        </Badge>
        <p className="text-gray-400 text-xs mt-1">{new Date(sub.end_date).toLocaleDateString()}</p>
      </div>
    </motion.div>
  )
}

// Open Ticket Card
function TicketCard({ ticket }: { ticket: DiscordTicket }) {
  const priorityVariant = {
    urgent: 'danger',
    high: 'warning',
    medium: 'primary',
    low: 'success',
  }[ticket.priority] as 'danger' | 'warning' | 'primary' | 'success'

  return (
    <motion.div variants={listItem} whileHover={{ x: 4 }}>
      <Link
        href={`/admin/tickets?id=${ticket.id}`}
        className="flex items-start justify-between p-3 bg-gray-700/30 rounded-xl border border-gray-700/50 hover:border-gray-600/50 transition-all block"
      >
        <div className="flex-1 min-w-0">
          <p className="text-white font-medium text-sm truncate">{ticket.subject}</p>
          <p className="text-gray-400 text-xs">{ticket.client?.name || 'Unlinked'}</p>
        </div>
        <Badge variant={priorityVariant} size="sm">
          {ticket.priority}
        </Badge>
      </Link>
    </motion.div>
  )
}

// Follow-up Card
function FollowUpCard({ followUp }: { followUp: FollowUp }) {
  const isOverdue = new Date(followUp.due_date) < new Date()

  return (
    <motion.div variants={listItem} whileHover={{ x: 4 }}>
      <Link
        href={`/admin/followups?id=${followUp.id}`}
        className="flex items-start justify-between p-3 bg-gray-700/30 rounded-xl border border-gray-700/50 hover:border-gray-600/50 transition-all block"
      >
        <div className="flex-1 min-w-0">
          <p className="text-white font-medium text-sm truncate">{followUp.reason}</p>
          <p className="text-gray-400 text-xs">{followUp.client?.name || 'Unknown'}</p>
        </div>
        <Badge variant={isOverdue ? 'danger' : 'default'} size="sm" dot pulse={isOverdue}>
          {isOverdue ? 'Overdue' : new Date(followUp.due_date).toLocaleDateString()}
        </Badge>
      </Link>
    </motion.div>
  )
}

// Quick Action Button
function QuickAction({
  icon: Icon,
  label,
  onClick,
  gradient,
}: {
  icon: React.ElementType
  label: string
  onClick: () => void
  gradient: string
}) {
  return (
    <motion.button
      whileHover={{ scale: 1.05, y: -2 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className="flex flex-col items-center gap-3 p-4 bg-gray-800/50 rounded-xl border border-gray-700/50 hover:border-gray-600/50 transition-all group"
    >
      <div className={cn('p-3 rounded-xl transition-all', gradient)}>
        <Icon className="w-5 h-5" />
      </div>
      <span className="text-sm text-gray-300 group-hover:text-white transition-colors">{label}</span>
    </motion.button>
  )
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [alerts, setAlerts] = useState<Alert[]>([])
  const [expiringSubs, setExpiringSubs] = useState<Subscription[]>([])
  const [openTickets, setOpenTickets] = useState<DiscordTicket[]>([])
  const [pendingFollowUps, setPendingFollowUps] = useState<FollowUp[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Modal states
  const [showClientModal, setShowClientModal] = useState(false)
  const [showSubscriptionModal, setShowSubscriptionModal] = useState(false)
  const [showPaymentModal, setShowPaymentModal] = useState(false)
  const [showFollowUpModal, setShowFollowUpModal] = useState(false)
  const [showServerModal, setShowServerModal] = useState(false)
  const [showImportModal, setShowImportModal] = useState(false)
  const [serverType, setServerType] = useState<'iptv' | 'plex'>('iptv')

  const loadDashboard = async () => {
    try {
      const [statsData, alertsData, expiring, tickets, followUps] = await Promise.all([
        getDashboardStats(),
        getAlerts(),
        getExpiringSubscriptions(7),
        getOpenTickets(),
        getPendingFollowUps(),
      ])

      setStats(statsData)
      setAlerts(alertsData.alerts)
      setExpiringSubs(expiring.slice(0, 5))
      setOpenTickets(tickets.slice(0, 5))
      setPendingFollowUps(followUps.slice(0, 5))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadDashboard()
  }, [])

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <div className="h-8 w-48 bg-gray-800 rounded-lg animate-pulse" />
            <div className="h-4 w-72 bg-gray-800/50 rounded animate-pulse" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <SkeletonStatCard key={i} />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonChart height={300} />
          <SkeletonChart height={300} />
        </div>
      </div>
    )
  }

  if (error) {
    const isAdminError = error.toLowerCase().includes('admin') || error.toLowerCase().includes('403')

    return (
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center justify-center min-h-[60vh]"
      >
        <Card className="p-8 max-w-md text-center">
          <div className={cn(
            "w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center",
            isAdminError ? "bg-warning-500/20" : "bg-danger-500/20"
          )}>
            <AlertCircle className={cn(
              "w-8 h-8",
              isAdminError ? "text-warning-400" : "text-danger-400"
            )} />
          </div>

          <h2 className="text-xl font-bold text-white mb-2">
            {isAdminError ? 'Admin Access Required' : 'Failed to Load Dashboard'}
          </h2>

          <p className="text-gray-400 mb-6">{error}</p>

          {isAdminError && (
            <div className="bg-gray-800/50 rounded-lg p-4 mb-6 text-left text-sm">
              <p className="text-gray-500 mb-2">Try logging in with:</p>
              <p className="text-gray-300 font-mono">admin@example.com</p>
              <p className="text-gray-300 font-mono">admin123</p>
            </div>
          )}

          <div className="flex gap-3 justify-center">
            <Button
              variant="primary"
              onClick={() => window.location.href = '/login'}
            >
              {isAdminError ? 'Login as Admin' : 'Go to Login'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => loadDashboard()}
            >
              Retry
            </Button>
          </div>
        </Card>
      </motion.div>
    )
  }

  const revenueChange =
    stats && stats.revenue_last_month > 0
      ? ((stats.revenue_this_month - stats.revenue_last_month) / stats.revenue_last_month) * 100
      : null

  return (
    <motion.div
      variants={staggerContainer}
      initial="initial"
      animate="animate"
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-400">Welcome back! Here's your business overview.</p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="secondary"
            icon={<UserPlus className="w-4 h-4" />}
            onClick={() => setShowClientModal(true)}
          >
            New Client
          </Button>
          <Button
            variant="primary"
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setShowSubscriptionModal(true)}
          >
            New Subscription
          </Button>
        </div>
      </motion.div>

      {/* Alerts */}
      <AnimatePresence>
        {alerts.length > 0 && (
          <motion.div
            variants={staggerContainer}
            initial="initial"
            animate="animate"
            className="space-y-3"
          >
            {alerts.map((alert, i) => (
              <AlertCard key={i} alert={alert} />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Stats Grid */}
      <motion.div variants={fadeInUp} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Revenue (This Month)"
          value={stats?.revenue_this_month || 0}
          icon={DollarSign}
          prefix="$"
          decimals={2}
          change={
            revenueChange !== null
              ? `${revenueChange >= 0 ? '+' : ''}${revenueChange.toFixed(1)}% vs last month`
              : undefined
          }
          changeType={revenueChange !== null ? (revenueChange >= 0 ? 'positive' : 'negative') : undefined}
          href="/admin/payments"
          gradient="success"
        />
        <StatCard
          title="Active Subscriptions"
          value={stats?.active_subscriptions || 0}
          icon={FileText}
          change={`${stats?.expiring_soon || 0} expiring soon`}
          changeType={stats?.expiring_soon && stats.expiring_soon > 0 ? 'negative' : 'neutral'}
          href="/admin/subscriptions"
          gradient="primary"
        />
        <StatCard
          title="Total Clients"
          value={stats?.total_clients || 0}
          icon={Users}
          href="/admin/clients"
          gradient="purple"
        />
        <StatCard
          title="Open Tickets"
          value={stats?.open_tickets || 0}
          icon={Ticket}
          change={`${stats?.pending_follow_ups || 0} follow-ups pending`}
          changeType={stats?.open_tickets && stats.open_tickets > 0 ? 'negative' : 'neutral'}
          href="/admin/tickets"
          gradient="warning"
        />
      </motion.div>

      {/* Service Stats */}
      <motion.div variants={fadeInUp} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="IPTV Subscribers"
          value={stats?.iptv_subscribers || 0}
          icon={Tv}
          href="/admin/subscriptions?type=iptv"
          gradient="primary"
        />
        <StatCard
          title="Plex Subscribers"
          value={stats?.plex_subscribers || 0}
          icon={Film}
          href="/admin/subscriptions?type=plex"
          gradient="warning"
        />
        <StatCard
          title="IPTV Servers"
          value={stats?.active_iptv_servers || 0}
          icon={Server}
          href="/admin/servers?type=iptv"
          gradient="cyan"
        />
        <StatCard
          title="Plex Servers"
          value={stats?.active_plex_servers || 0}
          icon={Database}
          href="/admin/servers?type=plex"
          gradient="purple"
        />
      </motion.div>

      {/* Charts Section */}
      <motion.div variants={fadeInUp} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6">
          <RevenueChart />
        </Card>
        <Card className="p-6">
          <ServicePieChart />
        </Card>
      </motion.div>

      {/* Three Column Layout */}
      <motion.div variants={fadeInUp} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Expiring Subscriptions */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-warning-500/20">
                <Clock className="w-4 h-4 text-warning-400" />
              </div>
              <h2 className="font-semibold text-white">Expiring Soon</h2>
            </div>
            <Link
              href="/admin/subscriptions?expiring=true"
              className="text-primary-400 hover:text-primary-300 text-sm flex items-center gap-1"
            >
              View all <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <motion.div variants={staggerContainer} className="space-y-3">
            {expiringSubs.length > 0 ? (
              expiringSubs.map((sub) => <ExpiringSubCard key={sub.id} sub={sub} />)
            ) : (
              <p className="text-gray-400 text-center py-8">No subscriptions expiring soon</p>
            )}
          </motion.div>
        </Card>

        {/* Open Tickets */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-primary-500/20">
                <Ticket className="w-4 h-4 text-primary-400" />
              </div>
              <h2 className="font-semibold text-white">Open Tickets</h2>
            </div>
            <Link
              href="/admin/tickets"
              className="text-primary-400 hover:text-primary-300 text-sm flex items-center gap-1"
            >
              View all <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <motion.div variants={staggerContainer} className="space-y-3">
            {openTickets.length > 0 ? (
              openTickets.map((ticket) => <TicketCard key={ticket.id} ticket={ticket} />)
            ) : (
              <p className="text-gray-400 text-center py-8">No open tickets</p>
            )}
          </motion.div>
        </Card>

        {/* Pending Follow-ups */}
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-success-500/20">
                <Phone className="w-4 h-4 text-success-400" />
              </div>
              <h2 className="font-semibold text-white">Pending Follow-ups</h2>
            </div>
            <Link
              href="/admin/followups"
              className="text-primary-400 hover:text-primary-300 text-sm flex items-center gap-1"
            >
              View all <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
          <motion.div variants={staggerContainer} className="space-y-3">
            {pendingFollowUps.length > 0 ? (
              pendingFollowUps.map((followUp) => <FollowUpCard key={followUp.id} followUp={followUp} />)
            ) : (
              <p className="text-gray-400 text-center py-8">No pending follow-ups</p>
            )}
          </motion.div>
        </Card>
      </motion.div>

      {/* Quick Actions */}
      <motion.div variants={fadeInUp}>
        <Card className="p-6">
          <h2 className="text-lg font-bold text-white mb-4">Quick Actions</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <QuickAction
              icon={UserPlus}
              label="Add Client"
              onClick={() => setShowClientModal(true)}
              gradient="bg-primary-500/20 text-primary-400 group-hover:bg-primary-500/30"
            />
            <QuickAction
              icon={FileText}
              label="New Subscription"
              onClick={() => setShowSubscriptionModal(true)}
              gradient="bg-success-500/20 text-success-400 group-hover:bg-success-500/30"
            />
            <QuickAction
              icon={CreditCard}
              label="Record Payment"
              onClick={() => setShowPaymentModal(true)}
              gradient="bg-warning-500/20 text-warning-400 group-hover:bg-warning-500/30"
            />
            <QuickAction
              icon={Download}
              label="Import Tickets"
              onClick={() => setShowImportModal(true)}
              gradient="bg-cyan-500/20 text-cyan-400 group-hover:bg-cyan-500/30"
            />
            <QuickAction
              icon={Server}
              label="Add Server"
              onClick={() => {
                setServerType('iptv')
                setShowServerModal(true)
              }}
              gradient="bg-purple-500/20 text-purple-400 group-hover:bg-purple-500/30"
            />
            <QuickAction
              icon={Phone}
              label="Schedule Follow-up"
              onClick={() => setShowFollowUpModal(true)}
              gradient="bg-pink-500/20 text-pink-400 group-hover:bg-pink-500/30"
            />
          </div>
        </Card>
      </motion.div>

      {/* Modals */}
      <ClientModal
        isOpen={showClientModal}
        onClose={() => setShowClientModal(false)}
        onSuccess={loadDashboard}
      />
      <SubscriptionModal
        isOpen={showSubscriptionModal}
        onClose={() => setShowSubscriptionModal(false)}
        onSuccess={loadDashboard}
      />
      <PaymentModal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        onSuccess={loadDashboard}
      />
      <FollowUpModal
        isOpen={showFollowUpModal}
        onClose={() => setShowFollowUpModal(false)}
        onSuccess={loadDashboard}
      />
      <ServerModal
        isOpen={showServerModal}
        onClose={() => setShowServerModal(false)}
        serverType={serverType}
        onSuccess={loadDashboard}
      />
      <ImportTicketsModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onSuccess={loadDashboard}
      />
    </motion.div>
  )
}
