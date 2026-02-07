'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

/**
 * Dashboard Redirect Page
 *
 * This page redirects authenticated users to the admin dashboard.
 * The main admin dashboard is located at /admin
 */
export default function DashboardPage() {
  const router = useRouter()

  useEffect(() => {
    // Redirect to the admin dashboard
    router.replace('/admin')
  }, [router])

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <div className="w-12 h-12 border-4 border-primary-500/30 rounded-full" />
          <div className="absolute inset-0 w-12 h-12 border-4 border-primary-500 border-t-transparent rounded-full animate-spin" />
        </div>
        <p className="text-gray-400">Redirecting to dashboard...</p>
      </div>
    </div>
  )
}
