'use client'

import { useState, useEffect, useMemo, useCallback, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Hash,
  Volume2,
  FolderOpen,
  MessageSquare,
  Send,
  RefreshCw,
  ChevronRight,
  ChevronDown,
  Bot,
  Paperclip,
  Search,
  X,
  Loader2,
  AlertTriangle,
  Ticket,
} from 'lucide-react'
import {
  getDiscordGuilds,
  getGuildChannels,
  syncGuildChannels,
  getChannelMessages,
  sendChannelMessage,
  createTicketFromChannel,
  type DiscordGuild,
  type DiscordChannelInfo,
} from '@/lib/api'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import toast from 'react-hot-toast'
import { staggerContainer, fadeInUp } from '@/lib/animations'

interface ChannelMessage {
  id: string
  content: string
  author_id: string
  author_username: string
  author_display_name: string
  author_avatar: string | null
  is_bot: boolean
  created_at: string
  edited_at: string | null
  attachments: Array<{ id: string; filename: string; url: string; size: number }>
  embeds: boolean
}

interface CategoryGroup {
  name: string
  position: number
  channels: DiscordChannelInfo[]
}

function ChannelIcon({ type, className = 'w-4 h-4' }: { type: string; className?: string }) {
  switch (type) {
    case 'voice':
      return <Volume2 className={className} />
    case 'category':
      return <FolderOpen className={className} />
    case 'forum':
      return <MessageSquare className={className} />
    default:
      return <Hash className={className} />
  }
}

function formatMessageContent(content: string): React.ReactNode {
  if (!content) return content

  // Pattern to match @mentions (resolved by backend), #channels, and any remaining raw <@id> patterns
  const mentionRegex = /(@[\w][\w\s.#-]*?[\w.#])(?=[\s,.:;!?\-)\]}>]|$)|(<@!?\d+>)|(<@&\d+>)|(#[\w][\w-]*)/g

  const parts: React.ReactNode[] = []
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = mentionRegex.exec(content)) !== null) {
    // Add text before the match
    if (match.index > lastIndex) {
      parts.push(content.slice(lastIndex, match.index))
    }

    const fullMatch = match[0]
    const key = `mention-${match.index}`

    if (match[1]) {
      // Resolved @mention
      parts.push(
        <span key={key} className="px-1 py-0.5 rounded bg-primary-500/20 text-primary-300 font-medium">
          {fullMatch}
        </span>
      )
    } else if (match[2] || match[3]) {
      // Unresolved raw <@id> or <@&id> - show as fallback
      parts.push(
        <span key={key} className="px-1 py-0.5 rounded bg-gray-500/20 text-gray-400 font-medium">
          {fullMatch}
        </span>
      )
    } else if (match[4]) {
      // #channel mention
      parts.push(
        <span key={key} className="px-1 py-0.5 rounded bg-blue-500/20 text-blue-300 font-medium">
          {fullMatch}
        </span>
      )
    }

    lastIndex = mentionRegex.lastIndex
  }

  // Add remaining text
  if (lastIndex < content.length) {
    parts.push(content.slice(lastIndex))
  }

  return parts.length > 0 ? parts : content
}

