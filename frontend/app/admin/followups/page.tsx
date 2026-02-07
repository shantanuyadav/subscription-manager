'use client'

import { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import {
  Phone,
  Plus,
  Clock,
  Filter,
  AlertTriangle,
  CheckCircle,
  Calendar,
  MessageCircle,
  User,
  TrendingUp,
  XCircle,
  RefreshCw,
} from 'lucide-react'
import {
  getFollowUps,
  completeFollowUp,
  rescheduleFollowUp,
  type FollowUp,
  type FollowUpStatus,
} from '@/lib/api'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Modal, ConfirmDialog } from '@/components/ui/Modal'
import { Skeleton } from '@/components/ui/Skeleton'
import { Textarea } from '@/components/ui/Input'
import { FollowUpModal } from '@/components/modals/FollowUpModal'
import { staggerContainer, tableRowAnimation } from '@/lib/animations'
import toast from 'react-hot-toast'

export default function FollowupsPage() {
  const [followUps, setFollowUps] = useState<FollowUp[]>([])
  const [loading, setLoading] = useState(true)
  const [statusFilter, setStatusFilter] = useState<FollowUpStatus | ''>('')
  const [overdueFilter, setOverdueFilter] = useState(false)

  // Modal states
  const [showModal, setShowModal] = useState(false)
  const [editFollowUp, setEditFollowUp] = useState<FollowUp | null>(null)
  const [showCompleteModal, setShowCompleteModal] = useState(false)
  const [completeTarget, setCompleteTarget] = useState<{ followUp: FollowUp, status: FollowUpStatus } | null>(null)
  const [completeNotes, setCompleteNotes] = useState('')
  const [showRescheduleModal, setShowRescheduleModal] = useState(false)
  const [rescheduleTarget, setRescheduleTarget] = useState<FollowUp | null>(null)
  const [rescheduleDate, setRescheduleDate] = useState('')
  const [rescheduleReason, setRescheduleReason] = useState('')

  useEffect(() => {
    loadFollowUps()
  }, [statusFilter, overdueFilter])

  async function loadFollowUps() {
    try {
      setLoading(true)
      const data = await getFollowUps({
        status: statusFilter || undefined,
        overdue: overdueFilter || undefined,
        limit: 100,
      })
      setFollowUps(data)
    } catch (err) {
      console.error('Failed to load follow-ups:', err)
      toast.error('Failed to load follow-ups')
    } finally {
      setLoading(false)
    }
  }

  async function handleComplete() {
    if (!completeTarget) return
    try {
      await completeFollowUp(completeTarget.followUp.id, completeTarget.status, completeNotes || undefined)
      toast.success(`Follow-up marked as ${completeTarget.status.replace('_', ' ')}`)
      loadFollowUps()
    } catch (err) {
      console.error('Failed to complete follow-up:', err)
      toast.error('Failed to update follow-up')
    } finally {
      setShowCompleteModal(false)
      setCompleteTarget(null)
      setCompleteNotes('')
    }
  }

  async function handleReschedule() {
    if (!rescheduleTarget || !rescheduleDate) return
    try {
      await rescheduleFollowUp(rescheduleTarget.id, rescheduleDate, rescheduleReason || undefined)
      toast.success('Follow-up rescheduled')
      loadFollowUps()
    } catch (err) {
      console.error('Failed to reschedule follow-up:', err)
      toast.error('Failed to reschedule')
    } finally {
      setShowRescheduleModal(false)
      setRescheduleTarget(null)
      setRescheduleDate('')
      setRescheduleReason('')
    }
  }

  const isOverdue = (dueDate: string) => new Date(dueDate) < new Date()
  const isToday = (dueDate: string) => new Date(dueDate).toDateString() === new Date().toDateString()

  const statusVariants: Record<FollowUpStatus, 'warning' | 'primary' | 'secondary' | 'success' | 'danger'> = {
    pending: 'warning',
    contacted: 'primary',
    responded: 'secondary',
    converted: 'success',
    not_interested: 'danger',
    no_response: 'danger',
  }

  const overdueCount = followUps.filter(f => f.status === 'pending' && isOverdue(f.due_date)).length
  const todayCount = followUps.filter(f => f.status === 'pending' && isToday(f.due_date)).length
  const pendingCount = followUps.filter(f => f.status === 'pending').length
  const convertedCount = followUps.filter(f => f.status === 'converted').length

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
              <Phone className="w-6 h-6 text-primary-400" />
            </div>
            Follow-ups
          </h1>
          <p className="text-gray-400 mt-1">Never lose a potential client</p>
        </div>
        <Button
          variant="primary"
          icon={<Plus className="w-4 h-4" />}
          onClick={() => {
            setEditFollowUp(null)
            setShowModal(true)
          }}
        >
          Schedule Follow-up
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-primary-600/20">
              <Clock className="w-5 h-5 text-primary-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-white">{pendingCount}</p>
              <p className="text-sm text-gray-400">Total Pending</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 bg-gradient-to-br from-danger-600/10 to-danger-500/5 border-danger-500/20">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-danger-600/20">
              <AlertTriangle className="w-5 h-5 text-danger-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-danger-400">{overdueCount}</p>
              <p className="text-sm text-danger-300/70">Overdue</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 bg-gradient-to-br from-warning-600/10 to-warning-500/5 border-warning-500/20">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-warning-600/20">
              <Calendar className="w-5 h-5 text-warning-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-warning-400">{todayCount}</p>
              <p className="text-sm text-warning-300/70">Due Today</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 bg-gradient-to-br from-success-600/10 to-success-500/5 border-success-500/20">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-lg bg-success-600/20">
              <TrendingUp className="w-5 h-5 text-success-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-success-400">{convertedCount}</p>
              <p className="text-sm text-success-300/70">Converted</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex items-center gap-2 text-gray-400">
            <Filter className="w-4 h-4" />
            <span className="text-sm font-medium">Filters:</span>
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as FollowUpStatus | '')}
            options={[
              { value: '', label: 'All Statuses' },
              { value: 'pending', label: 'Pending' },
              { value: 'contacted', label: 'Contacted' },
              { value: 'responded', label: 'Responded' },
              { value: 'converted', label: 'Converted' },
              { value: 'not_interested', label: 'Not Interested' },
              { value: 'no_response', label: 'No Response' },
            ]}
            className="w-40"
          />
          <label className="flex items-center gap-2 px-4 py-2 bg-danger-600/20 border border-danger-500/30 rounded-lg cursor-pointer hover:bg-danger-600/30 transition-colors">
            <input
              type="checkbox"
              checked={overdueFilter}
              onChange={(e) => setOverdueFilter(e.target.checked)}
              className="rounded bg-gray-700 border-danger-600 text-danger-600 focus:ring-danger-500"
            />
            <AlertTriangle className="w-4 h-4 text-danger-400" />
            <span className="text-sm text-danger-300">Overdue Only</span>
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
                  <Skeleton variant="text" height={16} width="30%" />
                  <Skeleton variant="text" height={12} width="50%" />
                </div>
                <Skeleton variant="rounded" height={24} width={80} />
              </div>
            ))}
          </div>
        ) : followUps.length === 0 ? (
          <motion.div
            className="flex flex-col items-center justify-center h-64 text-gray-400"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <Phone className="w-16 h-16 mb-4 opacity-50" />
            <p className="text-lg">No follow-ups found</p>
            <Button
              variant="ghost"
              className="mt-4"
              onClick={() => setShowModal(true)}
            >
              Schedule your first follow-up →
            </Button>
          </motion.div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-700/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Client</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Reason</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Due Date</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-400 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-400 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <motion.tbody
                className="divide-y divide-gray-700/50"
                variants={staggerContainer}
                initial="initial"
                animate="animate"
              >
                {followUps.map((followUp, index) => {
                  const overdue = followUp.status === 'pending' && isOverdue(followUp.due_date)
                  const today = isToday(followUp.due_date)

                  return (
                    <motion.tr
                      key={followUp.id}
                      variants={tableRowAnimation}
                      custom={index}
                      className={`hover:bg-gray-700/30 transition-colors ${overdue ? 'bg-danger-900/10' : ''}`}
                    >
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-gray-700/50">
                            <User className="w-4 h-4 text-gray-400" />
                          </div>
                          <div>
                            <div className="text-sm font-medium text-white">{followUp.client?.name || 'Unknown'}</div>
                            {followUp.client?.discord_username && (
                              <div className="text-sm text-gray-400 flex items-center gap-1">
                                <MessageCircle className="w-3 h-3" />
                                @{followUp.client.discord_username}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-white max-w-xs truncate">{followUp.reason}</div>
                        {followUp.notes && (
                          <div className="text-sm text-gray-400 max-w-xs truncate">{followUp.notes}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className={`flex items-center gap-2 text-sm font-medium ${
                          overdue ? 'text-danger-400' : today ? 'text-warning-400' : 'text-white'
                        }`}>
                          {overdue && <AlertTriangle className="w-4 h-4" />}
                          {today && !overdue && <Calendar className="w-4 h-4" />}
                          {new Date(followUp.due_date).toLocaleDateString()}
                        </div>
                        {overdue && <div className="text-xs text-danger-400">Overdue!</div>}
                        {today && !overdue && <div className="text-xs text-warning-400">Due Today</div>}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Badge variant={statusVariants[followUp.status]}>
                          {followUp.status.replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        {followUp.status === 'pending' && (
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              icon={<Phone className="w-4 h-4" />}
                              onClick={() => {
                                setCompleteTarget({ followUp, status: 'contacted' })
                                setShowCompleteModal(true)
                              }}
                            >
                              Contacted
                            </Button>
                            <Button
                              variant="success"
                              size="sm"
                              icon={<CheckCircle className="w-4 h-4" />}
                              onClick={() => {
                                setCompleteTarget({ followUp, status: 'converted' })
                                setShowCompleteModal(true)
                              }}
                            >
                              Converted
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              icon={<RefreshCw className="w-4 h-4" />}
                              onClick={() => {
                                setRescheduleTarget(followUp)
                                setRescheduleDate(new Date().toISOString().split('T')[0])
                                setShowRescheduleModal(true)
                              }}
                            >
                              Reschedule
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              icon={<XCircle className="w-4 h-4" />}
                              onClick={() => {
                                setCompleteTarget({ followUp, status: 'no_response' })
                                setShowCompleteModal(true)
                              }}
                            >
                              No Response
                            </Button>
                          </div>
                        )}
                      </td>
                    </motion.tr>
                  )
                })}
              </motion.tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Follow-Up Modal */}
      <FollowUpModal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false)
          setEditFollowUp(null)
        }}
        followUp={editFollowUp}
        onSuccess={loadFollowUps}
      />

      {/* Complete Modal */}
      <Modal
        isOpen={showCompleteModal}
        onClose={() => {
          setShowCompleteModal(false)
          setCompleteTarget(null)
          setCompleteNotes('')
        }}
        title={`Mark as ${completeTarget?.status.replace('_', ' ')}`}
        description="Add any notes about this interaction"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowCompleteModal(false)}>
              Cancel
            </Button>
            <Button
              variant={completeTarget?.status === 'converted' ? 'success' : 'primary'}
              onClick={handleComplete}
              icon={<CheckCircle className="w-4 h-4" />}
            >
              Confirm
            </Button>
          </>
        }
      >
        <Textarea
          label="Notes (optional)"
          placeholder="Any notes about the interaction..."
          value={completeNotes}
          onChange={(e) => setCompleteNotes(e.target.value)}
          rows={3}
        />
      </Modal>

      {/* Reschedule Modal */}
      <Modal
        isOpen={showRescheduleModal}
        onClose={() => {
          setShowRescheduleModal(false)
          setRescheduleTarget(null)
          setRescheduleDate('')
          setRescheduleReason('')
        }}
        title="Reschedule Follow-up"
        description={`Reschedule follow-up for ${rescheduleTarget?.client?.name}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowRescheduleModal(false)}>
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleReschedule}
              icon={<Calendar className="w-4 h-4" />}
              disabled={!rescheduleDate}
            >
              Reschedule
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="New Due Date"
            type="date"
            value={rescheduleDate}
            onChange={(e) => setRescheduleDate(e.target.value)}
            icon={<Calendar className="w-4 h-4" />}
          />
          <Textarea
            label="Reason (optional)"
            placeholder="Why are you rescheduling?"
            value={rescheduleReason}
            onChange={(e) => setRescheduleReason(e.target.value)}
            rows={2}
          />
        </div>
      </Modal>
    </motion.div>
  )
}
