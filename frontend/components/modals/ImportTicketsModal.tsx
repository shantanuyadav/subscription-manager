'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Upload, FileJson, AlertCircle, CheckCircle, X, Copy } from 'lucide-react'
import { Modal } from '@/components/ui/Modal'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Input'
import { importTickets, DiscordTicket } from '@/lib/api'
import toast from 'react-hot-toast'

interface ImportTicketsModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

const sampleTicket = {
  discord_ticket_id: "ticket-12345",
  subject: "New IPTV Subscription Request",
  description: "User wants to purchase IPTV service",
  category: "sales",
  status: "open",
  priority: "medium",
  opened_at: new Date().toISOString(),
  is_sales_opportunity: true
}

export function ImportTicketsModal({ isOpen, onClose, onSuccess }: ImportTicketsModalProps) {
  const [loading, setLoading] = useState(false)
  const [jsonInput, setJsonInput] = useState('')
  const [parseError, setParseError] = useState<string | null>(null)
  const [parsedTickets, setParsedTickets] = useState<Partial<DiscordTicket>[]>([])

  const handleJsonChange = (value: string) => {
    setJsonInput(value)
    setParseError(null)
    setParsedTickets([])

    if (!value.trim()) return

    try {
      const parsed = JSON.parse(value)
      const tickets = Array.isArray(parsed) ? parsed : [parsed]

      // Validate structure
      const validTickets: Partial<DiscordTicket>[] = []
      for (const ticket of tickets) {
        if (!ticket.discord_ticket_id && !ticket.subject) {
          setParseError('Each ticket must have at least a discord_ticket_id or subject')
          return
        }
        validTickets.push({
          discord_ticket_id: ticket.discord_ticket_id || `imported-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          subject: ticket.subject || 'Imported Ticket',
          description: ticket.description,
          category: ticket.category || 'general',
          status: ticket.status || 'open',
          priority: ticket.priority || 'medium',
          opened_at: ticket.opened_at || new Date().toISOString(),
          is_sales_opportunity: ticket.is_sales_opportunity || false,
        })
      }
      setParsedTickets(validTickets)
    } catch (error) {
      setParseError('Invalid JSON format')
    }
  }

  const handleSubmit = async () => {
    if (parsedTickets.length === 0) {
      toast.error('No valid tickets to import')
      return
    }

    setLoading(true)
    try {
      await importTickets(parsedTickets)
      toast.success(`Successfully imported ${parsedTickets.length} ticket(s)`)
      setJsonInput('')
      setParsedTickets([])
      onSuccess?.()
      onClose()
    } catch (error: any) {
      toast.error(error.message || 'Failed to import tickets')
    } finally {
      setLoading(false)
    }
  }

  const copySampleJson = () => {
    navigator.clipboard.writeText(JSON.stringify([sampleTicket], null, 2))
    toast.success('Sample JSON copied to clipboard')
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Import Discord Tickets"
      description="Import tickets from JSON data"
      size="xl"
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={handleSubmit}
            isLoading={loading}
            disabled={parsedTickets.length === 0}
            icon={<Upload className="w-4 h-4" />}
          >
            Import {parsedTickets.length > 0 ? `(${parsedTickets.length})` : ''}
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Sample JSON */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="p-4 bg-gray-700/30 rounded-lg border border-gray-600/30"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-300 flex items-center gap-2">
              <FileJson className="w-4 h-4" />
              Sample JSON Format
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={copySampleJson}
              icon={<Copy className="w-3.5 h-3.5" />}
            >
              Copy
            </Button>
          </div>
          <pre className="text-xs text-gray-400 overflow-x-auto">
            {JSON.stringify([sampleTicket], null, 2)}
          </pre>
        </motion.div>

        {/* JSON Input */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <Textarea
            label="Paste JSON Data"
            placeholder="Paste your ticket JSON array here..."
            value={jsonInput}
            onChange={(e) => handleJsonChange(e.target.value)}
            rows={10}
            error={parseError || undefined}
          />
        </motion.div>

        {/* Preview */}
        <AnimatePresence>
          {parsedTickets.length > 0 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-3"
            >
              <div className="flex items-center gap-2 text-success-400">
                <CheckCircle className="w-4 h-4" />
                <span className="text-sm font-medium">
                  {parsedTickets.length} ticket(s) ready to import
                </span>
              </div>
              <div className="max-h-48 overflow-y-auto space-y-2">
                {parsedTickets.map((ticket, index) => (
                  <motion.div
                    key={index}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.05 }}
                    className="p-3 bg-gray-700/30 rounded-lg border border-gray-600/30"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-white">
                          {ticket.subject}
                        </p>
                        <p className="text-xs text-gray-400">
                          {ticket.discord_ticket_id} · {ticket.category} · {ticket.priority}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        {ticket.is_sales_opportunity && (
                          <span className="px-2 py-0.5 text-xs rounded-full bg-success-500/20 text-success-400 border border-success-500/30">
                            Sales
                          </span>
                        )}
                        <span className={`px-2 py-0.5 text-xs rounded-full ${
                          ticket.status === 'open'
                            ? 'bg-primary-500/20 text-primary-400 border border-primary-500/30'
                            : 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
                        }`}>
                          {ticket.status}
                        </span>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Help text */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="flex items-start gap-2 p-3 bg-primary-500/10 rounded-lg border border-primary-500/20"
        >
          <AlertCircle className="w-4 h-4 text-primary-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-gray-300">
            <p className="font-medium text-primary-400 mb-1">Accepted Fields:</p>
            <p>discord_ticket_id, subject, description, category, status (open/in_progress/waiting/resolved/closed), priority (low/medium/high/urgent), opened_at (ISO date), is_sales_opportunity (boolean)</p>
          </div>
        </motion.div>
      </div>
    </Modal>
  )
}
