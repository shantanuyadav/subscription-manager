'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  CheckCircle,
  XCircle,
  RefreshCw,
  Clock,
  Server,
  Users,
  Loader2,
  Activity,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { checkPlexHealth, PlexHealthCheck } from '@/lib/api'

interface PlexServerHealthProps {
  serverId: string
  serverName: string
  onHealthUpdate?: (health: PlexHealthCheck) => void
  autoRefresh?: boolean
  refreshInterval?: number
}

export function PlexServerHealth({
  serverId,
  serverName,
  onHealthUpdate,
  autoRefresh = false,
  refreshInterval = 60000,
}: PlexServerHealthProps) {
  const [health, setHealth] = useState<PlexHealthCheck | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchHealth = async () => {
    setLoading(true)
    setError(null)

    try {
      const result = await checkPlexHealth(serverId)
      setHealth(result)
      if (onHealthUpdate) {
        onHealthUpdate(result)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to check health')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchHealth()

    if (autoRefresh) {
      const interval = setInterval(fetchHealth, refreshInterval)
      return () => clearInterval(interval)
    }
  }, [serverId, autoRefresh, refreshInterval])

  const getStatusColor = () => {
    if (!health) return 'gray'
    return health.is_online ? 'success' : 'danger'
  }

  const getResponseTimeColor = () => {
    if (!health?.response_time_ms) return 'gray'
    if (health.response_time_ms < 100) return 'success'
    if (health.response_time_ms < 500) return 'warning'
    return 'danger'
  }

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="bg-gray-800/50 rounded-xl p-5 border border-gray-700/50"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className={`p-2 rounded-lg bg-${getStatusColor()}-500/20`}
          >
            <Server className={`w-5 h-5 text-${getStatusColor()}-400`} />
          </div>
          <div>
            <h3 className="font-medium text-white">{serverName}</h3>
            {health?.friendly_name && health.friendly_name !== serverName && (
              <p className="text-xs text-gray-500">{health.friendly_name}</p>
            )}
          </div>
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={fetchHealth}
          disabled={loading}
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <RefreshCw className="w-4 h-4" />
          )}
        </Button>
      </div>

      {error ? (
        <div className="flex items-center gap-2 text-danger-400 text-sm">
          <XCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      ) : health ? (
        <div className="space-y-4">
          {/* Status */}
          <div className="flex items-center gap-3">
            {health.is_online ? (
              <CheckCircle className="w-5 h-5 text-success-400" />
            ) : (
              <XCircle className="w-5 h-5 text-danger-400" />
            )}
            <span
              className={`font-medium ${
                health.is_online ? 'text-success-400' : 'text-danger-400'
              }`}
            >
              {health.is_online ? 'Online' : 'Offline'}
            </span>
            {health.plex_version && (
              <span className="text-xs text-gray-500 ml-auto">
                v{health.plex_version}
              </span>
            )}
          </div>

          {health.is_online && (
            <div className="grid grid-cols-2 gap-4">
              {/* Response Time */}
              <div className="flex items-center gap-2">
                <Clock className={`w-4 h-4 text-${getResponseTimeColor()}-400`} />
                <div>
                  <p className="text-xs text-gray-500">Response Time</p>
                  <p className={`text-sm font-medium text-${getResponseTimeColor()}-400`}>
                    {health.response_time_ms}ms
                  </p>
                </div>
              </div>

              {/* Active Sessions */}
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary-400" />
                <div>
                  <p className="text-xs text-gray-500">Active Streams</p>
                  <p className="text-sm font-medium text-white">
                    {health.active_sessions}
                  </p>
                </div>
              </div>
            </div>
          )}

          {health.error && (
            <p className="text-sm text-danger-400 bg-danger-500/10 rounded-lg px-3 py-2">
              {health.error}
            </p>
          )}

          {/* Last Checked */}
          <div className="text-xs text-gray-500 border-t border-gray-700/50 pt-3">
            Last checked:{' '}
            {new Date(health.checked_at).toLocaleTimeString()}
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-gray-500" />
        </div>
      )}
    </motion.div>
  )
}
