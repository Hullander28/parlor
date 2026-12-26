import { STARTING_UNLOCKS } from './data'
import type { FlashId, SaveData, UpgradeId } from './types'

const KEY = 'parlor-save-v1'

export function defaultSave(): SaveData {
  return {
    cash: 0,
    stars: 0,
    walkIns: 0,
    unlocked: [...STARTING_UNLOCKS],
    mastery: {},
    upgrades: [],
    highScore: 0,
    muted: false,
    portfolio: [],
  }
}

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return defaultSave()
    const parsed = JSON.parse(raw) as Partial<SaveData>
    const base = defaultSave()
    return {
      ...base,
      ...parsed,
      unlocked: Array.from(new Set([...(parsed.unlocked ?? []), ...STARTING_UNLOCKS])) as FlashId[],
      upgrades: (parsed.upgrades ?? []) as UpgradeId[],
      mastery: parsed.mastery ?? {},
      portfolio: parsed.portfolio ?? [],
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

export function reputationLevel(save: SaveData): number {
  return 1 + Math.floor(save.walkIns / 3) + Math.floor(save.stars / 8)
}
