import { bodySpot, CLIENTS, FLASH, spotForIndex } from './data'
import type { ClientDef, FlashDef, FlashId, SaveData, WalkIn } from './types'

function pick<T>(list: T[], seed: number): T {
  return list[Math.abs(seed) % list.length]
}

export function unlockedFlash(save: SaveData): FlashDef[] {
  return FLASH.filter((f) => save.unlocked.includes(f.id))
}

export function nextWalkIn(save: SaveData, rush = false, spotIndex = save.walkIns): WalkIn {
  const n = save.walkIns + 1
  let client: ClientDef = CLIENTS[0]
  if (rush) {
    client = CLIENTS[n % CLIENTS.length]
  } else if (n >= 6 && n % 4 === 0) {
    client = CLIENTS[2]
  } else if (n >= 2) {
    client = n % 2 === 0 ? CLIENTS[1] : CLIENTS[0]
  }

  const pool = unlockedFlash(save)
  const flash = pick(pool, n * 7 + save.stars + (rush ? 3 : 0))
  const coverUp = !rush && (n === 3 || (n > 3 && n % 4 === 0))
  const spot = bodySpot(spotForIndex(spotIndex))
  const spoken = coverUp
    ? 'Cover-up special—ink right over this old doodle. 1.5× if you bury it clean.'
    : client.quotes[n % client.quotes.length]
  const request = `${spot.label} — ${spoken}`

  return { client, flash, coverUp, request, spot: spot.id }
}

export function flashChoices(save: SaveData, requested: FlashId): FlashDef[] {
  const pool = unlockedFlash(save)
  const requestedDef = pool.find((f) => f.id === requested) ?? pool[0]
  const rest = pool.filter((f) => f.id !== requestedDef.id)
  return [requestedDef, ...rest].slice(0, 3)
}
