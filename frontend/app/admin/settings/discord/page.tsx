'use client'

import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  getDiscordBotStatus,
  updateDiscordBotSettings,
  startDiscordBot,
  stopDiscordBot,
  getDiscordGuilds,
  getDiscordStats,
  autoLinkTickets,
  getAIStatus,
  configureAI,
  BotStatus,
  DiscordGuild,
  DiscordStats
} from '@/lib/api'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Skeleton } from '@/components/ui/Skeleton'
import toast from 'react-hot-toast'

export default function DiscordSettingsPage() {
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null)
  const [guilds, setGuilds] = useState<DiscordGuild[]>([])
  const [stats, setStats] = useState<DiscordStats | null>(null)
  const [aiStatus, setAIStatus] = useState<{ is_available: boolean; has_api_key: boolean } | null>(null)
  const [loading, setLoading] = useState(true)
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  // Form states
  const [botToken, setBotToken] = useState('')
  const [geminiKey, setGeminiKey] = useState('')
  const [showTokenInput, setShowTokenInput] = useState(false)
  const [showGeminiInput, setShowGeminiInput] = useState(false)

  useEffect(() => {
    loadAll()
  }, [])

  const loadAll = async () => {
    try {
      setLoading(true)
      const [statusData, guildsData, statsData, aiData] = await Promise.all([
        getDiscordBotStatus(),
        getDiscordGuilds().catch(() => []),
        getDiscordStats().catch(() => null),
        getAIStatus().catch(() => null),
      ])
      setBotStatus(statusData)
      setGuilds(guildsData)
      setStats(statsData)
      setAIStatus(aiData)
    } catch (err) {
      toast.error('Failed to load Discord settings')
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveBotToken = async () => {
    if (!botToken.trim()) return

    try {
      setActionLoading('token')
      await updateDiscordBotSettings({ bot_token: botToken })
      toast.success('Bot token saved')
      setBotToken('')
      setShowTokenInput(false)
      loadAll()
    } catch (err) {
      toast.error('Failed to save token')
      console.error(err)
    } finally {
      setActionLoading(null)
    }
  }

  const handleSaveGeminiKey = async () => {
    if (!geminiKey.trim()) return

    try {
      setActionLoading('gemini')
      const result = await configureAI(geminiKey)
      if (result.is_available) {
        toast.success('Gemini API key configured successfully')
      } else {
        toast.error('Invalid API key')
      }
      setGeminiKey('')
      setShowGeminiInput(false)
      loadAll()
    } catch (err) {
      toast.error('Failed to configure AI')
      console.error(err)
    } finally {
      setActionLoading(null)
    }
  }

  const handleStartBot = async () => {
    try {
      setActionLoading('start')
      const result = await startDiscordBot()
      toast.success(result.message)
      setTimeout(loadAll, 2000)
    } catch (err) {
      toast.error('Failed to start bot')
      console.error(err)
    } finally {
      setActionLoading(null)
    }
  }

  const handleStopBot = async () => {
    try {
      setActionLoading('stop')
      const result = await stopDiscordBot()
      toast.success(result.message)
      loadAll()
    } catch (err) {
      toast.error('Failed to stop bot')
      console.error(err)
    } finally {
      setActionLoading(null)
    }
  }

  const handleAutoLink = async () => {
    try {
      setActionLoading('autolink')
      const result = await autoLinkTickets()
      toast.success(`Linked ${result.linked} tickets to clients`)
      loadAll()
    } catch (err) {
      toast.error('Failed to auto-link tickets')
      console.error(err)
    } finally {
      setActionLoading(null)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f0f1a] p-6">
        <div className="max-w-4xl mx-auto">
          <Skeleton className="h-10 w-64 mb-6" />
          <div className="space-y-4">
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#0f0f1a] p-6">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">Discord Integration</h1>
          <p className="text-gray-400">Configure Discord bot and AI-powered ticket features</p>
        </div>

        {/* Stats Overview */}
        {stats && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8"
          >
            <Card className="p-4 text-center">
              <p className="text-3xl font-bold text-white">{stats.total_tickets}</p>
              <p className="text-sm text-gray-400">Total Tickets</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-3xl font-bold text-green-400">{stats.open_tickets}</p>
              <p className="text-sm text-gray-400">Open Tickets</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-3xl font-bold text-indigo-400">{stats.total_messages}</p>
              <p className="text-sm text-gray-400">Messages</p>
            </Card>
            <Card className="p-4 text-center">
              <p className="text-3xl font-bold text-purple-400">{stats.tickets_with_summary}</p>
              <p className="text-sm text-gray-400">AI Summaries</p>
            </Card>
          </motion.div>
        )}

        {/* Bot Status */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
        >
          <Card className="p-6 mb-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-4">
                <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${
                  botStatus?.connection_status === 'connected'
                    ? 'bg-green-500/20'
                    : 'bg-gray-500/20'
                }`}>
                  <svg className={`w-8 h-8 ${
                    botStatus?.connection_status === 'connected'
                      ? 'text-green-400'
                      : 'text-gray-400'
                  }`} viewBox="0 0 24 24" fill="currentColor">
                    <path d="M19.27 5.33C17.94 4.71 16.5 4.26 15 4a.09.09 0 0 0-.07.03c-.18.33-.39.76-.53 1.09a16.09 16.09 0 0 0-4.8 0c-.14-.34-.35-.76-.54-1.09-.01-.02-.04-.03-.07-.03-1.5.26-2.93.71-4.27 1.33-.01 0-.02.01-.03.02-2.72 4.07-3.47 8.03-3.1 11.95 0 .02.01.04.03.05 1.8 1.32 3.53 2.12 5.24 2.65.03.01.06 0 .07-.02.4-.55.76-1.13 1.07-1.74.02-.04 0-.08-.04-.09-.57-.22-1.11-.48-1.64-.78-.04-.02-.04-.08-.01-.11.11-.08.22-.17.33-.25.02-.02.05-.02.07-.01 3.44 1.57 7.15 1.57 10.55 0 .02-.01.05-.01.07.01.11.09.22.17.33.26.04.03.04.09-.01.11-.52.31-1.07.56-1.64.78-.04.01-.05.06-.04.09.32.61.68 1.19 1.07 1.74.03.01.06.02.09.01 1.72-.53 3.45-1.33 5.25-2.65.02-.01.03-.03.03-.05.44-4.53-.73-8.46-3.1-11.95-.01-.01-.02-.02-.04-.02zM8.52 14.91c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.84 2.12-1.89 2.12zm6.97 0c-1.03 0-1.89-.95-1.89-2.12s.84-2.12 1.89-2.12c1.06 0 1.9.96 1.89 2.12 0 1.17-.83 2.12-1.89 2.12z"/>
                  </svg>
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-white">Discord Bot</h2>
                  <div className="flex items-center gap-2 mt-1">
                    <span className={`w-2 h-2 rounded-full ${
                      botStatus?.connection_status === 'connected'
                        ? 'bg-green-500 animate-pulse'
                        : 'bg-gray-500'
                    }`} />
                    <span className="text-sm text-gray-400 capitalize">
                      {botStatus?.connection_status || 'Unknown'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {botStatus?.connection_status === 'connected' ? (
                  <Button
                    variant="danger"
                    onClick={handleStopBot}
                    disabled={actionLoading === 'stop'}
                  >
                    {actionLoading === 'stop' ? 'Stopping...' : 'Stop Bot'}
                  </Button>
                ) : (
                  <Button
                    onClick={handleStartBot}
                    disabled={!botStatus?.has_token || actionLoading === 'start'}
                  >
                    {actionLoading === 'start' ? 'Starting...' : 'Start Bot'}
                  </Button>
                )}
              </div>
            </div>

            {/* Bot Token */}
            <div className="border-t border-white/10 pt-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-medium text-white">Bot Token</h3>
                  <p className="text-sm text-gray-400">
                    {botStatus?.has_token ? 'Token is configured' : 'No token configured'}
                  </p>
                </div>
                <button
                  onClick={() => setShowTokenInput(!showTokenInput)}
                  className="text-indigo-400 hover:text-indigo-300 text-sm"
                >
                  {showTokenInput ? 'Cancel' : botStatus?.has_token ? 'Update' : 'Add Token'}
                </button>
              </div>

              {showTokenInput && (
                <div className="flex gap-3 mt-3">
                  <input
                    type="password"
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                    placeholder="Enter Discord bot token"
                    className="flex-1 px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <Button
                    onClick={handleSaveBotToken}
                    disabled={!botToken.trim() || actionLoading === 'token'}
                  >
                    {actionLoading === 'token' ? 'Saving...' : 'Save'}
                  </Button>
                </div>
              )}
            </div>
          </Card>
        </motion.div>

        {/* AI Configuration */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="p-6 mb-6">
            <div className="flex items-center gap-4 mb-6">
              <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${
                aiStatus?.is_available
                  ? 'bg-purple-500/20'
                  : 'bg-gray-500/20'
              }`}>
                <svg className={`w-8 h-8 ${
                  aiStatus?.is_available
                    ? 'text-purple-400'
                    : 'text-gray-400'
                }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                </svg>
              </div>
              <div>
                <h2 className="text-xl font-semibold text-white">AI Summarization</h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`w-2 h-2 rounded-full ${
                    aiStatus?.is_available
                      ? 'bg-purple-500'
                      : 'bg-gray-500'
                  }`} />
                  <span className="text-sm text-gray-400">
                    {aiStatus?.is_available ? 'Gemini AI Active' : 'Not Configured'}
                  </span>
                </div>
              </div>
            </div>

            {/* Gemini API Key */}
            <div className="border-t border-white/10 pt-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="font-medium text-white">Gemini API Key</h3>
                  <p className="text-sm text-gray-400">
                    {aiStatus?.has_api_key ? 'API key is configured' : 'No API key configured'}
                  </p>
                </div>
                <button
                  onClick={() => setShowGeminiInput(!showGeminiInput)}
                  className="text-purple-400 hover:text-purple-300 text-sm"
                >
                  {showGeminiInput ? 'Cancel' : aiStatus?.has_api_key ? 'Update' : 'Add Key'}
                </button>
              </div>

              {showGeminiInput && (
                <div className="mt-3">
                  <p className="text-sm text-gray-400 mb-3">
                    Get a free API key from{' '}
                    <a
                      href="https://makersuite.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-purple-400 hover:text-purple-300"
                    >
                      Google AI Studio
                    </a>
                  </p>
                  <div className="flex gap-3">
                    <input
                      type="password"
                      value={geminiKey}
                      onChange={(e) => setGeminiKey(e.target.value)}
                      placeholder="Enter Gemini API key"
                      className="flex-1 px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
                    />
                    <Button
                      onClick={handleSaveGeminiKey}
                      disabled={!geminiKey.trim() || actionLoading === 'gemini'}
                      className="bg-purple-500 hover:bg-purple-600"
                    >
                      {actionLoading === 'gemini' ? 'Saving...' : 'Save'}
                    </Button>
                  </div>
                </div>
              )}

              {aiStatus?.is_available && (
                <div className="mt-4 p-3 bg-purple-500/10 rounded-lg">
                  <p className="text-sm text-purple-300">
                    ✓ AI summarization is available. Go to any ticket to generate summaries, extract issues, or analyze sentiment.
                  </p>
                </div>
              )}
            </div>
          </Card>
        </motion.div>

        {/* Connected Servers */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <Card className="p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-white">Connected Servers</h2>
              <span className="text-sm text-gray-400">{guilds.length} server(s)</span>
            </div>

            {guilds.length > 0 ? (
              <div className="space-y-3">
                {guilds.map((guild) => (
                  <div
                    key={guild.id}
                    className="flex items-center justify-between p-4 bg-white/5 rounded-lg"
                  >
                    <div className="flex items-center gap-3">
                      {guild.guild_icon ? (
                        <img
                          src={guild.guild_icon}
                          alt={guild.guild_name}
                          className="w-10 h-10 rounded-full"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-gray-600 flex items-center justify-center text-white font-semibold">
                          {guild.guild_name.charAt(0)}
                        </div>
                      )}
                      <div>
                        <p className="font-medium text-white">{guild.guild_name}</p>
                        <p className="text-sm text-gray-400">
                          {guild.total_tickets_synced} tickets • {guild.total_messages_synced} messages
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className={`px-2 py-1 rounded text-xs ${
                        guild.auto_sync_enabled
                          ? 'bg-green-500/20 text-green-400'
                          : 'bg-gray-500/20 text-gray-400'
                      }`}>
                        {guild.auto_sync_enabled ? 'Auto-sync ON' : 'Auto-sync OFF'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <svg className="w-12 h-12 text-gray-600 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 10a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
                </svg>
                <p className="text-gray-400">No servers connected yet</p>
                <p className="text-sm text-gray-500 mt-1">
                  Start the bot and invite it to your Discord server
                </p>
              </div>
            )}
          </Card>
        </motion.div>

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <Card className="p-6">
            <h2 className="text-xl font-semibold text-white mb-4">Quick Actions</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                onClick={handleAutoLink}
                disabled={actionLoading === 'autolink'}
                className="p-4 bg-white/5 hover:bg-white/10 rounded-lg text-left transition-colors"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-lg bg-blue-500/20 flex items-center justify-center">
                    <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                  </div>
                  <span className="font-medium text-white">
                    {actionLoading === 'autolink' ? 'Linking...' : 'Auto-Link Tickets'}
                  </span>
                </div>
                <p className="text-sm text-gray-400">
                  Automatically link tickets to clients based on Discord ID matching
                </p>
              </button>

              <button
                onClick={loadAll}
                className="p-4 bg-white/5 hover:bg-white/10 rounded-lg text-left transition-colors"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-lg bg-green-500/20 flex items-center justify-center">
                    <svg className="w-5 h-5 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                  </div>
                  <span className="font-medium text-white">Refresh Status</span>
                </div>
                <p className="text-sm text-gray-400">
                  Reload bot status and statistics
                </p>
              </button>
            </div>
          </Card>
        </motion.div>

        {/* Setup Instructions */}
        {!botStatus?.has_token && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
          >
            <Card className="p-6 mt-6 border-indigo-500/30">
              <h2 className="text-xl font-semibold text-white mb-4">Getting Started</h2>
              <ol className="space-y-4">
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center text-sm font-medium">1</span>
                  <div>
                    <p className="text-white font-medium">Create a Discord Application</p>
                    <p className="text-sm text-gray-400">Go to the <a href="https://discord.com/developers/applications" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:text-indigo-300">Discord Developer Portal</a> and create a new application</p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center text-sm font-medium">2</span>
                  <div>
                    <p className="text-white font-medium">Create a Bot</p>
                    <p className="text-sm text-gray-400">Go to the Bot section and create a new bot. Enable MESSAGE CONTENT INTENT.</p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center text-sm font-medium">3</span>
                  <div>
                    <p className="text-white font-medium">Copy the Token</p>
                    <p className="text-sm text-gray-400">Copy the bot token and paste it above</p>
                  </div>
                </li>
                <li className="flex gap-3">
                  <span className="flex-shrink-0 w-6 h-6 rounded-full bg-indigo-500/20 text-indigo-400 flex items-center justify-center text-sm font-medium">4</span>
                  <div>
                    <p className="text-white font-medium">Invite the Bot</p>
                    <p className="text-sm text-gray-400">Use OAuth2 URL Generator to create an invite link with bot and applications.commands scopes, and Read Messages/View Channels, Send Messages, and Read Message History permissions</p>
                  </div>
                </li>
              </ol>
            </Card>
          </motion.div>
        )}
      </div>
    </div>
  )
}
