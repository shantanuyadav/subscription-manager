'use client'

import { useEffect, useState, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Users,
  Search,
  Crown,
  Link2,
  LinkIcon,
  RefreshCw,
  UserPlus,
  Shield,
  Star,
  UserCheck,
  UserX,
  X,
  ChevronDown,
} from 'lucide-react'
import {
  getDiscordGuilds,
  getGuildMembers,
  getMemberStats,
  syncGuildMembers,
  createClientForMember,
  linkMemberToClient,
  getClients,
  importVipAsClients,
  type DiscordGuild,
  type DiscordMember,
  type MemberStats,
  type Client,
} from '@/lib/api'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Skeleton, SkeletonTableRow } from '@/components/ui/Skeleton'
import { Badge } from '@/components/ui/Badge'
import { Modal } from '@/components/ui/Modal'
import toast from 'react-hot-toast'
import { staggerContainer, fadeInUp, tableRowAnimation } from '@/lib/animations'

const PAGE_SIZE = 25

export default function DiscordMembersPage() {
  // Guild state
  const [guilds, setGuilds] = useState<DiscordGuild[]>([])
  const [selectedGuild, setSelectedGuild] = useState<DiscordGuild | null>(null)

  // Members state
  const [members, setMembers] = useState<DiscordMember[]>([])
  const [stats, setStats] = useState<MemberStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [statsLoading, setStatsLoading] = useState(true)

  // Filter state
  const [search, setSearch] = useState('')
  const [vipOnly, setVipOnly] = useState(false)
  const [hasClientOnly, setHasClientOnly] = useState(false)
  const [inGuildOnly, setInGuildOnly] = useState(false)

  // Pagination
  const [offset, setOffset] = useState(0)
  const [hasMore, setHasMore] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)

  // Action states
  const [syncing, setSyncing] = useState(false)
  const [creatingClient, setCreatingClient] = useState<string | null>(null)
  const [importingVip, setImportingVip] = useState(false)

  // Link modal state
  const [linkingMember, setLinkingMember] = useState<DiscordMember | null>(null)
  const [clients, setClients] = useState<Client[]>([])
  const [clientSearch, setClientSearch] = useState('')
  const [clientsLoading, setClientsLoading] = useState(false)
  const [linkingClientId, setLinkingClientId] = useState<string | null>(null)

  // Debounce ref for search
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Load guilds on mount
  useEffect(() => {
    loadGuilds()
  }, [])

  // When guild is selected, load members and stats
  useEffect(() => {
    if (selectedGuild) {
      setOffset(0)
      setMembers([])
      setHasMore(true)
      loadMembers(true)
      loadStats()
    }
  }, [selectedGuild, vipOnly, hasClientOnly, inGuildOnly])

  // Debounced search
  useEffect(() => {
    if (!selectedGuild) return
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current)
    }
    searchTimeoutRef.current = setTimeout(() => {
      setOffset(0)
      setMembers([])
      setHasMore(true)
      loadMembers(true)
    }, 300)
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current)
      }
    }
  }, [search])

  async function loadGuilds() {
    try {
      const data = await getDiscordGuilds()
      setGuilds(data)
      if (data.length > 0) {
        setSelectedGuild(data[0])
      }
    } catch {
      toast.error('Failed to load Discord guilds')
      setLoading(false)
    }
  }

  const loadMembers = useCallback(
    async (reset = false) => {
      if (!selectedGuild) return
      const isReset = reset
      if (isReset) {
        setLoading(true)
      } else {
        setLoadingMore(true)
      }
      try {
        const currentOffset = isReset ? 0 : offset
        const data = await getGuildMembers(selectedGuild.guild_id, {
          search: search || undefined,
          is_vip: vipOnly ? true : undefined,
          has_client: hasClientOnly ? true : undefined,
          in_guild: inGuildOnly ? true : undefined,
          is_bot: false,
          limit: PAGE_SIZE,
          offset: currentOffset,
        })
        if (isReset) {
          setMembers(data)
          setOffset(data.length)
        } else {
          setMembers((prev) => [...prev, ...data])
          setOffset((prev) => prev + data.length)
        }
        setHasMore(data.length === PAGE_SIZE)
      } catch {
        toast.error('Failed to load members')
      } finally {
        setLoading(false)
        setLoadingMore(false)
      }
    },
    [selectedGuild, search, vipOnly, hasClientOnly, inGuildOnly, offset]
  )

  async function loadStats() {
    if (!selectedGuild) return
    setStatsLoading(true)
    try {
      const data = await getMemberStats(selectedGuild.guild_id)
      setStats(data)
    } catch {
      // Stats are non-critical, fail silently
    } finally {
      setStatsLoading(false)
    }
  }

  async function handleSync() {
    if (!selectedGuild) return
    setSyncing(true)
    try {
      const result = await syncGuildMembers(selectedGuild.guild_id)
      toast.success(result.message || 'Members synced successfully')
      // Reload data after sync
      setOffset(0)
      setMembers([])
      setHasMore(true)
      await Promise.all([loadMembers(true), loadStats()])
    } catch {
      toast.error('Failed to sync members')
    } finally {
      setSyncing(false)
    }
  }

  async function handleCreateClient(member: DiscordMember) {
    if (!selectedGuild) return
    setCreatingClient(member.id)
    try {
      const result = await createClientForMember(selectedGuild.guild_id, member.id)
      toast.success(result.message || 'Client created successfully')
      // Update the member in state
      setMembers((prev) =>
        prev.map((m) =>
          m.id === member.id
            ? { ...m, client_id: result.client_id, client_name: member.display_name || member.username }
            : m
        )
      )
      // Refresh stats
      loadStats()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to create client'
      toast.error(message)
    } finally {
      setCreatingClient(null)
    }
  }

  async function handleImportVip() {
    if (!selectedGuild) return
    setImportingVip(true)
    try {
      const result = await importVipAsClients(selectedGuild.guild_id)
      toast.success(result.message || `Created ${result.created} clients, linked ${result.linked} existing`)
      // Reload data
      setOffset(0)
      setMembers([])
      setHasMore(true)
      await Promise.all([loadMembers(true), loadStats()])
    } catch {
      toast.error('Failed to import VIP members')
    } finally {
      setImportingVip(false)
    }
  }

  async function openLinkModal(member: DiscordMember) {
    setLinkingMember(member)
    setClientSearch('')
    setClientsLoading(true)
    try {
      const data = await getClients({ limit: 50 })
      setClients(data)
    } catch {
      toast.error('Failed to load clients')
    } finally {
      setClientsLoading(false)
    }
  }

  async function handleLinkClient(clientId: string) {
    if (!selectedGuild || !linkingMember) return
    setLinkingClientId(clientId)
    try {
      const result = await linkMemberToClient(
        selectedGuild.guild_id,
        linkingMember.id,
        clientId
      )
      const linkedClient = clients.find((c) => c.id === clientId)
      toast.success(result.message || 'Member linked to client')
      // Update member in state
      setMembers((prev) =>
        prev.map((m) =>
          m.id === linkingMember.id
            ? { ...m, client_id: clientId, client_name: linkedClient?.name || 'Linked' }
            : m
        )
      )
      setLinkingMember(null)
      loadStats()
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to link member'
      toast.error(message)
    } finally {
      setLinkingClientId(null)
    }
  }

  function getAvatarUrl(member: DiscordMember): string | null {
    if (member.avatar && member.discord_id) {
      return `https://cdn.discordapp.com/avatars/${member.discord_id}/${member.avatar}.png?size=64`
    }
    return null
  }

  function formatDate(dateStr?: string): string {
    if (!dateStr) return 'Unknown'
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  const filteredClients = clients.filter(
    (c) =>
      c.name.toLowerCase().includes(clientSearch.toLowerCase()) ||
      (c.email && c.email.toLowerCase().includes(clientSearch.toLowerCase())) ||
      (c.discord_username && c.discord_username.toLowerCase().includes(clientSearch.toLowerCase()))
  )

  const statCards = [
    {
      label: 'Total Members',
      value: stats?.total ?? 0,
      icon: <Users className="w-5 h-5 text-primary-400" />,
      gradient: 'from-primary-500/20',
      iconBg: 'bg-primary-500/20',
    },
    {
      label: 'VIP Members',
      value: stats?.vip ?? 0,
      icon: <Crown className="w-5 h-5 text-yellow-400" />,
      gradient: 'from-yellow-500/20',
      iconBg: 'bg-yellow-500/20',
    },
    {
      label: 'Linked to Clients',
      value: stats?.linked_to_client ?? 0,
      icon: <UserCheck className="w-5 h-5 text-success-400" />,
      gradient: 'from-success-500/20',
      iconBg: 'bg-success-500/20',
    },
    {
      label: 'Unlinked',
      value: stats?.unlinked ?? 0,
      icon: <UserX className="w-5 h-5 text-warning-400" />,
      gradient: 'from-warning-500/20',
      iconBg: 'bg-warning-500/20',
    },
  ]

  return (
    <motion.div
      variants={staggerContainer}
      initial="initial"
      animate="animate"
      className="space-y-6"
    >
      {/* Header */}
      <motion.div
        variants={fadeInUp}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-primary-500/20">
            <Users className="w-6 h-6 text-primary-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Discord Members</h1>
            <p className="text-gray-400">Manage and sync Discord server members</p>
          </div>
        </div>
        {guilds.length > 1 && (
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-400">Guild:</span>
            <select
              value={selectedGuild?.guild_id || ''}
              onChange={(e) => {
                const guild = guilds.find((g) => g.guild_id === e.target.value)
                if (guild) setSelectedGuild(guild)
              }}
              className="bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary-500/50"
            >
              {guilds.map((g) => (
                <option key={g.guild_id} value={g.guild_id} className="bg-gray-800">
                  {g.guild_name}
                </option>
              ))}
            </select>
          </div>
        )}
      </motion.div>

      {/* Stats Bar */}
      <motion.div variants={fadeInUp} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statsLoading
          ? Array.from({ length: 4 }).map((_, i) => (
              <Card key={i} className="p-4">
                <div className="flex items-center gap-3">
                  <Skeleton variant="rounded" width={40} height={40} />
                  <div className="space-y-2">
                    <Skeleton variant="text" width={48} height={24} />
                    <Skeleton variant="text" width={80} height={12} />
                  </div>
                </div>
              </Card>
            ))
          : statCards.map((stat) => (
              <Card key={stat.label} className="p-4 flex items-center gap-3">
                <div className={`p-2 rounded-lg ${stat.iconBg}`}>{stat.icon}</div>
                <div>
                  <p className="text-2xl font-bold text-white">{stat.value}</p>
                  <p className="text-xs text-gray-400">{stat.label}</p>
                </div>
              </Card>
            ))}
      </motion.div>

      {/* Filters Row */}
      <motion.div variants={fadeInUp}>
        <Card className="p-4">
          <div className="flex flex-col lg:flex-row gap-3 items-start lg:items-center">
            {/* Search Input */}
            <div className="relative flex-1 w-full lg:max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search by username..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 focus:border-primary-500/50 transition-colors"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Filter Toggles */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setVipOnly(!vipOnly)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-all duration-200 ${
                  vipOnly
                    ? 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
                    : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-gray-300'
                }`}
              >
                <Crown className="w-3.5 h-3.5" />
                VIP Only
              </button>
              <button
                onClick={() => setHasClientOnly(!hasClientOnly)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-all duration-200 ${
                  hasClientOnly
                    ? 'bg-success-500/20 text-success-400 border-success-500/30'
                    : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-gray-300'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
                Has Client
              </button>
              <button
                onClick={() => setInGuildOnly(!inGuildOnly)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium border transition-all duration-200 ${
                  inGuildOnly
                    ? 'bg-primary-500/20 text-primary-400 border-primary-500/30'
                    : 'bg-white/5 text-gray-400 border-white/10 hover:bg-white/10 hover:text-gray-300'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                In Guild
              </button>

              {/* Sync Button */}
              <Button
                variant="secondary"
                size="sm"
                icon={<RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />}
                onClick={handleSync}
                isLoading={syncing}
                disabled={!selectedGuild}
              >
                Sync Members
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Crown className={`w-4 h-4 ${importingVip ? 'animate-pulse' : ''}`} />}
                onClick={handleImportVip}
                isLoading={importingVip}
                disabled={!selectedGuild}
              >
                Import VIP as Clients
              </Button>
            </div>
          </div>
        </Card>
      </motion.div>

      {/* Members Table */}
      <motion.div variants={fadeInUp}>
        <Card padding="none" className="overflow-hidden">
          {loading ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-white/5 border-b border-white/10">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Member
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Roles
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Linked Client
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Joined
                    </th>
                    <th className="px-6 py-4 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <SkeletonTableRow key={i} columns={5} />
                  ))}
                </tbody>
              </table>
            </div>
          ) : members.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-400">
              <div className="p-4 rounded-full bg-white/5 mb-4">
                <Users className="w-8 h-8" />
              </div>
              <p className="text-lg font-medium text-white mb-2">No members found</p>
              <p className="text-sm text-gray-400 mb-4">
                {search || vipOnly || hasClientOnly || inGuildOnly
                  ? 'Try adjusting your filters'
                  : 'Sync your Discord server to see members'}
              </p>
              {!search && !vipOnly && !hasClientOnly && !inGuildOnly && (
                <Button
                  variant="primary"
                  icon={<RefreshCw className="w-4 h-4" />}
                  onClick={handleSync}
                  isLoading={syncing}
                >
                  Sync Members
                </Button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-white/5 border-b border-white/10">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Member
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Roles
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Linked Client
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Joined
                    </th>
                    <th className="px-6 py-4 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  <AnimatePresence>
                    {members.map((member, index) => {
                      const avatarUrl = getAvatarUrl(member)
                      return (
                        <motion.tr
                          key={member.id}
                          variants={tableRowAnimation}
                          initial="initial"
                          animate="animate"
                          exit="exit"
                          custom={index}
                          className="hover:bg-white/5 transition-colors group"
                        >
                          {/* Avatar + Username */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-3">
                              {avatarUrl ? (
                                <img
                                  src={avatarUrl}
                                  alt={member.username}
                                  className="w-10 h-10 rounded-full object-cover ring-2 ring-white/10"
                                  onError={(e) => {
                                    const target = e.target as HTMLImageElement
                                    target.style.display = 'none'
                                    const next = target.nextElementSibling as HTMLElement
                                    if (next) next.style.display = 'flex'
                                  }}
                                />
                              ) : null}
                              <div
                                className={`flex-shrink-0 h-10 w-10 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 items-center justify-center text-white font-bold shadow-lg shadow-primary-500/20 ${
                                  avatarUrl ? 'hidden' : 'flex'
                                }`}
                              >
                                {(member.display_name || member.username)
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>
                              <div>
                                <div className="text-sm font-medium text-white">
                                  {member.display_name || member.username}
                                </div>
                                <div className="text-xs text-gray-400">@{member.username}</div>
                              </div>
                            </div>
                          </td>

                          {/* Badges */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              {member.is_vip && (
                                <Badge variant="success" size="sm" icon={<Star className="w-3 h-3" />}>
                                  VIP
                                </Badge>
                              )}
                              {member.is_staff && (
                                <Badge variant="info" size="sm" icon={<Shield className="w-3 h-3" />}>
                                  Staff
                                </Badge>
                              )}
                              {!member.is_in_guild && (
                                <Badge variant="danger" size="sm">
                                  Left
                                </Badge>
                              )}
                              {!member.is_vip && !member.is_staff && member.is_in_guild && (
                                <span className="text-xs text-gray-500">Member</span>
                              )}
                            </div>
                          </td>

                          {/* Linked Client */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            {member.client_id ? (
                              <div className="flex items-center gap-1.5">
                                <LinkIcon className="w-3.5 h-3.5 text-success-400" />
                                <span className="text-sm text-success-400">
                                  {member.client_name || 'Linked'}
                                </span>
                              </div>
                            ) : (
                              <span className="text-sm text-gray-500">Not linked</span>
                            )}
                          </td>

                          {/* Joined Date */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="text-sm text-gray-400">
                              {formatDate(member.joined_at)}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="px-6 py-4 whitespace-nowrap text-right">
                            <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              {!member.client_id && (
                                <>
                                  <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => handleCreateClient(member)}
                                    disabled={creatingClient === member.id}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-primary-500/20 text-primary-400 border border-primary-500/30 hover:bg-primary-500/30 transition-colors disabled:opacity-50"
                                    title="Create a new client from this member"
                                  >
                                    {creatingClient === member.id ? (
                                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <UserPlus className="w-3.5 h-3.5" />
                                    )}
                                    Create Client
                                  </motion.button>
                                  <motion.button
                                    whileHover={{ scale: 1.05 }}
                                    whileTap={{ scale: 0.95 }}
                                    onClick={() => openLinkModal(member)}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/5 text-gray-300 border border-white/10 hover:bg-white/10 transition-colors"
                                    title="Link to an existing client"
                                  >
                                    <Link2 className="w-3.5 h-3.5" />
                                    Link
                                  </motion.button>
                                </>
                              )}
                              {member.client_id && (
                                <Badge variant="success" size="sm" icon={<UserCheck className="w-3 h-3" />}>
                                  Linked
                                </Badge>
                              )}
                            </div>
                          </td>
                        </motion.tr>
                      )
                    })}
                  </AnimatePresence>
                </tbody>
              </table>

              {/* Load More */}
              {hasMore && (
                <div className="flex justify-center p-4 border-t border-white/5">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<ChevronDown className="w-4 h-4" />}
                    onClick={() => loadMembers(false)}
                    isLoading={loadingMore}
                  >
                    {loadingMore ? 'Loading...' : `Load More (showing ${members.length})`}
                  </Button>
                </div>
              )}
            </div>
          )}
        </Card>
      </motion.div>

      {/* Link to Client Modal */}
      <Modal
        isOpen={!!linkingMember}
        onClose={() => setLinkingMember(null)}
        title="Link Member to Client"
        description={
          linkingMember
            ? `Select a client to link to ${linkingMember.display_name || linkingMember.username}`
            : undefined
        }
        size="md"
      >
        <div className="space-y-4">
          {/* Client Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search clients..."
              value={clientSearch}
              onChange={(e) => setClientSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500/50 transition-colors"
              autoFocus
            />
          </div>

          {/* Client List */}
          <div className="max-h-72 overflow-y-auto space-y-1 rounded-lg">
            {clientsLoading ? (
              <div className="space-y-2 p-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex items-center gap-3 p-2">
                    <Skeleton variant="circular" width={32} height={32} />
                    <div className="flex-1 space-y-1">
                      <Skeleton variant="text" width="60%" height={14} />
                      <Skeleton variant="text" width="40%" height={12} />
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredClients.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <p className="text-sm">No clients found</p>
                {clientSearch && (
                  <p className="text-xs mt-1">Try a different search term</p>
                )}
              </div>
            ) : (
              filteredClients.map((client) => (
                <motion.button
                  key={client.id}
                  whileHover={{ x: 2 }}
                  onClick={() => handleLinkClient(client.id)}
                  disabled={linkingClientId === client.id}
                  className="w-full flex items-center gap-3 p-3 rounded-lg bg-white/5 hover:bg-white/10 border border-transparent hover:border-white/10 transition-all text-left disabled:opacity-50"
                >
                  <div className="flex-shrink-0 h-8 w-8 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-white text-xs font-bold">
                    {client.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white truncate">{client.name}</p>
                    <p className="text-xs text-gray-400 truncate">
                      {client.email || client.discord_username || 'No contact info'}
                    </p>
                  </div>
                  {linkingClientId === client.id ? (
                    <RefreshCw className="w-4 h-4 text-primary-400 animate-spin flex-shrink-0" />
                  ) : (
                    <Link2 className="w-4 h-4 text-gray-500 flex-shrink-0" />
                  )}
                </motion.button>
              ))
            )}
          </div>
        </div>
      </Modal>
    </motion.div>
  )
}
