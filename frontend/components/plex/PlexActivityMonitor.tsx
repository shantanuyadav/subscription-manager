'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Activity,
  Server,
  Users,
  RefreshCw,
  Play,
  Pause,
  AlertCircle,
  Wifi,
  WifiOff,
  Loader2,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { PlexSessionCard } from './PlexSessionCard'
import {
  getPlexActivityOverview,
  getPlexSessions,
  PlexActivityOverview,
  PlexSession,
  PlexServer,
  getPlexServers,
} from '@/lib/api'

interface PlexActivityMonitorProps {
  autoRefresh?: boolean
  refreshInterval?: number
}

export function PlexActivityMonitor({
  autoRefresh = true,
  refreshInterval = 30000,
}: PlexActivityMonitorProps) {
  const [overview, setOverview] = useState<PlexActivityOverview | null>(null)
  const [sessions, setSessions] = useState<Map<string, PlexSession[]>>(new Map())
  const [servers, setServers] = useState<PlexServer[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }
    setError(null)

    try {
      // Fetch servers and overview in parallel
      const [serversData, overviewData] = await Promise.all([
        getPlexServers(true),
        getPlexActivityOverview(),
      ])

      setServers(serversData)
      setOverview(overviewData)

      // Fetch sessions for each online server
      const sessionsMap = new Map<string, PlexSession[]>()
      const onlineServers = serversData.filter((s) => s.is_online)

      await Promise.all(
        onlineServers.map(async (server) => {
          try {
            const { sessions: serverSessions } = await getPlexSessions(server.id)
            sessionsMap.set(server.id, serverSessions)
          } catch (err) {
            console.error(`Failed to fetch sessions for ${server.name}:`, err)
          }
        })
      )

      setSessions(sessionsMap)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load activity data')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    fetchData()

    if (autoRefresh) {
      const interval = setInterval(() => fetchData(true), refreshInterval)
      return () => clearInterval(interval)
    }
  }, [fetchData, autoRefresh, refreshInterval])

  // Get all sessions across all servers
  const allSessions = Array.from(sessions.entries()).flatMap(([serverId, serverSessions]) => {
    const server = servers.find((s) => s.id === serverId)
    return serverSessions.map((session) => ({
      ...session,
      serverName: server?.friendly_name || server?.name || 'Unknown',
      serverId,
    }))
  })

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    )
  }

  if (error) {
    return (
      <Card className="p-8 text-center">
        <AlertCircle className="w-12 h-12 mx-auto text-danger-400 mb-4" />
        <h3 className="text-lg font-medium text-white mb-2">Failed to Load Activity</h3>
        <p className="text-gray-400 mb-4">{error}</p>
        <Button onClick={() => fetchData()}>Try Again</Button>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header with refresh button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary-500/20">
            <Activity className="w-5 h-5 text-primary-400" />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-white">Live Activity</h2>
            <p className="text-sm text-gray-500">
              {autoRefresh
                ? `Auto-refreshing every ${refreshInterval / 1000}s`
                : 'Manual refresh'}
            </p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => fetchData(true)}
          disabled={refreshing}
        >
          <RefreshCw
            className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`}
          />
          {refreshing ? 'Refreshing...' : 'Refresh'}
        </Button>
      </div>

      {/* Overview Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gray-800/50 rounded-xl p-4 border border-gray-700/50"
        >
          <div className="flex items-center gap-2 text-gray-400 mb-1">
            <Server className="w-4 h-4" />
            <span className="text-sm">Servers</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white">
              {overview?.total_servers || 0}
            </span>
            <span className="text-sm text-success-400">
              {overview?.online_servers || 0} online
            </span>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-gray-800/50 rounded-xl p-4 border border-gray-700/50"
        >
          <div className="flex items-center gap-2 text-gray-400 mb-1">
            <Play className="w-4 h-4" />
            <span className="text-sm">Active Streams</span>
          </div>
          <div className="text-2xl font-bold text-white">
            {overview?.total_sessions || 0}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-gray-800/50 rounded-xl p-4 border border-gray-700/50"
        >
          <div className="flex items-center gap-2 text-gray-400 mb-1">
            <Users className="w-4 h-4" />
            <span className="text-sm">Total Users</span>
          </div>
          <div className="text-2xl font-bold text-white">
            {overview?.total_users || 0}
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-gray-800/50 rounded-xl p-4 border border-gray-700/50"
        >
          <div className="flex items-center gap-2 text-gray-400 mb-1">
            {overview?.offline_servers ? (
              <WifiOff className="w-4 h-4 text-danger-400" />
            ) : (
              <Wifi className="w-4 h-4 text-success-400" />
            )}
            <span className="text-sm">Offline</span>
          </div>
          <div
            className={`text-2xl font-bold ${
              overview?.offline_servers ? 'text-danger-400' : 'text-success-400'
            }`}
          >
            {overview?.offline_servers || 0}
          </div>
        </motion.div>
      </div>

      {/* Server Status List */}
      {overview?.sessions_by_server && overview.sessions_by_server.length > 0 && (
        <div className="bg-gray-800/30 rounded-xl p-4 border border-gray-700/50">
          <h3 className="text-sm font-medium text-gray-400 mb-3">Server Status</h3>
          <div className="space-y-2">
            {overview.sessions_by_server.map((server) => (
              <div
                key={server.server_id}
                className="flex items-center justify-between py-2 px-3 bg-gray-800/50 rounded-lg"
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-2 h-2 rounded-full ${
                      server.is_online ? 'bg-success-400' : 'bg-danger-400'
                    }`}
                  />
                  <span className="text-sm text-white">
                    {server.friendly_name || server.server_name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {server.is_online ? (
                    <span className="text-sm text-gray-400">
                      {server.active_sessions} stream
                      {server.active_sessions !== 1 ? 's' : ''}
                    </span>
                  ) : (
                    <span className="text-xs text-danger-400">Offline</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Active Sessions */}
      <div>
        <h3 className="text-lg font-medium text-white mb-4">
          Active Streams ({allSessions.length})
        </h3>
        <AnimatePresence mode="popLayout">
          {allSessions.length > 0 ? (
            <div className="space-y-4">
              {allSessions.map((session, index) => (
                <motion.div
                  key={`${session.serverId}-${session.session_key}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  transition={{ delay: index * 0.05 }}
                >
                  <PlexSessionCard
                    session={session}
                    serverName={session.serverName}
                  />
                </motion.div>
              ))}
            </div>
          ) : (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-gray-800/30 rounded-xl p-8 text-center border border-gray-700/50"
            >
              <Pause className="w-12 h-12 mx-auto text-gray-600 mb-4" />
              <h4 className="text-lg font-medium text-gray-400 mb-2">
                No Active Streams
              </h4>
              <p className="text-sm text-gray-500">
                When someone starts watching, their stream will appear here.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
