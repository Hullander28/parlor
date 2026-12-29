const SW_URL = './sw.js'

/** Cache the parlor shell so GitHub Pages / installed PWAs keep working offline after the first visit. */
export function registerOfflineWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return
  const { protocol, hostname } = window.location
  const local = hostname === 'localhost' || hostname === '127.0.0.1'
  if (protocol !== 'https:' && !(protocol === 'http:' && local)) return
  const register = () => {
    navigator.serviceWorker.register(SW_URL).catch(() => undefined)
  }
  if (document.readyState === 'complete') register()
  else window.addEventListener('load', register)
}
