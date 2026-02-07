// ============================================================================
// API CLIENT
// ============================================================================

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api'

// Types
export interface User {
  id: string
  email: string
  name: string | null
  is_active: boolean
  is_admin: boolean
  created_at: string
  updated_at: string
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
  expires_in: number
}

export interface ApiError {
  detail: string
}

// Subscription Types
export type ServiceType = 'iptv' | 'plex'
export type SubscriptionStatus = 'active' | 'expired' | 'cancelled' | 'pending' | 'trial'
export type PaymentMethod = 'cash' | 'paypal' | 'credit_card' | 'crypto' | 'bank_transfer' | 'venmo' | 'cashapp' | 'zelle' | 'other'
export type PaymentStatus = 'pending' | 'completed' | 'failed' | 'refunded' | 'partial'
export type TicketStatus = 'open' | 'in_progress' | 'waiting' | 'resolved' | 'closed'
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent'
export type FollowUpStatus = 'pending' | 'contacted' | 'responded' | 'converted' | 'not_interested' | 'no_response'

export interface IPTVServer {
  id: string
  name: string
  description?: string
  host: string
  port: number
  username?: string
  password?: string
  max_connections: number
  current_connections: number
  is_active: boolean
  monthly_price: number
  notes?: string
  created_at: string
  updated_at: string
}

export interface PlexServer {
  id: string
  name: string
  description?: string
  server_url: string
  plex_token?: string
  plex_username?: string
  max_users: number
  current_users: number
  is_active: boolean
  is_online?: boolean
  machine_id?: string
  friendly_name?: string
  plex_version?: string
  last_health_check?: string
  last_sync_at?: string
  monthly_price: number
  libraries?: Record<string, unknown>
  notes?: string
  created_at: string
  updated_at: string
}

// Plex Management Types
export interface PlexConnectionTestResult {
  success: boolean
  message: string
  server_name?: string
  machine_id?: string
  plex_version?: string
  response_time_ms?: number
}

export interface PlexSession {
  session_key: string
  username: string
  user_thumb?: string
  media_title: string
  media_type: string
  grandparent_title?: string
  parent_title?: string
  media_thumb?: string
  year?: number
  duration_ms: number
  view_offset_ms: number
  progress_percent: number
  player_state: string
  player_device: string
  player_platform: string
  player_product: string
  player_address?: string
  transcode_decision: string
  video_decision?: string
  audio_decision?: string
  transcode_hw_encoding: boolean
  bandwidth_kbps?: number
}

export interface PlexUser {
  id: string
  plex_server_id: string
  plex_user_id: string
  username: string
  email?: string
  thumb?: string
  is_home_user: boolean
  is_admin: boolean
  is_guest: boolean
  shared_libraries?: Record<string, unknown>
  last_seen?: string
  total_plays: number
  status: string
  client_id?: string
  created_at: string
  updated_at: string
}

export interface PlexLibrary {
  id: string
  plex_server_id: string
  library_key: string
  title: string
  library_type: string
  uuid: string
  item_count: number
  last_scanned?: string
  synced_at: string
}

export interface PlexInvitation {
  id: string
  plex_server_id: string
  client_id?: string
  email: string
  shared_libraries?: Record<string, unknown>
  status: string
  invited_at: string
  accepted_at?: string
  expires_at: string
  error_message?: string
  created_at: string
  updated_at: string
}

export interface PlexHealthCheck {
  is_online: boolean
  response_time_ms?: number
  plex_version?: string
  machine_id?: string
  friendly_name?: string
  active_sessions: number
  error?: string
  checked_at: string
}

export interface PlexActivityOverview {
  total_servers: number
  online_servers: number
  offline_servers: number
  total_sessions: number
  total_users: number
  sessions_by_server: Array<{
    server_id: string
    server_name: string
    friendly_name?: string
    is_online?: boolean
    active_sessions: number
  }>
}

export interface Client {
  id: string
  name: string
  email?: string
  phone?: string
  discord_id?: string
  discord_username?: string
  discord_discriminator?: string
  discord_avatar?: string
  status: string
  tags?: Record<string, unknown>
  notes?: string
  total_spent: number
  subscription_count: number
  user_id?: string
  created_at: string
  updated_at: string
}

export interface Subscription {
  id: string
  client_id: string
  service_type: ServiceType
  iptv_server_id?: string
  plex_server_id?: string
  status: SubscriptionStatus
  start_date: string
  end_date: string
  auto_renew: boolean
  username?: string
  password?: string
  plex_email?: string
  price: number
  duration_months: number
  notes?: string
  created_at: string
  updated_at: string
  client?: Client
  iptv_server?: IPTVServer
  plex_server?: PlexServer
}

export interface Payment {
  id: string
  client_id: string
  subscription_id?: string
  amount: number
  payment_method: PaymentMethod
  status: PaymentStatus
  payment_date: string
  transaction_id?: string
  reference_note?: string
  created_at: string
  updated_at: string
}

export interface LinkedMember {
  id: string
  discord_id: string
  username: string
  display_name?: string
  avatar?: string
  is_vip: boolean
  is_staff: boolean
}

