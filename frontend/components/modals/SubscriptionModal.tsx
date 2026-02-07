'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Calendar, DollarSign, Server, User, Tv, Film, Key, RefreshCw } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import {
  createSubscription,
  updateSubscription,
  getClients,
  getIPTVServers,
  getPlexServers,
  Subscription,
  Client,
  IPTVServer,
  PlexServer,
  ServiceType,
} from '@/lib/api'
import toast from 'react-hot-toast'

interface SubscriptionModalProps {
  isOpen: boolean
  onClose: () => void
  subscription?: Subscription | null
  onSuccess?: () => void
  preselectedClientId?: string
}

const serviceTypeOptions = [
  { value: 'iptv', label: 'IPTV' },
  { value: 'plex', label: 'Plex' },
]

const statusOptions = [
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Pending' },
  { value: 'expired', label: 'Expired' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'trial', label: 'Trial' },
]

const durationOptions = [
  { value: '1', label: '1 Month' },
  { value: '3', label: '3 Months' },
  { value: '6', label: '6 Months' },
  { value: '12', label: '12 Months' },
]

export function SubscriptionModal({
  isOpen,
  onClose,
  subscription,
  onSuccess,
  preselectedClientId,
}: SubscriptionModalProps) {
  const [loading, setLoading] = useState(false)
  const [clients, setClients] = useState<Client[]>([])
  const [iptvServers, setIptvServers] = useState<IPTVServer[]>([])
  const [plexServers, setPlexServers] = useState<PlexServer[]>([])
  const [formData, setFormData] = useState({
    client_id: '',
    service_type: 'iptv' as ServiceType,
    iptv_server_id: '',
    plex_server_id: '',
    status: 'active',
    start_date: new Date().toISOString().split('T')[0],
    duration_months: 1,
    price: 0,
    auto_renew: false,
    username: '',
    password: '',
    plex_email: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (isOpen) {
      loadData()
    }
  }, [isOpen])

  useEffect(() => {
    if (subscription) {
      setFormData({
        client_id: subscription.client_id || '',
        service_type: subscription.service_type || 'iptv',
        iptv_server_id: subscription.iptv_server_id || '',
        plex_server_id: subscription.plex_server_id || '',
        status: subscription.status || 'active',
        start_date: subscription.start_date?.split('T')[0] || new Date().toISOString().split('T')[0],
        duration_months: subscription.duration_months || 1,
        price: subscription.price || 0,
        auto_renew: subscription.auto_renew || false,
        username: subscription.username || '',
        password: subscription.password || '',
        plex_email: subscription.plex_email || '',
      })
    } else {
      setFormData({
        client_id: preselectedClientId || '',
        service_type: 'iptv',
        iptv_server_id: '',
        plex_server_id: '',
        status: 'active',
        start_date: new Date().toISOString().split('T')[0],
        duration_months: 1,
        price: 0,
        auto_renew: false,
        username: '',
        password: '',
        plex_email: '',
      })
    }
    setErrors({})
  }, [subscription, isOpen, preselectedClientId])

  const loadData = async () => {
    try {
      const [clientsData, iptvData, plexData] = await Promise.all([
        getClients({ limit: 500 }),
        getIPTVServers(true),
        getPlexServers(true),
      ])
      setClients(clientsData)
      setIptvServers(iptvData)
      setPlexServers(plexData)
    } catch (error) {
      console.error('Failed to load data:', error)
    }
  }

  const calculateEndDate = () => {
    const start = new Date(formData.start_date)
    start.setMonth(start.getMonth() + formData.duration_months)
    return start.toISOString().split('T')[0]
  }

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (!formData.client_id) newErrors.client_id = 'Client is required'
    if (!formData.start_date) newErrors.start_date = 'Start date is required'
    if (formData.price < 0) newErrors.price = 'Price must be positive'
    if (formData.service_type === 'iptv' && !formData.iptv_server_id) {
      newErrors.iptv_server_id = 'IPTV server is required'
    }
    if (formData.service_type === 'plex' && !formData.plex_server_id) {
      newErrors.plex_server_id = 'Plex server is required'
    }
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
        end_date: calculateEndDate(),
        iptv_server_id: formData.service_type === 'iptv' ? formData.iptv_server_id : undefined,
        plex_server_id: formData.service_type === 'plex' ? formData.plex_server_id : undefined,
      }

      if (subscription) {
        await updateSubscription(subscription.id, data)
        toast.success('Subscription updated successfully')
      } else {
        await createSubscription(data)
        toast.success('Subscription created successfully')
      }
      onSuccess?.()
      onClose()
    } catch (error: any) {
      toast.error(error.message || 'Failed to save subscription')
    } finally {
      setLoading(false)
    }
  }

  const clientOptions = clients.map((c) => ({ value: c.id, label: c.name }))
  const iptvServerOptions = iptvServers.map((s) => ({
    value: s.id,
    label: `${s.name} ($${s.monthly_price}/mo)`,
  }))
  const plexServerOptions = plexServers.map((s) => ({
    value: s.id,
    label: `${s.name} ($${s.monthly_price}/mo)`,
  }))

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={subscription ? 'Edit Subscription' : 'New Subscription'}
      description={subscription ? 'Update subscription details' : 'Create a new subscription for a client'}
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
          >
            {subscription ? 'Save Changes' : 'Create Subscription'}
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
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <Select
            label="Service Type"
            value={formData.service_type}
            onChange={(e) => setFormData({ ...formData, service_type: e.target.value as ServiceType })}
            options={serviceTypeOptions}
            icon={formData.service_type === 'iptv' ? <Tv className="w-4 h-4" /> : <Film className="w-4 h-4" />}
          />
          {formData.service_type === 'iptv' ? (
            <Select
              label="IPTV Server"
              value={formData.iptv_server_id}
              onChange={(e) => setFormData({ ...formData, iptv_server_id: e.target.value })}
              options={iptvServerOptions}
              placeholder="Select server"
              error={errors.iptv_server_id}
              icon={<Server className="w-4 h-4" />}
            />
          ) : (
            <Select
              label="Plex Server"
              value={formData.plex_server_id}
              onChange={(e) => setFormData({ ...formData, plex_server_id: e.target.value })}
              options={plexServerOptions}
              placeholder="Select server"
              error={errors.plex_server_id}
              icon={<Server className="w-4 h-4" />}
            />
          )}
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          <Input
            label="Start Date"
            type="date"
            value={formData.start_date}
            onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
            error={errors.start_date}
            icon={<Calendar className="w-4 h-4" />}
          />
          <Select
            label="Duration"
            value={formData.duration_months.toString()}
            onChange={(e) => setFormData({ ...formData, duration_months: parseInt(e.target.value) })}
            options={durationOptions}
          />
          <Input
            label="Price"
            type="number"
            step="0.01"
            value={formData.price.toString()}
            onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
            error={errors.price}
            icon={<DollarSign className="w-4 h-4" />}
          />
        </motion.div>

        {formData.service_type === 'iptv' ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
          >
            <Input
              label="IPTV Username"
              placeholder="subscription_username"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              icon={<User className="w-4 h-4" />}
            />
            <Input
              label="IPTV Password"
              placeholder="subscription_password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              icon={<Key className="w-4 h-4" />}
            />
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.25 }}
          >
            <Input
              label="Plex Email"
              type="email"
              placeholder="user@example.com"
              value={formData.plex_email}
              onChange={(e) => setFormData({ ...formData, plex_email: e.target.value })}
              icon={<User className="w-4 h-4" />}
            />
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="grid grid-cols-1 md:grid-cols-2 gap-4"
        >
          <Select
            label="Status"
            value={formData.status}
            onChange={(e) => setFormData({ ...formData, status: e.target.value })}
            options={statusOptions}
          />
          <div className="flex items-center gap-3 pt-7">
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={formData.auto_renew}
                onChange={(e) => setFormData({ ...formData, auto_renew: e.target.checked })}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-700 peer-focus:ring-4 peer-focus:ring-primary-500/20 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600"></div>
              <span className="ms-3 text-sm font-medium text-gray-300 flex items-center gap-2">
                <RefreshCw className="w-4 h-4" />
                Auto Renew
              </span>
            </label>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="p-4 bg-gray-700/30 rounded-lg border border-gray-600/30"
        >
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-400">End Date:</span>
            <span className="font-medium text-white">{calculateEndDate()}</span>
          </div>
        </motion.div>
      </form>
    </Modal>
  )
}
