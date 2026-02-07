'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { DollarSign, Calendar, CreditCard, User, FileText, Hash } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import {
  createPayment,
  updatePayment,
  getClients,
  getSubscriptions,
  Payment,
  Client,
  Subscription,
  PaymentMethod,
  PaymentStatus,
} from '@/lib/api'
import toast from 'react-hot-toast'

interface PaymentModalProps {
  isOpen: boolean
  onClose: () => void
  payment?: Payment | null
  onSuccess?: () => void
  preselectedClientId?: string
  preselectedSubscriptionId?: string
}

const paymentMethodOptions = [
  { value: 'cash', label: 'Cash' },
  { value: 'paypal', label: 'PayPal' },
  { value: 'credit_card', label: 'Credit Card' },
  { value: 'crypto', label: 'Cryptocurrency' },
  { value: 'bank_transfer', label: 'Bank Transfer' },
  { value: 'venmo', label: 'Venmo' },
  { value: 'cashapp', label: 'Cash App' },
  { value: 'zelle', label: 'Zelle' },
  { value: 'other', label: 'Other' },
]

const paymentStatusOptions = [
  { value: 'completed', label: 'Completed' },
  { value: 'pending', label: 'Pending' },
  { value: 'failed', label: 'Failed' },
  { value: 'refunded', label: 'Refunded' },
  { value: 'partial', label: 'Partial' },
]

export function PaymentModal({
  isOpen,
  onClose,
  payment,
  onSuccess,
  preselectedClientId,
  preselectedSubscriptionId,
}: PaymentModalProps) {
  const [loading, setLoading] = useState(false)
  const [clients, setClients] = useState<Client[]>([])
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [formData, setFormData] = useState({
    client_id: '',
    subscription_id: '',
    amount: 0,
    payment_method: 'paypal' as PaymentMethod,
    status: 'completed' as PaymentStatus,
    payment_date: new Date().toISOString().split('T')[0],
    transaction_id: '',
    reference_note: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (isOpen) {
      loadData()
    }
  }, [isOpen])

  useEffect(() => {
    if (payment) {
      setFormData({
        client_id: payment.client_id || '',
        subscription_id: payment.subscription_id || '',
        amount: payment.amount || 0,
        payment_method: payment.payment_method || 'paypal',
        status: payment.status || 'completed',
        payment_date: payment.payment_date?.split('T')[0] || new Date().toISOString().split('T')[0],
        transaction_id: payment.transaction_id || '',
        reference_note: payment.reference_note || '',
      })
    } else {
      setFormData({
        client_id: preselectedClientId || '',
        subscription_id: preselectedSubscriptionId || '',
        amount: 0,
        payment_method: 'paypal',
        status: 'completed',
        payment_date: new Date().toISOString().split('T')[0],
        transaction_id: '',
        reference_note: '',
      })
    }
    setErrors({})
  }, [payment, isOpen, preselectedClientId, preselectedSubscriptionId])

  // Load subscriptions when client changes
  useEffect(() => {
    if (formData.client_id) {
      loadClientSubscriptions(formData.client_id)
    } else {
      setSubscriptions([])
    }
  }, [formData.client_id])

  const loadData = async () => {
    try {
      const clientsData = await getClients({ limit: 500 })
      setClients(clientsData)
    } catch (error) {
      console.error('Failed to load clients:', error)
    }
  }

  const loadClientSubscriptions = async (clientId: string) => {
    try {
      const subsData = await getSubscriptions({ client_id: clientId, limit: 100 })
      setSubscriptions(subsData)
    } catch (error) {
      console.error('Failed to load subscriptions:', error)
    }
  }

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.client_id) newErrors.client_id = 'Client is required'
    if (formData.amount <= 0) newErrors.amount = 'Amount must be greater than 0'
    if (!formData.payment_date) newErrors.payment_date = 'Payment date is required'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      const data = {
        ...formData,
        subscription_id: formData.subscription_id || undefined,
      }

      if (payment) {
        await updatePayment(payment.id, data)
        toast.success('Payment updated successfully')
      } else {
        await createPayment(data)
        toast.success('Payment recorded successfully')
      }
      onSuccess?.()
      onClose()
    } catch (error: any) {
      toast.error(error.message || 'Failed to save payment')
    } finally {
      setLoading(false)
    }
  }

  const clientOptions = clients.map((c) => ({ value: c.id, label: c.name }))
  const subscriptionOptions = [
    { value: '', label: 'No subscription' },
    ...subscriptions.map((s) => ({
      value: s.id,
      label: `${s.service_type.toUpperCase()} - $${s.price} (${s.status})`,
    })),
  ]

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={payment ? 'Edit Payment' : 'Record Payment'}
      description={payment ? 'Update payment details' : 'Record a new payment from a client'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            isLoading={loading}
            icon={<DollarSign className="w-4 h-4" />}
          >
            {payment ? 'Save Changes' : 'Record Payment'}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Select
            label="Client"
            value={formData.client_id}
            onChange={(e) => setFormData({ ...formData, client_id: e.target.value, subscription_id: '' })}
            options={clientOptions}
            placeholder="Select a client"
            error={errors.client_id}
            icon={<User className="w-4 h-4" />}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <Select
            label="Subscription (Optional)"
            value={formData.subscription_id}
            onChange={(e) => setFormData({ ...formData, subscription_id: e.target.value })}
            options={subscriptionOptions}
            disabled={!formData.client_id}
            icon={<FileText className="w-4 h-4" />}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <Input
            label="Amount"
            type="number"
            step="0.01"
            value={formData.amount.toString()}
            onChange={(e) => setFormData({ ...formData, amount: parseFloat(e.target.value) || 0 })}
            error={errors.amount}
            icon={<DollarSign className="w-4 h-4" />}
          />
          <Input
            label="Payment Date"
            type="date"
            value={formData.payment_date}
            onChange={(e) => setFormData({ ...formData, payment_date: e.target.value })}
            error={errors.payment_date}
            icon={<Calendar className="w-4 h-4" />}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <Select
            label="Payment Method"
            value={formData.payment_method}
            onChange={(e) => setFormData({ ...formData, payment_method: e.target.value as PaymentMethod })}
            options={paymentMethodOptions}
            icon={<CreditCard className="w-4 h-4" />}
          />
          <Select
            label="Status"
            value={formData.status}
            onChange={(e) => setFormData({ ...formData, status: e.target.value as PaymentStatus })}
            options={paymentStatusOptions}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Input
            label="Transaction ID (Optional)"
            placeholder="e.g., PayPal transaction ID"
            value={formData.transaction_id}
            onChange={(e) => setFormData({ ...formData, transaction_id: e.target.value })}
            icon={<Hash className="w-4 h-4" />}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <Textarea
            label="Reference Note (Optional)"
            placeholder="Any notes about this payment..."
            value={formData.reference_note}
            onChange={(e) => setFormData({ ...formData, reference_note: e.target.value })}
            rows={2}
          />
        </motion.div>
      </form>
    </Modal>
  )
}
