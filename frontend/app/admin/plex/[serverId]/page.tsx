'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Server,
  Users,
  Library,
  Activity,
  RefreshCw,
  Settings,
  Play,
  Loader2,
  AlertCircle,
  UserPlus,
  Download,
  Clock,
  CheckCircle,
  XCircle,
} from 'lucide-react'
import Link from 'next/link'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PlexSessionCard } from '@/components/plex/PlexSessionCard'
import { PlexUserList } from '@/components/plex/PlexUserList'
import { PlexUserInviteModal } from '@/components/plex/PlexUserInviteModal'
import {
  getPlexServer,
  getPlexSessions,
  getPlexLibraries,
  getPlexHealthHistory,
  syncPlexServer,
  checkPlexHealth,
  PlexServer,
  PlexSession,
  PlexLibrary,
  PlexHealthCheck,
} from '@/lib/api'
import toast from 'react-hot-toast'

type TabType = 'activity' | 'users' | 'libraries' | 'health'

export default function PlexServerDetailPage() {
  const params = useParams()
  const router = useRouter()
  const serverId = params.serverId as string

  const [server, setServer] = useState<PlexServer | null>(null)
  const [sessions, setSessions] = useState<PlexSession[]>([])
  const [libraries, setLibraries] = useState<PlexLibrary[]>([])
  const [healthHistory, setHealthHistory] = useState<any[]>([])
  const [currentHealth, setCurrentHealth] = useState<PlexHealthCheck | null>(null)
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [activeTab, setActiveTab] = useState<TabType>('activity')
  const [inviteModalOpen, setInviteModalOpen] = useState(false)

  useEffect(() => {
    if (serverId) {
      fetchData()
    }
  }, [serverId])

  const fetchData = async () => {
    setLoading(true)
    try {
      const [serverData, sessionsData, librariesData, healthData, currentHealthData] = await Promise.all([
        getPlexServer(serverId),
        getPlexSessions(serverId).catch(() => ({ sessions: [], total: 0 })),
        getPlexLibraries(serverId).catch(() => ({ libraries: [], total: 0 })),
        getPlexHealthHistory(serverId).catch(() => ({ history: [], total: 0 })),
        checkPlexHealth(serverId).catch(() => null),
      ])

      setServer(serverData)
      setSessions(sessionsData.sessions)
      setLibraries(librariesData.libraries)
      setHealthHistory(healthData.history)
      setCurrentHealth(currentHealthData)
    } catch (error) {
      console.error('Failed to fetch server data:', error)
      toast.error('Failed to load server data')
    } finally {
      setLoading(false)
    }
  }

  const handleSync = async () => {
    setSyncing(true)
    try {
      const result = await syncPlexServer(serverId, {
        sync_users: true,
        sync_libraries: true,
      })
      toast.success(result.message)
      fetchData()
    } catch (error) {
      toast.error('Sync failed')
    } finally {
      setSyncing(false)
    }
  }

  const refreshSessions = async () => {
    try {
      const data = await getPlexSessions(serverId)
      setSessions(data.sessions)
    } catch (error) {
      console.error('Failed to refresh sessions:', error)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    )
  }

  if (!server) {
    return (
      <Card className="p-8 text-center">
        <AlertCircle className="w-12 h-12 mx-auto text-danger-400 mb-4" />
        <h3 className="text-lg font-medium text-white mb-2">Server Not Found</h3>
        <p className="text-gray-400 mb-4">
          The requested Plex server could not be found
        </p>
        <Link href="/admin/plex">
          <Button variant="primary">Back to Plex Activity</Button>
        </Link>
      </Card>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link href="/admin/plex">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <motion.h1
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-2xl font-bold text-white"
              >
                {server.friendly_name || server.name}
              </motion.h1>
              <span
                className={`px-2 py-0.5 rounded-full text-xs ${
                  currentHealth?.is_online
                    ? 'bg-success-500/20 text-success-400'
                    : 'bg-danger-500/20 text-danger-400'
                }`}
              >
                {currentHealth?.is_online ? 'Online' : 'Offline'}
              </span>
            </div>
            <p className="text-gray-400 text-sm mt-1">
              {server.server_url}
              {currentHealth?.plex_version && ` • v${currentHealth.plex_version}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            onClick={handleSync}
            disabled={syncing}
          >
            {syncing ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-2" />
            )}
            {syncing ? 'Syncing...' : 'Sync Data'}
          </Button>
          <Button variant="primary" onClick={() => setInviteModalOpen(true)}>
            <UserPlus className="w-4 h-4 mr-2" />
            Invite User
          </Button>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-warning-500/20">
              <Play className="w-5 h-5 text-warning-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Active Streams</p>
              <p className="text-xl font-bold text-white">{sessions.length}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary-500/20">
              <Users className="w-5 h-5 text-primary-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Current Users</p>
              <p className="text-xl font-bold text-white">
                {server.current_users} / {server.max_users}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-success-500/20">
              <Library className="w-5 h-5 text-success-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Libraries</p>
              <p className="text-xl font-bold text-white">{libraries.length}</p>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary-500/20">
              <Clock className="w-5 h-5 text-primary-400" />
            </div>
            <div>
              <p className="text-sm text-gray-400">Response Time</p>
              <p className="text-xl font-bold text-white">
                {currentHealth?.response_time_ms || '--'}ms
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-2 border-b border-gray-800 overflow-x-auto">
        {[
          { id: 'activity', label: 'Activity', icon: Activity },
          { id: 'users', label: 'Users', icon: Users },
          { id: 'libraries', label: 'Libraries', icon: Library },
          { id: 'health', label: 'Health History', icon: Activity },
        ].map((tab) => {
          const Icon = tab.icon
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as TabType)}
              className={`px-4 py-3 text-sm font-medium transition-colors relative whitespace-nowrap ${
                activeTab === tab.id
                  ? 'text-primary-400'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2">
                <Icon className="w-4 h-4" />
                {tab.label}
              </span>
              {activeTab === tab.id && (
                <motion.div
                  layoutId="server-tab-indicator"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-500"
                />
              )}
            </button>
          )
        })}
      </div>

      {/* Tab Content */}
      <div className="min-h-[400px]">
        {activeTab === 'activity' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-white">
                Active Streams ({sessions.length})
              </h3>
              <Button variant="ghost" size="sm" onClick={refreshSessions}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Refresh
              </Button>
            </div>

            {sessions.length > 0 ? (
              <div className="space-y-4">
                {sessions.map((session) => (
                  <PlexSessionCard
                    key={session.session_key}
                    session={session}
                  />
                ))}
              </div>
            ) : (
              <Card className="p-8 text-center">
                <Play className="w-12 h-12 mx-auto text-gray-600 mb-4" />
                <h4 className="text-lg font-medium text-gray-400 mb-2">
                  No Active Streams
                </h4>
                <p className="text-sm text-gray-500">
                  Streams will appear here when users start watching
                </p>
              </Card>
            )}
          </div>
        )}

        {activeTab === 'users' && (
          <PlexUserList
            serverId={serverId}
            serverName={server.name}
            onInviteClick={() => setInviteModalOpen(true)}
          />
        )}

        {activeTab === 'libraries' && (
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-white">
              Libraries ({libraries.length})
            </h3>
            {libraries.length > 0 ? (
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {libraries.map((library) => (
                  <Card key={library.id} className="p-4">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-lg bg-primary-500/20">
                          <Library className="w-5 h-5 text-primary-400" />
                        </div>
                        <div>
                          <h4 className="font-medium text-white">
                            {library.title}
                          </h4>
                          <p className="text-xs text-gray-500 capitalize">
                            {library.library_type}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm text-gray-400">
                        {library.item_count} items
                      </span>
                    </div>
                    {library.last_scanned && (
                      <p className="text-xs text-gray-500 mt-3">
                        Last scanned:{' '}
                        {new Date(library.last_scanned).toLocaleDateString()}
                      </p>
                    )}
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="p-8 text-center">
                <Library className="w-12 h-12 mx-auto text-gray-600 mb-4" />
                <h4 className="text-lg font-medium text-gray-400 mb-2">
                  No Libraries Synced
                </h4>
                <p className="text-sm text-gray-500 mb-4">
                  Sync the server to import library information
                </p>
                <Button variant="secondary" onClick={handleSync}>
                  <Download className="w-4 h-4 mr-2" />
                  Sync Now
                </Button>
              </Card>
            )}
          </div>
        )}

        {activeTab === 'health' && (
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-white">
              Health Check History
            </h3>
            {healthHistory.length > 0 ? (
              <div className="space-y-2">
                {healthHistory.map((check) => (
                  <Card key={check.id} className="p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {check.is_online ? (
                          <CheckCircle className="w-5 h-5 text-success-400" />
                        ) : (
                          <XCircle className="w-5 h-5 text-danger-400" />
                        )}
                        <div>
                          <p className="font-medium text-white">
                            {check.is_online ? 'Online' : 'Offline'}
                          </p>
                          <p className="text-xs text-gray-500">
                            {new Date(check.checked_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        {check.response_time_ms && (
                          <p className="text-sm text-gray-400">
                            {check.response_time_ms}ms
                          </p>
                        )}
                        {check.active_sessions !== undefined && (
                          <p className="text-xs text-gray-500">
                            {check.active_sessions} streams
                          </p>
                        )}
                      </div>
                    </div>
                    {check.error_message && (
                      <p className="text-sm text-danger-400 mt-2 bg-danger-500/10 p-2 rounded">
                        {check.error_message}
                      </p>
                    )}
                  </Card>
                ))}
              </div>
            ) : (
              <Card className="p-8 text-center">
                <Activity className="w-12 h-12 mx-auto text-gray-600 mb-4" />
                <h4 className="text-lg font-medium text-gray-400 mb-2">
                  No Health History
                </h4>
                <p className="text-sm text-gray-500">
                  Health checks will be recorded here
                </p>
              </Card>
            )}
          </div>
        )}
      </div>

      {/* Invite Modal */}
      <PlexUserInviteModal
        isOpen={inviteModalOpen}
        onClose={() => setInviteModalOpen(false)}
        serverId={serverId}
        serverName={server.name}
        onSuccess={fetchData}
      />
    </div>
  )
}
