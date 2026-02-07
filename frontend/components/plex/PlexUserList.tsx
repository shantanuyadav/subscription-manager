'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  User,
  Users,
  Download,
  UserPlus,
  UserMinus,
  Search,
  RefreshCw,
  Mail,
  Home,
  Shield,
  Clock,
  Play,
  Loader2,
  AlertCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import {
  getPlexUsers,
  importPlexUsers,
  removePlexUser,
  PlexUser,
} from '@/lib/api'
import toast from 'react-hot-toast'

interface PlexUserListProps {
  serverId: string
  serverName: string
  onInviteClick?: () => void
}

export function PlexUserList({
  serverId,
  serverName,
  onInviteClick,
}: PlexUserListProps) {
  const [users, setUsers] = useState<PlexUser[]>([])
  const [loading, setLoading] = useState(true)
  const [importing, setImporting] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [removingUser, setRemovingUser] = useState<string | null>(null)

  const fetchUsers = async () => {
    setLoading(true)
    setError(null)

    try {
      const { users: userData } = await getPlexUsers(serverId)
      setUsers(userData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchUsers()
  }, [serverId])

  const handleImport = async () => {
    setImporting(true)
    try {
      const result = await importPlexUsers(serverId, false)
      toast.success(result.message)
      fetchUsers()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Import failed')
    } finally {
      setImporting(false)
    }
  }

  const handleRemoveUser = async (plexUserId: string, username: string) => {
    if (!confirm(`Remove ${username} from ${serverName}?`)) return

    setRemovingUser(plexUserId)
    try {
      const result = await removePlexUser(serverId, plexUserId)
      if (result.success) {
        toast.success(result.message)
        fetchUsers()
      } else {
        toast.error(result.message)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to remove user')
    } finally {
      setRemovingUser(null)
    }
  }

  const filteredUsers = users.filter(
    (user) =>
      user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const activeUsers = filteredUsers.filter((u) => u.status === 'active')
  const otherUsers = filteredUsers.filter((u) => u.status !== 'active')

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-primary-500" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-danger-500/10 rounded-xl p-6 text-center">
        <AlertCircle className="w-10 h-10 mx-auto text-danger-400 mb-3" />
        <p className="text-danger-400 mb-4">{error}</p>
        <Button variant="secondary" onClick={fetchUsers}>
          Try Again
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Header Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-primary-500/20">
            <Users className="w-5 h-5 text-primary-400" />
          </div>
          <div>
            <h3 className="font-medium text-white">
              Plex Users ({users.length})
            </h3>
            <p className="text-xs text-gray-500">{serverName}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleImport}
            disabled={importing}
          >
            {importing ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Download className="w-4 h-4 mr-2" />
            )}
            {importing ? 'Importing...' : 'Sync Users'}
          </Button>
          {onInviteClick && (
            <Button variant="primary" size="sm" onClick={onInviteClick}>
              <UserPlus className="w-4 h-4 mr-2" />
              Invite User
            </Button>
          )}
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <Input
          type="text"
          placeholder="Search users..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* User List */}
      <div className="space-y-2">
        <AnimatePresence>
          {filteredUsers.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="bg-gray-800/30 rounded-xl p-8 text-center"
            >
              <Users className="w-12 h-12 mx-auto text-gray-600 mb-4" />
              <p className="text-gray-400 mb-4">
                {searchQuery
                  ? 'No users match your search'
                  : 'No users synced yet'}
              </p>
              {!searchQuery && (
                <Button variant="secondary" onClick={handleImport}>
                  <Download className="w-4 h-4 mr-2" />
                  Import from Plex
                </Button>
              )}
            </motion.div>
          ) : (
            <>
              {/* Active Users */}
              {activeUsers.map((user, index) => (
                <UserCard
                  key={user.id}
                  user={user}
                  index={index}
                  onRemove={handleRemoveUser}
                  isRemoving={removingUser === user.plex_user_id}
                />
              ))}

              {/* Other Users (removed, pending, etc.) */}
              {otherUsers.length > 0 && (
                <>
                  <div className="py-2">
                    <span className="text-xs text-gray-500 uppercase tracking-wider">
                      Inactive Users
                    </span>
                  </div>
                  {otherUsers.map((user, index) => (
                    <UserCard
                      key={user.id}
                      user={user}
                      index={index + activeUsers.length}
                      onRemove={handleRemoveUser}
                      isRemoving={removingUser === user.plex_user_id}
                    />
                  ))}
                </>
              )}
            </>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

// User Card Component
function UserCard({
  user,
  index,
  onRemove,
  isRemoving,
}: {
  user: PlexUser
  index: number
  onRemove: (plexUserId: string, username: string) => void
  isRemoving: boolean
}) {
  const getStatusColor = () => {
    switch (user.status) {
      case 'active':
        return 'success'
      case 'pending_invite':
        return 'warning'
      case 'removed':
        return 'danger'
      default:
        return 'gray'
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      transition={{ delay: index * 0.03 }}
      className={`flex items-center justify-between p-4 rounded-xl border ${
        user.status === 'active'
          ? 'bg-gray-800/50 border-gray-700/50'
          : 'bg-gray-800/30 border-gray-700/30'
      }`}
    >
      <div className="flex items-center gap-3">
        {/* Avatar */}
        <div className="relative">
          <div className="w-10 h-10 rounded-full bg-gray-700 flex items-center justify-center overflow-hidden">
            {user.thumb ? (
              <img
                src={user.thumb}
                alt={user.username}
                className="w-full h-full object-cover"
              />
            ) : (
              <User className="w-5 h-5 text-gray-500" />
            )}
          </div>
          {/* Status indicator */}
          <div
            className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-gray-800 bg-${getStatusColor()}-400`}
          />
        </div>

        {/* Info */}
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-white">{user.username}</span>
            {user.is_home_user && (
              <Home className="w-3.5 h-3.5 text-primary-400" title="Home User" />
            )}
            {user.is_admin && (
              <Shield className="w-3.5 h-3.5 text-warning-400" title="Admin" />
            )}
          </div>
          <div className="flex items-center gap-3 text-xs text-gray-500">
            {user.email && (
              <span className="flex items-center gap-1">
                <Mail className="w-3 h-3" />
                {user.email}
              </span>
            )}
            {user.last_seen && (
              <span className="flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {new Date(user.last_seen).toLocaleDateString()}
              </span>
            )}
            {user.total_plays > 0 && (
              <span className="flex items-center gap-1">
                <Play className="w-3 h-3" />
                {user.total_plays} plays
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <span
          className={`px-2 py-0.5 rounded-full text-xs bg-${getStatusColor()}-500/20 text-${getStatusColor()}-400 capitalize`}
        >
          {user.status.replace('_', ' ')}
        </span>
        {user.status === 'active' && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onRemove(user.plex_user_id, user.username)}
            disabled={isRemoving}
            className="text-danger-400 hover:text-danger-300 hover:bg-danger-500/10"
          >
            {isRemoving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <UserMinus className="w-4 h-4" />
            )}
          </Button>
        )}
      </div>
    </motion.div>
  )
}
