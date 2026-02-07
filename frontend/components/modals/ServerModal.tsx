'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Server, Globe, Key, Users, DollarSign, FileText, Tv, Film, Hash } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import {
  createIPTVServer,
  updateIPTVServer,
  createPlexServer,
  updatePlexServer,
  IPTVServer,
  PlexServer,
} from '@/lib/api'
import toast from 'react-hot-toast'

type ServerType = 'iptv' | 'plex'

interface ServerModalProps {
  isOpen: boolean
  onClose: () => void
  serverType: ServerType
  server?: IPTVServer | PlexServer | null
  onSuccess?: () => void
}

export function ServerModal({
  isOpen,
  onClose,
  serverType,
  server,
  onSuccess,
}: ServerModalProps) {
  const [loading, setLoading] = useState(false)
  const [iptvForm, setIptvForm] = useState({
    name: '',
    description: '',
    host: '',
    port: 80,
    username: '',
    password: '',
    max_connections: 1,
    monthly_price: 0,
    is_active: true,
    notes: '',
  })
  const [plexForm, setPlexForm] = useState({
    name: '',
    description: '',
    server_url: '',
    plex_token: '',
    max_users: 1,
    monthly_price: 0,
    is_active: true,
    notes: '',
  })
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    if (server) {
      if (serverType === 'iptv') {
        const s = server as IPTVServer
        setIptvForm({
          name: s.name || '',
          description: s.description || '',
          host: s.host || '',
          port: s.port || 80,
          username: s.username || '',
          password: s.password || '',
          max_connections: s.max_connections || 1,
          monthly_price: s.monthly_price || 0,
          is_active: s.is_active ?? true,
          notes: s.notes || '',
        })
      } else {
        const s = server as PlexServer
        setPlexForm({
          name: s.name || '',
          description: s.description || '',
          server_url: s.server_url || '',
          plex_token: s.plex_token || '',
          max_users: s.max_users || 1,
          monthly_price: s.monthly_price || 0,
          is_active: s.is_active ?? true,
          notes: s.notes || '',
        })
      }
    } else {
      setIptvForm({
        name: '',
        description: '',
        host: '',
        port: 80,
        username: '',
        password: '',
        max_connections: 1,
        monthly_price: 0,
        is_active: true,
        notes: '',
      })
      setPlexForm({
        name: '',
        description: '',
        server_url: '',
        plex_token: '',
        max_users: 1,
        monthly_price: 0,
        is_active: true,
        notes: '',
      })
    }
    setErrors({})
  }, [server, serverType, isOpen])

  const validate = () => {
    const newErrors: Record<string, string> = {}
    if (serverType === 'iptv') {
      if (!iptvForm.name.trim()) newErrors.name = 'Name is required'
      if (!iptvForm.host.trim()) newErrors.host = 'Host is required'
      if (iptvForm.port < 1 || iptvForm.port > 65535) newErrors.port = 'Invalid port'
      if (iptvForm.max_connections < 1) newErrors.max_connections = 'Must be at least 1'
    } else {
      if (!plexForm.name.trim()) newErrors.name = 'Name is required'
      if (!plexForm.server_url.trim()) newErrors.server_url = 'Server URL is required'
      if (plexForm.max_users < 1) newErrors.max_users = 'Must be at least 1'
    }
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    setLoading(true)
    try {
      if (serverType === 'iptv') {
        if (server) {
          await updateIPTVServer(server.id, iptvForm)
          toast.success('IPTV server updated successfully')
        } else {
          await createIPTVServer(iptvForm)
          toast.success('IPTV server created successfully')
        }
      } else {
        if (server) {
          await updatePlexServer(server.id, plexForm)
          toast.success('Plex server updated successfully')
        } else {
          await createPlexServer(plexForm)
          toast.success('Plex server created successfully')
        }
      }
      onSuccess?.()
      onClose()
    } catch (error: any) {
      toast.error(error.message || 'Failed to save server')
    } finally {
      setLoading(false)
    }
  }

  const isIPTV = serverType === 'iptv'
  const form = isIPTV ? iptvForm : plexForm
  const setForm = isIPTV ? setIptvForm : setPlexForm

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${server ? 'Edit' : 'Add'} ${isIPTV ? 'IPTV' : 'Plex'} Server`}
      description={`${server ? 'Update' : 'Configure a new'} ${isIPTV ? 'IPTV' : 'Plex'} server`}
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
            icon={isIPTV ? <Tv className="w-4 h-4" /> : <Film className="w-4 h-4" />}
          >
            {server ? 'Save Changes' : 'Add Server'}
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
          <Input
            label="Server Name"
            placeholder={isIPTV ? 'My IPTV Server' : 'My Plex Server'}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            error={errors.name}
            icon={<Server className="w-4 h-4" />}
          />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <Input
            label="Description"
            placeholder="Optional server description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            icon={<FileText className="w-4 h-4" />}
          />
        </motion.div>

        {isIPTV ? (
          <>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <Input
                label="Host"
                placeholder="iptv.example.com"
                value={iptvForm.host}
                onChange={(e) => setIptvForm({ ...iptvForm, host: e.target.value })}
                error={errors.host}
                icon={<Globe className="w-4 h-4" />}
              />
              <Input
                label="Port"
                type="number"
                placeholder="80"
                value={iptvForm.port.toString()}
                onChange={(e) => setIptvForm({ ...iptvForm, port: parseInt(e.target.value) || 80 })}
                error={errors.port}
                icon={<Hash className="w-4 h-4" />}
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <Input
                label="Admin Username"
                placeholder="admin"
                value={iptvForm.username}
                onChange={(e) => setIptvForm({ ...iptvForm, username: e.target.value })}
                icon={<Users className="w-4 h-4" />}
              />
              <Input
                label="Admin Password"
                type="password"
                placeholder="********"
                value={iptvForm.password}
                onChange={(e) => setIptvForm({ ...iptvForm, password: e.target.value })}
                icon={<Key className="w-4 h-4" />}
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <Input
                label="Max Connections"
                type="number"
                value={iptvForm.max_connections.toString()}
                onChange={(e) => setIptvForm({ ...iptvForm, max_connections: parseInt(e.target.value) || 1 })}
                error={errors.max_connections}
                icon={<Users className="w-4 h-4" />}
              />
              <Input
                label="Monthly Price ($)"
                type="number"
                step="0.01"
                value={iptvForm.monthly_price.toString()}
                onChange={(e) => setIptvForm({ ...iptvForm, monthly_price: parseFloat(e.target.value) || 0 })}
                icon={<DollarSign className="w-4 h-4" />}
              />
            </motion.div>
          </>
        ) : (
          <>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
            >
              <Input
                label="Server URL"
                placeholder="https://plex.example.com:32400"
                value={plexForm.server_url}
                onChange={(e) => setPlexForm({ ...plexForm, server_url: e.target.value })}
                error={errors.server_url}
                icon={<Globe className="w-4 h-4" />}
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.25 }}
            >
              <Input
                label="Plex Token"
                type="password"
                placeholder="Your Plex authentication token"
                value={plexForm.plex_token}
                onChange={(e) => setPlexForm({ ...plexForm, plex_token: e.target.value })}
                icon={<Key className="w-4 h-4" />}
              />
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <Input
                label="Max Users"
                type="number"
                value={plexForm.max_users.toString()}
                onChange={(e) => setPlexForm({ ...plexForm, max_users: parseInt(e.target.value) || 1 })}
                error={errors.max_users}
                icon={<Users className="w-4 h-4" />}
              />
              <Input
                label="Monthly Price ($)"
                type="number"
                step="0.01"
                value={plexForm.monthly_price.toString()}
                onChange={(e) => setPlexForm({ ...plexForm, monthly_price: parseFloat(e.target.value) || 0 })}
                icon={<DollarSign className="w-4 h-4" />}
              />
            </motion.div>
          </>
        )}

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="flex items-center gap-3"
        >
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-gray-700 peer-focus:ring-4 peer-focus:ring-primary-500/20 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-success-600"></div>
            <span className="ms-3 text-sm font-medium text-gray-300">Active</span>
          </label>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Textarea
            label="Notes"
            placeholder="Any additional notes..."
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            rows={3}
          />
        </motion.div>
      </form>
    </Modal>
  )
}
