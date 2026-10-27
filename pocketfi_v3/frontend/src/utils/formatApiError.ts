/** Extract a user-visible message from axios/FastAPI or generic errors. */
export const formatApiError = (err: unknown, fallback = 'Something went wrong.'): string => {
  if (!err) return fallback

  const axiosErr = err as {
    message?: string
    response?: { data?: { detail?: unknown } }
  }

  const detail = axiosErr.response?.data?.detail
  if (typeof detail === 'string' && detail.trim()) return detail
  if (Array.isArray(detail)) {
    const parts = detail
      .map((item) => (typeof item === 'object' && item && 'msg' in item ? String((item as { msg: string }).msg) : String(item)))
      .filter(Boolean)
    if (parts.length) return parts.join(' ')
  }
  if (detail && typeof detail === 'object' && 'message' in detail) {
    const msg = (detail as { message?: string }).message
    if (msg) return msg
  }

  if (axiosErr.message && axiosErr.message !== 'Network Error') return axiosErr.message
  return fallback
}
