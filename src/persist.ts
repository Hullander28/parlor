import { FLASH, INKS, STARTING_UNLOCKS, STARTER_INKS, UPGRADES } from './data'
import type {
  BodySpotId,
  FlashId,
  InkColor,
  PortfolioEntry,
  SaveData,
  SkinToneId,
  UpgradeId,
} from './types'

const KEY = 'parlor-save-v1'
const FLASH_IDS = new Set(FLASH.map((piece) => piece.id))

export function defaultSave(): SaveData {
  return {
    cash: 0,
    stars: 0,
    walkIns: 0,
    unlocked: [...STARTING_UNLOCKS],
    unlockedInks: [...STARTER_INKS],
    mastery: {},
    upgrades: [],
    highScore: 0,
    muted: false,
    portfolio: [],
  }
}

const SPOT_IDS = new Set<string>(['arm', 'back', 'leg'])
const TONE_IDS = new Set<string>(['fair', 'olive', 'tan', 'deep'])
const INK_IDS = new Set<string>(INKS.map((ink) => ink.id))
const UPGRADE_IDS = new Set<string>(UPGRADES.map((item) => item.id))

function knownFlash(ids: unknown): FlashId[] {
  if (!Array.isArray(ids)) return []
  return ids.filter((id): id is FlashId => typeof id === 'string' && FLASH_IDS.has(id as FlashId))
}

/** Non-negative finite number, otherwise the fallback. Guards against hand-edited or corrupt saves. */
function safeCount(value: unknown, fallback: number): number {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : fallback
}

function migratePortfolio(entries: unknown): PortfolioEntry[] {
  if (!Array.isArray(entries)) return []
  const out: PortfolioEntry[] = []
  for (const raw of entries) {
    if (!raw || typeof raw !== 'object') continue
    const entry = raw as Partial<PortfolioEntry>
    // Drop entries that can't be displayed (unknown flash or missing image).
    if (typeof entry.flashId !== 'string' || !FLASH_IDS.has(entry.flashId)) continue
    if (typeof entry.thumb !== 'string') continue
    const spot: BodySpotId = typeof entry.spot === 'string' && SPOT_IDS.has(entry.spot) ? entry.spot : 'arm'
    const tone: SkinToneId = typeof entry.tone === 'string' && TONE_IDS.has(entry.tone) ? entry.tone : 'fair'
    out.push({
      ...entry,
      flashId: entry.flashId,
      thumb: entry.thumb,
      name:
        (typeof entry.name === 'string' && entry.name) ||
        FLASH.find((piece) => piece.id === entry.flashId)?.name ||
        'Paragon Parlor Piece',
      stars: Math.max(0, Math.min(5, Math.round(safeCount(entry.stars, 0)))),
      pay: safeCount(entry.pay, 0),
      at: safeCount(entry.at, 0),
      spot,
      tone,
    })
  }
  return out
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultSave()
    const data: unknown = JSON.parse(raw)
    if (!data || typeof data !== 'object' || Array.isArray(data)) return defaultSave()
    const parsed = data as Partial<Record<keyof SaveData, unknown>>
    const base = defaultSave()
    const legacyInks = parsed.unlockedInks == null
    const savedInks = Array.isArray(parsed.unlockedInks) ? parsed.unlockedInks : []
    const unlockedInks = Array.from(
      new Set<InkColor>([
        ...STARTER_INKS,
        ...savedInks.filter((id): id is InkColor => typeof id === 'string' && INK_IDS.has(id)),
        ...(legacyInks ? (['teal'] as InkColor[]) : []),
      ]),
    )
    const mastery: Partial<Record<FlashId, number>> = {}
    if (parsed.mastery && typeof parsed.mastery === 'object' && !Array.isArray(parsed.mastery)) {
      for (const [id, value] of Object.entries(parsed.mastery as Record<string, unknown>)) {
        if (FLASH_IDS.has(id as FlashId)) mastery[id as FlashId] = Math.min(5, Math.round(safeCount(value, 0)))
      }
    }
    const upgrades = Array.isArray(parsed.upgrades)
      ? Array.from(
          new Set(parsed.upgrades.filter((id): id is UpgradeId => typeof id === 'string' && UPGRADE_IDS.has(id))),
        )
      : []
    return {
      ...base,
      cash: safeCount(parsed.cash, base.cash),
      stars: safeCount(parsed.stars, base.stars),
      walkIns: Math.floor(safeCount(parsed.walkIns, base.walkIns)),
      highScore: safeCount(parsed.highScore, base.highScore),
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : base.muted,
      unlocked: Array.from(new Set([...knownFlash(parsed.unlocked), ...STARTING_UNLOCKS])),
      unlockedInks,
      upgrades,
      mastery,
      portfolio: migratePortfolio(parsed.portfolio).slice(0, 24),
    }
  } catch {
    return defaultSave()
  }
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false
  const e = err as { name?: string; code?: number }
  return (
    e.name === 'QuotaExceededError' ||
    e.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  )
}

/**
 * Saves progress without ever throwing. Portfolio Polaroids are JPEG data URLs, so a full
 * localStorage quota is handled by dropping the oldest Polaroids one at a time and retrying.
 */
export function writeSave(save: SaveData): void {
  let portfolio = [...(save.portfolio ?? [])]
  for (;;) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...save, portfolio }))
      if (portfolio.length !== (save.portfolio ?? []).length) {
        // Keep the in-memory save in sync with what actually fit.
        save.portfolio = portfolio
      }
      return
    } catch (err) {
      if (!isQuotaError(err) || portfolio.length === 0) {
        if (portfolio.length > 0) {
          // Unknown failure while Polaroids are present: drop them all and try once more.
          portfolio = []
          continue
        }
        return
      }
      let oldestIdx = 0
      for (let i = 1; i < portfolio.length; i++) {
        if ((portfolio[i].at ?? 0) < (portfolio[oldestIdx].at ?? 0)) oldestIdx = i
      }
      portfolio = portfolio.filter((_, i) => i !== oldestIdx)
    }
  }
}

export function hasUpgrade(save: SaveData, id: UpgradeId): boolean {
  return save.upgrades.includes(id)
}

export function hasInk(save: SaveData, id: InkColor): boolean {
  return save.unlockedInks.includes(id)
}

export function reputationLevel(save: SaveData): number {
  return 1 + Math.floor(save.walkIns / 3) + Math.floor(save.stars / 8)
}

export function rememberPolaroid(portfolio: PortfolioEntry[], entry: PortfolioEntry): PortfolioEntry[] {
  const next = [entry, ...portfolio.filter((item) => item.at !== entry.at)]
  next.sort((a, b) => b.stars - a.stars || b.pay - a.pay || b.at - a.at)
  return next.slice(0, 24)
}
