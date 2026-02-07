'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { deleteTicket, moveTicketToChannels, type DiscordTicket } from '@/lib/api'
import { Hash, Trash2, AlertTriangle } from 'lucide-react'
import toast from 'react-hot-toast'

interface CloseTicketDialogProps {
  isOpen: boolean
  onClose: () => void
  ticket: DiscordTicket | null
  onSuccess: (action: 'moved' | 'deleted') => void
}

type CloseAction = null | 'move' | 'delete'

export function CloseTicketDialog({ isOpen, onClose, ticket, onSuccess }: CloseTicketDialogProps) {
  const [action, setAction] = useState<CloseAction>(null)
  const [confirmText, setConfirmText] = useState('')
  const [loading, setLoading] = useState(false)

  const resetState = () => {
    setAction(null)
    setConfirmText('')
    setLoading(false)
  }

  const handleClose = () => {
    resetState()
    onClose()
  }

  const handleMoveToChannels = async () => {
    if (!ticket) return
    setLoading(true)
    try {
      await moveTicketToChannels(ticket.id)
      toast.success('Ticket moved to channels')
      handleClose()
      onSuccess('moved')
    } catch {
      toast.error('Failed to move ticket')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!ticket) return
    setLoading(true)
    try {
      await deleteTicket(ticket.id)
      toast.success('Ticket deleted permanently')
      handleClose()
      onSuccess('deleted')
    } catch {
      toast.error('Failed to delete ticket')
    } finally {
      setLoading(false)
    }
  }

  const deleteConfirmPhrase = 'DELETE'
  const isDeleteConfirmed = confirmText === deleteConfirmPhrase

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Close Ticket" size="md">
      {/* Step 1: Choose action */}
      {action === null && (
        <div className="space-y-4">
          <p className="text-gray-400 text-sm mb-2">
            How would you like to handle <span className="text-white font-medium">&ldquo;{ticket?.subject}&rdquo;</span>?
          </p>

          {/* Option 1: Move to Channels */}
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => setAction('move')}
            className="w-full p-4 rounded-xl border border-white/10 bg-white/5 hover:bg-primary-500/10 hover:border-primary-500/30 transition-all text-left group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-primary-500/20 text-primary-400 group-hover:bg-primary-500/30 transition-colors">
                <Hash className="w-5 h-5" />
              </div>
              <div>
                <p className="font-medium text-white group-hover:text-primary-300 transition-colors">Move to Channels</p>
                <p className="text-sm text-gray-400">Mark as resolved and move back to channels view for logging</p>
              </div>
            </div>
          </motion.button>

          {/* Option 2: Delete */}
          <motion.button
            whileHover={{ scale: 1.01 }}
            whileTap={{ scale: 0.99 }}
            onClick={() => setAction('delete')}
            className="w-full p-4 rounded-xl border border-white/10 bg-white/5 hover:bg-danger-500/10 hover:border-danger-500/30 transition-all text-left group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-danger-500/20 text-danger-400 group-hover:bg-danger-500/30 transition-colors">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <p className="font-medium text-white group-hover:text-danger-300 transition-colors">Delete Permanently</p>
                <p className="text-sm text-gray-400">Remove ticket and all associated data forever</p>
              </div>
            </div>
          </motion.button>
        </div>
      )}

      {/* Step 2a: Confirm Move to Channels */}
      {action === 'move' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4 text-center"
        >
          <div className="mx-auto w-14 h-14 rounded-full flex items-center justify-center bg-primary-500/20 text-primary-400">
            <Hash className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-semibold text-white">Move to Channels?</h3>
          <p className="text-gray-400 text-sm">
            This will mark <span className="text-white font-medium">&ldquo;{ticket?.subject}&rdquo;</span> as resolved and move it back to the channels view.
          </p>
          <div className="flex gap-3 justify-center pt-2">
            <Button variant="secondary" onClick={() => setAction(null)} disabled={loading}>
              Back
            </Button>
            <Button variant="primary" onClick={handleMoveToChannels} isLoading={loading}>
              Move to Channels
            </Button>
          </div>
        </motion.div>
      )}

      {/* Step 2b: Confirm Delete (type to confirm) */}
      {action === 'delete' && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-4"
        >
          <div className="text-center">
            <div className="mx-auto w-14 h-14 rounded-full flex items-center justify-center bg-danger-500/20 text-danger-400 mb-4">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">Delete Ticket Permanently?</h3>
            <p className="text-gray-400 text-sm">
              This action <span className="text-danger-400 font-semibold">cannot be undone</span>. All messages and notes associated with{' '}
              <span className="text-white font-medium">&ldquo;{ticket?.subject}&rdquo;</span> will be permanently deleted.
            </p>
          </div>

          <div>
            <label className="text-sm text-gray-400 block mb-2">
              Type <span className="font-mono px-1.5 py-0.5 rounded bg-danger-500/20 text-danger-400 font-semibold">DELETE</span> to confirm:
            </label>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder='Type "DELETE" to confirm...'
              autoFocus
              className="w-full px-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-danger-500/50 focus:border-danger-500/30 transition-all"
            />
          </div>

          <div className="flex gap-3 justify-center pt-1">
            <Button variant="secondary" onClick={() => { setAction(null); setConfirmText('') }} disabled={loading}>
              Back
            </Button>
            <Button
              variant="danger"
              onClick={handleDelete}
              disabled={!isDeleteConfirmed || loading}
              isLoading={loading}
            >
              Delete Permanently
            </Button>
          </div>
        </motion.div>
      )}
    </Modal>
  )
}
