'use client'

import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import Link from 'next/link'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  Users,
  FileText,
  Server,
  Ticket,
  DollarSign,
  Phone,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  Tv,
  AlertTriangle,
  ShieldX,
  Mail,
  Key,
  Activity,
  Settings,
  MessageCircle,
  UserCheck,
  Shield,
  Hash,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

const navigation = [
  { name: 'Dashboard', href: '/admin', icon: LayoutDashboard },
  { name: 'Clients', href: '/admin/clients', icon: Users },
  { name: 'Subscriptions', href: '/admin/subscriptions', icon: FileText },
  { name: 'Servers', href: '/admin/servers', icon: Server },
  { name: 'Plex Activity', href: '/admin/plex', icon: Activity },
  { name: 'Tickets', href: '/admin/tickets', icon: Ticket },
  { name: 'Payments', href: '/admin/payments', icon: DollarSign },
  { name: 'Follow-ups', href: '/admin/followups', icon: Phone },
  { name: 'Discord', href: '/admin/settings/discord', icon: MessageCircle },
  { name: 'Members', href: '/admin/discord/members', icon: UserCheck },
  { name: 'Roles', href: '/admin/discord/roles', icon: Shield },
  { name: 'Channels', href: '/admin/discord/channels', icon: Hash },
]

const sidebarItemVariants = {
  initial: { opacity: 0, x: -20 },
  animate: (i: number) => ({
    opacity: 1,
    x: 0,
    transition: { delay: i * 0.05, duration: 0.3 },
  }),
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const { user, isLoading: loading, logout } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(false)

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login')
    }
  }, [user, loading, router])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
          className="w-12 h-12 border-4 border-primary-500/30 border-t-primary-500 rounded-full"
        />
      </div>
    )
  }

  if (!user) {
    return null
  }

  // Check if user is admin - show helpful message if not
  if (!user.is_admin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950 p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.4 }}
        >
          <Card className="p-8 max-w-md text-center">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring' }}
              className="w-20 h-20 mx-auto mb-6 rounded-full bg-warning-500/20 flex items-center justify-center"
            >
              <ShieldX className="w-10 h-10 text-warning-400" />
            </motion.div>

            <h2 className="text-2xl font-bold text-white mb-2">Admin Access Required</h2>
            <p className="text-gray-400 mb-6">
              You need administrator privileges to access this area.
              Please login with an admin account.
            </p>

            <div className="bg-gray-800/50 rounded-xl p-4 mb-6 text-left">
              <p className="text-sm text-gray-500 mb-3 font-medium">Default Admin Credentials:</p>
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-gray-300">
                  <Mail className="w-4 h-4 text-primary-400" />
                  <span className="text-sm font-mono">admin@example.com</span>
                </div>
                <div className="flex items-center gap-2 text-gray-300">
                  <Key className="w-4 h-4 text-primary-400" />
                  <span className="text-sm font-mono">admin123</span>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <Button
                variant="primary"
                onClick={() => {
                  logout()
                  router.push('/login')
                }}
                className="w-full"
              >
                Login as Admin
              </Button>
              <Button
                variant="ghost"
                onClick={() => router.push('/')}
                className="w-full"
              >
                Back to Home
              </Button>
            </div>

            <p className="text-xs text-gray-500 mt-4">
              Logged in as: {user.email}
            </p>
          </Card>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Mobile sidebar backdrop */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <motion.div
        initial={false}
        animate={{
          width: collapsed ? 80 : 256,
        }}
        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          'fixed inset-y-0 left-0 z-50 bg-gray-900/95 backdrop-blur-md',
          'border-r border-gray-800/50 flex flex-col',
          'transform lg:translate-x-0 transition-transform duration-300',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-800/50">
          <Link
            href="/admin"
            className="flex items-center gap-3 text-white overflow-hidden"
          >
            <motion.div
              whileHover={{ scale: 1.1, rotate: 5 }}
              className="p-2 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 shadow-lg shadow-primary-500/25"
            >
              <Tv className="w-5 h-5" />
            </motion.div>
            <AnimatePresence mode="wait">
              {!collapsed && (
                <motion.span
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  className="text-lg font-bold whitespace-nowrap"
                >
                  SubManager
                </motion.span>
              )}
            </AnimatePresence>
          </Link>
          <div className="flex items-center gap-2">
            {/* Collapse button (desktop) */}
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setCollapsed(!collapsed)}
              className="hidden lg:flex p-2 rounded-lg hover:bg-gray-800/50 text-gray-400 hover:text-white transition-colors"
            >
              <motion.div
                animate={{ rotate: collapsed ? 180 : 0 }}
                transition={{ duration: 0.3 }}
              >
                <ChevronLeft className="w-4 h-4" />
              </motion.div>
            </motion.button>
            {/* Close button (mobile) */}
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-2 rounded-lg hover:bg-gray-800/50 text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </motion.button>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navigation.map((item, index) => {
            const isActive =
              pathname === item.href ||
              (item.href !== '/admin' && pathname.startsWith(item.href))
            const Icon = item.icon

            return (
              <motion.div
                key={item.name}
                custom={index}
                variants={sidebarItemVariants}
                initial="initial"
                animate="animate"
              >
                <Link
                  href={item.href}
                  onClick={() => setSidebarOpen(false)}
                  className={cn(
                    'group flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium transition-all duration-200',
                    'relative overflow-hidden',
                    isActive
                      ? 'bg-gradient-to-r from-primary-600/90 to-primary-500/90 text-white shadow-lg shadow-primary-500/20'
                      : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
                  )}
                >
                  {/* Active indicator glow */}
                  {isActive && (
                    <motion.div
                      layoutId="activeIndicator"
                      className="absolute inset-0 bg-gradient-to-r from-primary-600 to-primary-500 -z-10"
                      transition={{ duration: 0.3 }}
                    />
                  )}

                  <motion.div
                    whileHover={{ scale: 1.1 }}
                    className={cn(
                      'flex-shrink-0 p-1.5 rounded-lg transition-colors',
                      isActive
                        ? 'bg-white/10'
                        : 'bg-gray-800/50 group-hover:bg-gray-700/50'
                    )}
                  >
                    <Icon className="w-4 h-4" />
                  </motion.div>

                  <AnimatePresence mode="wait">
                    {!collapsed && (
                      <motion.span
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: 'auto' }}
                        exit={{ opacity: 0, width: 0 }}
                        className="whitespace-nowrap text-sm"
                      >
                        {item.name}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </Link>
              </motion.div>
            )
          })}
        </nav>

        {/* User section */}
        <div className="p-3 border-t border-gray-800/50">
          <div className="flex items-center gap-3 p-2 rounded-xl bg-gray-800/30">
            <motion.div
              whileHover={{ scale: 1.05 }}
              className="flex-shrink-0 w-10 h-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white font-bold shadow-lg shadow-primary-500/20"
            >
              {user.name?.charAt(0) || user.email.charAt(0).toUpperCase()}
            </motion.div>
            <AnimatePresence mode="wait">
              {!collapsed && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: 'auto' }}
                  exit={{ opacity: 0, width: 0 }}
                  className="flex-1 min-w-0 overflow-hidden"
                >
                  <p className="text-sm font-medium text-white truncate">
                    {user.name || 'Admin'}
                  </p>
                  <p className="text-xs text-gray-400 truncate">
                    {user.email}
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
            <motion.button
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                logout()
                router.push('/login')
              }}
              className="flex-shrink-0 p-2 rounded-lg hover:bg-gray-700/50 text-gray-400 hover:text-danger-400 transition-colors"
              title="Logout"
            >
              <LogOut className="w-4 h-4" />
            </motion.button>
          </div>
        </div>
      </motion.div>

      {/* Main content */}
      <div
        className={cn(
          'transition-all duration-300',
          collapsed ? 'lg:pl-20' : 'lg:pl-64'
        )}
      >
        {/* Top bar (mobile) */}
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="sticky top-0 z-40 flex items-center h-16 px-4 bg-gray-900/80 backdrop-blur-md border-b border-gray-800/50 lg:hidden"
        >
          <motion.button
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.9 }}
            onClick={() => setSidebarOpen(true)}
            className="p-2 rounded-lg hover:bg-gray-800/50 text-gray-400 hover:text-white transition-colors"
          >
            <Menu className="w-5 h-5" />
          </motion.button>
          <div className="ml-4 flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-gradient-to-br from-primary-500 to-primary-600">
              <Tv className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold text-white">SubManager</span>
          </div>
        </motion.div>

        {/* Page content */}
        <main className="p-4 lg:p-6">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {children}
          </motion.div>
        </main>
      </div>
    </div>
  )
}
