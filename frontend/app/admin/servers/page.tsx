'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Server,
  Plus,
  Tv,
  Film,
  Globe,
  Users,
  DollarSign,
  Trash2,
  Edit3,
  Activity,
  Wifi,
  WifiOff,
} from 'lucide-react'
import {
  getIPTVServers,
  getPlexServers,
  deleteIPTVServer,
  deletePlexServer,
  type IPTVServer,
  type PlexServer,
} from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { ConfirmDialog } from '@/components/ui/Modal'
import { Skeleton } from '@/components/ui/Skeleton'
import { ServerModal } from '@/components/modals/ServerModal'
import { fadeInUp, staggerContainer } from '@/lib/animations'
import toast from 'react-hot-toast'

type Tab = 'iptv' | 'plex'

export default function ServersPage() {
  const [tab, setTab] = useState<Tab>('iptv')
  const [iptvServers, setIptvServers] = useState<IPTVServer[]>([])
  const [plexServers, setPlexServers] = useState<PlexServer[]>([])
  const [loading, setLoading] = useState(true)

  // Modal states
  const [showModal, setShowModal] = useState(false)
  const [editServer, setEditServer] = useState<IPTVServer | PlexServer | null>(null)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<{ type: Tab, server: IPTVServer | PlexServer } | null>(null)

  useEffect(() => {
    loadServers()
  }, [])

  async function loadServers() {
    try {
      setLoading(true)
      const [iptv, plex] = await Promise.all([
        getIPTVServers(),
        getPlexServers(),
      ])
      setIptvServers(iptv)
      setPlexServers(plex)
    } catch (err) {
      console.error('Failed to load servers:', err)
      toast.error('Failed to load servers')
    } finally {
      setLoading(false)
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return
    try {
      if (deleteTarget.type === 'iptv') {
        await deleteIPTVServer(deleteTarget.server.id)
        setIptvServers(iptvServers.filter(s => s.id !== deleteTarget.server.id))
      } else {
        await deletePlexServer(deleteTarget.server.id)
        setPlexServers(plexServers.filter(s => s.id !== deleteTarget.server.id))
      }
      toast.success(`${deleteTarget.type.toUpperCase()} server deleted`)
    } catch (err) {
      console.error('Failed to delete server:', err)
      toast.error('Failed to delete server')
    } finally {
      setShowDeleteDialog(false)
      setDeleteTarget(null)
    }
  }

  const totalConnections = iptvServers.reduce((sum, s) => sum + s.current_connections, 0)
  const totalMaxConnections = iptvServers.reduce((sum, s) => sum + s.max_connections, 0)
  const totalPlexUsers = plexServers.reduce((sum, s) => sum + s.current_users, 0)
  const totalMaxPlexUsers = plexServers.reduce((sum, s) => sum + s.max_users, 0)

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
              <Server className="w-6 h-6 text-primary-400" />
            </div>
            Servers
          </h1>
          <p className="text-gray-400 mt-1">Manage your IPTV and Plex servers</p>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setEditServer(null)
            setShowModal(true)
          }}
        >
          Add Server
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2">
        <motion.button
          onClick={() => setTab('iptv')}
          className={`px-6 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${
            tab === 'iptv'
              ? 'bg-gradient-to-r from-primary-600 to-primary-500 text-white shadow-lg shadow-primary-500/25'
              : 'bg-gray-800/50 text-gray-400 hover:text-white hover:bg-gray-700/50'
          }`}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Tv className="w-4 h-4" />
          IPTV Servers ({iptvServers.length})
        </motion.button>
        <motion.button
          onClick={() => setTab('plex')}
          className={`px-6 py-3 rounded-xl font-medium transition-all flex items-center gap-2 ${
            tab === 'plex'
              ? 'bg-gradient-to-r from-warning-600 to-warning-500 text-white shadow-lg shadow-warning-500/25'
              : 'bg-gray-800/50 text-gray-400 hover:text-white hover:bg-gray-700/50'
          }`}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
        >
          <Film className="w-4 h-4" />
          Plex Servers ({plexServers.length})
        </motion.button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-primary-600/20">
              <Server className="w-5 h-5 text-primary-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">
                {tab === 'iptv' ? iptvServers.length : plexServers.length}
              </p>
              <p className="text-sm text-gray-400">Total {tab.toUpperCase()} Servers</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-success-600/20">
              <Users className="w-5 h-5 text-success-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">
                {tab === 'iptv' ? `${totalConnections}/${totalMaxConnections}` : `${totalPlexUsers}/${totalMaxPlexUsers}`}
              </p>
              <p className="text-sm text-gray-400">{tab === 'iptv' ? 'Connections' : 'Users'}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-success-600/20">
              <Activity className="w-5 h-5 text-success-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-success-400">
                {tab === 'iptv'
                  ? iptvServers.filter(s => s.is_active).length
                  : plexServers.filter(s => s.is_active).length}
              </p>
              <p className="text-sm text-gray-400">Active Servers</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Content */}
      <AnimatePresence mode="wait">
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[...Array(3)].map((_, i) => (
              <Card key={i} className="p-6">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <Skeleton variant="circular" width={48} height={48} />
                    <div className="space-y-2">
                      <Skeleton variant="text" height={20} width={120} />
                      <Skeleton variant="text" height={14} width={80} />
                    </div>
                  </div>
                </div>
                <Skeleton variant="rounded" height={60} className="mb-4" />
                <div className="flex gap-2">
                  <Skeleton variant="rounded" height={36} className="flex-1" />
                  <Skeleton variant="rounded" height={36} width={80} />
                </div>
              </Card>
            ))}
          </div>
        ) : tab === 'iptv' ? (
          <motion.div
            key="iptv"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.3 }}
          >
            {iptvServers.length === 0 ? (
              <Card className="flex flex-col items-center justify-center h-64">
                <Tv className="w-16 h-16 text-gray-600 mb-4" />
                <p className="text-lg text-gray-400">No IPTV servers configured</p>
                <Button
                  variant="ghost"
                  className="mt-4"
                  onClick={() => {
                    setTab('iptv')
                    setEditServer(null)
                    setShowModal(true)
                  }}
                >
                  Add your first IPTV server →
                </Button>
              </Card>
            ) : (
              <motion.div
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                variants={staggerContainer}
                initial="initial"
                animate="animate"
              >
                {iptvServers.map((server, index) => (
                  <motion.div
                    key={server.id}
                    variants={fadeInUp}
                    custom={index}
                  >
                    <Card className="p-6 hover:shadow-xl hover:shadow-primary-500/10 transition-all duration-300">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="p-3 rounded-xl bg-gradient-to-br from-primary-600/30 to-primary-500/10">
                            <Tv className="w-6 h-6 text-primary-400" />
                          </div>
                          <div>
                            <h3 className="text-lg font-bold text-white">{server.name}</h3>
                            <p className="text-sm text-gray-400 flex items-center gap-1">
                              <Globe className="w-3 h-3" />
                              {server.host}:{server.port}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={server.is_active ? 'success' : 'danger'}
                          className="flex items-center gap-1"
                        >
                          {server.is_active ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                          {server.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>

                      {server.description && (
                        <p className="text-gray-400 text-sm mb-4 line-clamp-2">{server.description}</p>
                      )}

                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div className="bg-gray-700/30 rounded-lg p-3">
                          <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                            <Users className="w-3 h-3" />
                            Connections
                          </div>
                          <p className="text-white font-bold">{server.current_connections} / {server.max_connections}</p>
                          <div className="w-full h-1.5 bg-gray-700 rounded-full mt-2 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-primary-600 to-primary-400 rounded-full transition-all duration-500"
                              style={{ width: `${(server.current_connections / server.max_connections) * 100}%` }}
                            />
                          </div>
                        </div>
                        <div className="bg-gray-700/30 rounded-lg p-3">
                          <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                            <DollarSign className="w-3 h-3" />
                            Monthly Price
                          </div>
                          <p className="text-success-400 font-bold">${Number(server.monthly_price).toFixed(2)}</p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          className="flex-1"
                          icon={<Edit3 className="w-4 h-4" />}
                          onClick={() => {
                            setTab('iptv')
                            setEditServer(server)
                            setShowModal(true)
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          icon={<Trash2 className="w-4 h-4" />}
                          onClick={() => {
                            setDeleteTarget({ type: 'iptv', server })
                            setShowDeleteDialog(true)
                          }}
                        />
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </motion.div>
        ) : (
          <motion.div
            key="plex"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            transition={{ duration: 0.3 }}
          >
            {plexServers.length === 0 ? (
              <Card className="flex flex-col items-center justify-center h-64">
                <Film className="w-16 h-16 text-gray-600 mb-4" />
                <p className="text-lg text-gray-400">No Plex servers configured</p>
                <Button
                  variant="ghost"
                  className="mt-4"
                  onClick={() => {
                    setTab('plex')
                    setEditServer(null)
                    setShowModal(true)
                  }}
                >
                  Add your first Plex server →
                </Button>
              </Card>
            ) : (
              <motion.div
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                variants={staggerContainer}
                initial="initial"
                animate="animate"
              >
                {plexServers.map((server, index) => (
                  <motion.div
                    key={server.id}
                    variants={fadeInUp}
                    custom={index}
                  >
                    <Card className="p-6 hover:shadow-xl hover:shadow-warning-500/10 transition-all duration-300">
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex items-center gap-3">
                          <div className="p-3 rounded-xl bg-gradient-to-br from-warning-600/30 to-warning-500/10">
                            <Film className="w-6 h-6 text-warning-400" />
                          </div>
                          <div>
                            <h3 className="text-lg font-bold text-white">{server.name}</h3>
                            <p className="text-sm text-gray-400 truncate max-w-[180px] flex items-center gap-1">
                              <Globe className="w-3 h-3 flex-shrink-0" />
                              {server.server_url}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={server.is_active ? 'success' : 'danger'}
                          className="flex items-center gap-1"
                        >
                          {server.is_active ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
                          {server.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </div>

                      {server.description && (
                        <p className="text-gray-400 text-sm mb-4 line-clamp-2">{server.description}</p>
                      )}

                      <div className="grid grid-cols-2 gap-4 mb-4">
                        <div className="bg-gray-700/30 rounded-lg p-3">
                          <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                            <Users className="w-3 h-3" />
                            Users
                          </div>
                          <p className="text-white font-bold">{server.current_users} / {server.max_users}</p>
                          <div className="w-full h-1.5 bg-gray-700 rounded-full mt-2 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-warning-600 to-warning-400 rounded-full transition-all duration-500"
                              style={{ width: `${(server.current_users / server.max_users) * 100}%` }}
                            />
                          </div>
                        </div>
                        <div className="bg-gray-700/30 rounded-lg p-3">
                          <div className="flex items-center gap-2 text-gray-400 text-xs mb-1">
                            <DollarSign className="w-3 h-3" />
                            Monthly Price
                          </div>
                          <p className="text-success-400 font-bold">${Number(server.monthly_price).toFixed(2)}</p>
                        </div>
                      </div>

                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          className="flex-1"
                          icon={<Edit3 className="w-4 h-4" />}
                          onClick={() => {
                            setTab('plex')
                            setEditServer(server)
                            setShowModal(true)
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="danger"
                          icon={<Trash2 className="w-4 h-4" />}
                          onClick={() => {
                            setDeleteTarget({ type: 'plex', server })
                            setShowDeleteDialog(true)
                          }}
                        />
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Server Modal */}
      <ServerModal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false)
          setEditServer(null)
        }}
        serverType={tab}
        server={editServer}
        onSuccess={loadServers}
      />

      {/* Delete Dialog */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => {
          setShowDeleteDialog(false)
          setDeleteTarget(null)
        }}
        onConfirm={handleDelete}
        title="Delete Server"
        message={`Are you sure you want to delete "${deleteTarget?.server.name}"? This action cannot be undone.`}
        confirmText="Delete Server"
        variant="danger"
      />
    </motion.div>
  )
}