function formatTime(dateStr: string) {
  const date = new Date(dateStr)
  const now = new Date()
  const isToday = date.toDateString() === now.toDateString()
  const yesterday = new Date(now)
  yesterday.setDate(yesterday.getDate() - 1)
  const isYesterday = date.toDateString() === yesterday.toDateString()

  if (isToday) return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  if (isYesterday) return `Yesterday ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
}

export default function DiscordChannelsPage() {
  const [guild, setGuild] = useState<DiscordGuild | null>(null)
  const [channels, setChannels] = useState<DiscordChannelInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [syncing, setSyncing] = useState(false)

  // Channel selection & messaging
  const [selectedChannel, setSelectedChannel] = useState<DiscordChannelInfo | null>(null)
  const [messages, setMessages] = useState<ChannelMessage[]>([])
  const [messagesLoading, setMessagesLoading] = useState(false)
  const [messagesError, setMessagesError] = useState<string | null>(null)
  const [messageInput, setMessageInput] = useState('')
  const [sending, setSending] = useState(false)
  const [channelSearch, setChannelSearch] = useState('')

  // Category collapse state
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(new Set())

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Load data
  const loadData = useCallback(async () => {
    try {
      setLoading(true)
      const guilds = await getDiscordGuilds()
      if (guilds.length === 0) return
      const firstGuild = guilds[0]
      setGuild(firstGuild)
      const channelsData = await getGuildChannels(firstGuild.guild_id)
      setChannels(channelsData)
    } catch {
      toast.error('Failed to load channels')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { loadData() }, [loadData])

  // Load messages when channel selected
  const loadMessages = useCallback(async (channel: DiscordChannelInfo) => {
    if (!guild || channel.channel_type !== 'text') return
    setMessagesLoading(true)
    setMessagesError(null)
    try {
      const data = await getChannelMessages(guild.guild_id, channel.channel_id, 50)
      setMessages(data.messages)
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
    } catch {
      setMessagesError('Discord bot is not connected. Start the bot to view live messages.')
      setMessages([])
    } finally {
      setMessagesLoading(false)
    }
  }, [guild])

  useEffect(() => {
    if (selectedChannel) loadMessages(selectedChannel)
  }, [selectedChannel, loadMessages])

  // Send message
  const handleSend = async () => {
    if (!guild || !selectedChannel || !messageInput.trim() || sending) return
    setSending(true)
    try {
      const result = await sendChannelMessage(guild.guild_id, selectedChannel.channel_id, messageInput.trim())
      if (result.success) {
        setMessageInput('')
        // Add the sent message locally for instant feedback
        setMessages(prev => [...prev, {
          id: result.message_id || Date.now().toString(),
          content: result.content || messageInput.trim(),
          author_id: '',
          author_username: result.author_username || 'Bot',
          author_display_name: result.author_username || 'Bot',
          author_avatar: result.author_avatar || null,
          is_bot: true,
          created_at: result.created_at || new Date().toISOString(),
          edited_at: null,
          attachments: [],
          embeds: false,
        }])
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 100)
        if (textareaRef.current) textareaRef.current.style.height = 'auto'
      }
    } catch {
      toast.error('Failed to send message')
    } finally {
      setSending(false)
    }
  }

  // Sync channels
  const handleSync = async () => {
    if (!guild) return
    setSyncing(true)
    try {
      await syncGuildChannels(guild.guild_id)
      toast.success('Channels synced')
      const channelsData = await getGuildChannels(guild.guild_id)
      setChannels(channelsData)
    } catch {
      toast.error('Failed to sync channels')
    } finally {
      setSyncing(false)
    }
  }

  // Group channels by category
  const categoryGroups: CategoryGroup[] = useMemo(() => {
    const filtered = channelSearch
      ? channels.filter(ch => ch.channel_name.toLowerCase().includes(channelSearch.toLowerCase()))
      : channels

    const groupMap = new Map<string, CategoryGroup>()
    for (const channel of filtered) {
      if (channel.channel_type === 'category') continue
      const catName = channel.category_name || 'Uncategorized'
      if (!groupMap.has(catName)) {
        const catChannel = channels.find(ch => ch.channel_type === 'category' && ch.channel_name === catName)
        groupMap.set(catName, {
          name: catName,
          position: catName === 'Uncategorized' ? Number.MAX_SAFE_INTEGER : catChannel?.position ?? 0,
          channels: [],
        })
      }
      groupMap.get(catName)!.channels.push(channel)
    }
    for (const group of groupMap.values()) {
      group.channels.sort((a, b) => a.position - b.position)
    }
    return Array.from(groupMap.values()).sort((a, b) => a.position - b.position)
  }, [channels, channelSearch])

  const toggleCategory = (name: string) => {
    setCollapsedCategories(prev => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  // Auto-grow textarea
  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setMessageInput(e.target.value)
    const el = e.target
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 120) + 'px'
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-8rem)] gap-4">
        <div className="w-64 space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-full" variant="rounded" />
          ))}
        </div>
        <div className="flex-1">
          <Skeleton className="h-full w-full" variant="rounded" />
        </div>
      </div>
    )
  }

  return (
    <motion.div variants={staggerContainer} initial="initial" animate="animate" className="h-[calc(100vh-8rem)]">
      <motion.div variants={fadeInUp} className="flex h-full gap-4">
        {/* Left Sidebar - Channel List */}
        <div className="w-72 flex flex-col bg-gray-900/50 rounded-xl border border-white/5 overflow-hidden">
          {/* Header */}
          <div className="p-3 border-b border-white/5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-white truncate">
                {guild?.guild_name || 'Discord Channels'}
              </h2>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSync}
                disabled={syncing}
                className="!p-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              </Button>
            </div>
            <div className="relative">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gray-500" />
              <input
                type="text"
                placeholder="Search channels..."
                value={channelSearch}
                onChange={(e) => setChannelSearch(e.target.value)}
                className="w-full pl-8 pr-8 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-primary-500/50"
              />
              {channelSearch && (
                <button onClick={() => setChannelSearch('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Channel List */}
          <div className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
            {categoryGroups.map((group) => (
              <div key={group.name}>
                {/* Category Header */}
                <button
                  onClick={() => toggleCategory(group.name)}
                  className="flex items-center gap-1 px-1 py-1.5 w-full text-left group"
                >
                  {collapsedCategories.has(group.name) ? (
                    <ChevronRight className="w-3 h-3 text-gray-500" />
                  ) : (
                    <ChevronDown className="w-3 h-3 text-gray-500" />
                  )}
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 group-hover:text-gray-300 transition-colors truncate">
                    {group.name}
                  </span>
                </button>

                {/* Channels */}
                <AnimatePresence initial={false}>
                  {!collapsedCategories.has(group.name) && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      {group.channels.map((channel) => {
                        const isSelected = selectedChannel?.channel_id === channel.channel_id
                        const isText = channel.channel_type === 'text'
                        return (
                          <button
                            key={channel.id}
                            onClick={() => isText && setSelectedChannel(channel)}
                            className={`flex items-center gap-2 w-full px-2 py-1.5 rounded-md text-left transition-all duration-150 ${
                              isSelected
                                ? 'bg-white/10 text-white'
                                : isText
                                  ? 'text-gray-400 hover:text-gray-200 hover:bg-white/5 cursor-pointer'
                                  : 'text-gray-600 cursor-default'
                            }`}
                          >
                            <ChannelIcon type={channel.channel_type} className={`w-4 h-4 flex-shrink-0 ${isSelected ? 'text-white' : ''}`} />
                            <span className="text-sm truncate">{channel.channel_name}</span>
                            {channel.is_ticket_channel && (
                              <span className="ml-auto text-[10px] px-1.5 py-0.5 rounded bg-orange-500/20 text-orange-400 font-medium">T</span>
                            )}
                          </button>
                        )
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ))}
          </div>
        </div>

        {/* Right Panel - Messages */}
        <div className="flex-1 flex flex-col bg-gray-900/30 rounded-xl border border-white/5 overflow-hidden">
          {!selectedChannel ? (
            // No channel selected
            <div className="flex-1 flex flex-col items-center justify-center text-gray-500">
              <div className="p-4 rounded-full bg-white/5 mb-4">
                <Hash className="w-8 h-8" />
              </div>
              <p className="text-lg font-medium text-gray-300 mb-1">Select a channel</p>
              <p className="text-sm text-gray-500">Choose a text channel from the sidebar to view and send messages</p>
            </div>
          ) : (
            <>
              {/* Channel Header */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-white/5 bg-gray-900/50">
                <div className="flex items-center gap-2">
                  <Hash className="w-5 h-5 text-gray-400" />
                  <span className="font-semibold text-white">{selectedChannel.channel_name}</span>
                  {selectedChannel.topic && (
                    <span className="text-xs text-gray-500 ml-2 truncate max-w-xs">
                      {selectedChannel.topic}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="warning"
                    size="sm"
                    onClick={async () => {
                      try {
                        await createTicketFromChannel(
                          selectedChannel.channel_id,
                          selectedChannel.channel_name,
                          guild?.guild_id || ''
                        )
                        toast.success('Channel moved to tickets! Check the Tickets page.')
                      } catch (err) {
                        toast.error('Failed to create ticket')
                        console.error(err)
                      }
                    }}
                    icon={<Ticket className="w-3.5 h-3.5" />}
                  >
                    Move to Tickets
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => loadMessages(selectedChannel)}
                    disabled={messagesLoading}
                    icon={<RefreshCw className={`w-3.5 h-3.5 ${messagesLoading ? 'animate-spin' : ''}`} />}
                  >
                    Refresh
                  </Button>
                </div>
              </div>

              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
                {messagesLoading ? (
                  <div className="flex items-center justify-center h-full">
                    <Loader2 className="w-6 h-6 text-primary-400 animate-spin" />
                  </div>
                ) : messagesError ? (
                  <div className="flex flex-col items-center justify-center h-full text-gray-500">
                    <div className="p-3 rounded-full bg-warning-500/10 mb-3">
                      <AlertTriangle className="w-8 h-8 text-warning-400" />
                    </div>
                    <p className="text-sm text-gray-400 text-center max-w-xs">{messagesError}</p>
                    <p className="text-xs text-gray-600 mt-2">Configure the bot token in Discord settings</p>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="flex flex-col items-center justify-center h-full text-gray-500">
                    <MessageSquare className="w-8 h-8 mb-2" />
                    <p className="text-sm">No messages yet</p>
                  </div>
                ) : (
                  messages.map((msg, idx) => {
                    const prevMsg = idx > 0 ? messages[idx - 1] : null
                    const isGrouped = prevMsg?.author_username === msg.author_username &&
                      new Date(msg.created_at).getTime() - new Date(prevMsg!.created_at).getTime() < 300000

                    return (
                      <div key={msg.id} className={`flex gap-3 ${isGrouped ? 'mt-0.5' : 'mt-4'}`}>
                        {!isGrouped ? (
                          msg.author_avatar ? (
                            <img
                              src={msg.author_avatar}
                              alt={msg.author_username}
                              className="w-9 h-9 rounded-full flex-shrink-0 mt-0.5"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
                            />
                          ) : (
                            <div className={`w-9 h-9 rounded-full flex-shrink-0 mt-0.5 flex items-center justify-center text-xs font-bold text-white ${msg.is_bot ? 'bg-indigo-600' : 'bg-primary-600'}`}>
                              {(msg.author_display_name || msg.author_username).charAt(0).toUpperCase()}
                            </div>
                          )
                        ) : (
                          <div className="w-9 flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          {!isGrouped && (
                            <div className="flex items-center gap-2 mb-0.5">
                              <span className={`text-sm font-semibold ${msg.is_bot ? 'text-indigo-400' : 'text-white'}`}>
                                {msg.author_display_name || msg.author_username}
                              </span>
                              {msg.is_bot && (
                                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/20 text-indigo-400">
                                  <Bot className="w-3 h-3" /> BOT
                                </span>
                              )}
                              <span className="text-[11px] text-gray-500">
                                {formatTime(msg.created_at)}
                              </span>
                            </div>
                          )}
                          <p className="text-sm text-gray-300 whitespace-pre-wrap break-words leading-relaxed">
                            {msg.content ? formatMessageContent(msg.content) : (msg.embeds ? '[Embed]' : '[No content]')}
                          </p>
                          {msg.attachments.length > 0 && (
                            <div className="flex flex-wrap gap-2 mt-1.5">
                              {msg.attachments.map((att) => (
                                <a
                                  key={att.id}
                                  href={att.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white/5 border border-white/10 text-xs text-primary-400 hover:bg-white/10 transition-colors"
                                >
                                  <Paperclip className="w-3 h-3" />
                                  {att.filename}
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input */}
              <div className="px-4 py-3 border-t border-white/5 bg-gray-900/50">
                <div className="flex items-end gap-2">
                  <div className="flex-1 relative">
                    <textarea
                      ref={textareaRef}
                      value={messageInput}
                      onChange={handleInputChange}
                      onKeyDown={handleKeyDown}
                      placeholder={`Message #${selectedChannel.channel_name}`}
                      rows={1}
                      className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500/40 focus:border-primary-500/40 transition-all resize-none"
                      style={{ maxHeight: '120px' }}
                    />
                  </div>
                  <motion.button
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    onClick={handleSend}
                    disabled={!messageInput.trim() || sending}
                    className="flex-shrink-0 p-2.5 rounded-xl bg-primary-600 hover:bg-primary-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  >
                    {sending ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <Send className="w-5 h-5" />
                    )}
                  </motion.button>
                </div>
                <p className="text-[11px] text-gray-600 mt-1.5 pl-1">
                  Messages are sent as the bot. Press Enter to send, Shift+Enter for new line.
                </p>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  )
}
