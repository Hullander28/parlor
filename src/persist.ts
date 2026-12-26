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
    name: entry.name || FLASH.find((piece) => piece.id === entry.flashId)?.name || 'Parlor Piece',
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

export function writeSave(save: SaveData): void {
  localStorage.setItem(KEY, JSON.stringify(save))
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
