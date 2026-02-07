'use client'

import { useState, useEffect } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import {
  getTicket,
  updateTicket,
  linkTicketToMember,
  getGuildMembers,
  getDiscordGuilds,
  triggerDiscordSync,
  getTicketNotes,
  createTicketNote,
  updateTicketNote,
  deleteTicketNote,
  createFollowUp,
  DiscordTicket,
  DiscordMember,
  DiscordGuild,
  TicketNote
} from '@/lib/api'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import { CloseTicketDialog } from '@/components/modals/CloseTicketDialog'
import ChatThread from '@/components/chat/ChatThread'
import ChatSearch from '@/components/chat/ChatSearch'
import AISummaryCard from '@/components/chat/AISummaryCard'
import { format } from 'date-fns'
import toast from 'react-hot-toast'

type TabType = 'chat' | 'search' | 'info' | 'ai' | 'notes'

export default function TicketDetailPage() {
  const params = useParams()
  const router = useRouter()
  const ticketId = params.ticketId as string

  const [ticket, setTicket] = useState<DiscordTicket | null>(null)
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<TabType>('chat')
  const [syncing, setSyncing] = useState(false)
  const [members, setMembers] = useState<DiscordMember[]>([])
  const [selectedMemberId, setSelectedMemberId] = useState<string>('')
  const [memberSearch, setMemberSearch] = useState('')
  const [highlightMessageId, setHighlightMessageId] = useState<string | undefined>()
  const [notes, setNotes] = useState<TicketNote[]>([])
  const [noteInput, setNoteInput] = useState('')
  const [notesLoading, setNotesLoading] = useState(false)
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null)
  const [editingNoteContent, setEditingNoteContent] = useState('')
  const [showFollowUpForm, setShowFollowUpForm] = useState(false)
  const [followUpReason, setFollowUpReason] = useState('')
  const [followUpDueDate, setFollowUpDueDate] = useState('')
  const [followUpNotes, setFollowUpNotes] = useState('')
  const [creatingFollowUp, setCreatingFollowUp] = useState(false)
  const [showCloseDialog, setShowCloseDialog] = useState(false)

  useEffect(() => {
    loadTicket()
    loadNotes()
  }, [ticketId])

  const loadTicket = async () => {
    try {
      setLoading(true)
      const data = await getTicket(ticketId)
      setTicket(data)
      setSelectedMemberId(data.member_id || '')
      // Load members for the guild
      if (data.discord_guild_id && !data.member) {
        loadMembers(data.discord_guild_id)
      }
    } catch (err) {
      toast.error('Failed to load ticket')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const loadMembers = async (guildId?: string) => {
    try {
      let targetGuildId = guildId || ticket?.discord_guild_id
      if (!targetGuildId) {
        // Try to get guilds and use the first one
        const guilds = await getDiscordGuilds()
        if (guilds.length > 0) {
          targetGuildId = guilds[0].guild_id
        }
      }
      if (!targetGuildId) return

      const data = await getGuildMembers(targetGuildId, {
        is_bot: false,
        in_guild: true,
        limit: 500,
        search: memberSearch || undefined,
      })
      setMembers(data)
    } catch (err) {
      console.error('Failed to load members:', err)
    }
  }

  const loadNotes = async () => {
    try {
      setNotesLoading(true)
      const data = await getTicketNotes(ticketId)
      setNotes(data)
    } catch (err) {
      console.error('Failed to load notes:', err)
    } finally {
      setNotesLoading(false)
    }
  }

  const handleCreateNote = async () => {
    const content = noteInput.trim()
    if (!content) return
    try {
      await createTicketNote(ticketId, content)
      setNoteInput('')
      loadNotes()
      toast.success('Note added')
    } catch (err) {
      toast.error('Failed to add note')
    }
  }

  const handleUpdateNote = async (noteId: string) => {
    const content = editingNoteContent.trim()
    if (!content) return
    try {
      await updateTicketNote(ticketId, noteId, { content })
      setEditingNoteId(null)
      setEditingNoteContent('')
      loadNotes()
      toast.success('Note updated')
    } catch (err) {
      toast.error('Failed to update note')
    }
  }

  const handleDeleteNote = async (noteId: string) => {
    if (!confirm('Delete this note?')) return
    try {
      await deleteTicketNote(ticketId, noteId)
      loadNotes()
      toast.success('Note deleted')
    } catch (err) {
      toast.error('Failed to delete note')
    }
  }

  const handleTogglePin = async (noteId: string, currentPinned: boolean) => {
    try {
      await updateTicketNote(ticketId, noteId, { is_pinned: !currentPinned })
      loadNotes()
    } catch (err) {
      toast.error('Failed to update note')
    }
  }

  const handleScheduleFollowUp = async () => {
    if (!followUpReason.trim() || !followUpDueDate) return

    try {
      setCreatingFollowUp(true)
      await createFollowUp({
        client_id: ticket?.client_id || undefined,
        ticket_id: ticketId,
        reason: followUpReason.trim(),
        due_date: followUpDueDate,
        notes: followUpNotes.trim() || undefined,
        status: 'pending',
      })
      toast.success('Follow-up scheduled!')
      setShowFollowUpForm(false)
      setFollowUpReason('')
      setFollowUpDueDate('')
      setFollowUpNotes('')
    } catch (err) {
      toast.error('Failed to schedule follow-up')
      console.error(err)
    } finally {
      setCreatingFollowUp(false)
    }
  }

  const handleSync = async () => {
    if (!ticket?.discord_channel_id) {
      toast.error('No Discord channel ID to sync')
      return
    }

    try {
      setSyncing(true)
      await triggerDiscordSync({ channel_id: ticket.discord_channel_id, force_full: true })
      toast.success('Sync started! Messages will be imported.')
      // Reload ticket after a delay
      setTimeout(loadTicket, 3000)
    } catch (err) {
      toast.error('Failed to sync ticket')
      console.error(err)
    } finally {
      setSyncing(false)
    }
  }

  const handleLinkMember = async () => {
    if (!selectedMemberId) return

    try {
      await linkTicketToMember(ticketId, selectedMemberId)
      toast.success('Member linked to ticket')
      loadTicket()
    } catch (err) {
      toast.error('Failed to link member')
      console.error(err)
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open':
        return 'bg-green-500/20 text-green-400 border-green-500/30'
      case 'in_progress':
        return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      case 'waiting':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
      case 'resolved':
        return 'bg-purple-500/20 text-purple-400 border-purple-500/30'
      case 'closed':
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
    }
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'urgent':
        return 'bg-red-500/20 text-red-400 border-red-500/30'
      case 'high':
        return 'bg-orange-500/20 text-orange-400 border-orange-500/30'
      case 'medium':
        return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30'
      case 'low':
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
      default:
        return 'bg-gray-500/20 text-gray-400 border-gray-500/30'
    }
  }

  const renderNote = (note: TicketNote) => (
    <div key={note.id} className={`p-3 rounded-lg border ${note.is_pinned ? 'bg-yellow-500/5 border-yellow-500/20' : 'bg-white/5 border-white/10'}`}>
      {editingNoteId === note.id ? (
        <div className="space-y-2">
          <textarea
            value={editingNoteContent}
            onChange={(e) => setEditingNoteContent(e.target.value)}
            className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
            rows={3}
            autoFocus
          />
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => { setEditingNoteId(null); setEditingNoteContent('') }}
              className="px-3 py-1.5 text-gray-400 hover:text-white text-sm transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={() => handleUpdateNote(note.id)}
              className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-sm transition-colors"
            >
              Save
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white whitespace-pre-wrap break-words">{note.content}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                onClick={() => handleTogglePin(note.id, note.is_pinned)}
                className={`p-1 rounded transition-colors ${note.is_pinned ? 'text-yellow-400 hover:text-yellow-300' : 'text-gray-500 hover:text-yellow-400'}`}
                title={note.is_pinned ? 'Unpin' : 'Pin'}
              >
                <svg className="w-4 h-4" fill={note.is_pinned ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                </svg>
              </button>
              <button
                onClick={() => { setEditingNoteId(note.id); setEditingNoteContent(note.content) }}
                className="p-1 text-gray-500 hover:text-indigo-400 transition-colors"
                title="Edit"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                </svg>
              </button>
              <button
                onClick={() => handleDeleteNote(note.id)}
                className="p-1 text-gray-500 hover:text-red-400 transition-colors"
                title="Delete"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-gray-500">{note.author_name}</span>
            <span className="text-xs text-gray-600">&bull;</span>
            <span className="text-xs text-gray-500">{format(new Date(note.created_at), 'MMM d, yyyy h:mm a')}</span>
            {note.updated_at !== note.created_at && (
              <>
                <span className="text-xs text-gray-600">&bull;</span>
                <span className="text-xs text-gray-500 italic">edited</span>
              </>
            )}
          </div>
        </>
      )}
    </div>
  )

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f0f1a] p-6">
        <div className="max-w-7xl mx-auto">
          <Skeleton className="h-12 w-64 mb-6" />
          <div className="grid grid-cols-3 gap-6">
            <div className="col-span-2">
              <Skeleton className="h-[600px]" />
            </div>
            <div>
              <Skeleton className="h-[300px] mb-4" />
              <Skeleton className="h-[200px]" />
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!ticket) {
    return (
      <div className="min-h-screen bg-[#0f0f1a] p-6 flex items-center justify-center">
        <Card className="p-8 text-center">
          <svg className="w-16 h-16 text-gray-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <h2 className="text-xl font-semibold text-white mb-2">Ticket Not Found</h2>
          <p className="text-gray-400 mb-4">The ticket you&apos;re looking for doesn&apos;t exist.</p>
          <Button onClick={() => router.push('/admin/tickets')}>Back to Tickets</Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0f0f1a] p-6">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between mb-6">
          <div>
            <button
              onClick={() => router.push('/admin/tickets')}
              className="flex items-center gap-2 text-gray-400 hover:text-white mb-2 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Back to Tickets
            </button>
            <h1 className="text-2xl font-bold text-white flex items-center gap-3">
              {ticket.subject}
              <Badge className={getStatusColor(ticket.status)}>{ticket.status}</Badge>
              <Badge className={getPriorityColor(ticket.priority)}>{ticket.priority}</Badge>
            </h1>
            <p className="text-gray-400 mt-1">
              Ticket #{ticket.discord_ticket_id} • {ticket.messages_count} messages
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="secondary"
              onClick={handleSync}
              disabled={syncing}
            >
              {syncing ? (
                <>
                  <div className="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full mr-2" />
                  Syncing...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Sync from Discord
                </>
              )}
            </Button>
            <Button variant="danger" onClick={() => setShowCloseDialog(true)}>
              Close Ticket
            </Button>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Chat Section */}
          <div className="lg:col-span-2">
            <Card className="overflow-hidden">
              {/* Tabs */}
              <div className="flex border-b border-white/10">
                {[
                  { id: 'chat', label: 'Chat', icon: 'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z' },
                  { id: 'search', label: 'Search', icon: 'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z' },
                  { id: 'ai', label: 'AI Assistant', icon: 'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z' },
                  { id: 'notes', label: 'Notes', icon: 'M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z' },
                  { id: 'info', label: 'Details', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as TabType)}
                    className={`flex-1 px-4 py-3 flex items-center justify-center gap-2 text-sm font-medium transition-colors ${
                      activeTab === tab.id
                        ? 'text-indigo-400 border-b-2 border-indigo-400 bg-indigo-500/10'
                        : 'text-gray-400 hover:text-gray-300'
                    }`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={tab.icon} />
                    </svg>
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab Content */}
              <div className="h-[600px] overflow-hidden">
                {activeTab === 'chat' && (
                  <ChatThread ticketId={ticketId} highlightMessageId={highlightMessageId} />
                )}
                {activeTab === 'search' && (
                  <div className="p-4 h-full overflow-y-auto">
                    <ChatSearch
                      ticketId={ticketId}
                      onResultClick={(result) => {
                        setHighlightMessageId(result.discord_message_id)
                        setActiveTab('chat')
                      }}
                    />
                  </div>
                )}
                {activeTab === 'ai' && (
                  <div className="p-4 h-full overflow-y-auto">
                    <AISummaryCard
                      ticketId={ticketId}
                      existingSummary={ticket.ai_summary}
                      summaryGeneratedAt={ticket.summary_generated_at}
                      onSummaryGenerated={() => loadTicket()}
                    />
                  </div>
                )}
                {activeTab === 'info' && (
                  <div className="p-4 h-full overflow-y-auto space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="p-4 bg-white/5 rounded-lg">
                        <p className="text-xs text-gray-500 mb-1">Category</p>
                        <p className="text-white">{ticket.category}</p>
                      </div>
                      <div className="p-4 bg-white/5 rounded-lg">
                        <p className="text-xs text-gray-500 mb-1">Opened</p>
                        <p className="text-white">{format(new Date(ticket.opened_at), 'MMM d, yyyy h:mm a')}</p>
                      </div>
                      <div className="p-4 bg-white/5 rounded-lg">
                        <p className="text-xs text-gray-500 mb-1">Last Activity</p>
                        <p className="text-white">{format(new Date(ticket.last_activity), 'MMM d, yyyy h:mm a')}</p>
                      </div>
                      <div className="p-4 bg-white/5 rounded-lg">
                        <p className="text-xs text-gray-500 mb-1">Assigned To</p>
                        <p className="text-white">{ticket.assigned_to || 'Unassigned'}</p>
                      </div>
                    </div>

                    {ticket.description && (
                      <div className="p-4 bg-white/5 rounded-lg">
                        <p className="text-xs text-gray-500 mb-1">Description</p>
                        <p className="text-gray-300">{ticket.description}</p>
                      </div>
                    )}

                    <div className="p-4 bg-white/5 rounded-lg">
                      <div className="flex items-center gap-2 mb-2">
                        <input
                          type="checkbox"
                          checked={ticket.is_sales_opportunity}
                          onChange={async (e) => {
                            try {
                              await updateTicket(ticketId, { is_sales_opportunity: e.target.checked })
                              loadTicket()
                            } catch (err) {
                              toast.error('Failed to update')
                            }
                          }}
                          className="w-4 h-4 rounded bg-white/10 border-white/20"
                        />
                        <label className="text-gray-300">Sales Opportunity</label>
                      </div>
                      {ticket.is_sales_opportunity && (
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={ticket.converted_to_sale}
                            onChange={async (e) => {
                              try {
                                await updateTicket(ticketId, { converted_to_sale: e.target.checked })
                                loadTicket()
                              } catch (err) {
                                toast.error('Failed to update')
                              }
                            }}
                            className="w-4 h-4 rounded bg-white/10 border-white/20"
                          />
                          <label className="text-gray-300">Converted to Sale</label>
                        </div>
                      )}
                    </div>
                  </div>
                )}
                {activeTab === 'notes' && (
                  <div className="flex flex-col h-full">
                    {/* New Note Input */}
                    <div className="p-4 border-b border-white/10 shrink-0">
                      <div className="flex gap-2">
                        <textarea
                          value={noteInput}
                          onChange={(e) => setNoteInput(e.target.value)}
                          placeholder="Add an internal note... (only visible to admins)"
                          rows={2}
                          className="flex-1 px-4 py-2.5 bg-white/5 border border-white/10 rounded-xl text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none text-sm"
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault()
                              handleCreateNote()
                            }
                          }}
                        />
                        <button
                          onClick={handleCreateNote}
                          disabled={!noteInput.trim()}
                          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-xl transition-colors text-sm font-medium disabled:cursor-not-allowed self-end"
                        >
                          Add Note
                        </button>
                      </div>
                      <p className="text-xs text-gray-600 mt-1.5 px-1">
                        Internal notes are only visible to admins, not sent to Discord
                      </p>
                    </div>

                    {/* Notes List */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                      {notesLoading ? (
                        <div className="flex items-center justify-center py-8">
                          <div className="animate-spin w-6 h-6 border-2 border-indigo-400 border-t-transparent rounded-full" />
                        </div>
                      ) : notes.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-full text-center">
                          <svg className="w-16 h-16 text-gray-600 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                          </svg>
                          <h3 className="text-lg font-semibold text-white mb-2">No Notes Yet</h3>
                          <p className="text-gray-400">Add internal notes to track important information about this ticket.</p>
                        </div>
                      ) : (
                        <>
                          {/* Pinned notes first */}
                          {notes.filter(n => n.is_pinned).length > 0 && (
                            <div className="mb-2">
                              <p className="text-xs font-semibold text-yellow-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                                  <path d="M5 5a2 2 0 012-2h6a2 2 0 012 2v2a2 2 0 01-2 2H7a2 2 0 01-2-2V5zm9 0a1 1 0 10-2 0v2a1 1 0 102 0V5zM4 13a1 1 0 011-1h10a1 1 0 110 2H5a1 1 0 01-1-1z" />
                                </svg>
                                Pinned
                              </p>
                              {notes.filter(n => n.is_pinned).map(renderNote)}
                            </div>
                          )}
                          {/* Unpinned notes */}
                          {notes.filter(n => !n.is_pinned).map(renderNote)}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Creator Info */}
            <Card className="p-4">
              <h3 className="text-sm font-semibold text-gray-400 mb-3">Ticket Creator</h3>
              <div className="flex items-center gap-3">
                {ticket.creator_avatar ? (
                  <img
                    src={ticket.creator_avatar}
                    alt={ticket.creator_username || 'Creator'}
                    className="w-12 h-12 rounded-full"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-semibold">
                    {ticket.creator_username?.charAt(0).toUpperCase() || '?'}
                  </div>
                )}
                <div>
                  <p className="font-medium text-white">{ticket.creator_username || 'Unknown'}</p>
                  <p className="text-sm text-gray-400">{ticket.creator_discord_id || 'No Discord ID'}</p>
                </div>
              </div>
            </Card>

            {/* Linked Member */}
            <Card className="p-4">
              <h3 className="text-sm font-semibold text-gray-400 mb-3">Linked Member</h3>
              {ticket.member ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    {ticket.member.avatar ? (
                      <img
                        src={`https://cdn.discordapp.com/avatars/${ticket.member.discord_id}/${ticket.member.avatar}.png?size=64`}
                        alt={ticket.member.display_name || ticket.member.username}
                        className="w-10 h-10 rounded-full"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-semibold text-sm">
                        {(ticket.member.display_name || ticket.member.username).charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-white truncate">
                        {ticket.member.display_name || ticket.member.username}
                      </p>
                      <p className="text-sm text-gray-400 truncate">@{ticket.member.username}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {ticket.member.is_vip && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                        ⭐ VIP
                      </span>
                    )}
                    {ticket.member.is_staff && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-500/20 text-blue-400 border border-blue-500/30">
                        🛡️ Staff
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-gray-400 text-sm">No member linked to this ticket</p>
                  {members.length === 0 && (
                    <button
                      onClick={() => loadMembers()}
                      className="w-full px-3 py-2 bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 rounded-lg text-sm transition-colors"
                    >
                      Load Members
                    </button>
                  )}
                  {members.length > 0 && (
                    <>
                      <input
                        type="text"
                        placeholder="Search members..."
                        value={memberSearch}
                        onChange={(e) => {
                          setMemberSearch(e.target.value)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            loadMembers()
                          }
                        }}
                        className="w-full px-3 py-2 bg-gray-800/50 border border-gray-700/60 rounded-lg text-white placeholder-gray-500 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <select
                        value={selectedMemberId}
                        onChange={(e) => setSelectedMemberId(e.target.value)}
                        className="w-full px-3 py-2 bg-gray-800/50 border border-gray-700/60 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none cursor-pointer"
                      >
                        <option value="" className="bg-gray-800 text-white">Select a member...</option>
                        {members.map((member) => (
                          <option key={member.id} value={member.id} className="bg-gray-800 text-white">
                            {member.display_name || member.username} (@{member.username})
                            {member.is_vip ? ' ⭐' : ''}
                          </option>
                        ))}
                      </select>
                      <Button
                        onClick={handleLinkMember}
                        disabled={!selectedMemberId}
                        className="w-full"
                        size="sm"
                      >
                        Link Member
                      </Button>
                    </>
                  )}
                </div>
              )}
            </Card>

            {/* Quick Actions */}
            <Card className="p-4">
              <h3 className="text-sm font-semibold text-gray-400 mb-3">Quick Actions</h3>
              <div className="space-y-2">
                <button
                  onClick={handleSync}
                  disabled={syncing}
                  className="w-full px-4 py-2 bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-400 rounded-lg transition-colors text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Sync Messages
                </button>
                <button
                  onClick={() => setActiveTab('ai')}
                  className="w-full px-4 py-2 bg-purple-500/20 hover:bg-purple-500/30 text-purple-400 rounded-lg transition-colors text-sm font-medium flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                  </svg>
                  AI Summary
                </button>
                <button
                  onClick={() => setShowFollowUpForm(!showFollowUpForm)}
                  className="w-full px-4 py-2 bg-green-500/20 hover:bg-green-500/30 text-green-400 rounded-lg transition-colors text-sm font-medium flex items-center justify-center gap-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  Schedule Follow-up
                </button>
              </div>

              {/* Follow-up Form */}
              {showFollowUpForm && (
                <div className="mt-3 pt-3 border-t border-white/10 space-y-3">
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Reason *</label>
                    <input
                      type="text"
                      value={followUpReason}
                      onChange={(e) => setFollowUpReason(e.target.value)}
                      placeholder="e.g., Check trial status, Follow up on pricing"
                      className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Due Date *</label>
                    <input
                      type="date"
                      value={followUpDueDate}
                      onChange={(e) => setFollowUpDueDate(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-green-500 [color-scheme:dark]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 mb-1 block">Notes (optional)</label>
                    <textarea
                      value={followUpNotes}
                      onChange={(e) => setFollowUpNotes(e.target.value)}
                      placeholder="Additional notes..."
                      rows={2}
                      className="w-full px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-green-500"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setShowFollowUpForm(false); setFollowUpReason(''); setFollowUpDueDate(''); setFollowUpNotes('') }}
                      className="flex-1 px-3 py-2 text-gray-400 hover:text-white text-sm transition-colors rounded-lg hover:bg-white/5"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handleScheduleFollowUp}
                      disabled={!followUpReason.trim() || !followUpDueDate || creatingFollowUp}
                      className="flex-1 px-3 py-2 bg-green-600 hover:bg-green-500 disabled:bg-gray-700 disabled:text-gray-500 text-white rounded-lg text-sm font-medium transition-colors disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      {creatingFollowUp ? (
                        <div className="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full" />
                      ) : (
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                        </svg>
                      )}
                      Schedule
                    </button>
                  </div>
                </div>
              )}
            </Card>
          </div>
        </div>

        {/* Close Ticket Dialog (2 options: Move to Channel or Delete) */}
        <CloseTicketDialog
          isOpen={showCloseDialog}
          onClose={() => setShowCloseDialog(false)}
          ticket={ticket}
          onSuccess={(action) => {
            if (action === 'deleted') {
              router.push('/admin/tickets')
            } else {
              loadTicket()
            }
          }}
        />
      </div>
    </div>
  )
}
