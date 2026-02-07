'use client'

import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { summarizeTicket, extractIssues, analyzeSentiment, suggestResponse } from '@/lib/api'
import { format } from 'date-fns'

interface AISummaryCardProps {
  ticketId: string
  existingSummary?: string
  summaryGeneratedAt?: string
  onSummaryGenerated?: (summary: string) => void
}

export default function AISummaryCard({
  ticketId,
  existingSummary,
  summaryGeneratedAt,
  onSummaryGenerated
}: AISummaryCardProps) {
  const [summary, setSummary] = useState(existingSummary || '')
  const [generatedAt, setGeneratedAt] = useState(summaryGeneratedAt)
  const [issues, setIssues] = useState<string[]>([])
  const [sentiment, setSentiment] = useState<{
    overall: string
    customer_satisfaction?: string
    escalation_risk?: string
  } | null>(null)
  const [suggestion, setSuggestion] = useState<string | null>(null)
  const [loading, setLoading] = useState<{
    summary: boolean
    issues: boolean
    sentiment: boolean
    suggestion: boolean
  }>({ summary: false, issues: false, sentiment: false, suggestion: false })
  const [activeTab, setActiveTab] = useState<'summary' | 'issues' | 'sentiment' | 'suggestion'>('summary')
  const [error, setError] = useState<string | null>(null)

  const handleGenerateSummary = async () => {
    try {
      setLoading({ ...loading, summary: true })
      setError(null)
      const result = await summarizeTicket(ticketId)
      if (result.status === 'success' && result.summary) {
        setSummary(result.summary)
        setGeneratedAt(new Date().toISOString())
        onSummaryGenerated?.(result.summary)
      } else {
        setError(result.message || 'Failed to generate summary')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate summary')
    } finally {
      setLoading({ ...loading, summary: false })
    }
  }

  const handleExtractIssues = async () => {
    try {
      setLoading({ ...loading, issues: true })
      setError(null)
      const result = await extractIssues(ticketId)
      if (result.status === 'success') {
        setIssues(result.issues)
      } else {
        setError('Failed to extract issues')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to extract issues')
    } finally {
      setLoading({ ...loading, issues: false })
    }
  }

  const handleAnalyzeSentiment = async () => {
    try {
      setLoading({ ...loading, sentiment: true })
      setError(null)
      const result = await analyzeSentiment(ticketId)
      if (result.status === 'success') {
        setSentiment(result.sentiment)
      } else {
        setError('Failed to analyze sentiment')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze sentiment')
    } finally {
      setLoading({ ...loading, sentiment: false })
    }
  }

  const handleSuggestResponse = async () => {
    try {
      setLoading({ ...loading, suggestion: true })
      setError(null)
      const result = await suggestResponse(ticketId)
      if (result.status === 'success' && result.suggestion) {
        setSuggestion(result.suggestion)
      } else {
        setError('Failed to generate suggestion')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate suggestion')
    } finally {
      setLoading({ ...loading, suggestion: false })
    }
  }

  const getSentimentColor = (value: string) => {
    switch (value.toLowerCase()) {
      case 'positive':
      case 'satisfied':
      case 'low':
        return 'text-green-400 bg-green-500/20'
      case 'negative':
      case 'unsatisfied':
      case 'high':
        return 'text-red-400 bg-red-500/20'
      case 'frustrated':
      case 'medium':
        return 'text-yellow-400 bg-yellow-500/20'
      default:
        return 'text-gray-400 bg-gray-500/20'
    }
  }

  return (
    <div className="bg-gradient-to-br from-indigo-500/10 to-purple-500/10 rounded-xl border border-indigo-500/30 overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
            </svg>
          </div>
          <span className="font-semibold text-white">AI Assistant</span>
          <span className="text-xs text-gray-400">Powered by Gemini</span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-white/10">
        {[
          { id: 'summary', label: 'Summary' },
          { id: 'issues', label: 'Issues' },
          { id: 'sentiment', label: 'Sentiment' },
          { id: 'suggestion', label: 'Suggest' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as typeof activeTab)}
            className={`flex-1 px-4 py-2 text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? 'text-indigo-400 border-b-2 border-indigo-400 bg-indigo-500/10'
                : 'text-gray-400 hover:text-gray-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="p-4">
        {error && (
          <div className="mb-4 p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
            {error}
          </div>
        )}

        <AnimatePresence mode="wait">
          {activeTab === 'summary' && (
            <motion.div
              key="summary"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              {summary ? (
                <div>
                  <div className="prose prose-invert prose-sm max-w-none">
                    <div className="whitespace-pre-wrap text-gray-300">{summary}</div>
                  </div>
                  {generatedAt && (
                    <p className="mt-3 text-xs text-gray-500">
                      Generated {format(new Date(generatedAt), 'MMM d, yyyy h:mm a')}
                    </p>
                  )}
                  <button
                    onClick={handleGenerateSummary}
                    disabled={loading.summary}
                    className="mt-3 px-3 py-1.5 text-sm bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-400 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {loading.summary ? 'Regenerating...' : 'Regenerate'}
                  </button>
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-gray-400 mb-3">Generate an AI summary of this ticket conversation</p>
                  <button
                    onClick={handleGenerateSummary}
                    disabled={loading.summary}
                    className="px-4 py-2 bg-gradient-to-r from-indigo-500 to-purple-600 text-white rounded-lg font-medium hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center gap-2 mx-auto"
                  >
                    {loading.summary ? (
                      <>
                        <div className="animate-spin w-4 h-4 border-2 border-white border-t-transparent rounded-full" />
                        Generating...
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        Generate Summary
                      </>
                    )}
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'issues' && (
            <motion.div
              key="issues"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              {issues.length > 0 ? (
                <div className="space-y-2">
                  {issues.map((issue, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 p-2 bg-white/5 rounded-lg"
                    >
                      <span className="text-indigo-400 mt-0.5">•</span>
                      <span className="text-gray-300">{issue}</span>
                    </div>
                  ))}
                  <button
                    onClick={handleExtractIssues}
                    disabled={loading.issues}
                    className="mt-3 px-3 py-1.5 text-sm bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-400 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {loading.issues ? 'Re-analyzing...' : 'Re-analyze'}
                  </button>
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-gray-400 mb-3">Extract key issues from the conversation</p>
                  <button
                    onClick={handleExtractIssues}
                    disabled={loading.issues}
                    className="px-4 py-2 bg-indigo-500/20 text-indigo-400 rounded-lg hover:bg-indigo-500/30 transition-colors disabled:opacity-50"
                  >
                    {loading.issues ? 'Extracting...' : 'Extract Issues'}
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'sentiment' && (
            <motion.div
              key="sentiment"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              {sentiment ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3 bg-white/5 rounded-lg">
                      <p className="text-xs text-gray-500 mb-1">Overall</p>
                      <span className={`px-2 py-1 rounded text-sm font-medium ${getSentimentColor(sentiment.overall)}`}>
                        {sentiment.overall}
                      </span>
                    </div>
                    {sentiment.customer_satisfaction && (
                      <div className="p-3 bg-white/5 rounded-lg">
                        <p className="text-xs text-gray-500 mb-1">Satisfaction</p>
                        <span className={`px-2 py-1 rounded text-sm font-medium ${getSentimentColor(sentiment.customer_satisfaction)}`}>
                          {sentiment.customer_satisfaction}
                        </span>
                      </div>
                    )}
                    {sentiment.escalation_risk && (
                      <div className="p-3 bg-white/5 rounded-lg">
                        <p className="text-xs text-gray-500 mb-1">Escalation Risk</p>
                        <span className={`px-2 py-1 rounded text-sm font-medium ${getSentimentColor(sentiment.escalation_risk)}`}>
                          {sentiment.escalation_risk}
                        </span>
                      </div>
                    )}
                  </div>
                  <button
                    onClick={handleAnalyzeSentiment}
                    disabled={loading.sentiment}
                    className="px-3 py-1.5 text-sm bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-400 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {loading.sentiment ? 'Re-analyzing...' : 'Re-analyze'}
                  </button>
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-gray-400 mb-3">Analyze customer sentiment</p>
                  <button
                    onClick={handleAnalyzeSentiment}
                    disabled={loading.sentiment}
                    className="px-4 py-2 bg-indigo-500/20 text-indigo-400 rounded-lg hover:bg-indigo-500/30 transition-colors disabled:opacity-50"
                  >
                    {loading.sentiment ? 'Analyzing...' : 'Analyze Sentiment'}
                  </button>
                </div>
              )}
            </motion.div>
          )}

          {activeTab === 'suggestion' && (
            <motion.div
              key="suggestion"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
            >
              {suggestion ? (
                <div>
                  <div className="p-3 bg-white/5 rounded-lg">
                    <p className="text-xs text-gray-500 mb-2">Suggested Response</p>
                    <p className="text-gray-300 whitespace-pre-wrap">{suggestion}</p>
                  </div>
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => navigator.clipboard.writeText(suggestion)}
                      className="px-3 py-1.5 text-sm bg-green-500/20 hover:bg-green-500/30 text-green-400 rounded-lg transition-colors"
                    >
                      Copy to Clipboard
                    </button>
                    <button
                      onClick={handleSuggestResponse}
                      disabled={loading.suggestion}
                      className="px-3 py-1.5 text-sm bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-400 rounded-lg transition-colors disabled:opacity-50"
                    >
                      {loading.suggestion ? 'Regenerating...' : 'Regenerate'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="text-center py-4">
                  <p className="text-gray-400 mb-3">Get an AI-suggested response</p>
                  <button
                    onClick={handleSuggestResponse}
                    disabled={loading.suggestion}
                    className="px-4 py-2 bg-indigo-500/20 text-indigo-400 rounded-lg hover:bg-indigo-500/30 transition-colors disabled:opacity-50"
                  >
                    {loading.suggestion ? 'Generating...' : 'Suggest Response'}
                  </button>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
