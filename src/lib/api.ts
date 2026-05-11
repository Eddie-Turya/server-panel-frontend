import { toast } from 'sonner'

// Base URL for REST calls. Set VITE_API_BASE to point at your backend
// (e.g. `https://api.example.com/api`). Defaults to `/api` — nice when the
// backend serves the SPA itself, or when nginx reverse-proxies /api.
const BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '')

// WebSocket endpoint path. Defaults to `/ws` on the same host as the page.
const WS_PATH = import.meta.env.VITE_WS_PATH || '/ws'

function getToken() {
  return localStorage.getItem('panel_token')
}

export function setToken(t: string) {
  localStorage.setItem('panel_token', t)
}

export function clearToken() {
  localStorage.removeItem('panel_token')
}

export function isAuthenticated() {
  return !!getToken()
}

async function request(method: string, endpoint: string, body?: unknown, silent = false) {
  const token = getToken()
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (token) headers['Authorization'] = `Bearer ${token}`

  const res = await fetch(`${BASE}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })

  if (res.status === 401) {
    clearToken()
    window.location.href = '/login'
    throw new Error('Session expired')
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ message: `HTTP ${res.status}` }))
    const msg = err.message || `HTTP ${res.status}`
    if (!silent) toast.error(msg)
    throw new Error(msg)
  }

  const ct = res.headers.get('Content-Type') || ''
  if (ct.includes('application/json')) return res.json()
  return res.text()
}

export const api = {
  get: (endpoint: string, silent = false) => request('GET', endpoint, undefined, silent),
  post: (endpoint: string, body?: unknown) => request('POST', endpoint, body),
  put: (endpoint: string, body?: unknown) => request('PUT', endpoint, body),
  patch: (endpoint: string, body?: unknown) => request('PATCH', endpoint, body),
  delete: (endpoint: string, body?: unknown) => request('DELETE', endpoint, body),
}

export function getWsUrl(mode: 'terminal' | 'stats') {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
  const host = window.location.host
  return `${proto}//${host}${WS_PATH}?mode=${mode}`
}