export interface DiscordTicket {
  id: string
  discord_ticket_id: string
  discord_channel_id?: string
  discord_guild_id?: string
  client_id?: string
  member_id?: string
  subject: string
  description?: string
  category: string
  status: TicketStatus
  priority: TicketPriority
  opened_at: string
  closed_at?: string
  last_activity: string
  assigned_to?: string
  is_sales_opportunity: boolean
  converted_to_sale: boolean
  needs_reply: boolean
  ticket_metadata?: Record<string, unknown>
  messages_count: number
  ai_summary?: string
  summary_generated_at?: string
  creator_discord_id?: string
  creator_username?: string
  creator_avatar?: string
  created_at: string
  updated_at: string
  client?: Client
  member?: LinkedMember
}

// Discord Integration Types
export interface TicketMessage {
  id: string
  discord_message_id: string
  author_discord_id: string
  author_username: string
  author_display_name?: string
  author_avatar?: string
  is_staff: boolean
  is_bot: boolean
  content: string
  attachments?: Array<{
    id: string
    filename: string
    url: string
    proxy_url?: string
    size?: number
    content_type?: string
  }>
  embeds?: Array<Record<string, unknown>>
  reactions?: Array<{
    emoji: string
    count: number
  }>
  message_type: string
  reply_to_message_id?: string
  is_pinned: boolean
  sent_at: string
  edited_at?: string
}

export interface DiscordGuild {
  id: string
  guild_id: string
  guild_name: string
  guild_icon?: string
  is_active: boolean
  ticket_channel_prefix: string
  auto_sync_enabled: boolean
  auto_summarize: boolean
  total_tickets_synced: number
  total_messages_synced: number
  last_sync_at?: string
}

export interface BotStatus {
  is_enabled: boolean
  connection_status: string
  last_connected_at?: string
  has_token: boolean
  has_gemini_key: boolean
}

export interface DiscordStats {
  total_guilds: number
  total_tickets: number
  open_tickets: number
  closed_tickets: number
  total_messages: number
  tickets_with_summary: number
  linked_tickets: number
  unlinked_tickets: number
  total_members: number
  vip_members: number
  total_roles: number
  total_channels: number
  clients_from_vip: number
}

// Discord Guild Sync Types
export interface DiscordRole {
  id: string
  role_id: string
  role_name: string
  color?: number
  position: number
  is_hoisted: boolean
  is_managed: boolean
  is_mentionable: boolean
  member_count: number
  is_vip: boolean
  is_staff: boolean
  auto_create_client: boolean
}

export interface DiscordMember {
  id: string
  discord_id: string
  username: string
  display_name?: string
  avatar?: string
  is_bot: boolean
  role_ids?: string[]
  is_vip: boolean
  is_staff: boolean
  is_in_guild: boolean
  joined_at?: string
  left_at?: string
  client_id?: string
  client_name?: string
}

export interface DiscordChannelInfo {
  id: string
  channel_id: string
  channel_name: string
  channel_type: string
  category_id?: string
  category_name?: string
  position: number
  topic?: string
  is_ticket_channel: boolean
  is_monitored: boolean
}

export interface MemberStats {
  total: number
  in_guild: number
  vip: number
  staff: number
  bots: number
  linked_to_client: number
  unlinked: number
}

export interface SearchResult {
  message_id: string
  discord_message_id: string
  content: string
  author_username: string
  author_avatar?: string
  is_staff: boolean
  sent_at: string
  ticket_id: string
  ticket_subject?: string
  ticket_status?: string
  relevance: number
  highlight: string
}

export interface FollowUp {
  id: string
  client_id: string
  reason: string
  notes?: string
  status: FollowUpStatus
  due_date: string
  completed_at?: string
  ticket_id?: string
  created_at: string
  updated_at: string
  client?: Client
}

export interface DashboardStats {
  total_clients: number
  active_subscriptions: number
  expiring_soon: number
  revenue_this_month: number
  revenue_last_month: number
  pending_follow_ups: number
  open_tickets: number
  iptv_subscribers: number
  plex_subscribers: number
  active_iptv_servers: number
  active_plex_servers: number
}

export interface Alert {
  type: 'info' | 'warning' | 'error'
  category: string
  message: string
  count: number
  action: string
}

// Token management
export function getAccessToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem('access_token')
}

export function getRefreshToken(): string | null {
  if (typeof window === 'undefined') return null
  return localStorage.getItem('refresh_token')
}

export function setTokens(tokens: TokenResponse): void {
  localStorage.setItem('access_token', tokens.access_token)
  localStorage.setItem('refresh_token', tokens.refresh_token)
}

export function clearTokens(): void {
  localStorage.removeItem('access_token')
  localStorage.removeItem('refresh_token')
}

// API request helper
async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_URL}${endpoint}`
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  }

  // Add auth header if token exists
  const token = getAccessToken()
  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`
  }

  const response = await fetch(url, {
    ...options,
    headers,
  })

  // Handle 401 - try to refresh token
  if (response.status === 401 && getRefreshToken()) {
    const refreshed = await refreshTokens()
    if (refreshed) {
      // Retry with new token
      (headers as Record<string, string>)['Authorization'] = `Bearer ${getAccessToken()}`
      const retryResponse = await fetch(url, { ...options, headers })
      if (!retryResponse.ok) {
        const error = await retryResponse.json().catch(() => ({ detail: 'Request failed' }))
        throw new Error(error.detail || 'Request failed')
      }
      return retryResponse.json()
    }
  }

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Request failed' }))
    throw new Error(error.detail || 'Request failed')
  }

  return response.json()
}

