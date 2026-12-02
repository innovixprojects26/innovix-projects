import { normalizeInternshipDomain } from '../shared/internship-domain.js'
import { API_BASE } from './api'

export function safeStudentReturnTo(value) {
  if (typeof value === 'string' && value.startsWith('/programs/enroll') && !value.includes('\\')) {
    try {
      const url = new URL(value, 'http://localhost')
      if (url.origin === 'http://localhost' && url.pathname === '/programs/enroll') return url.pathname + url.search + url.hash
    } catch { /* Fall back to the dashboard. */ }
  }
  if (typeof value === 'string' && value.startsWith('/internships/') && !value.includes('\\')) {
    try {
      const url = new URL(value, 'http://localhost')
      if (url.origin === 'http://localhost' && normalizeInternshipDomain(decodeURIComponent(url.pathname.slice('/internships/'.length)))) return url.pathname + url.search + url.hash
    } catch { /* Fall back to the dashboard. */ }
  }
  return typeof value === 'string' && /^\/student(?:\/(?:internship|recorded-classes|tasks|certificates))?(?:[?#].*)?$/.test(value) ? value : '/student'
}
export async function studentFetch(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, { ...options, credentials: 'include', cache: 'no-store', signal: options.signal || AbortSignal.timeout(15000), headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } })
  const payload = await response.json().catch(() => ({}))
  if (!response.ok || payload.success === false) {
    if (response.status === 401 && !['/student/login', '/student/me'].includes(path)) window.dispatchEvent(new Event('student-session-ended'))
    throw Object.assign(new Error(payload.message || 'The student service is unavailable. Please try again.'), { status: response.status })
  }
  return payload.data
}
