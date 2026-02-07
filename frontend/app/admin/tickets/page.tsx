'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { motion } from 'framer-motion'
import Link from 'next/link'
import {
  Ticket,
  Download,
  Search,
  Filter,
  DollarSign,
  CheckCircle,
  XCircle,
  Eye,
  Tag,
  Clock,
  AlertTriangle,
  TrendingUp,
  MessageSquare,
  User,
  Reply,
  Trash2,
} from 'lucide-react'
import {
  getTickets,
  markAsSalesOpportunity,
  clearAllTickets,
  type DiscordTicket,
  type TicketStatus,
  type TicketPriority,
} from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Modal } from '@/components/ui/Modal'
import { Skeleton } from '@/components/ui/Skeleton'
import { ImportTicketsModal } from '@/components/modals/ImportTicketsModal'
import { CloseTicketDialog } from '@/components/modals/CloseTicketDialog'
import { staggerContainer, tableRowAnimation } from '@/lib/animations'
import toast from 'react-hot-toast'

export default function TicketsPage() {
  const router = useRouter()
  const [tickets, setTickets] = useState<DiscordTicket[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<TicketStatus | ''>('')
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | ''>('')
  const [salesFilter, setSalesFilter] = useState(false)
  const [needsReplyFilter, setNeedsReplyFilter] = useState(true)
  const [search, setSearch] = useState('')

  // Modal states
  const [showImportModal, setShowImportModal] = useState(false)
  const [showCloseDialog, setShowCloseDialog] = useState(false)
  const [closeTarget, setCloseTarget] = useState<DiscordTicket | null>(null)
  const [showClearAllDialog, setShowClearAllDialog] = useState(false)
  const [clearAllConfirmText, setClearAllConfirmText] = useState('')
  const [clearingAll, setClearingAll] = useState(false)

  useEffect(() => {
    loadTickets()
  }, [statusFilter, priorityFilter, salesFilter, needsReplyFilter, search])

  async function loadTickets() {
    try {
      setLoading(true)
      const data = await getTickets({
        status: statusFilter || undefined,
        priority: priorityFilter || undefined,
        is_sales_opportunity: salesFilter || undefined,
        needs_reply: needsReplyFilter || undefined,
        search: search || undefined,
        limit: 100,
      })
      setTickets(data)
    } catch (err) {
      console.error('Failed to load tickets:', err)
      toast.error('Failed to load tickets')
    } finally {
      setLoading(false)
    }
  }

  async function handleClearAll() {
    try {
      setClearingAll(true)
      await clearAllTickets()
      toast.success('All tickets cleared successfully')
      setClearAllConfirmText('')
      setShowClearAllDialog(false)
      loadTickets()
    } catch (err) {
      console.error('Failed to clear tickets:', err)
      toast.error('Failed to clear tickets')
    } finally {
      setClearingAll(false)
    }
  }

  async function handleMarkSale(id: string, converted: boolean) {
    try {
      await markAsSalesOpportunity(id, converted)
      toast.success(converted ? 'Marked as converted!' : 'Marked as sales opportunity')
      loadTickets()
    } catch (err) {
      console.error('Failed to mark ticket:', err)
      toast.error('Failed to update ticket')
    }
  }

  const statusVariants: Record<TicketStatus, 'primary' | 'warning' | 'secondary' | 'success' | 'danger'> = {
    open: 'primary',
    in_progress: 'warning',
    waiting: 'secondary',
    resolved: 'success',
    closed: 'danger',
  }

  const priorityVariants: Record<TicketPriority, 'danger' | 'warning' | 'primary' | 'success'> = {
    urgent: 'danger',
    high: 'warning',
    medium: 'primary',
    low: 'success',
  }

  // Stats
  const openTickets = tickets.filter(t => t.status === 'open').length
  const needsReplyCount = tickets.filter(t => t.needs_reply).length
  const salesOpportunities = tickets.filter(t => t.is_sales_opportunity && !t.converted_to_sale).length
  const convertedSales = tickets.filter(t => t.converted_to_sale).length

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary-500/20">
              <Ticket className="w-6 h-6 text-primary-400" />
            </div>
            Discord Tickets
          </h1>
          <p className="text-gray-400 mt-1">Track and manage support tickets</p>
        </div>
        <div className="flex items-center gap-3">
          {tickets.length > 0 && (
            <Button
              variant="danger"
              icon={<Trash2 className="w-4 h-4" />}
              onClick={() => setShowClearAllDialog(true)}
            >
              Clear All
            </Button>
          )}
          <Button
            variant="primary"
            icon={<Download className="w-4 h-4" />}
            onClick={() => setShowImportModal(true)}
          >
            Import Tickets
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-primary-600/20">
              <MessageSquare className="w-5 h-5 text-primary-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{tickets.length}</p>
              <p className="text-sm text-gray-400">Total Tickets</p>
            </div>
          </div>
        </Card>
        <Card className={`p-4 ${needsReplyFilter ? 'bg-gradient-to-br from-danger-600/10 to-danger-500/5 border-danger-500/20' : ''}`}>
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-danger-600/20">
              <Reply className="w-5 h-5 text-danger-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-danger-400">{needsReplyCount}</p>
              <p className="text-sm text-gray-400">Needs Reply</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-warning-600/20">
              <Clock className="w-5 h-5 text-warning-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-warning-400">{openTickets}</p>
              <p className="text-sm text-gray-400">Open Tickets</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-warning-600/20">
              <DollarSign className="w-5 h-5 text-warning-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-warning-400">{salesOpportunities}</p>
              <p className="text-sm text-gray-400">Sales Opportunities</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-success-600/20">
              <TrendingUp className="w-5 h-5 text-success-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-success-400">{convertedSales}</p>
              <p className="text-sm text-gray-400">Converted Sales</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex-1 min-w-[200px]">
            <Input
              placeholder="Search tickets..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              icon={<Search className="w-4 h-4" />}
            />
          </div>
          <div className="flex items-center gap-2 text-gray-400">
            <Filter className="w-4 h-4" />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TicketStatus | '')}
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'open', label: 'Open' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'waiting', label: 'Waiting' },
              { value: 'resolved', label: 'Resolved' },
              { value: 'closed', label: 'Closed' },
            ]}
            className="w-40"
          />
          <Select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as TicketPriority | '')}
            options={[
              { value: '', label: 'All Priorities' },
              { value: 'urgent', label: 'Urgent' },
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ]}
            className="w-40"
          />
          <label className={`flex items-center gap-2 px-4 py-2 rounded-lg cursor-pointer transition-colors ${needsReplyFilter ? 'bg-danger-600/20 border border-danger-500/30 hover:bg-danger-600/30' : 'bg-gray-700/50 hover:bg-gray-700'}`}>
            <input
              type="checkbox"
              checked={needsReplyFilter}
              onChange={(e) => setNeedsReplyFilter(e.target.checked)}
              className="rounded bg-gray-700 border-gray-600 text-danger-600 focus:ring-danger-500"
            />
            <Reply className="w-4 h-4 text-danger-400" />
            <span className="text-sm text-gray-300">Needs Reply</span>
          </label>
          <label className="flex items-center gap-2 px-4 py-2 bg-gray-700/50 rounded-lg cursor-pointer hover:bg-gray-700 transition-colors">
            <input
              type="checkbox"
              checked={salesFilter}
              onChange={(e) => setSalesFilter(e.target.checked)}
              className="rounded bg-gray-700 border-gray-600 text-primary-600 focus:ring-primary-500"
            />
            <DollarSign className="w-4 h-4 text-warning-400" />
            <span className="text-sm text-gray-300">Sales Only</span>
          </label>
        </div>
      </Card>

      {/* Table */}
      <Card>
        {loading ? (
          <div className="p-6 space-y-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <Skeleton variant="circular" width={40} height={40} />
                <div className="flex-1 space-y-2">
                  <Skeleton variant="text" height={16} width="40%" />
                  <Skeleton variant="text" height={12} width="25%" />
                </div>
                <Skeleton variant="rounded" height={24} width={60} />
                <Skeleton variant="rounded" height={24} width={60} />
              </div>
            ))}
          </div>
        ) : tickets.length === 0 ? (
          <motion.div
            className="flex flex-col items-center justify-center h-64 text-gray-400"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Ticket className="w-16 h-16 mb-4 opacity-50" />
            <p className="text-lg">No tickets found</p>
            <Button
              variant="ghost"
              className="mt-4"
              onClick={() => setShowImportModal(true)}
            >
              Import tickets from Discord
            </Button>
          </motion.div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-700/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Ticket</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Client</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Category</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Priority</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Last Activity</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <motion.tbody
                className="divide-y divide-gray-700/50"
                variants={staggerContainer}
                initial="initial"
                animate="animate"
              >
                {tickets.map((ticket, index) => (
                  <motion.tr
                    key={ticket.id}
                    variants={tableRowAnimation}
                    custom={index}
                    className="hover:bg-gray-700/30 transition-colors cursor-pointer"
                    onClick={() => router.push(`/admin/tickets/${ticket.id}`)}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-start gap-2">
                        {ticket.is_sales_opportunity && !ticket.converted_to_sale && (
                          <DollarSign className="w-4 h-4 text-warning-400 flex-shrink-0 mt-0.5" title="Sales Opportunity" />
                        )}
                        {ticket.converted_to_sale && (
                          <CheckCircle className="w-4 h-4 text-success-400 flex-shrink-0 mt-0.5" title="Converted to Sale" />
                        )}
                        <div>
                          <div className="text-sm font-medium text-white flex items-center gap-2">
                            {ticket.subject}
                            {ticket.needs_reply && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-danger-500/20 text-danger-400 border border-danger-500/30">
                                <Reply className="w-2.5 h-2.5" />
                                Reply
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-gray-400">#{ticket.discord_ticket_id}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {ticket.client ? (
                        <div className="flex items-center gap-2">
                          <User className="w-4 h-4 text-gray-400" />
                          <span className="text-sm text-primary-400">{ticket.client.name}</span>
                        </div>
                      ) : (
                        <span className="text-sm text-gray-500">Unlinked</span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <Tag className="w-4 h-4 text-gray-400" />
                        <span className="text-sm text-gray-300">{ticket.category}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant={priorityVariants[ticket.priority]}>
                        {ticket.priority === 'urgent' && <AlertTriangle className="w-3 h-3 mr-1" />}
                        {ticket.priority}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <Badge variant={statusVariants[ticket.status]}>
                        {ticket.status.replace('_', ' ')}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2 text-sm text-gray-400">
                        <Clock className="w-4 h-4" />
                        {new Date(ticket.last_activity).toLocaleDateString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-2">
                        {!ticket.is_sales_opportunity && (
                          <Button
                            variant="outline"
                            size="sm"
                            icon={<DollarSign className="w-4 h-4" />}
                            onClick={() => handleMarkSale(ticket.id, false)}
                          >
                            Mark Sale
                          </Button>
                        )}
                        {ticket.is_sales_opportunity && !ticket.converted_to_sale && (
                          <Button
                            variant="success"
                            size="sm"
                            icon={<CheckCircle className="w-4 h-4" />}
                            onClick={() => handleMarkSale(ticket.id, true)}
                          >
                            Converted
                          </Button>
                        )}
                        <Button
                          variant="danger"
                          size="sm"
                          icon={<XCircle className="w-4 h-4" />}
                          onClick={() => {
                            setCloseTarget(ticket)
                            setShowCloseDialog(true)
                          }}
                        >
                          Close
                        </Button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </motion.tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Import Modal */}
      <ImportTicketsModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onSuccess={loadTickets}
      />

      {/* Close Ticket Dialog (2 options: Move to Channel or Delete) */}
      <CloseTicketDialog
        isOpen={showCloseDialog}
        onClose={() => {
          setShowCloseDialog(false)
          setCloseTarget(null)
        }}
        ticket={closeTarget}
        onSuccess={() => {
          loadTickets()
        }}
      />

      {/* Clear All Tickets Dialog */}
      <Modal
        isOpen={showClearAllDialog}
        onClose={() => {
          setShowClearAllDialog(false)
          setClearAllConfirmText('')
        }}
        title="Clear All Tickets"
        size="sm"
      >
        <div className="space-y-4">
          <div className="text-center">
            <div className="mx-auto w-14 h-14 rounded-full flex items-center justify-center bg-danger-500/20 text-danger-400 mb-4">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">Delete All Tickets?</h3>
            <p className="text-gray-400 text-sm">
              This will permanently delete <span className="text-danger-400 font-semibold">{tickets.length} tickets</span> and all associated messages, notes, and data. This action cannot be undone.
            </p>
          </div>

          <div>
            <label className="text-sm text-gray-400 block mb-2">
              Type <span className="font-mono px-1.5 py-0.5 rounded bg-danger-500/20 text-danger-400 font-semibold">DELETE ALL</span> to confirm:
            </label>
            <input
              type="text"
              value={clearAllConfirmText}
              onChange={(e) => setClearAllConfirmText(e.target.value)}
              placeholder='Type "DELETE ALL" to confirm...'
              autoFocus
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-danger-500/50 focus:border-danger-500/30 transition-all"
            />
          </div>

          <div className="flex gap-3 justify-center pt-1">
            <Button
              variant="secondary"
              onClick={() => {
                setShowClearAllDialog(false)
                setClearAllConfirmText('')
              }}
              disabled={clearingAll}
            >
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleClearAll}
              disabled={clearAllConfirmText !== 'DELETE ALL' || clearingAll}
              isLoading={clearingAll}
            >
              Clear All Tickets
            </Button>
          </div>
        </div>
      </Modal>
    </motion.div>
  )
}
