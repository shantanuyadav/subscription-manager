'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users,
  Search,
  Plus,
  Mail,
  Phone,
  MessageCircle,
  Eye,
  Edit,
  Trash2,
  DollarSign,
  FileText,
  Filter,
} from 'lucide-react'
import { getClients, deleteClient, type Client } from '@/lib/api'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Badge, StatusBadge } from '@/components/ui/Badge'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { SkeletonTableRow } from '@/components/ui/Skeleton'
import { ClientModal } from '@/components/modals/ClientModal'
import { cn } from '@/lib/utils'
import { staggerContainer, fadeInUp, tableRowAnimation } from '@/lib/animations'
import toast from 'react-hot-toast'

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingClient, setEditingClient] = useState<Client | null>(null)
  const [deleteConfirm, setDeleteConfirm] = useState<Client | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    loadClients()
  }, [search, statusFilter])

  async function loadClients() {
    try {
      setLoading(true)
      const data = await getClients({
        search: search || undefined,
        status: statusFilter || undefined,
        limit: 500,
      })
      setClients(data)
    } catch (err) {
      toast.error('Failed to load clients')
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!deleteConfirm) return
    setDeleting(true)
    try {
      await deleteClient(deleteConfirm.id)
      setClients(clients.filter((c) => c.id !== deleteConfirm.id))
      toast.success('Client deleted successfully')
      setDeleteConfirm(null)
    } catch (err) {
      toast.error('Failed to delete client')
    } finally {
      setDeleting(false)
    }
  }

  const statusOptions = [
    { value: '', label: 'All Statuses' },
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
    { value: 'pending', label: 'Pending' },
  ]

  return (
    <motion.div
      variants={staggerContainer}
      initial="initial"
      animate="animate"
      className="space-y-6"
    >
      {/* Header */}
      <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-primary-500/20">
            <Users className="w-6 h-6 text-primary-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Clients</h1>
            <p className="text-gray-400">Manage your customer base</p>
          </div>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setEditingClient(null)
            setShowModal(true)
          }}
        >
          Add Client
        </Button>
      </motion.div>

      {/* Filters */}
      <motion.div variants={fadeInUp}>
        <Card className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search by name, email, or phone..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                icon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="w-full sm:w-48">
              <Select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                options={statusOptions}
                icon={<Filter className="w-4 h-4" />}
              />
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Stats Bar */}
      <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary-500/20">
            <Users className="w-5 h-5 text-primary-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-white">{clients.length}</p>
            <p className="text-xs text-gray-400">Total Clients</p>
          </div>
        </Card>
        <Card className="p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-success-500/20">
            <Users className="w-5 h-5 text-success-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-white">
              {clients.filter((c) => c.status === 'active').length}
            </p>
            <p className="text-xs text-gray-400">Active</p>
          </div>
        </Card>
        <Card className="p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-warning-500/20">
            <DollarSign className="w-5 h-5 text-warning-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-white">
              ${clients.reduce((sum, c) => sum + (Number(c.total_spent) || 0), 0).toFixed(0)}
            </p>
            <p className="text-xs text-gray-400">Total Revenue</p>
          </div>
        </Card>
        <Card className="p-4 flex items-center gap-3">
          <div className="p-2 rounded-lg bg-cyan-500/20">
            <FileText className="w-5 h-5 text-cyan-400" />
          </div>
          <div>
            <p className="text-2xl font-bold text-white">
              {clients.reduce((sum, c) => sum + (Number(c.subscription_count) || 0), 0)}
            </p>
            <p className="text-xs text-gray-400">Subscriptions</p>
          </div>
        </Card>
      </motion.div>

      {/* Table */}
      <motion.div variants={fadeInUp}>
        <Card padding="none" className="overflow-hidden">
          {loading ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-800/50 border-b border-gray-700/50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Client</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Contact</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Discord</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Subs</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Total Spent</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700/50">
                  {[...Array(5)].map((_, i) => (
                    <SkeletonTableRow key={i} columns={7} />
                  ))}
                </tbody>
              </table>
            </div>
          ) : clients.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-400">
              <div className="p-4 rounded-full bg-gray-800/50 mb-4">
                <Users className="w-8 h-8" />
              </div>
              <p className="text-lg font-medium text-white mb-2">No clients found</p>
              <p className="text-sm text-gray-400 mb-4">
                {search || statusFilter ? 'Try adjusting your filters' : 'Get started by adding your first client'}
              </p>
              <Button
                variant="primary"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setShowModal(true)}
              >
                Add Client
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-800/50 border-b border-gray-700/50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Client</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Contact</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Discord</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Subs</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Total Spent</th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-700/50">
                  <AnimatePresence>
                    {clients.map((client, index) => (
                      <motion.tr
                        key={client.id}
                        variants={tableRowAnimation}
                        initial="initial"
                        animate="animate"
                        exit="exit"
                        custom={index}
                        className="hover:bg-gray-800/30 transition-colors group"
                      >
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            <motion.div
                              whileHover={{ scale: 1.1 }}
                              className="flex-shrink-0 h-10 w-10 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white font-bold shadow-lg shadow-primary-500/20"
                            >
                              {client.name.charAt(0).toUpperCase()}
                            </motion.div>
                            <div>
                              <div className="text-sm font-medium text-white">{client.name}</div>
                              <div className="text-xs text-gray-400">
                                Added {new Date(client.created_at).toLocaleDateString()}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="space-y-1">
                            {client.email && (
                              <div className="flex items-center gap-1.5 text-sm text-gray-300">
                                <Mail className="w-3.5 h-3.5 text-gray-500" />
                                {client.email}
                              </div>
                            )}
                            {client.phone && (
                              <div className="flex items-center gap-1.5 text-sm text-gray-300">
                                <Phone className="w-3.5 h-3.5 text-gray-500" />
                                {client.phone}
                              </div>
                            )}
                            {!client.email && !client.phone && (
                              <span className="text-sm text-gray-500">No contact info</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {client.discord_username ? (
                            <div className="flex items-center gap-1.5">
                              <MessageCircle className="w-4 h-4 text-primary-400" />
                              <span className="text-sm text-primary-400">@{client.discord_username}</span>
                            </div>
                          ) : (
                            <span className="text-sm text-gray-500">Not linked</span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <Badge variant="primary" size="sm">
                            {client.subscription_count}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className="text-sm font-medium text-success-400">
                            ${(Number(client.total_spent) || 0).toFixed(2)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <StatusBadge
                            status={client.status === 'active' ? 'active' : 'inactive'}
                          />
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => {
                                setEditingClient(client)
                                setShowModal(true)
                              }}
                              className="p-2 rounded-lg hover:bg-gray-700/50 text-gray-400 hover:text-warning-400 transition-colors"
                              title="Edit"
                            >
                              <Edit className="w-4 h-4" />
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.1 }}
                              whileTap={{ scale: 0.9 }}
                              onClick={() => setDeleteConfirm(client)}
                              className="p-2 rounded-lg hover:bg-gray-700/50 text-gray-400 hover:text-danger-400 transition-colors"
                              title="Delete"
                            >
                              <Trash2 className="w-4 h-4" />
                            </motion.button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </AnimatePresence>
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </motion.div>

      {/* Client Modal */}
      <ClientModal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false)
          setEditingClient(null)
        }}
        client={editingClient}
        onSuccess={loadClients}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleDelete}
        title="Delete Client"
        message={`Are you sure you want to delete "${deleteConfirm?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleting}
      />
    </motion.div>
  )
}
