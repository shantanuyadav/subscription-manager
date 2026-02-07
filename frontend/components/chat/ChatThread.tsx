'use client'

import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { TicketMessage, getTicketMessages, getTicketMessageStats, sendTicketMessage, searchDiscordMembers, DiscordMember, getDiscordGuilds } from '@/lib/api'
import ChatMessage from './ChatMessage'
import { Skeleton } from '@/components/ui/Skeleton'
import toast from 'react-hot-toast'

interface ChatThreadProps {
  ticketId: string
  highlightMessageId?: string
}

export default function ChatThread({ ticketId, highlightMessageId }: ChatThreadProps) {
  const [messages, setMessages] = useState<TicketMessage[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [stats, setStats] = useState<{
    total_messages: number
    staff_messages: number
    customer_messages: number
    participant_count: number
  } | null>(null)

  // Message sending state
  const [messageInput, setMessageInput] = useState('')
  const [sending, setSending] = useState(false)
  const [guildId, setGuildId] = useState<string | null>(null)

  const messagesEndRef = useRef<HTMLDivElement>(null)
  const highlightedRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    loadMessages()
    loadStats()
    loadGuild()
  }, [ticketId])

  useEffect(() => {
    // Scroll to highlighted message or bottom
    if (highlightMessageId && highlightedRef.current) {
      highlightedRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' })
    } else if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, highlightMessageId])

  const loadMessages = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await getTicketMessages(ticketId, { order: 'asc' })
      setMessages(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load messages')
    } finally {
      setLoading(false)
    }
  }

  const loadStats = async () => {
    try {
      const data = await getTicketMessageStats(ticketId)
      setStats(data)
    } catch (err) {
      console.error('Failed to load stats:', err)
    }
  }

  const loadGuild = async () => {
    try {
      const guilds = await getDiscordGuilds()
      if (guilds.length > 0) {
        setGuildId(guilds[0].guild_id)
      }
    } catch (err) {
      console.error('Failed to load guild for mentions:', err)
    }
  }

  const handleSendMessage = async () => {
    const content = messageInput.trim()
    if (!content || sending) return

    setSending(true)
    try {
      const result = await sendTicketMessage(ticketId, content)
      if (result.success) {
        setMessageInput('')
        toast.success('Message sent to Discord')
        // Reset textarea height
        if (inputRef.current) {
          inputRef.current.style.height = 'auto'
        }
        // Reload messages to show the new message
        await loadMessages()
        loadStats()
      } else {
        toast.error(result.error || 'Failed to send message')
      }
    } catch (err: any) {
      const errorMsg = err?.message || err?.detail || 'Failed to send message'
      toast.error(errorMsg)
    } finally {
      setSending(false)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Send on Enter (without Shift)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage()
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 p-4">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="w-10 h-10 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-1/4" />
              <Skeleton className="h-16 w-full" />
            </div>
          </div>
        ))}
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex-1 flex items-center justify-center p-4">
          <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 text-center">
            <svg className="w-8 h-8 text-red-500 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-red-400">{error}</p>
            <button
              onClick={loadMessages}
              className="mt-3 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg transition-colors"
            >
              Try Again
            </button>
          </div>
        </div>
        {/* Still show input even on error */}
        <MessageInput
          messageInput={messageInput}
          setMessageInput={setMessageInput}
          sending={sending}
          inputRef={inputRef}
          onSend={handleSendMessage}
          onKeyDown={handleKeyDown}
          guildId={guildId}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full">
      {/* Stats Header */}
      {stats && (
        <div className="px-4 py-3 border-b border-white/10 bg-white/5 shrink-0">
          <div className="flex items-center gap-4 text-sm">
            <span className="text-gray-400">
              <span className="font-semibold text-white">{stats.total_messages}</span> messages
            </span>
            <span className="text-gray-400">
              <span className="font-semibold text-blue-400">{stats.staff_messages}</span> from staff
            </span>
            <span className="text-gray-400">
              <span className="font-semibold text-green-400">{stats.customer_messages}</span> from customer
            </span>
            <span className="text-gray-400">
              <span className="font-semibold text-white">{stats.participant_count}</span> participants
            </span>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-1">
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <svg className="w-16 h-16 text-gray-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
            <h3 className="text-lg font-semibold text-white mb-2">No Messages Yet</h3>
            <p className="text-gray-400 mb-4">
              Send a message to start the conversation, or sync from Discord.
            </p>
          </div>
        ) : (
          <AnimatePresence>
            {messages.map((message) => (
              <div
                key={message.id}
                ref={message.discord_message_id === highlightMessageId ? highlightedRef : undefined}
              >
                <ChatMessage
                  message={message}
                  isHighlighted={message.discord_message_id === highlightMessageId}
                />
              </div>
            ))}
          </AnimatePresence>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <MessageInput
        messageInput={messageInput}
        setMessageInput={setMessageInput}
        sending={sending}
        inputRef={inputRef}
        onSend={handleSendMessage}
        onKeyDown={handleKeyDown}
        guildId={guildId}
      />
    </div>
  )
}

