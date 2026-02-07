'use client'

import { useState, useEffect, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { SearchResult, searchMessages, getSearchSuggestions } from '@/lib/api'
import { format } from 'date-fns'
import debounce from 'lodash.debounce'

interface ChatSearchProps {
  ticketId?: string
  onResultClick?: (result: SearchResult) => void
}

export default function ChatSearch({ ticketId, onResultClick }: ChatSearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchResult[]>([])
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [totalResults, setTotalResults] = useState(0)
  const [page, setPage] = useState(1)
  const [filters, setFilters] = useState({
    is_staff: undefined as boolean | undefined,
    date_from: '',
    date_to: '',
  })

  // Debounced search
  const debouncedSearch = useCallback(
    debounce(async (searchQuery: string) => {
      if (searchQuery.length < 2) {
        setResults([])
        setTotalResults(0)
        return
      }

      try {
        setLoading(true)
        const data = await searchMessages({
          q: searchQuery,
          ticket_id: ticketId,
          is_staff: filters.is_staff,
          date_from: filters.date_from || undefined,
          date_to: filters.date_to || undefined,
          page,
          page_size: 20,
        })
        setResults(data.results)
        setTotalResults(data.total)
      } catch (err) {
        console.error('Search error:', err)
      } finally {
        setLoading(false)
      }
    }, 300),
    [ticketId, filters, page]
  )

  // Debounced suggestions
  const debouncedSuggestions = useCallback(
    debounce(async (partialQuery: string) => {
      if (partialQuery.length < 2) {
        setSuggestions([])
        return
      }

      try {
        const data = await getSearchSuggestions(partialQuery)
        setSuggestions(data.suggestions)
      } catch (err) {
        console.error('Suggestions error:', err)
      }
    }, 200),
    []
  )

  useEffect(() => {
    debouncedSearch(query)
  }, [query, debouncedSearch])

  useEffect(() => {
    debouncedSuggestions(query)
  }, [query, debouncedSuggestions])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    debouncedSearch(query)
  }

  const handleSuggestionClick = (suggestion: string) => {
    setQuery(suggestion)
    setShowSuggestions(false)
    debouncedSearch(suggestion)
  }

  return (
    <div className="bg-[#1a1a2e] rounded-xl border border-white/10 overflow-hidden">
      {/* Search Input */}
      <form onSubmit={handleSearch} className="p-4 border-b border-white/10">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setShowSuggestions(true)
            }}
            onFocus={() => setShowSuggestions(true)}
            placeholder="Search messages..."
            className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          />
          {loading && (
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center">
              <div className="animate-spin w-5 h-5 border-2 border-indigo-500 border-t-transparent rounded-full" />
            </div>
          )}
        </div>

        {/* Suggestions Dropdown */}
        <AnimatePresence>
          {showSuggestions && suggestions.length > 0 && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              className="absolute z-10 w-full mt-1 bg-[#252540] border border-white/10 rounded-lg shadow-lg"
            >
              {suggestions.map((suggestion, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSuggestionClick(suggestion)}
                  className="w-full px-4 py-2 text-left text-gray-300 hover:bg-white/10 first:rounded-t-lg last:rounded-b-lg"
                >
                  {suggestion}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Filters */}
        <div className="flex flex-wrap gap-3 mt-3">
          <select
            value={filters.is_staff === undefined ? '' : filters.is_staff.toString()}
            onChange={(e) => setFilters({
              ...filters,
              is_staff: e.target.value === '' ? undefined : e.target.value === 'true'
            })}
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm text-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">All Authors</option>
            <option value="true">Staff Only</option>
            <option value="false">Customers Only</option>
          </select>

          <input
            type="date"
            value={filters.date_from}
            onChange={(e) => setFilters({ ...filters, date_from: e.target.value })}
            placeholder="From Date"
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm text-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          <input
            type="date"
            value={filters.date_to}
            onChange={(e) => setFilters({ ...filters, date_to: e.target.value })}
            placeholder="To Date"
            className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-sm text-gray-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />

          {(filters.is_staff !== undefined || filters.date_from || filters.date_to) && (
            <button
              type="button"
              onClick={() => setFilters({ is_staff: undefined, date_from: '', date_to: '' })}
              className="px-3 py-1.5 text-sm text-red-400 hover:text-red-300"
            >
              Clear Filters
            </button>
          )}
        </div>
      </form>

      {/* Results */}
      <div className="max-h-[400px] overflow-y-auto">
        {query.length >= 2 && (
          <div className="p-3 border-b border-white/10 text-sm text-gray-400">
            Found {totalResults} result{totalResults !== 1 ? 's' : ''}
          </div>
        )}

        <div className="divide-y divide-white/5">
          {results.map((result) => (
            <motion.button
              key={result.message_id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={() => onResultClick?.(result)}
              className="w-full p-4 text-left hover:bg-white/5 transition-colors"
            >
              <div className="flex items-start gap-3">
                {/* Avatar */}
                {result.author_avatar ? (
                  <img
                    src={result.author_avatar}
                    alt={result.author_username}
                    className="w-8 h-8 rounded-full"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-sm font-semibold">
                    {result.author_username.charAt(0).toUpperCase()}
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-white">{result.author_username}</span>
                    <span className={`text-xs px-1.5 py-0.5 rounded ${
                      result.is_staff
                        ? 'bg-blue-500/20 text-blue-400'
                        : 'bg-green-500/20 text-green-400'
                    }`}>
                      {result.is_staff ? 'Staff' : 'Customer'}
                    </span>
                    <span className="text-xs text-gray-500">
                      {format(new Date(result.sent_at), 'MMM d, yyyy')}
                    </span>
                  </div>

                  {/* Highlighted content */}
                  <p
                    className="mt-1 text-sm text-gray-300 line-clamp-2"
                    dangerouslySetInnerHTML={{ __html: result.highlight }}
                  />

                  {result.ticket_subject && (
                    <p className="mt-1 text-xs text-gray-500">
                      in <span className="text-indigo-400">{result.ticket_subject}</span>
                    </p>
                  )}
                </div>
              </div>
            </motion.button>
          ))}
        </div>

        {/* Pagination */}
        {totalResults > 20 && (
          <div className="p-4 border-t border-white/10 flex justify-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-3 py-1 bg-white/5 rounded-lg text-gray-400 hover:text-white disabled:opacity-50"
            >
              Previous
            </button>
            <span className="px-3 py-1 text-gray-400">
              Page {page} of {Math.ceil(totalResults / 20)}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= Math.ceil(totalResults / 20)}
              className="px-3 py-1 bg-white/5 rounded-lg text-gray-400 hover:text-white disabled:opacity-50"
            >
              Next
            </button>
          </div>
        )}

        {/* No Results */}
        {query.length >= 2 && results.length === 0 && !loading && (
          <div className="p-8 text-center">
            <svg className="w-12 h-12 text-gray-600 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-gray-400">No messages found matching &quot;{query}&quot;</p>
          </div>
        )}
      </div>
    </div>
  )
}
