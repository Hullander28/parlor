import { bodySpot, CLIENTS, FLASH, inkById, PRO_INKS, skinTone, spotForIndex, toneForIndex } from './data'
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

  const unlocked = unlockedFlash(save)
  const locked = FLASH.filter((piece) => !save.unlocked.includes(piece.id))
  const preview = locked.length > 0 && (client.id === 'vip' ? n % 2 === 0 : n % 5 === 0)
  const pool = preview ? locked : unlocked
  const flash = pick(pool.length ? pool : unlocked, n * 7 + save.stars + (rush ? 3 : 0))
  const coverUp = !rush && !preview && (n === 3 || (n > 3 && n % 4 === 0))
  const spot = bodySpot(spotForIndex(spotIndex))
  const tone = toneForIndex(rush ? save.walkIns + spotIndex : save.walkIns)
  const requestedInk = n % 3 === 0 ? PRO_INKS[n % PRO_INKS.length].id : null
  const spotWord = spot.id === 'arm' ? 'forearm' : spot.id === 'back' ? 'upper back' : 'lower leg'
  const spoken = preview
    ? `${client.id === 'vip' ? 'VIP preview' : 'Flash preview'}—bring me ${flash.name}. Premium chair rate if you nail the flash.`
    : coverUp
      ? 'Cover-up special—ink right over this old doodle. 1.5× if you bury it clean.'
      : client.quotes[n % client.quotes.length].replace(/forearm/gi, spotWord)
  const inkLine = requestedInk ? ` Requested: ${inkById(requestedInk).name}.` : ''
  const request = `${spot.label} — ${spoken}${inkLine}`

  return {
    client,
    flash,
    coverUp,
    request,
    spot: spot.id,
    tone,
    requestedInk,
    preview,
  }
}

export function flashChoices(save: SaveData, requested: FlashId): FlashDef[] {
  const pool = unlockedFlash(save)
  const requestedDef = FLASH.find((f) => f.id === requested) ?? pool[0]
  const rest = pool.filter((f) => f.id !== requestedDef.id)
  return [requestedDef, ...rest].slice(0, 3)
}

export function toneLabel(id: WalkIn['tone']): string {
  return skinTone(id).label
}