// Extracted message input component with @ mention autocomplete
function MessageInput({
  messageInput,
  setMessageInput,
  sending,
  inputRef,
  onSend,
  onKeyDown: parentOnKeyDown,
  guildId,
}: {
  messageInput: string
  setMessageInput: (v: string) => void
  sending: boolean
  inputRef: React.RefObject<HTMLTextAreaElement | null>
  onSend: () => void
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void
  guildId: string | null
}) {
  const [mentionResults, setMentionResults] = useState<DiscordMember[]>([])
  const [showMentions, setShowMentions] = useState(false)
  const [mentionIndex, setMentionIndex] = useState(0)
  const [mentionStart, setMentionStart] = useState(-1)
  const [mentionQuery, setMentionQuery] = useState('')
  const [searchingMembers, setSearchingMembers] = useState(false)
  const mentionRef = useRef<HTMLDivElement>(null)
  const debounceRef = useRef<NodeJS.Timeout | null>(null)

  const searchMembers = async (query: string) => {
    if (!guildId || query.length < 1) {
      setMentionResults([])
      setShowMentions(false)
      return
    }

    try {
      setSearchingMembers(true)
      const results = await searchDiscordMembers(guildId, query, 8)
      setMentionResults(results)
      setShowMentions(results.length > 0)
      setMentionIndex(0)
    } catch (err) {
      console.error('Failed to search members:', err)
      setMentionResults([])
      setShowMentions(false)
    } finally {
      setSearchingMembers(false)
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value
    const cursorPos = e.target.selectionStart || 0
    setMessageInput(value)

    // Detect @ mention trigger
    const textBeforeCursor = value.substring(0, cursorPos)
    const atMatch = textBeforeCursor.match(/@(\w*)$/)

    if (atMatch) {
      const query = atMatch[1]
      setMentionStart(cursorPos - query.length - 1) // -1 for the @ character
      setMentionQuery(query)

      // Debounce the search to avoid excessive API calls
      if (debounceRef.current) clearTimeout(debounceRef.current)
      debounceRef.current = setTimeout(() => {
        searchMembers(query)
      }, 300)
    } else {
      setShowMentions(false)
      setMentionQuery('')
      setMentionStart(-1)
    }
  }

  const insertMention = (member: DiscordMember) => {
    if (mentionStart === -1 || !inputRef.current) return

    const before = messageInput.substring(0, mentionStart)
    const after = messageInput.substring(mentionStart + mentionQuery.length + 1) // +1 for the @ character
    const mention = `<@${member.discord_id}>`
    const newValue = before + mention + ' ' + after

    setMessageInput(newValue)
    setShowMentions(false)
    setMentionQuery('')
    setMentionStart(-1)

    // Restore focus and position cursor after the inserted mention
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus()
        const newCursorPos = before.length + mention.length + 1
        inputRef.current.setSelectionRange(newCursorPos, newCursorPos)
      }
    }, 0)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (showMentions && mentionResults.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault()
        setMentionIndex((prev) => (prev + 1) % mentionResults.length)
        return
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault()
        setMentionIndex((prev) => (prev - 1 + mentionResults.length) % mentionResults.length)
        return
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault()
        insertMention(mentionResults[mentionIndex])
        return
      }
      if (e.key === 'Escape') {
        e.preventDefault()
        setShowMentions(false)
        return
      }
    }
    // Forward to parent handler (Send on Enter)
    parentOnKeyDown(e)
  }

  // Close mentions dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (mentionRef.current && !mentionRef.current.contains(e.target as Node)) {
        setShowMentions(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Clean up debounce timer on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current)
    }
  }, [])

  return (
    <div className="border-t border-white/10 bg-white/5 p-3 shrink-0">
      <div className="flex items-end gap-2">
        <div className="flex-1 relative" ref={mentionRef}>
          {/* @ Mention Autocomplete Dropdown */}
          <AnimatePresence>
            {showMentions && (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 4 }}
                transition={{ duration: 0.15 }}
                className="absolute bottom-full left-0 right-0 mb-1 bg-gray-800 border border-white/10 rounded-xl shadow-2xl overflow-hidden z-50 max-h-[240px] overflow-y-auto"
              >
                {searchingMembers && mentionResults.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-gray-400 flex items-center gap-2">
                    <div className="animate-spin w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full" />
                    Searching members...
                  </div>
                ) : mentionResults.length === 0 ? (
                  <div className="px-4 py-3 text-sm text-gray-500">
                    No members found
                  </div>
                ) : (
                  mentionResults.map((member, idx) => (
                    <button
                      key={member.id}
                      onClick={() => insertMention(member)}
                      onMouseEnter={() => setMentionIndex(idx)}
                      className={`w-full px-3 py-2 flex items-center gap-3 text-left transition-colors ${
                        idx === mentionIndex
                          ? 'bg-indigo-600/30 text-white'
                          : 'text-gray-300 hover:bg-white/10'
                      }`}
                    >
                      {member.avatar ? (
                        <img
                          src={member.avatar}
                          alt=""
                          className="w-7 h-7 rounded-full flex-shrink-0"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-xs font-semibold flex-shrink-0">
                          {(member.display_name || member.username).charAt(0).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">
                          {member.display_name || member.username}
                        </p>
                        {member.display_name && member.display_name !== member.username && (
                          <p className="text-xs text-gray-500 truncate">@{member.username}</p>
                        )}
                      </div>
                      {member.is_bot && (
                        <span className="text-xs bg-purple-500/20 text-purple-400 px-1.5 py-0.5 rounded flex-shrink-0">
                          Bot
                        </span>
                      )}
                      {member.is_staff && (
                        <span className="text-xs bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded flex-shrink-0">
                          Staff
                        </span>
                      )}
                      {member.is_vip && (
                        <span className="text-xs bg-yellow-500/20 text-yellow-400 px-1.5 py-0.5 rounded flex-shrink-0">
                          VIP
                        </span>
                      )}
                    </button>
                  ))
                )}
              </motion.div>
            )}
          </AnimatePresence>
          <textarea
            ref={inputRef}
            value={messageInput}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            placeholder="Type a message... (@ to mention, Enter to send, Shift+Enter for new line)"
            rows={1}
            disabled={sending}
            className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none disabled:opacity-50 text-sm"
            style={{ minHeight: '42px', maxHeight: '120px' }}
            onInput={(e) => {
              const target = e.target as HTMLTextAreaElement
              target.style.height = 'auto'
              target.style.height = Math.min(target.scrollHeight, 120) + 'px'
            }}
          />
        </div>
        <button
          onClick={onSend}
          disabled={!messageInput.trim() || sending}
          className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-xl transition-colors flex items-center gap-2 font-medium text-sm disabled:cursor-not-allowed"
        >
          {sending ? (
            <div className="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full" />
          ) : (
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
            </svg>
          )}
          Send
        </button>
      </div>
      <p className="text-xs text-gray-600 mt-1.5 px-1">
        Messages are sent via the Discord bot &bull; Type @ to mention users
      </p>
    </div>
  )
}
