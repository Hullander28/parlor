// Thin, crash-proof wrapper around the shared Crucible Works web bridge
// (public/mobile-monetization.js). On the plain web build window.Capacitor is absent,
// so every call is a no-op and the Remove Ads bar is never mounted.

interface CrucibleMonetizationApi {
  isNative?: () => boolean
  isAdsRemoved?: () => boolean
  remountBars?: () => void
  setLifecycleHooks?: (hooks: { pause?: (reason?: string) => void; resume?: (reason?: string) => void }) => void
  maybeShowInterstitial?: (opts?: { reason?: string; level?: number }) => Promise<{ shown: boolean }>
}

declare global {
  interface Window {
    CrucibleMonetization?: CrucibleMonetizationApi
    CrucibleGameLifecycle?: { pause?: (reason?: string) => void; resume?: (reason?: string) => void }
  }
}

const SESSION_KEY = 'parlor-ad-sessions-v1'
/** Completed sessions between interstitial attempts (every 2nd completed shift / rush). */
export const AD_EVERY_N_SESSIONS = 2

function bridge(): CrucibleMonetizationApi | null {
  try {
    return window.CrucibleMonetization ?? null
  } catch {
    return null
  }
}

export function isNativeApp(): boolean {
  try {
    const b = bridge()
    return !!b && typeof b.isNative === 'function' && b.isNative()
  } catch {
    return false
  }
}

/** Re-inject the Remove Ads / Restore Purchases bar when Lobby or Shop (re)mounts. */
export function remountIapBars(): void {
  try {
    const b = bridge()
    if (b && typeof b.remountBars === 'function') b.remountBars()
  } catch {
    /* never break gameplay */
  }
}

export function setMonetizationLifecycleHooks(hooks: {
  pause?: (reason?: string) => void
  resume?: (reason?: string) => void
}): void {
  try {
    window.CrucibleGameLifecycle = hooks
    const b = bridge()
    if (b && typeof b.setLifecycleHooks === 'function') b.setLifecycleHooks(hooks)
  } catch {
    /* ignore */
  }
}

function readSessions(): number {
  try {
    return Number(sessionStorage.getItem(SESSION_KEY) || '0') || 0
  } catch {
    return 0
  }
}

function writeSessions(n: number): void {
  try {
    sessionStorage.setItem(SESSION_KEY, String(n))
  } catch {
    /* ignore */
  }
}

let memorySessions = 0

/**
 * Call once when a shift (payout screen) or Weekend Rush (results screen) has finished.
 * Never call mid-tattoo. Attempts an interstitial every AD_EVERY_N_SESSIONS completed sessions;
 * the bridge itself skips the first unit, enforces the 105 s cooldown, and skips when ads are removed.
 */
export function onSessionCompleted(reason: 'shift_complete' | 'rush_complete'): void {
  try {
    if (!isNativeApp()) return
    const b = bridge()
    if (!b || typeof b.maybeShowInterstitial !== 'function') return
    if (typeof b.isAdsRemoved === 'function' && b.isAdsRemoved()) return
    memorySessions += 1
    const n = Math.max(memorySessions, readSessions() + 1)
    memorySessions = n
    writeSessions(n)
    if (n % AD_EVERY_N_SESSIONS !== 0) return
    const p = b.maybeShowInterstitial({ reason, level: n })
    if (p && typeof p.catch === 'function') p.catch(() => undefined)
  } catch {
    /* never break gameplay */
  }
}
