'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  getDiscordGuilds,
  getGuildRoles,
  updateRoleFlags,
  syncGuildRoles,
  DiscordGuild,
  DiscordRole,
} from '@/lib/api'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import toast from 'react-hot-toast'

function roleColorToHex(color: number | undefined): string {
  return `#${(color || 0).toString(16).padStart(6, '0')}`
}

export default function DiscordRolesPage() {
  const [guild, setGuild] = useState<DiscordGuild | null>(null)
  const [roles, setRoles] = useState<DiscordRole[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)
  const [togglingRoles, setTogglingRoles] = useState<Set<string>>(new Set())

  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const guilds = await getDiscordGuilds()
      if (guilds.length === 0) {
        setLoading(false)
        return
      }

      const firstGuild = guilds[0]
      setGuild(firstGuild)

      const rolesData = await getGuildRoles(firstGuild.guild_id)
      setRoles(rolesData)
    } catch (err) {
      toast.error('Failed to load Discord roles')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadData()
  }, [loadData])

  const handleSync = async () => {
    if (!guild) return

    try {
      setSyncing(true)
      const result = await syncGuildRoles(guild.guild_id)
      toast.success(result.message || 'Roles synced successfully')
      const rolesData = await getGuildRoles(guild.guild_id)
      setRoles(rolesData)
    } catch (err) {
      toast.error('Failed to sync roles')
      console.error(err)
    } finally {
      setSyncing(false)
    }
  }

  const handleToggle = async (
    role: DiscordRole,
    field: 'is_vip' | 'is_staff' | 'auto_create_client',
    value: boolean
  ) => {
    if (!guild) return

    const toggleKey = `${role.id}-${field}`
    setTogglingRoles((prev) => new Set(prev).add(toggleKey))

    // Optimistically update the UI
    setRoles((prev) =>
      prev.map((r) => (r.id === role.id ? { ...r, [field]: value } : r))
    )

    try {
      await updateRoleFlags(guild.guild_id, role.role_id, { [field]: value })

      const labelMap = {
        is_vip: 'VIP',
        is_staff: 'Staff',
        auto_create_client: 'Auto-Create Client',
      }
      toast.success(
        `${role.role_name} ${value ? 'marked as' : 'unmarked as'} ${labelMap[field]}`
      )
    } catch (err) {
      // Revert on failure
      setRoles((prev) =>
        prev.map((r) => (r.id === role.id ? { ...r, [field]: !value } : r))
      )
      toast.error(`Failed to update ${role.role_name}`)
      console.error(err)
    } finally {
      setTogglingRoles((prev) => {
        const next = new Set(prev)
        next.delete(toggleKey)
        return next
      })
    }
  }

  const filteredRoles = roles.filter(
    (role) => role.role_name !== '@everyone' && role.position !== 0
  )

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f0f1a] p-6">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <div>
              <Skeleton className="h-9 w-48 mb-2" />
              <Skeleton className="h-5 w-80" />
            </div>
            <Skeleton className="h-10 w-28" variant="rounded" />
          </div>
          <Skeleton className="h-16 w-full mb-6" variant="rounded" />
          <div className="space-y-3">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-16 w-full" variant="rounded" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (!guild) {
    return (
      <div className="min-h-screen bg-[#0f0f1a] p-6">
        <div className="max-w-4xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-white mb-2">Discord Roles</h1>
            <p className="text-gray-400">
              Configure VIP and staff role designations
            </p>
          </div>
          <Card className="p-8">
            <div className="text-center">
              <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-gray-700/50 flex items-center justify-center">
                <svg
                  className="w-8 h-8 text-gray-500"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <p className="text-white font-medium mb-1">No Discord server connected</p>
              <p className="text-sm text-gray-400">
                Connect a Discord server in the Discord settings to manage roles.
              </p>
            </div>
          </Card>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0f0f1a] p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-white mb-2">Discord Roles</h1>
            <p className="text-gray-400">
              Configure VIP and staff role designations
            </p>
          </div>
          <Button
            onClick={handleSync}
            isLoading={syncing}
            variant="secondary"
            icon={
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                />
              </svg>
            }
          >
            {syncing ? 'Syncing...' : 'Sync Roles'}
          </Button>
        </div>

        {/* Info Banner */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <Card className="p-4 mb-6 border-indigo-500/20">
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-indigo-500/20 flex items-center justify-center mt-0.5">
                <svg
                  className="w-4 h-4 text-indigo-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
              </div>
              <div>
                <p className="text-sm text-gray-300">
                  Mark roles as <span className="text-green-400 font-medium">VIP</span> to
                  auto-identify paying members. Members with VIP roles can be auto-created
                  as clients.
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  {filteredRoles.length} role{filteredRoles.length !== 1 ? 's' : ''} from{' '}
                  <span className="text-white">{guild.guild_name}</span>
                </p>
              </div>
            </div>
          </Card>
        </motion.div>

        {/* Role List */}
        <div className="space-y-2">
          {filteredRoles.length === 0 ? (
            <Card className="p-8">
              <div className="text-center">
                <p className="text-gray-400">No roles found. Try syncing roles from Discord.</p>
              </div>
            </Card>
          ) : (
            filteredRoles.map((role, index) => (
              <motion.div
                key={role.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.03 }}
              >
                <Card
                  className="p-4"
                  animated={false}
                  hover={false}
                >
                  <div className="flex items-center justify-between gap-4">
                    {/* Left side: color swatch + name + member count */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {/* Color swatch */}
                      <div
                        className="w-4 h-4 rounded-full flex-shrink-0 border border-white/10"
                        style={{
                          backgroundColor:
                            role.color && role.color !== 0
                              ? roleColorToHex(role.color)
                              : '#6b7280',
                        }}
                      />

                      {/* Role info */}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-white text-sm truncate">
                            {role.role_name}
                          </span>
                          {role.is_managed && (
                            <span className="flex-shrink-0 px-2 py-0.5 rounded text-[10px] font-medium bg-gray-700/80 text-gray-400 border border-gray-600/50">
                              Bot Role
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-gray-500">
                          {role.member_count} member{role.member_count !== 1 ? 's' : ''}
                        </span>
                      </div>
                    </div>

                    {/* Right side: toggle buttons */}
                    <div className="flex items-center gap-2 flex-shrink-0">
                      {/* VIP Toggle */}
                      <button
                        onClick={() => handleToggle(role, 'is_vip', !role.is_vip)}
                        disabled={togglingRoles.has(`${role.id}-is_vip`)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                          role.is_vip
                            ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                            : 'bg-white/5 text-gray-500 border border-white/10'
                        } ${
                          togglingRoles.has(`${role.id}-is_vip`)
                            ? 'opacity-50 cursor-not-allowed'
                            : 'hover:opacity-80 cursor-pointer'
                        }`}
                      >
                        VIP
                      </button>

                      {/* Staff Toggle */}
                      <button
                        onClick={() => handleToggle(role, 'is_staff', !role.is_staff)}
                        disabled={togglingRoles.has(`${role.id}-is_staff`)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                          role.is_staff
                            ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                            : 'bg-white/5 text-gray-500 border border-white/10'
                        } ${
                          togglingRoles.has(`${role.id}-is_staff`)
                            ? 'opacity-50 cursor-not-allowed'
                            : 'hover:opacity-80 cursor-pointer'
                        }`}
                      >
                        Staff
                      </button>

                      {/* Auto-Create Client Toggle */}
                      <button
                        onClick={() =>
                          handleToggle(
                            role,
                            'auto_create_client',
                            !role.auto_create_client
                          )
                        }
                        disabled={togglingRoles.has(`${role.id}-auto_create_client`)}
                        className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                          role.auto_create_client
                            ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                            : 'bg-white/5 text-gray-500 border border-white/10'
                        } ${
                          togglingRoles.has(`${role.id}-auto_create_client`)
                            ? 'opacity-50 cursor-not-allowed'
                            : 'hover:opacity-80 cursor-pointer'
                        }`}
                      >
                        Auto-Create
                      </button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
