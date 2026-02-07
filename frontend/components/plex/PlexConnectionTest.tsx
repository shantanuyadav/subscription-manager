'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  CheckCircle,
  XCircle,
  Loader2,
  Server,
  Zap,
  Clock,
  Info,
} from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { testPlexConnection, PlexConnectionTestResult } from '@/lib/api'

interface PlexConnectionTestProps {
  serverUrl: string
  token: string
  onSuccess?: (result: PlexConnectionTestResult) => void
}

export function PlexConnectionTest({
  serverUrl,
  token,
  onSuccess,
}: PlexConnectionTestProps) {
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState<PlexConnectionTestResult | null>(null)

  const handleTest = async () => {
    if (!serverUrl || !token) return

    setTesting(true)
    setResult(null)

    try {
      const testResult = await testPlexConnection(serverUrl, token)
      setResult(testResult)
      if (testResult.success && onSuccess) {
        onSuccess(testResult)
      }
    } catch (error) {
      setResult({
        success: false,
        message: error instanceof Error ? error.message : 'Connection test failed',
      })
    } finally {
      setTesting(false)
    }
  }

  const canTest = serverUrl && token && !testing

  return (
    <div className="space-y-4">
      <Button
        type="button"
        variant={result?.success ? 'primary' : 'secondary'}
        onClick={handleTest}
        disabled={!canTest}
        className="w-full"
      >
        {testing ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Testing Connection...
          </>
        ) : result?.success ? (
          <>
            <CheckCircle className="w-4 h-4 mr-2" />
            Connection Successful
          </>
        ) : (
          <>
            <Zap className="w-4 h-4 mr-2" />
            Test Connection
          </>
        )}
      </Button>

      <AnimatePresence>
        {result && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className={`rounded-xl p-4 ${
              result.success
                ? 'bg-success-500/10 border border-success-500/20'
                : 'bg-danger-500/10 border border-danger-500/20'
            }`}
          >
            <div className="flex items-start gap-3">
              {result.success ? (
                <CheckCircle className="w-5 h-5 text-success-400 flex-shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-danger-400 flex-shrink-0 mt-0.5" />
              )}
              <div className="flex-1 min-w-0">
                <p
                  className={`font-medium ${
                    result.success ? 'text-success-400' : 'text-danger-400'
                  }`}
                >
                  {result.success ? 'Connection Successful' : 'Connection Failed'}
                </p>
                <p className="text-sm text-gray-400 mt-1">{result.message}</p>

                {result.success && (
                  <div className="mt-3 space-y-2">
                    {result.server_name && (
                      <div className="flex items-center gap-2 text-sm">
                        <Server className="w-4 h-4 text-gray-500" />
                        <span className="text-gray-400">Server:</span>
                        <span className="text-white font-medium">
                          {result.server_name}
                        </span>
                      </div>
                    )}
                    {result.plex_version && (
                      <div className="flex items-center gap-2 text-sm">
                        <Info className="w-4 h-4 text-gray-500" />
                        <span className="text-gray-400">Version:</span>
                        <span className="text-white font-medium">
                          {result.plex_version}
                        </span>
                      </div>
                    )}
                    {result.machine_id && (
                      <div className="flex items-center gap-2 text-sm">
                        <Info className="w-4 h-4 text-gray-500" />
                        <span className="text-gray-400">Machine ID:</span>
                        <span className="text-white font-mono text-xs truncate max-w-48">
                          {result.machine_id}
                        </span>
                      </div>
                    )}
                    {result.response_time_ms !== undefined && (
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="w-4 h-4 text-gray-500" />
                        <span className="text-gray-400">Response Time:</span>
                        <span className="text-white font-medium">
                          {result.response_time_ms}ms
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