// Refresh tokens
async function refreshTokens(): Promise<boolean> {
  const refreshToken = getRefreshToken()
  if (!refreshToken) return false

  try {
    const response = await fetch(`${API_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refreshToken }),
    })

    if (!response.ok) {
      clearTokens()
      return false
    }

    const tokens: TokenResponse = await response.json()
    setTokens(tokens)
    return true
  } catch {
    clearTokens()
    return false
  }
}

// ============================================================================
// AUTH API
// ============================================================================

export async function register(data: {
  email: string
  password: string
  name?: string
}): Promise<User> {
  return request<User>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function login(email: string, password: string): Promise<TokenResponse> {
  const response = await fetch(`${API_URL}/auth/login/json`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: 'Login failed' }))
    throw new Error(error.detail || 'Login failed')
  }

  const tokens: TokenResponse = await response.json()
  setTokens(tokens)
  return tokens
}

export async function logout(): Promise<void> {
  clearTokens()
}

export async function getCurrentUser(): Promise<User> {
  return request<User>('/auth/me')
}

export async function updateProfile(data: {
  name?: string
  email?: string
}): Promise<User> {
  return request<User>('/auth/me', {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function changePassword(data: {
  current_password: string
  new_password: string
}): Promise<{ message: string }> {
  return request<{ message: string }>('/auth/me/password', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

// ============================================================================
// DASHBOARD API
// ============================================================================

export async function getDashboardStats(): Promise<DashboardStats> {
  return request<DashboardStats>('/dashboard/stats')
}

export async function getAlerts(): Promise<{ alerts: Alert[]; total: number }> {
  return request<{ alerts: Alert[]; total: number }>('/dashboard/alerts')
}

export async function getRevenueByService(period: string = 'month'): Promise<{
  period: string
  iptv: number
  plex: number
  other: number
  total: number
}> {
  return request(`/dashboard/revenue-by-service?period=${period}`)
}

export async function getMonthlyTrend(months: number = 6): Promise<{
  months: number
  trend: Array<{
    month: string
    month_name: string
    revenue: number
    new_subscriptions: number
    new_clients: number
  }>
}> {
  return request(`/dashboard/monthly-trend?months=${months}`)
}

export async function getActivityFeed(limit: number = 20): Promise<{
  activities: Array<{
    type: string
    timestamp: string
    message: string
    entity_id: string
  }>
}> {
  return request(`/dashboard/activity-feed?limit=${limit}`)
}

// ============================================================================
// SERVERS API
// ============================================================================

export async function getIPTVServers(activeOnly: boolean = false): Promise<IPTVServer[]> {
  return request<IPTVServer[]>(`/servers/iptv?active_only=${activeOnly}`)
}

export async function getIPTVServer(id: string): Promise<IPTVServer> {
  return request<IPTVServer>(`/servers/iptv/${id}`)
}

export async function createIPTVServer(data: Partial<IPTVServer>): Promise<IPTVServer> {
  return request<IPTVServer>('/servers/iptv', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function updateIPTVServer(id: string, data: Partial<IPTVServer>): Promise<IPTVServer> {
  return request<IPTVServer>(`/servers/iptv/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function deleteIPTVServer(id: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/servers/iptv/${id}`, {
    method: 'DELETE',
  })
}

export async function getPlexServers(activeOnly: boolean = false): Promise<PlexServer[]> {
  return request<PlexServer[]>(`/servers/plex?active_only=${activeOnly}`)
}

export async function getPlexServer(id: string): Promise<PlexServer> {
  return request<PlexServer>(`/servers/plex/${id}`)
}

export async function createPlexServer(data: Partial<PlexServer>): Promise<PlexServer> {
  return request<PlexServer>('/servers/plex', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function updatePlexServer(id: string, data: Partial<PlexServer>): Promise<PlexServer> {
  return request<PlexServer>(`/servers/plex/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function deletePlexServer(id: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/servers/plex/${id}`, {
    method: 'DELETE',
  })
}

// ============================================================================
// CLIENTS API
// ============================================================================

export async function getClients(params?: {
  search?: string
  status?: string
  limit?: number
  offset?: number
}): Promise<Client[]> {
  const searchParams = new URLSearchParams()
  if (params?.search) searchParams.set('search', params.search)
  if (params?.status) searchParams.set('status', params.status)
  if (params?.limit) searchParams.set('limit', params.limit.toString())
  if (params?.offset) searchParams.set('offset', params.offset.toString())
  return request<Client[]>(`/clients?${searchParams.toString()}`)
}

export async function getClient(id: string): Promise<Client> {
  return request<Client>(`/clients/${id}`)
}

export async function createClient(data: Partial<Client>): Promise<Client> {
  return request<Client>('/clients', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function updateClient(id: string, data: Partial<Client>): Promise<Client> {
  return request<Client>(`/clients/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function deleteClient(id: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/clients/${id}`, {
    method: 'DELETE',
  })
}

// ============================================================================
// SUBSCRIPTIONS API
// ============================================================================

export async function getSubscriptions(params?: {
  status?: SubscriptionStatus
  service_type?: ServiceType
  client_id?: string
  expiring_within_days?: number
  limit?: number
  offset?: number
}): Promise<Subscription[]> {
  const searchParams = new URLSearchParams()
  if (params?.status) searchParams.set('status', params.status)
  if (params?.service_type) searchParams.set('service_type', params.service_type)
  if (params?.client_id) searchParams.set('client_id', params.client_id)
  if (params?.expiring_within_days) searchParams.set('expiring_within_days', params.expiring_within_days.toString())
  if (params?.limit) searchParams.set('limit', params.limit.toString())
  if (params?.offset) searchParams.set('offset', params.offset.toString())
  return request<Subscription[]>(`/subscriptions?${searchParams.toString()}`)
}

export async function getExpiringSubscriptions(days: number = 7): Promise<Subscription[]> {
  return request<Subscription[]>(`/subscriptions/expiring?days=${days}`)
}

export async function getSubscription(id: string): Promise<Subscription> {
  return request<Subscription>(`/subscriptions/${id}`)
}

export async function createSubscription(data: Partial<Subscription>): Promise<Subscription> {
  return request<Subscription>('/subscriptions', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function updateSubscription(id: string, data: Partial<Subscription>): Promise<Subscription> {
  return request<Subscription>(`/subscriptions/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function renewSubscription(id: string, months: number, price?: number): Promise<Subscription> {
  const searchParams = new URLSearchParams()
  searchParams.set('months', months.toString())
  if (price) searchParams.set('price', price.toString())
  return request<Subscription>(`/subscriptions/${id}/renew?${searchParams.toString()}`, {
    method: 'POST',
  })
}

export async function cancelSubscription(id: string): Promise<Subscription> {
  return request<Subscription>(`/subscriptions/${id}/cancel`, {
    method: 'POST',
  })
}

export async function deleteSubscription(id: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/subscriptions/${id}`, {
    method: 'DELETE',
  })
}

// ============================================================================
// PAYMENTS API
// ============================================================================

export async function getPayments(params?: {
  status?: PaymentStatus
  method?: PaymentMethod
  client_id?: string
  subscription_id?: string
  from_date?: string
  to_date?: string
  limit?: number
  offset?: number
}): Promise<Payment[]> {
  const searchParams = new URLSearchParams()
  if (params?.status) searchParams.set('status', params.status)
  if (params?.method) searchParams.set('method', params.method)
  if (params?.client_id) searchParams.set('client_id', params.client_id)
  if (params?.subscription_id) searchParams.set('subscription_id', params.subscription_id)
  if (params?.from_date) searchParams.set('from_date', params.from_date)
  if (params?.to_date) searchParams.set('to_date', params.to_date)
  if (params?.limit) searchParams.set('limit', params.limit.toString())
  if (params?.offset) searchParams.set('offset', params.offset.toString())
  return request<Payment[]>(`/payments?${searchParams.toString()}`)
}

export async function getPayment(id: string): Promise<Payment> {
  return request<Payment>(`/payments/${id}`)
}

export async function createPayment(data: Partial<Payment>): Promise<Payment> {
  return request<Payment>('/payments', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function updatePayment(id: string, data: Partial<Payment>): Promise<Payment> {
  return request<Payment>(`/payments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function deletePayment(id: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/payments/${id}`, {
    method: 'DELETE',
  })
}

// ============================================================================
// TICKETS API
// ============================================================================

export async function getTickets(params?: {
  status?: TicketStatus
  priority?: TicketPriority
  category?: string
  client_id?: string
  is_sales_opportunity?: boolean
  converted?: boolean
  needs_reply?: boolean
  search?: string
  limit?: number
  offset?: number
}): Promise<DiscordTicket[]> {
  const searchParams = new URLSearchParams()
  if (params?.status) searchParams.set('status', params.status)
  if (params?.priority) searchParams.set('priority', params.priority)
  if (params?.category) searchParams.set('category', params.category)
  if (params?.client_id) searchParams.set('client_id', params.client_id)
  if (params?.is_sales_opportunity !== undefined) searchParams.set('is_sales_opportunity', params.is_sales_opportunity.toString())
  if (params?.converted !== undefined) searchParams.set('converted', params.converted.toString())
  if (params?.needs_reply !== undefined) searchParams.set('needs_reply', params.needs_reply.toString())
  if (params?.search) searchParams.set('search', params.search)
  if (params?.limit) searchParams.set('limit', params.limit.toString())
  if (params?.offset) searchParams.set('offset', params.offset.toString())
  return request<DiscordTicket[]>(`/tickets?${searchParams.toString()}`)
}

export async function getOpenTickets(): Promise<DiscordTicket[]> {
  return request<DiscordTicket[]>('/tickets/open')
}

export async function getSalesOpportunities(includeConverted: boolean = false): Promise<DiscordTicket[]> {
  return request<DiscordTicket[]>(`/tickets/sales-opportunities?include_converted=${includeConverted}`)
}

export async function getTicket(id: string): Promise<DiscordTicket> {
  return request<DiscordTicket>(`/tickets/${id}`)
}

export async function createTicket(data: Partial<DiscordTicket>): Promise<DiscordTicket> {
  return request<DiscordTicket>('/tickets', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function importTickets(tickets: Partial<DiscordTicket>[]): Promise<{ message: string }> {
  return request<{ message: string }>('/tickets/import', {
    method: 'POST',
    body: JSON.stringify({ tickets }),
  })
}

export async function updateTicket(id: string, data: Partial<DiscordTicket>): Promise<DiscordTicket> {
  return request<DiscordTicket>(`/tickets/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function closeTicket(id: string): Promise<DiscordTicket> {
  return request<DiscordTicket>(`/tickets/${id}/close`, {
    method: 'POST',
  })
}

export async function markAsSalesOpportunity(id: string, converted: boolean = false): Promise<DiscordTicket> {
  return request<DiscordTicket>(`/tickets/${id}/mark-sale?converted=${converted}`, {
    method: 'POST',
  })
}

export async function linkTicketToClient(ticketId: string, clientId: string): Promise<DiscordTicket> {
  return request<DiscordTicket>(`/tickets/${ticketId}/link-client?client_id=${clientId}`, {
    method: 'POST',
  })
}

export async function linkTicketToMember(ticketId: string, memberId: string): Promise<DiscordTicket> {
  return request<DiscordTicket>(`/tickets/${ticketId}/link-member?member_id=${memberId}`, {
    method: 'POST',
  })
}

export async function deleteTicket(id: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/tickets/${id}`, {
    method: 'DELETE',
  })
}

export async function clearAllTickets(): Promise<{ message: string }> {
  return request<{ message: string }>('/tickets/clear-all', {
    method: 'DELETE',
  })
}

export async function moveTicketToChannels(id: string): Promise<DiscordTicket> {
  return request<DiscordTicket>(`/tickets/${id}/move-to-channels`, {
    method: 'POST',
  })
}

export async function createTicketFromChannel(channelId: string, channelName: string, guildId: string): Promise<DiscordTicket> {
  const params = new URLSearchParams({ channel_id: channelId, channel_name: channelName, guild_id: guildId })
  return request<DiscordTicket>(`/tickets/from-channel?${params.toString()}`, {
    method: 'POST',
  })
}

// ============================================================================
// TICKET NOTES API
// ============================================================================

export interface TicketNote {
  id: string
  ticket_id: string
  author_name: string
  content: string
  is_pinned: boolean
  created_at: string
  updated_at: string
}

export async function getTicketNotes(ticketId: string): Promise<TicketNote[]> {
  return request<TicketNote[]>(`/tickets/${ticketId}/notes`)
}

export async function createTicketNote(ticketId: string, content: string, isPinned: boolean = false): Promise<TicketNote> {
  return request<TicketNote>(`/tickets/${ticketId}/notes`, {
    method: 'POST',
    body: JSON.stringify({ content, is_pinned: isPinned }),
  })
}

export async function updateTicketNote(ticketId: string, noteId: string, data: { content?: string; is_pinned?: boolean }): Promise<TicketNote> {
  return request<TicketNote>(`/tickets/${ticketId}/notes/${noteId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function deleteTicketNote(ticketId: string, noteId: string): Promise<void> {
  await request<void>(`/tickets/${ticketId}/notes/${noteId}`, {
    method: 'DELETE',
  })
}

// ============================================================================
// FOLLOW-UPS API
// ============================================================================

export async function getFollowUps(params?: {
  status?: FollowUpStatus
  client_id?: string
  overdue?: boolean
  due_within_days?: number
  limit?: number
  offset?: number
}): Promise<FollowUp[]> {
  const searchParams = new URLSearchParams()
  if (params?.status) searchParams.set('status', params.status)
  if (params?.client_id) searchParams.set('client_id', params.client_id)
  if (params?.overdue) searchParams.set('overdue', params.overdue.toString())
  if (params?.due_within_days) searchParams.set('due_within_days', params.due_within_days.toString())
  if (params?.limit) searchParams.set('limit', params.limit.toString())
  if (params?.offset) searchParams.set('offset', params.offset.toString())
  return request<FollowUp[]>(`/followups?${searchParams.toString()}`)
}

export async function getPendingFollowUps(): Promise<FollowUp[]> {
  return request<FollowUp[]>('/followups/pending')
}

export async function getOverdueFollowUps(): Promise<FollowUp[]> {
  return request<FollowUp[]>('/followups/overdue')
}

export async function getDueTodayFollowUps(): Promise<FollowUp[]> {
  return request<FollowUp[]>('/followups/due-today')
}

export async function getFollowUp(id: string): Promise<FollowUp> {
  return request<FollowUp>(`/followups/${id}`)
}

export async function createFollowUp(data: Partial<FollowUp>): Promise<FollowUp> {
  return request<FollowUp>('/followups', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function updateFollowUp(id: string, data: Partial<FollowUp>): Promise<FollowUp> {
  return request<FollowUp>(`/followups/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function completeFollowUp(id: string, status: FollowUpStatus, notes?: string): Promise<FollowUp> {
  const searchParams = new URLSearchParams()
  searchParams.set('status', status)
  if (notes) searchParams.set('notes', notes)
  return request<FollowUp>(`/followups/${id}/complete?${searchParams.toString()}`, {
    method: 'POST',
  })
}

export async function rescheduleFollowUp(id: string, newDate: string, reason?: string): Promise<FollowUp> {
  const searchParams = new URLSearchParams()
  searchParams.set('new_date', newDate)
  if (reason) searchParams.set('reason', reason)
  return request<FollowUp>(`/followups/${id}/reschedule?${searchParams.toString()}`, {
    method: 'POST',
  })
}

export async function deleteFollowUp(id: string): Promise<{ message: string }> {
  return request<{ message: string }>(`/followups/${id}`, {
    method: 'DELETE',
  })
}

// ============================================================================
// PLEX MANAGEMENT API
// ============================================================================

// Test Plex server connection
export async function testPlexConnection(
  serverUrl: string,
  token: string
): Promise<PlexConnectionTestResult> {
  return request<PlexConnectionTestResult>('/plex/test-connection', {
    method: 'POST',
    body: JSON.stringify({ server_url: serverUrl, token }),
  })
}

// Get Plex server info
export async function getPlexServerInfo(serverId: string): Promise<{
  name: string
  machine_id: string
  version: string
  platform: string
  platform_version: string
  owned: boolean
  online: boolean
  library_count: number
  active_sessions: number
}> {
  return request(`/plex/${serverId}/info`)
}

// Get active sessions
export async function getPlexSessions(serverId: string): Promise<{
  sessions: PlexSession[]
  total: number
  server_id: string
}> {
  return request(`/plex/${serverId}/sessions`)
}

// Get Plex users for a server
export async function getPlexUsers(serverId: string): Promise<{
  users: PlexUser[]
  total: number
}> {
  return request(`/plex/${serverId}/users`)
}

// Import users from Plex server
export async function importPlexUsers(
  serverId: string,
  createClients: boolean = false
): Promise<{
  imported: number
  updated: number
  message: string
}> {
  return request(`/plex/${serverId}/users/import`, {
    method: 'POST',
    body: JSON.stringify({ create_clients: createClients }),
  })
}

// Invite user to Plex server
export async function invitePlexUser(
  serverId: string,
  email: string,
  libraryIds?: string[],
  clientId?: string
): Promise<{
  success: boolean
  message: string
  invitation_id?: string
}> {
  return request(`/plex/${serverId}/users/invite`, {
    method: 'POST',
    body: JSON.stringify({
      email,
      library_ids: libraryIds,
      client_id: clientId,
    }),
  })
}

// Remove user from Plex server
export async function removePlexUser(
  serverId: string,
  plexUserId: string
): Promise<{
  success: boolean
  message: string
}> {
  return request(`/plex/${serverId}/users/${plexUserId}`, {
    method: 'DELETE',
  })
}

// Get Plex invitations
export async function getPlexInvitations(
  serverId: string,
  status?: string
): Promise<{
  invitations: PlexInvitation[]
  total: number
}> {
  const params = status ? `?status=${status}` : ''
  return request(`/plex/${serverId}/invitations${params}`)
}

// Get Plex libraries for a server
export async function getPlexLibraries(serverId: string): Promise<{
  libraries: PlexLibrary[]
  total: number
}> {
  return request(`/plex/${serverId}/libraries`)
}

// Sync libraries from Plex server
export async function syncPlexLibraries(serverId: string): Promise<{
  synced: number
  libraries: Array<Record<string, unknown>>
  message: string
}> {
  return request(`/plex/${serverId}/libraries/sync`, {
    method: 'POST',
  })
}

// Full sync of Plex server
export async function syncPlexServer(
  serverId: string,
  options: {
    sync_users?: boolean
    sync_libraries?: boolean
    create_clients?: boolean
  } = {}
): Promise<{
  users_imported: number
  users_updated: number
  libraries_synced: number
  message: string
}> {
  return request(`/plex/${serverId}/sync`, {
    method: 'POST',
    body: JSON.stringify({
      sync_users: options.sync_users ?? true,
      sync_libraries: options.sync_libraries ?? true,
      create_clients: options.create_clients ?? false,
    }),
  })
}

// Health check for Plex server
export async function checkPlexHealth(serverId: string): Promise<PlexHealthCheck> {
  return request(`/plex/${serverId}/health`)
}

// Get health history for Plex server
export async function getPlexHealthHistory(
  serverId: string,
  limit: number = 24
): Promise<{
  history: Array<{
    id: string
    checked_at: string
    is_online: boolean
    response_time_ms?: number
    plex_version?: string
    active_sessions: number
    error_message?: string
  }>
  total: number
  server_id: string
}> {
  return request(`/plex/${serverId}/health/history?limit=${limit}`)
}

// Get activity overview across all Plex servers
export async function getPlexActivityOverview(): Promise<PlexActivityOverview> {
  return request('/plex/activity/overview')
}

// ============================================================================
// DISCORD INTEGRATION API
// ============================================================================

// Bot Management
export async function getDiscordBotStatus(): Promise<BotStatus> {
  return request('/discord/bot/status')
}

export async function updateDiscordBotSettings(data: {
  bot_token?: string
  gemini_api_key?: string
  is_enabled?: boolean
  global_auto_sync?: boolean
}): Promise<BotStatus> {
  return request('/discord/bot/settings', {
    method: 'PUT',
    body: JSON.stringify(data),
  })
}

export async function startDiscordBot(): Promise<{ status: string; message: string }> {
  return request('/discord/bot/start', { method: 'POST' })
}

export async function stopDiscordBot(): Promise<{ status: string; message: string }> {
  return request('/discord/bot/stop', { method: 'POST' })
}

// Guild Management
export async function getDiscordGuilds(): Promise<DiscordGuild[]> {
  return request('/discord/guilds')
}

export async function getDiscordGuild(guildId: string): Promise<DiscordGuild & {
  total_tickets: number
  open_tickets: number
  closed_tickets: number
  total_messages: number
}> {
  return request(`/discord/guilds/${guildId}`)
}

export async function updateDiscordGuild(guildId: string, data: {
  ticket_channel_prefix?: string
  ticket_category_ids?: string[]
  staff_role_ids?: string[]
  auto_sync_enabled?: boolean
  sync_on_close?: boolean
  gemini_api_key?: string
  auto_summarize?: boolean
}): Promise<{ status: string; message: string }> {
  return request(`/discord/guilds/${guildId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  })
}

// Sync Operations
export async function triggerDiscordSync(data: {
  guild_id?: string
  channel_id?: string
  force_full?: boolean
}): Promise<{ status: string; message: string }> {
  return request('/discord/sync', {
    method: 'POST',
    body: JSON.stringify(data),
  })
}

export async function autoLinkTickets(): Promise<{
  status: string
  linked: number
  total_unlinked: number
  message: string
}> {
  return request('/discord/auto-link', { method: 'POST' })
}

// Statistics
export async function getDiscordStats(): Promise<DiscordStats> {
  return request('/discord/stats')
}

// Roles Management
export async function getGuildRoles(guildId: string): Promise<DiscordRole[]> {
  return request(`/discord/guilds/${guildId}/roles`)
}

export async function updateRoleFlags(guildId: string, roleId: string, data: {
  is_vip?: boolean
  is_staff?: boolean
  auto_create_client?: boolean
}): Promise<{ status: string; message: string }> {
  return request(`/discord/guilds/${guildId}/roles/${roleId}`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  })
}

export async function syncGuildRoles(guildId: string): Promise<{ status: string; message: string }> {
  return request(`/discord/guilds/${guildId}/roles/sync`, { method: 'POST' })
}

// Members Management
export async function getGuildMembers(guildId: string, params?: {
  search?: string
  is_vip?: boolean
  is_staff?: boolean
  has_client?: boolean
  in_guild?: boolean
  is_bot?: boolean
  limit?: number
  offset?: number
}): Promise<DiscordMember[]> {
  const searchParams = new URLSearchParams()
  if (params?.search) searchParams.set('search', params.search)
  if (params?.is_vip !== undefined) searchParams.set('is_vip', params.is_vip.toString())
  if (params?.is_staff !== undefined) searchParams.set('is_staff', params.is_staff.toString())
  if (params?.has_client !== undefined) searchParams.set('has_client', params.has_client.toString())
  if (params?.in_guild !== undefined) searchParams.set('in_guild', params.in_guild.toString())
  if (params?.is_bot !== undefined) searchParams.set('is_bot', params.is_bot.toString())
  if (params?.limit) searchParams.set('limit', params.limit.toString())
  if (params?.offset) searchParams.set('offset', params.offset.toString())
  return request(`/discord/guilds/${guildId}/members?${searchParams.toString()}`)
}

export async function getMemberStats(guildId: string): Promise<MemberStats> {
  return request(`/discord/guilds/${guildId}/members/stats`)
}

export async function syncGuildMembers(guildId: string): Promise<{ status: string; message: string }> {
  return request(`/discord/guilds/${guildId}/members/sync`, { method: 'POST' })
}

export async function linkMemberToClient(guildId: string, memberId: string, clientId: string): Promise<{ status: string; message: string }> {
  return request(`/discord/guilds/${guildId}/members/${memberId}/link-client`, {
    method: 'POST',
    body: JSON.stringify({ client_id: clientId }),
  })
}

export async function createClientForMember(guildId: string, memberId: string): Promise<{
  status: string
  message: string
  client_id: string
}> {
  return request(`/discord/guilds/${guildId}/members/${memberId}/create-client`, {
    method: 'POST',
  })
}

export async function searchDiscordMembers(guildId: string, search: string, limit: number = 10): Promise<DiscordMember[]> {
  return request<DiscordMember[]>(`/discord/guilds/${guildId}/members?search=${encodeURIComponent(search)}&limit=${limit}`)
}

// Channels Management
export async function getGuildChannels(guildId: string, params?: {
  channel_type?: string
  is_ticket?: boolean
}): Promise<DiscordChannelInfo[]> {
  const searchParams = new URLSearchParams()
  if (params?.channel_type) searchParams.set('channel_type', params.channel_type)
  if (params?.is_ticket !== undefined) searchParams.set('is_ticket', params.is_ticket.toString())
  return request(`/discord/guilds/${guildId}/channels?${searchParams.toString()}`)
}

export async function syncGuildChannels(guildId: string): Promise<{ status: string; message: string }> {
  return request(`/discord/guilds/${guildId}/channels/sync`, { method: 'POST' })
}

// Full Sync
export async function triggerFullGuildSync(guildId: string): Promise<{ status: string; message: string }> {
  return request(`/discord/guilds/${guildId}/full-sync`, { method: 'POST' })
}

// Channel Messages
export async function getChannelMessages(guildId: string, channelId: string, limit: number = 50): Promise<{
  messages: Array<{
    id: string
    content: string
    author_id: string
    author_username: string
    author_display_name: string
    author_avatar: string | null
    is_bot: boolean
    created_at: string
    edited_at: string | null
    attachments: Array<{ id: string; filename: string; url: string; size: number }>
    embeds: boolean
  }>
  channel_id: string
  channel_name: string
  total: number
}> {
  return request(`/discord/guilds/${guildId}/channels/${channelId}/messages?limit=${limit}`)
}

export async function sendChannelMessage(guildId: string, channelId: string, content: string): Promise<{
  success: boolean
  message_id?: string
  content?: string
  author_username?: string
  author_avatar?: string
  created_at?: string
  error?: string
}> {
  return request(`/discord/guilds/${guildId}/channels/${channelId}/send`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  })
}

export async function importVipAsClients(guildId: string): Promise<{
  status: string
  message: string
  created: number
  linked: number
  skipped: number
  total_processed: number
}> {
  return request(`/discord/guilds/${guildId}/members/import-vip`, {
    method: 'POST',
  })
}

// ============================================================================
// TICKET MESSAGES API
// ============================================================================

export async function getTicketMessages(
  ticketId: string,
  params?: {
    limit?: number
    offset?: number
    order?: 'asc' | 'desc'
  }
): Promise<TicketMessage[]> {
  const searchParams = new URLSearchParams()
  if (params?.limit) searchParams.set('limit', params.limit.toString())
  if (params?.offset) searchParams.set('offset', params.offset.toString())
  if (params?.order) searchParams.set('order', params.order)
  return request(`/messages/ticket/${ticketId}?${searchParams.toString()}`)
}

export async function getTicketMessageStats(ticketId: string): Promise<{
  total_messages: number
  staff_messages: number
  customer_messages: number
  bot_messages: number
  participants: Array<{
    username: string
    avatar?: string
    is_staff: boolean
  }>
  participant_count: number
}> {
  return request(`/messages/ticket/${ticketId}/stats`)
}

// Send a message to a ticket's Discord channel
export async function sendTicketMessage(
  ticketId: string,
  content: string
): Promise<{
  success: boolean
  message_id?: string
  content?: string
  author_username?: string
  created_at?: string
  error?: string
}> {
  return request(`/messages/ticket/${ticketId}/send`, {
    method: 'POST',
    body: JSON.stringify({ content }),
  })
}

export async function searchMessages(params: {
  q: string
  ticket_id?: string
  client_id?: string
  author_discord_id?: string
  is_staff?: boolean
  date_from?: string
  date_to?: string
  page?: number
  page_size?: number
}): Promise<{
  results: SearchResult[]
  total: number
  query: string
  page: number
  page_size: number
}> {
  const searchParams = new URLSearchParams()
  searchParams.set('q', params.q)
  if (params.ticket_id) searchParams.set('ticket_id', params.ticket_id)
  if (params.client_id) searchParams.set('client_id', params.client_id)
  if (params.author_discord_id) searchParams.set('author_discord_id', params.author_discord_id)
  if (params.is_staff !== undefined) searchParams.set('is_staff', params.is_staff.toString())
  if (params.date_from) searchParams.set('date_from', params.date_from)
  if (params.date_to) searchParams.set('date_to', params.date_to)
  if (params.page) searchParams.set('page', params.page.toString())
  if (params.page_size) searchParams.set('page_size', params.page_size.toString())
  return request(`/messages/search?${searchParams.toString()}`)
}

export async function getSearchSuggestions(query: string): Promise<{
  suggestions: string[]
  query: string
}> {
  return request(`/messages/search/suggestions?q=${encodeURIComponent(query)}`)
}

// ============================================================================
// AI API
// ============================================================================

export async function getAIStatus(): Promise<{
  is_available: boolean
  has_api_key: boolean
  model: string
}> {
  return request('/ai/status')
}

export async function configureAI(apiKey: string): Promise<{
  status: string
  message: string
  is_available: boolean
}> {
  return request(`/ai/configure?api_key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
  })
}

export async function summarizeTicket(ticketId: string, apiKey?: string): Promise<{
  ticket_id: string
  summary?: string
  status: string
  message: string
}> {
  return request('/ai/summarize', {
    method: 'POST',
    body: JSON.stringify({ ticket_id: ticketId, api_key: apiKey }),
  })
}

export async function summarizeTicketsBatch(ticketIds: string[]): Promise<{
  total: number
  success: number
  failed: number
  results: Array<{
    ticket_id: string
    status: string
    has_summary?: boolean
    error?: string
  }>
}> {
  return request('/ai/summarize/batch', {
    method: 'POST',
    body: JSON.stringify(ticketIds),
  })
}

export async function extractIssues(ticketId: string): Promise<{
  ticket_id: string
  issues: string[]
  status: string
}> {
  return request(`/ai/issues/${ticketId}`)
}

export async function analyzeSentiment(ticketId: string): Promise<{
  ticket_id: string
  sentiment: {
    overall: string
    customer_satisfaction?: string
    escalation_risk?: string
    notes?: string
  }
  status: string
}> {
  return request(`/ai/sentiment/${ticketId}`)
}

export async function suggestResponse(ticketId: string, context?: string): Promise<{
  ticket_id: string
  suggestion?: string
  status: string
}> {
  const params = context ? `?context=${encodeURIComponent(context)}` : ''
  return request(`/ai/suggest/${ticketId}${params}`)
}
