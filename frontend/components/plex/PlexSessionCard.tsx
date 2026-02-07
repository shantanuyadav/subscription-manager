'use client'

import { motion } from 'framer-motion'
import {
  Play,
  Pause,
  Monitor,
  Smartphone,
  Tv,
  Film,
  Music,
  Image as ImageIcon,
  Zap,
  HardDrive,
  Wifi,
  User,
} from 'lucide-react'
import { PlexSession } from '@/lib/api'

interface PlexSessionCardProps {
  session: PlexSession
  serverName?: string
}

const mediaTypeIcons: Record<string, React.ElementType> = {
  movie: Film,
  episode: Tv,
  track: Music,
  photo: ImageIcon,
}

const platformIcons: Record<string, React.ElementType> = {
  android: Smartphone,
  ios: Smartphone,
  web: Monitor,
  chrome: Monitor,
  roku: Tv,
  'android tv': Tv,
  'apple tv': Tv,
  windows: Monitor,
  macos: Monitor,
  linux: Monitor,
}

export function PlexSessionCard({ session, serverName }: PlexSessionCardProps) {
  const MediaIcon = mediaTypeIcons[session.media_type] || Film
  const PlatformIcon =
    platformIcons[session.player_platform.toLowerCase()] || Monitor

  const isPlaying = session.player_state === 'playing'
  const isPaused = session.player_state === 'paused'

  // Format duration
  const formatDuration = (ms: number) => {
    const minutes = Math.floor(ms / 60000)
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`
  }

  // Get transcode badge
  const getTranscodeBadge = () => {
    if (session.transcode_decision === 'direct play') {
      return (
        <span className="px-2 py-0.5 rounded-full text-xs bg-success-500/20 text-success-400 flex items-center gap-1">
          <HardDrive className="w-3 h-3" />
          Direct Play
        </span>
      )
    }
    if (session.transcode_decision === 'transcode' || session.video_decision === 'transcode') {
      return (
        <span className="px-2 py-0.5 rounded-full text-xs bg-warning-500/20 text-warning-400 flex items-center gap-1">
          <Zap className="w-3 h-3" />
          Transcoding
          {session.transcode_hw_encoding && ' (HW)'}
        </span>
      )
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-xs bg-primary-500/20 text-primary-400 flex items-center gap-1">
        <Wifi className="w-3 h-3" />
        Direct Stream
      </span>
    )
  }

  // Get media title
  const getMediaTitle = () => {
    if (session.media_type === 'episode') {
      return (
        <div>
          <div className="text-white font-medium truncate">
            {session.grandparent_title}
          </div>
          <div className="text-sm text-gray-400 truncate">
            {session.parent_title && `${session.parent_title} - `}
            {session.media_title}
          </div>
        </div>
      )
    }
    return (
      <div>
        <div className="text-white font-medium truncate">{session.media_title}</div>
        {session.year && (
          <div className="text-sm text-gray-400">({session.year})</div>
        )}
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-gray-800/50 rounded-xl p-4 border border-gray-700/50"
    >
      <div className="flex items-start gap-4">
        {/* Media Thumbnail or Placeholder */}
        <div className="relative flex-shrink-0">
          <div className="w-16 h-24 rounded-lg bg-gray-700 flex items-center justify-center overflow-hidden">
            {session.media_thumb ? (
              <img
                src={session.media_thumb}
                alt={session.media_title}
                className="w-full h-full object-cover"
              />
            ) : (
              <MediaIcon className="w-8 h-8 text-gray-500" />
            )}
          </div>
          {/* State indicator */}
          <div
            className={`absolute -bottom-1 -right-1 p-1 rounded-full ${
              isPlaying
                ? 'bg-success-500'
                : isPaused
                ? 'bg-warning-500'
                : 'bg-gray-500'
            }`}
          >
            {isPlaying ? (
              <Play className="w-3 h-3 text-white fill-white" />
            ) : (
              <Pause className="w-3 h-3 text-white" />
            )}
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {/* User */}
          <div className="flex items-center gap-2 mb-2">
            <div className="w-6 h-6 rounded-full bg-primary-500/20 flex items-center justify-center">
              {session.user_thumb ? (
                <img
                  src={session.user_thumb}
                  alt={session.username}
                  className="w-full h-full rounded-full"
                />
              ) : (
                <User className="w-3 h-3 text-primary-400" />
              )}
            </div>
            <span className="text-sm font-medium text-gray-300">
              {session.username}
            </span>
            {serverName && (
              <span className="text-xs text-gray-500">on {serverName}</span>
            )}
          </div>

          {/* Media Title */}
          {getMediaTitle()}

          {/* Progress Bar */}
          <div className="mt-3">
            <div className="flex items-center justify-between text-xs text-gray-400 mb-1">
              <span>{formatDuration(session.view_offset_ms)}</span>
              <span>{formatDuration(session.duration_ms)}</span>
            </div>
            <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${session.progress_percent}%` }}
                transition={{ duration: 0.5 }}
                className={`h-full rounded-full ${
                  isPlaying ? 'bg-primary-500' : 'bg-gray-500'
                }`}
              />
            </div>
          </div>

          {/* Device & Transcode Info */}
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <span className="px-2 py-0.5 rounded-full text-xs bg-gray-700 text-gray-300 flex items-center gap-1">
              <PlatformIcon className="w-3 h-3" />
              {session.player_device}
            </span>
            {getTranscodeBadge()}
            {session.bandwidth_kbps && (
              <span className="text-xs text-gray-500">
                {(session.bandwidth_kbps / 1000).toFixed(1)} Mbps
              </span>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  )
}
