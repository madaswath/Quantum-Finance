/** Register PWA service worker and mark standalone (home screen) mode on the document root. */
export function initPwa(): void {
  if (typeof window === 'undefined') return

  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true

  if (standalone) {
    document.documentElement.classList.add('pwa-standalone')
  }

  window.matchMedia('(display-mode: standalone)').addEventListener('change', (event) => {
    document.documentElement.classList.toggle('pwa-standalone', event.matches)
  })

  if (!('serviceWorker' in navigator)) return

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/app/' }).catch(() => {
      // Non-fatal — app still works in browser tab.
    })
  })
}
