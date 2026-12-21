import { io } from 'socket.io-client'

const API_BASE = import.meta.env.VITE_API_BASE || ''
const TOKEN_STORAGE_KEY = 'meridian_auth_token'

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token)
    else localStorage.removeItem(TOKEN_STORAGE_KEY)
  } catch {
    // ignore storage errors
  }
}

async function apiFetch(path, options = {}) {
  const token = getStoredToken()
  const headers = {
    ...(options.body && !(options.body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers })
  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    const err = new Error(data.error || `Request gagal (${res.status})`)
    err.status = res.status
    err.code = data.code || null
    err.payload = data
    throw err
  }
  return data
}

// Health & Public
export function fetchHealth() {
  return apiFetch('/api/health')
}

export function fetchPaymentPackages() {
  return apiFetch('/api/payments/packages')
}

// Auth
export function registerAccount({ name, email, password }) {
  return apiFetch('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  })
}

export function loginAccount({ email, password }) {
  return apiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}

export function fetchCurrentUser() {
  return apiFetch('/api/auth/me')
}

// Tokens & Payments (Midtrans)
export function fetchTokenLedger(limit = 20) {
  return apiFetch(`/api/tokens/ledger?limit=${limit}`)
}

export function createPaymentCheckout(package_code) {
  return apiFetch('/api/payments/checkout', {
    method: 'POST',
    body: JSON.stringify({ package_code }),
  })
}

export function syncPaymentOrder(orderId) {
  return apiFetch(`/api/payments/${orderId}/sync`, {
    method: 'POST',
  })
}

export function fetchPaymentHistory() {
  return apiFetch('/api/payments/history')
}

// Analysis Pipeline
export function submitAnalysis({ query, prediction_method, access_mode, force_refresh }) {
  return apiFetch('/api/analyze', {
    method: 'POST',
    body: JSON.stringify({ query, prediction_method, access_mode, force_refresh }),
  })
}

export function fetchJobDetail(jobId) {
  return apiFetch(`/api/jobs/${jobId}`)
}

export function fetchJobHistory(limit = 12) {
  return apiFetch(`/api/jobs?limit=${limit}`)
}

// Admin
export function fetchAdminStats() {
  return apiFetch('/api/admin/stats')
}

export function fetchAdminUsers() {
  return apiFetch('/api/admin/users')
}

export function adminAdjustUserTokens(userId, body) {
  return apiFetch(`/api/admin/users/${userId}/tokens`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function adminUpdateUserRole(userId, role) {
  return apiFetch(`/api/admin/users/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  })
}

export function adminUpdateUserStatus(userId, is_active) {
  return apiFetch(`/api/admin/users/${userId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ is_active }),
  })
}

export function fetchAdminPayments() {
  return apiFetch('/api/admin/payments')
}

export function fetchAdminJobScraped(jobId) {
  return apiFetch(`/api/admin/jobs/${jobId}/scraped`)
}

// SocketIO & Assets
export function createPipelineSocket() {
  return io(API_BASE || window.location.origin, {
    path: '/socket.io',
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 8,
  })
}

export function resolveAssetUrl(path) {
  if (!path) return ''
  if (path.startsWith('http://') || path.startsWith('https://')) return path
  return `${API_BASE}${path}`
}

export function resolvePdfUrl(path) {
  const base = resolveAssetUrl(path)
  if (!base) return ''
  const token = getStoredToken()
  if (!token) return base
  const sep = base.includes('?') ? '&' : '?'
  return `${base}${sep}token=${encodeURIComponent(token)}`
}

// Helper: dynamically load Midtrans Snap.js script once
export function loadMidtransSnapScript(snapJsUrl, clientKey) {
  return new Promise((resolve, reject) => {
    if (window.snap) {
      resolve(window.snap)
      return
    }
    const existing = document.querySelector('script[data-midtrans-snap="true"]')
    if (existing) {
      existing.addEventListener('load', () => resolve(window.snap))
      existing.addEventListener('error', () => reject(new Error('Gagal memuat Midtrans Snap.js')))
      return
    }
    const script = document.createElement('script')
    script.src = snapJsUrl
    script.setAttribute('data-client-key', clientKey)
    script.setAttribute('data-midtrans-snap', 'true')
    script.async = true
    script.onload = () => resolve(window.snap)
    script.onerror = () => reject(new Error('Gagal memuat Midtrans Snap.js'))
    document.head.appendChild(script)
  })
}
