'use client'

import { motion } from 'framer-motion'
import { TicketMessage } from '@/lib/api'
import { format } from 'date-fns'

interface ChatMessageProps {
  message: TicketMessage
  showAvatar?: boolean
  isHighlighted?: boolean
}

export default function ChatMessage({ message, showAvatar = true, isHighlighted = false }: ChatMessageProps) {
  const isStaff = message.is_staff
  const isBot = message.is_bot

  const getBadgeColor = () => {
    if (isBot) return 'bg-purple-500/20 text-purple-400 border-purple-500/30'
    if (isStaff) return 'bg-blue-500/20 text-blue-400 border-blue-500/30'
    return 'bg-green-500/20 text-green-400 border-green-500/30'
  }

  const getBadgeText = () => {
    if (isBot) return 'BOT'
    if (isStaff) return 'STAFF'
    return 'CUSTOMER'
  }

  const formatTime = (dateStr: string) => {
    return format(new Date(dateStr), 'MMM d, yyyy h:mm a')
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex gap-3 p-3 rounded-lg ${
        isHighlighted
          ? 'bg-yellow-500/10 border border-yellow-500/30'
          : 'hover:bg-white/5'
      }`}
    >
      {/* Avatar */}
      {showAvatar && (
        <div className="flex-shrink-0">
          {message.author_avatar ? (
            <img
              src={message.author_avatar}
              alt={message.author_username}
              className="w-10 h-10 rounded-full"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white font-semibold">
              {message.author_username.charAt(0).toUpperCase()}
            </div>
          )}
        </div>
      )}

      {/* Content */}
      <div className="flex-1 min-w-0">
        {/* Header */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-semibold text-white">
            {message.author_display_name || message.author_username}
          </span>
          <span className={`text-xs px-2 py-0.5 rounded-full border ${getBadgeColor()}`}>
            {getBadgeText()}
          </span>
          <span className="text-xs text-gray-500">
            {formatTime(message.sent_at)}
          </span>
          {message.edited_at && (
            <span className="text-xs text-gray-600">(edited)</span>
          )}
          {message.is_pinned && (
            <span className="text-xs text-yellow-500">📌 Pinned</span>
          )}
        </div>

        {/* Message Content */}
        <div className="mt-1 text-gray-300 whitespace-pre-wrap break-words select-text cursor-text">
          {message.content || <span className="text-gray-500 italic">No text content</span>}
        </div>

        {/* Attachments */}
        {message.attachments && message.attachments.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {message.attachments.map((attachment) => (
              <a
                key={attachment.id}
                href={attachment.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 px-3 py-2 bg-white/5 rounded-lg border border-white/10 hover:border-white/20 transition-colors"
              >
                <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                </svg>
                <span className="text-sm text-gray-300 truncate max-w-[200px]">
                  {attachment.filename}
                </span>
                {attachment.size && (
                  <span className="text-xs text-gray-500">
                    ({formatFileSize(attachment.size)})
                  </span>
                )}
              </a>
            ))}
          </div>
        )}

        {/* Embeds */}
        {message.embeds && message.embeds.length > 0 && (
          <div className="mt-2 space-y-2">
            {message.embeds.map((embed, idx) => (
              <div
                key={idx}
                className="pl-3 border-l-4 border-indigo-500 bg-white/5 rounded-r-lg p-3"
              >
                {(embed as Record<string, unknown>).title && (
                  <div className="font-semibold text-indigo-400">
                    {(embed as Record<string, unknown>).title as string}
                  </div>
                )}
                {(embed as Record<string, unknown>).description && (
                  <div className="text-sm text-gray-400 mt-1 select-text cursor-text">
                    {(embed as Record<string, unknown>).description as string}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Reactions */}
        {message.reactions && message.reactions.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {message.reactions.map((reaction, idx) => (
              <span
                key={idx}
                className="px-2 py-1 bg-white/10 rounded-full text-xs flex items-center gap-1"
              >
                <span>{reaction.emoji}</span>
                <span className="text-gray-400">{reaction.count}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  )
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}
