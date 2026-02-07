'use client'

import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  X,
  UserPlus,
  Mail,
  Library,
  Loader2,
  CheckCircle,
  AlertCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { invitePlexUser, getPlexLibraries, PlexLibrary } from '@/lib/api'
import toast from 'react-hot-toast'

interface PlexUserInviteModalProps {
  isOpen: boolean
  onClose: () => void
  serverId: string
  serverName: string
  onSuccess?: () => void
}

export function PlexUserInviteModal({
  isOpen,
  onClose,
  serverId,
  serverName,
  onSuccess,
}: PlexUserInviteModalProps) {
  const [email, setEmail] = useState('')
  const [libraries, setLibraries] = useState<PlexLibrary[]>([])
  const [selectedLibraries, setSelectedLibraries] = useState<string[]>([])
  const [allLibraries, setAllLibraries] = useState(true)
  const [loading, setLoading] = useState(false)
  const [loadingLibraries, setLoadingLibraries] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      fetchLibraries()
    }
  }, [isOpen, serverId])

  const fetchLibraries = async () => {
    setLoadingLibraries(true)
    try {
      const { libraries: libs } = await getPlexLibraries(serverId)
      setLibraries(libs)
    } catch (err) {
      console.error('Failed to fetch libraries:', err)
    } finally {
      setLoadingLibraries(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email) return

    setLoading(true)
    setError(null)

    try {
      const libraryIds = allLibraries ? undefined : selectedLibraries
      const result = await invitePlexUser(serverId, email, libraryIds)

      if (result.success) {
        toast.success('Invitation sent successfully!')
        onSuccess?.()
        handleClose()
      } else {
        setError(result.message)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send invitation')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setEmail('')
    setSelectedLibraries([])
    setAllLibraries(true)
    setError(null)
    onClose()
  }

  const toggleLibrary = (libraryId: string) => {
    setSelectedLibraries((prev) =>
      prev.includes(libraryId)
        ? prev.filter((id) => id !== libraryId)
        : [...prev, libraryId]
    )
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
        onClick={handleClose}
      >
        <motion.div
          initial={{ scale: 0.95, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.95, opacity: 0 }}
          onClick={(e) => e.stopPropagation()}
          className="bg-gray-900 rounded-2xl shadow-xl max-w-md w-full max-h-[90vh] overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-gray-800">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary-500/20">
                <UserPlus className="w-5 h-5 text-primary-400" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Invite User to Plex
                </h2>
                <p className="text-xs text-gray-500">{serverName}</p>
              </div>
            </div>
            <button
              onClick={handleClose}
              className="p-2 rounded-lg hover:bg-gray-800 text-gray-400 hover:text-white transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-5 space-y-5">
            {/* Error */}
            {error && (
              <div className="flex items-center gap-2 p-3 rounded-lg bg-danger-500/10 text-danger-400 text-sm">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="pl-10"
                  required
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">
                The user will receive an email invitation from Plex
              </p>
            </div>

            {/* Library Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-3">
                Library Access
              </label>

              {/* All Libraries Toggle */}
              <label className="flex items-center gap-3 p-3 rounded-lg bg-gray-800/50 border border-gray-700/50 cursor-pointer mb-3">
                <input
                  type="checkbox"
                  checked={allLibraries}
                  onChange={(e) => setAllLibraries(e.target.checked)}
                  className="w-4 h-4 rounded border-gray-600 text-primary-500 focus:ring-primary-500 focus:ring-offset-gray-900"
                />
                <div>
                  <span className="text-sm font-medium text-white">
                    All Libraries
                  </span>
                  <p className="text-xs text-gray-500">
                    Grant access to all current and future libraries
                  </p>
                </div>
              </label>

              {/* Individual Libraries */}
              {!allLibraries && (
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {loadingLibraries ? (
                    <div className="flex items-center justify-center py-8">
                      <Loader2 className="w-5 h-5 animate-spin text-gray-500" />
                    </div>
                  ) : libraries.length === 0 ? (
                    <p className="text-sm text-gray-500 text-center py-4">
                      No libraries found
                    </p>
                  ) : (
                    libraries.map((library) => (
                      <label
                        key={library.id}
                        className="flex items-center gap-3 p-3 rounded-lg bg-gray-800/30 border border-gray-700/30 cursor-pointer hover:bg-gray-800/50 transition-colors"
                      >
                        <input
                          type="checkbox"
                          checked={selectedLibraries.includes(library.library_key)}
                          onChange={() => toggleLibrary(library.library_key)}
                          className="w-4 h-4 rounded border-gray-600 text-primary-500 focus:ring-primary-500 focus:ring-offset-gray-900"
                        />
                        <Library className="w-4 h-4 text-gray-500" />
                        <div className="flex-1">
                          <span className="text-sm text-white">
                            {library.title}
                          </span>
                          <span className="text-xs text-gray-500 ml-2 capitalize">
                            ({library.library_type})
                          </span>
                        </div>
                        <span className="text-xs text-gray-500">
                          {library.item_count} items
                        </span>
                      </label>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3 pt-4 border-t border-gray-800">
              <Button
                type="button"
                variant="ghost"
                onClick={handleClose}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={!email || loading || (!allLibraries && selectedLibraries.length === 0)}
                className="flex-1"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <UserPlus className="w-4 h-4 mr-2" />
                    Send Invitation
                  </>
                )}
              </Button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}
