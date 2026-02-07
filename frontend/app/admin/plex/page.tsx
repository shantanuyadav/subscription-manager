'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  Activity,
  Server,
  Users,
  Settings,
  Plus,
  RefreshCw,
  Wifi,
  WifiOff,
  ChevronRight,
  Play,
  Loader2,
} from 'lucide-react'
import Link from 'next/link'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PlexActivityMonitor } from '@/components/plex/PlexActivityMonitor'
import { PlexServerHealth } from '@/components/plex/PlexServerHealth'
import {
  getPlexServers,
  getPlexActivityOverview,
  PlexServer,
  PlexActivityOverview,
} from '@/lib/api'

export default function PlexActivityPage() {
  const [servers, setServers] = useState<PlexServer[]>([])
  const [overview, setOverview] = useState<PlexActivityOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'activity' | 'servers'>('activity')

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [serversData, overviewData] = await Promise.all([
          getPlexServers(),
          getPlexActivityOverview(),
        ])
        setServers(serversData)
        setOverview(overviewData)
      } catch (error) {
        console.error('Failed to fetch Plex data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <motion.h1
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-2xl font-bold text-white"
          >
            Plex Activity
          </motion.h1>
          <p className="text-gray-400 mt-1">
            Monitor streams and manage Plex servers
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link href="/admin/servers">
            <Button variant="secondary">
              <Settings className="w-4 h-4 mr-2" />
              Manage Servers
            </Button>
          </Link>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary-500/20">
                <Server className="w-5 h-5 text-primary-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">Total Servers</p>
                <p className="text-xl font-bold text-white">
                  {overview?.total_servers || 0}
                </p>
              </div>
            </div>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-success-500/20">
                <Wifi className="w-5 h-5 text-success-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">Online</p>
                <p className="text-xl font-bold text-success-400">
                  {overview?.online_servers || 0}
                </p>
              </div>
            </div>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-warning-500/20">
                <Play className="w-5 h-5 text-warning-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">Active Streams</p>
                <p className="text-xl font-bold text-white">
                  {overview?.total_sessions || 0}
                </p>
              </div>
            </div>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary-500/20">
                <Users className="w-5 h-5 text-primary-400" />
              </div>
              <div>
                <p className="text-sm text-gray-400">Total Users</p>
                <p className="text-xl font-bold text-white">
                  {overview?.total_users || 0}
                </p>
              </div>
            </div>
          </Card>
        </motion.div>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-gray-800">
        <button
          onClick={() => setActiveTab('activity')}
          className={`px-4 py-3 text-sm font-medium transition-colors relative ${
            activeTab === 'activity'
              ? 'text-primary-400'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-2">
            <Activity className="w-4 h-4" />
            Live Activity
          </span>
          {activeTab === 'activity' && (
            <motion.div
              layoutId="tab-indicator"
              className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-500"
            />
          )}
        </button>
        <button
          onClick={() => setActiveTab('servers')}
          className={`px-4 py-3 text-sm font-medium transition-colors relative ${
            activeTab === 'servers'
              ? 'text-primary-400'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-2">
            <Server className="w-4 h-4" />
            Server Health
          </span>
          {activeTab === 'servers' && (
            <motion.div
              layoutId="tab-indicator"
              className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-500"
            />
          )}
        </button>
      </div>

      {/* Tab Content */}
      {activeTab === 'activity' ? (
        <PlexActivityMonitor autoRefresh refreshInterval={30000} />
      ) : (
        <div className="space-y-6">
          {/* Server Health Cards */}
          {servers.length === 0 ? (
            <Card className="p-8 text-center">
              <Server className="w-12 h-12 mx-auto text-gray-600 mb-4" />
              <h3 className="text-lg font-medium text-white mb-2">
                No Plex Servers
              </h3>
              <p className="text-gray-400 mb-4">
                Add a Plex server to start monitoring activity
              </p>
              <Link href="/admin/servers">
                <Button variant="primary">
                  <Plus className="w-4 h-4 mr-2" />
                  Add Server
                </Button>
              </Link>
            </Card>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {servers.map((server) => (
                <motion.div
                  key={server.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <Link href={`/admin/plex/${server.id}`}>
                    <div className="group cursor-pointer">
                      <PlexServerHealth
                        serverId={server.id}
                        serverName={server.name}
                        autoRefresh
                        refreshInterval={60000}
                      />
                      <div className="flex items-center justify-center gap-1 text-xs text-gray-500 mt-2 group-hover:text-primary-400 transition-colors">
                        <span>View Details</span>
                        <ChevronRight className="w-3 h-3" />
                      </div>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
