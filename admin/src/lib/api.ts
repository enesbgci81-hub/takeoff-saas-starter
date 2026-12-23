const BASE = import.meta.env.VITE_API_URL ?? '/api'
const STORAGE_KEY = 'takeoff.admin.session'

export type Role = 'USER' | 'ADMIN'
export type SubscriptionStatus = 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | 'INCOMPLETE'

export type User = {
  id: string
  email: string
  name: string | null
  avatarUrl: string | null
  role: Role
  createdAt: string
}

export type Plan = {
  code: string
  name: string
  priceCents: number
  currency: string
  interval: string
}

export type Subscription = {
  id: string
  status: SubscriptionStatus
  provider: string
  plan: Plan
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
}

export type AdminUser = User & { disabled: boolean; devices: number; subscription: Subscription | null }
export type AdminSubscription = Subscription & { user: { id: string; email: string } }

export type Campaign = {
  id: string
  title: string
  body: string
  audience: string
  targetUserId: string | null
  sentCount: number
  failedCount: number
  createdAt: string
}

export type Stats = {
  users: number
  newUsersThisWeek: number
  activeSubscriptions: number
  mrrCents: number
  devices: number
  signups: { date: string; count: number }[]
}

export type Page<T> = { items: T[]; total: number; page: number; pageSize: number }

type Session = { user: User; accessToken: string; refreshToken: string }

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message)
  }
}

let session: Session | null = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
let refreshing: Promise<boolean> | null = null
const listeners = new Set<() => void>()

function setSession(next: Session | null) {
  session = next
  if (next) localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  else localStorage.removeItem(STORAGE_KEY)
  listeners.forEach((listener) => listener())
}

export const getUser = () => session?.user ?? null

export function onSessionChange(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

async function send(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('content-type', 'application/json')
  if (session) headers.set('authorization', `Bearer ${session.accessToken}`)
  return fetch(`${BASE}${path}`, { ...init, headers })
}

async function refresh() {
  if (!session) return false
  refreshing ??= send('/auth/refresh', {
    method: 'POST',
    body: JSON.stringify({ refreshToken: session.refreshToken }),
  })
    .then(async (response) => {
      if (!response.ok) {
        setSession(null)
        return false
      }
      setSession(await response.json())
      return true
    })
    .finally(() => {
      refreshing = null
    })
  return refreshing
}

export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response = await send(path, init)

  if (response.status === 401 && session && (await refresh())) {
    response = await send(path, init)
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    if (response.status === 401) setSession(null)
    throw new ApiError(response.status, body.error ?? 'error', body.message ?? response.statusText)
  }

  return response.status === 204 ? (undefined as T) : response.json()
}

export async function login(email: string, password: string) {
  const result = await request<Session>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  if (result.user.role !== 'ADMIN') throw new ApiError(403, 'forbidden', 'This account is not an admin')
  setSession(result)
}

export async function logout() {
  const token = session?.refreshToken
  setSession(null)
  if (token) await send('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken: token }) })
}

const query = (params: Record<string, string | number | undefined>) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') search.set(key, String(value))
  }
  const text = search.toString()
  return text ? `?${text}` : ''
}

export const api = {
  stats: () => request<Stats>('/admin/stats'),
  users: (params: { page?: number; search?: string }) => request<Page<AdminUser>>(`/admin/users${query(params)}`),
  updateUser: (id: string, body: Partial<Pick<AdminUser, 'role' | 'disabled'>>) =>
    request<AdminUser>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  subscriptions: (params: { page?: number; search?: string; status?: string }) =>
    request<Page<AdminSubscription>>(`/admin/subscriptions${query(params)}`),
  campaigns: (params: { page?: number }) => request<Page<Campaign>>(`/admin/push${query(params)}`),
  sendPush: (body: { title: string; body: string; audience: string; userId?: string }) =>
    request<Campaign>('/admin/push', { method: 'POST', body: JSON.stringify(body) }),
}
