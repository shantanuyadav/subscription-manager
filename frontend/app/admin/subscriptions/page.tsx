'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { useSearchParams } from 'next/navigation'
import {
  FileText,
  Plus,
  Tv,
  Film,
  Calendar,
  DollarSign,
  RefreshCw,
  XCircle,
  Clock,
  Filter,
  Search,
  Eye,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react'
import {
  getSubscriptions,
  cancelSubscription,
  renewSubscription,
  type Subscription,
  type ServiceType,
  type SubscriptionStatus,
} from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { SubscriptionModal } from '@/components/modals/SubscriptionModal'
import { staggerContainer, tableRowAnimation } from '@/lib/animations'
import toast from 'react-hot-toast'

export default function SubscriptionsPage() {
  const searchParams = useSearchParams()
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [loading, setLoading] = useState(true)
  const [typeFilter, setTypeFilter] = useState<ServiceType | ''>(searchParams.get('type') as ServiceType || '')
  const [statusFilter, setStatusFilter] = useState<SubscriptionStatus | ''>(searchParams.get('status') as SubscriptionStatus || '')
  const [expiringFilter, setExpiringFilter] = useState(searchParams.get('expiring') === 'true')

  // Modal states
  const [showModal, setShowModal] = useState(false)
  const [editSubscription, setEditSubscription] = useState<Subscription | null>(null)
  const [showCancelDialog, setShowCancelDialog] = useState(false)
  const [cancelTarget, setCancelTarget] = useState<Subscription | null>(null)
  const [showRenewModal, setShowRenewModal] = useState(false)
  const [renewTarget, setRenewTarget] = useState<Subscription | null>(null)
  const [renewMonths, setRenewMonths] = useState('1')

  useEffect(() => {
    loadSubscriptions()
  }, [typeFilter, statusFilter, expiringFilter])

  async function loadSubscriptions() {
    try {
      setLoading(true)
      const data = await getSubscriptions({
        service_type: typeFilter || undefined,
        status: statusFilter || undefined,
        expiring_within_days: expiringFilter ? 7 : undefined,
        limit: 100,
      })
      setSubscriptions(data)
    } catch (err) {
      console.error('Failed to load subscriptions:', err)
      toast.error('Failed to load subscriptions')
    } finally {
      setLoading(false)
    }
  }

  async function handleCancel() {
    if (!cancelTarget) return
    try {
      await cancelSubscription(cancelTarget.id)
      toast.success('Subscription cancelled successfully')
      loadSubscriptions()
    } catch (err) {
      console.error('Failed to cancel subscription:', err)
      toast.error('Failed to cancel subscription')
    } finally {
      setShowCancelDialog(false)
      setCancelTarget(null)
    }
  }

  async function handleRenew() {
    if (!renewTarget) return
    try {
      await renewSubscription(renewTarget.id, parseInt(renewMonths))
      toast.success(`Subscription renewed for ${renewMonths} months`)
      loadSubscriptions()
    } catch (err) {
      console.error('Failed to renew subscription:', err)
      toast.error('Failed to renew subscription')
    } finally {
      setShowRenewModal(false)
      setRenewTarget(null)
      setRenewMonths('1')
    }
  }

  const getDaysRemaining = (endDate: string) => {
    return Math.ceil((new Date(endDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24))
  }

  const statusVariants: Record<SubscriptionStatus, 'success' | 'danger' | 'warning' | 'secondary' | 'primary'> = {
    active: 'success',
    expired: 'danger',
    cancelled: 'secondary',
    pending: 'warning',
    trial: 'primary',
  }

  // Stats
  const totalActive = subscriptions.filter(s => s.status === 'active').length
  const totalExpiring = subscriptions.filter(s => s.status === 'active' && getDaysRemaining(s.end_date) <= 7 && getDaysRemaining(s.end_date) > 0).length
  const totalRevenue = subscriptions.filter(s => s.status === 'active').reduce((sum, s) => sum + (Number(s.price) || 0), 0)

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary-500/20">
              <FileText className="w-6 h-6 text-primary-400" />
            </div>
            Subscriptions
          </h1>
          <p className="text-gray-400 mt-1">Manage IPTV and Plex subscriptions</p>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setEditSubscription(null)
            setShowModal(true)
          }}
        >
          New Subscription
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-success-600/20">
              <RefreshCw className="w-5 h-5 text-success-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{totalActive}</p>
              <p className="text-sm text-gray-400">Active Subscriptions</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-warning-600/20">
              <AlertTriangle className="w-5 h-5 text-warning-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-warning-400">{totalExpiring}</p>
              <p className="text-sm text-gray-400">Expiring Soon (7 days)</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-primary-600/20">
              <DollarSign className="w-5 h-5 text-primary-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-success-400">${totalRevenue.toFixed(2)}</p>
              <p className="text-sm text-gray-400">Active Revenue</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex items-center gap-2 text-gray-400">
            <Filter className="w-4 h-4" />
            <span className="text-sm font-medium">Filters:</span>
          </div>
          <Select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as ServiceType | '')}
            options={[
              { value: '', label: 'All Types' },
              { value: 'iptv', label: 'IPTV' },
              { value: 'plex', label: 'Plex' },
            ]}
            className="w-40"
          />
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as SubscriptionStatus | '')}
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'active', label: 'Active' },
              { value: 'expired', label: 'Expired' },
              { value: 'pending', label: 'Pending' },
              { value: 'trial', label: 'Trial' },
              { value: 'cancelled', label: 'Cancelled' },
            ]}
            className="w-40"
          />
          <label className="flex items-center gap-2 px-4 py-2 bg-gray-700/50 rounded-lg cursor-pointer hover:bg-gray-700 transition-colors">
            <input
              type="checkbox"
              checked={expiringFilter}
              onChange={(e) => setExpiringFilter(e.target.checked)}
              className="rounded bg-gray-700 border-gray-600 text-primary-600 focus:ring-primary-500"
            />
            <Clock className="w-4 h-4 text-warning-400" />
            <span className="text-sm text-gray-300">Expiring Soon</span>
          </label>
        </div>
      </Card>

      {/* Table */}
      <Card>
        {loading ? (
          <div className="p-6 space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton variant="circular" width={40} height={40} />
                <div className="flex-1 space-y-2">
                  <Skeleton variant="text" height={16} width="30%" />
                  <Skeleton variant="text" height={12} width="20%" />
                </div>
                <Skeleton variant="rounded" height={24} width={80} />
              </div>
            ))}
          </div>
        ) : subscriptions.length === 0 ? (
          <motion.div
            className="flex flex-col items-center justify-center h-64 text-gray-400"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <FileText className="w-16 h-16 mb-4 opacity-50" />
            <p className="text-lg">No subscriptions found</p>
            <Button
              variant="ghost"
              className="mt-4"
              onClick={() => setShowModal(true)}
            >
              Create your first subscription →
            </Button>
          </motion.div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-700/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Client</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Service</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Server</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Period</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Price</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Days Left</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <motion.tbody
                className="divide-y divide-gray-700/50"
                variants={staggerContainer}
                initial="initial"
                animate="animate"
              >
                {subscriptions.map((sub, index) => {
                  const daysLeft = getDaysRemaining(sub.end_date)
                  const daysColor = daysLeft <= 0 ? 'text-danger-400' : daysLeft <= 7 ? 'text-warning-400' : 'text-success-400'

                  return (
                    <motion.tr
                      key={sub.id}
                      variants={tableRowAnimation}
                      custom={index}
                      className="hover:bg-gray-700/30 transition-colors"
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-white">{sub.client?.name || 'Unknown'}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {sub.service_type === 'iptv' ? (
                            <Tv className="w-4 h-4 text-primary-400" />
                          ) : (
                            <Film className="w-4 h-4 text-warning-400" />
                          )}
                          <span className="text-sm text-white uppercase">{sub.service_type}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-400">
                          {sub.iptv_server?.name || sub.plex_server?.name || '-'}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-white">{new Date(sub.start_date).toLocaleDateString()}</div>
                        <div className="text-sm text-gray-400">to {new Date(sub.end_date).toLocaleDateString()}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="text-sm text-success-400 font-medium">${(Number(sub.price) || 0).toFixed(2)}</span>
                        <span className="text-sm text-gray-500">/{sub.duration_months}mo</span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <StatusBadge status={sub.status} />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`text-sm font-medium ${daysColor}`}>
                          {daysLeft <= 0 ? 'Expired' : `${daysLeft} days`}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            icon={<Eye className="w-4 h-4" />}
                            onClick={() => {
                              setEditSubscription(sub)
                              setShowModal(true)
                            }}
                          >
                            Edit
                          </Button>
                          {sub.status === 'active' && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                icon={<RotateCcw className="w-4 h-4" />}
                                onClick={() => {
                                  setRenewTarget(sub)
                                  setShowRenewModal(true)
                                }}
                              >
                                Renew
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                icon={<XCircle className="w-4 h-4" />}
                                onClick={() => {
                                  setCancelTarget(sub)
                                  setShowCancelDialog(true)
                                }}
                              >
                                Cancel
                              </Button>
                            </>
                          )}
                          {(sub.status === 'expired' || sub.status === 'cancelled') && (
                            <Button
                              variant="success"
                              size="sm"
                              icon={<RotateCcw className="w-4 h-4" />}
                              onClick={() => {
                                setRenewTarget(sub)
                                setShowRenewModal(true)
                              }}
                            >
                              Reactivate
                            </Button>
                          )}
                        </div>
                      </td>
                    </motion.tr>
                  )
                })}
              </motion.tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Subscription Modal */}
      <SubscriptionModal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false)
          setEditSubscription(null)
        }}
        subscription={editSubscription}
        onSuccess={loadSubscriptions}
      />

      {/* Cancel Dialog */}
      <ConfirmDialog
        isOpen={showCancelDialog}
        onClose={() => {
          setShowCancelDialog(false)
          setCancelTarget(null)
        }}
        onConfirm={handleCancel}
        title="Cancel Subscription"
        message={`Are you sure you want to cancel the subscription for ${cancelTarget?.client?.name}? This action cannot be undone.`}
        confirmText="Cancel Subscription"
        variant="danger"
      />

      {/* Renew Modal */}
      <Modal
        isOpen={showRenewModal}
        onClose={() => {
          setShowRenewModal(false)
          setRenewTarget(null)
          setRenewMonths('1')
        }}
        title="Renew Subscription"
        description={`Extend subscription for ${renewTarget?.client?.name}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowRenewModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleRenew} icon={<RotateCcw className="w-4 h-4" />}>
              Renew
            </Button>
          </>
        }
      >
        <Select
          label="Duration"
          value={renewMonths}
          onChange={(e) => setRenewMonths(e.target.value)}
          options={[
            { value: '1', label: '1 Month' },
            { value: '3', label: '3 Months' },
            { value: '6', label: '6 Months' },
            { value: '12', label: '12 Months' },
          ]}
          icon={<Calendar className="w-4 h-4" />}
        />
      </Modal>
    </motion.div>
  )
}
