'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  CreditCard,
  Plus,
  DollarSign,
  Filter,
  Eye,
  Edit3,
  TrendingUp,
  Wallet,
  CheckCircle,
  Clock,
  Banknote,
  Bitcoin,
  Smartphone,
} from 'lucide-react'
import {
  getPayments,
  type Payment,
  type PaymentStatus,
  type PaymentMethod,
} from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { AnimatedCounter } from '@/components/ui/AnimatedCounter'
import { PaymentModal } from '@/components/modals/PaymentModal'
import { staggerContainer, tableRowAnimation } from '@/lib/animations'
import toast from 'react-hot-toast'

const methodIcons: Record<PaymentMethod, React.ReactNode> = {
  cash: <Banknote className="w-4 h-4" />,
  paypal: <Wallet className="w-4 h-4" />,
  credit_card: <CreditCard className="w-4 h-4" />,
  crypto: <Bitcoin className="w-4 h-4" />,
  bank_transfer: <DollarSign className="w-4 h-4" />,
  venmo: <Smartphone className="w-4 h-4" />,
  cashapp: <DollarSign className="w-4 h-4" />,
  zelle: <Smartphone className="w-4 h-4" />,
  other: <Wallet className="w-4 h-4" />,
}

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<PaymentStatus | ''>('')
  const [methodFilter, setMethodFilter] = useState<PaymentMethod | ''>('')

  // Modal states
  const [showModal, setShowModal] = useState(false)
  const [editPayment, setEditPayment] = useState<Payment | null>(null)

  useEffect(() => {
    loadPayments()
  }, [statusFilter, methodFilter])

  async function loadPayments() {
    try {
      setLoading(true)
      const data = await getPayments({
        status: statusFilter || undefined,
        method: methodFilter || undefined,
        limit: 100,
      })
      setPayments(data)
    } catch (err) {
      console.error('Failed to load payments:', err)
      toast.error('Failed to load payments')
    } finally {
      setLoading(false)
    }
  }

  const totalRevenue = payments
    .filter(p => p.status === 'completed')
    .reduce((sum, p) => sum + p.amount, 0)

  const pendingAmount = payments
    .filter(p => p.status === 'pending')
    .reduce((sum, p) => sum + p.amount, 0)

  const statusVariants: Record<PaymentStatus, 'warning' | 'success' | 'danger' | 'secondary' | 'primary'> = {
    pending: 'warning',
    completed: 'success',
    failed: 'danger',
    refunded: 'secondary',
    partial: 'primary',
  }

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
            <div className="p-2 rounded-lg bg-success-500/20">
              <CreditCard className="w-6 h-6 text-success-400" />
            </div>
            Payments
          </h1>
          <p className="text-gray-400 mt-1">Track all transactions</p>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setEditPayment(null)
            setShowModal(true)
          }}
        >
          Record Payment
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-6 bg-gradient-to-br from-success-600/20 to-success-500/5 border-success-500/20">
          <div className="flex items-center gap-4">
            <div className="p-4 rounded-xl bg-success-500/20">
              <TrendingUp className="w-6 h-6 text-success-400" />
            </div>
            <div>
              <p className="text-gray-400 text-sm">Total Revenue</p>
              <p className="text-3xl font-bold text-success-400">
                $<AnimatedCounter value={totalRevenue} decimals={2} />
              </p>
            </div>
          </div>
        </Card>
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-4 rounded-xl bg-primary-500/20">
              <Wallet className="w-6 h-6 text-primary-400" />
            </div>
            <div>
              <p className="text-gray-400 text-sm">Transactions</p>
              <p className="text-3xl font-bold text-white">
                <AnimatedCounter value={payments.length} />
              </p>
            </div>
          </div>
        </Card>
        <Card className="p-6">
          <div className="flex items-center gap-4">
            <div className="p-4 rounded-xl bg-warning-500/20">
              <Clock className="w-6 h-6 text-warning-400" />
            </div>
            <div>
              <p className="text-gray-400 text-sm">Pending</p>
              <p className="text-3xl font-bold text-warning-400">
                $<AnimatedCounter value={pendingAmount} decimals={2} />
              </p>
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
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PaymentStatus | '')}
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'pending', label: 'Pending' },
              { value: 'completed', label: 'Completed' },
              { value: 'failed', label: 'Failed' },
              { value: 'refunded', label: 'Refunded' },
              { value: 'partial', label: 'Partial' },
            ]}
            className="w-40"
          />
          <Select
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value as PaymentMethod | '')}
            options={[
              { value: '', label: 'All Methods' },
              { value: 'cash', label: 'Cash' },
              { value: 'paypal', label: 'PayPal' },
              { value: 'credit_card', label: 'Credit Card' },
              { value: 'crypto', label: 'Crypto' },
              { value: 'bank_transfer', label: 'Bank Transfer' },
              { value: 'venmo', label: 'Venmo' },
              { value: 'cashapp', label: 'CashApp' },
              { value: 'zelle', label: 'Zelle' },
              { value: 'other', label: 'Other' },
            ]}
            className="w-40"
          />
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
                  <Skeleton variant="text" height={20} width="20%" />
                </div>
                <Skeleton variant="rounded" height={24} width={80} />
                <Skeleton variant="rounded" height={24} width={60} />
              </div>
            ))}
          </div>
        ) : payments.length === 0 ? (
          <motion.div
            className="flex flex-col items-center justify-center h-64 text-gray-400"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <CreditCard className="w-16 h-16 mb-4 opacity-50" />
            <p className="text-lg">No payments found</p>
            <Button
              variant="ghost"
              className="mt-4"
              onClick={() => setShowModal(true)}
            >
              Record your first payment →
            </Button>
          </motion.div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-700/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Amount</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Method</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Reference</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <motion.tbody
                className="divide-y divide-gray-700/50"
                variants={staggerContainer}
                initial="initial"
                animate="animate"
              >
                {payments.map((payment, index) => (
                  <motion.tr
                    key={payment.id}
                    variants={tableRowAnimation}
                    custom={index}
                    className="hover:bg-gray-700/30 transition-colors"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-gray-400" />
                        <span className="text-sm text-white">{new Date(payment.payment_date).toLocaleDateString()}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-lg font-bold text-success-400">${(Number(payment.amount) || 0).toFixed(2)}</span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <div className="p-2 rounded-lg bg-gray-700/50">
                          {methodIcons[payment.payment_method]}
                        </div>
                        <span className="text-sm text-gray-300 capitalize">{payment.payment_method.replace('_', ' ')}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant={statusVariants[payment.status]}>
                        {payment.status === 'completed' && <CheckCircle className="w-3 h-3 mr-1" />}
                        {payment.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="text-sm text-gray-400 font-mono">
                        {payment.transaction_id || payment.reference_note || '-'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Edit3 className="w-4 h-4" />}
                          onClick={() => {
                            setEditPayment(payment)
                            setShowModal(true)
                          }}
                        >
                          Edit
                        </Button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </motion.tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Payment Modal */}
      <PaymentModal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false)
          setEditPayment(null)
        }}
        payment={editPayment}
        onSuccess={loadPayments}
      />
    </motion.div>
  )
}
