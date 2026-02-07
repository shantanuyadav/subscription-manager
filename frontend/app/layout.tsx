import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '@/context/AuthContext'
import { ClientToaster } from '@/components/ClientToaster'

// ============================================================================
// FONT CONFIGURATION
// ============================================================================
const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

// ============================================================================
// METADATA
// ============================================================================
export const metadata: Metadata = {
  title: 'SubManager | IPTV & Plex Subscription Dashboard',
  description: 'Manage your IPTV and Plex subscriptions, clients, and tickets all in one place.',
}

// ============================================================================
// ROOT LAYOUT
// ============================================================================
export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} font-sans antialiased bg-gray-950 text-white`} suppressHydrationWarning>
        <AuthProvider>
          {children}
          <ClientToaster />
        </AuthProvider>
      </body>
    </html>
  )
}
