import { FLASH, STARTING_UNLOCKS, STARTER_INKS } from './data'
import type { FlashId, InkColor, PortfolioEntry, SaveData, SkinToneId, UpgradeId } from './types'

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

function knownFlash(ids: string[] | undefined): FlashId[] {
  return (ids ?? []).filter((id): id is FlashId => FLASH_IDS.has(id as FlashId))
}

function migratePortfolio(entries: PortfolioEntry[] | undefined): PortfolioEntry[] {
  return (entries ?? []).map((entry) => ({
    ...entry,
    name: entry.name || FLASH.find((piece) => piece.id === entry.flashId)?.name || 'Paragon Parlor Piece',
    spot: entry.spot ?? 'arm',
    tone: (entry.tone ?? 'fair') as SkinToneId,
  }))
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultSave()
    const parsed = JSON.parse(raw) as Partial<SaveData>
    const base = defaultSave()
    const legacyInks = parsed.unlockedInks == null
    const unlockedInks = Array.from(
      new Set<InkColor>([
        ...STARTER_INKS,
        ...(parsed.unlockedInks ?? []),
        ...(legacyInks ? (['teal'] as InkColor[]) : []),
      ]),
    )
    return {
      ...base,
      ...parsed,
      unlocked: Array.from(new Set([...knownFlash(parsed.unlocked), ...STARTING_UNLOCKS])),
      unlockedInks,
      upgrades: (parsed.upgrades ?? []) as UpgradeId[],
      mastery: parsed.mastery ?? {},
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
