'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Calendar, User, MessageSquare, FileText, Phone } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import {
  createFollowUp,
  updateFollowUp,
  getClients,
  FollowUp,
  Client,
  FollowUpStatus,
} from '@/lib/api'
import toast from 'react-hot-toast'

interface FollowUpModalProps {
  isOpen: boolean
  onClose: () => void
  followUp?: FollowUp | null
  onSuccess?: () => void
  preselectedClientId?: string
}

const statusOptions = [
  { value: 'pending', label: 'Pending' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'responded', label: 'Responded' },
  { value: 'converted', label: 'Converted' },
  { value: 'not_interested', label: 'Not Interested' },
  { value: 'no_response', label: 'No Response' },
]

const reasonOptions = [
  { value: 'subscription_expiring', label: 'Subscription Expiring' },
  { value: 'payment_reminder', label: 'Payment Reminder' },
  { value: 'new_service_offer', label: 'New Service Offer' },
  { value: 'feedback_request', label: 'Feedback Request' },
  { value: 'technical_support', label: 'Technical Support' },
  { value: 'retention', label: 'Retention Call' },
  { value: 'upsell', label: 'Upsell Opportunity' },
  { value: 'other', label: 'Other' },
]

export function FollowUpModal({
  isOpen,
  onClose,
  followUp,
  onSuccess,
  preselectedClientId,
}: FollowUpModalProps) {
  const [loading, setLoading] = useState(false)
  const [clients, setClients] = useState<Client[]>([])
  const [formData, setFormData] = useState({
    client_id: '',
    reason: 'subscription_expiring',
    status: 'pending' as FollowUpStatus,
    due_date: new Date().toISOString().split('T')[0],
    notes: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (isOpen) {
      loadClients()
    }
  }, [isOpen])

  useEffect(() => {
    if (followUp) {
      setFormData({
        client_id: followUp.client_id || '',
        reason: followUp.reason || 'subscription_expiring',
        status: followUp.status || 'pending',
        due_date: followUp.due_date?.split('T')[0] || new Date().toISOString().split('T')[0],
        notes: followUp.notes || '',
      })
    } else {
      // Set due date to tomorrow by default
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      setFormData({
        client_id: preselectedClientId || '',
        reason: 'subscription_expiring',
        status: 'pending',
        due_date: tomorrow.toISOString().split('T')[0],
        notes: '',
      })
    }
    setErrors({})
  }, [followUp, isOpen, preselectedClientId])

  const loadClients = async () => {
    try {
      const clientsData = await getClients({ limit: 500 })
      setClients(clientsData)
    } catch (error) {
      console.error('Failed to load clients:', error)
    }
  }

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.client_id) newErrors.client_id = 'Client is required'
    if (!formData.reason) newErrors.reason = 'Reason is required'
    if (!formData.due_date) newErrors.due_date = 'Due date is required'
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      if (followUp) {
        await updateFollowUp(followUp.id, formData)
        toast.success('Follow-up updated successfully')
      } else {
        await createFollowUp(formData)
        toast.success('Follow-up scheduled successfully')
      }
      onSuccess?.()
      onClose()
    } catch (error: any) {
      toast.error(error.message || 'Failed to save follow-up')
    } finally {
      setLoading(false)
    }
  }

  const clientOptions = clients.map((c) => ({ value: c.id, label: c.name }))

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={followUp ? 'Edit Follow-up' : 'Schedule Follow-up'}
      description={followUp ? 'Update follow-up details' : 'Schedule a follow-up reminder for a client'}
      size="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            isLoading={loading}
            icon={<Phone className="w-4 h-4" />}
          >
            {followUp ? 'Save Changes' : 'Schedule Follow-up'}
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
            onChange={(e) => setFormData({ ...formData, client_id: e.target.value })}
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
            label="Reason"
            value={formData.reason}
            onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
            options={reasonOptions}
            error={errors.reason}
            icon={<MessageSquare className="w-4 h-4" />}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <Input
            label="Due Date"
            type="date"
            value={formData.due_date}
            onChange={(e) => setFormData({ ...formData, due_date: e.target.value })}
            error={errors.due_date}
            icon={<Calendar className="w-4 h-4" />}
          />
          <Select
            label="Status"
            value={formData.status}
            onChange={(e) => setFormData({ ...formData, status: e.target.value as FollowUpStatus })}
            options={statusOptions}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <Textarea
            label="Notes"
            placeholder="Any notes for this follow-up..."
            value={formData.notes}
            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
            rows={3}
          />
        </motion.div>
      </form>
    </Modal>
  )
}
