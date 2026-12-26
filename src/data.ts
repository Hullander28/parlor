import type { BodySpotDef, BodySpotId, ClientDef, FlashDef, FlashId, InkColor, UpgradeDef } from './types'

export const ASSET_FILES = [
  'bg_lobby.jpg',
  'arm_canvas.jpg',
  'back_canvas.jpg',
  'leg_canvas.jpg',
  'client_skater.jpg',
  'client_biker.jpg',
  'client_vip.jpg',
  'flash_panther_rose.jpg',
  'flash_dagger_rose.jpg',
  'flash_eagle_banner.jpg',
  'flash_koi_sakura.jpg',
  'flash_stag_pines.jpg',
  'flash_serpent_dagger.jpg',
] as const

export const FLASH: FlashDef[] = [
  {
    id: 'panther_rose',
    file: 'flash_panther_rose.jpg',
    name: 'Panther & Roses',
    unlockCost: 0,
    basePay: 95,
    colors: ['black', 'crimson', 'teal'],
    tier: 1,
  },
  {
    id: 'dagger_rose',
    file: 'flash_dagger_rose.jpg',
    name: 'Dagger & Rose',
    unlockCost: 0,
    basePay: 80,
    colors: ['black', 'crimson', 'teal', 'gold'],
    tier: 1,
  },
  {
    id: 'eagle_banner',
    file: 'flash_eagle_banner.jpg',
    name: 'Screaming Eagle',
    unlockCost: 160,
    basePay: 120,
    colors: ['black', 'crimson', 'gold'],
    tier: 2,
  },
  {
    id: 'koi_sakura',
    file: 'flash_koi_sakura.jpg',
    name: 'Koi & Sakura',
    unlockCost: 210,
    basePay: 135,
    colors: ['black', 'crimson', 'teal', 'gold'],
    tier: 2,
  },
  {
    id: 'stag_pines',
    file: 'flash_stag_pines.jpg',
    name: 'Stag & Pines',
    unlockCost: 250,
    basePay: 145,
    colors: ['black', 'teal', 'gold'],
    tier: 3,
  },
  {
    id: 'serpent_dagger',
    file: 'flash_serpent_dagger.jpg',
    name: 'Serpent & Dagger',
    unlockCost: 310,
    basePay: 165,
    colors: ['black', 'crimson', 'teal', 'gold'],
    tier: 3,
  },
]

export const CLIENTS: ClientDef[] = [
  {
    id: 'skater',
    file: 'client_skater.jpg',
    name: 'Roxy Vale',
    title: 'Walk-in Skater',
    payMult: 1,
    flinches: false,
    quotes: [
      'Surprise me—something bold for my forearm!',
      'Make it loud. I want the whole park to see it.',
      'Got a favorite flash? Stamp it and let’s ride.',
    ],
    thanks: [
      'This rips! I’m showing the whole crew.',
      'Clean lines. You just earned a regular.',
      'Five stars if I had a sixth. Killer work.',
    ],
  },
  {
    id: 'biker',
    file: 'client_biker.jpg',
    name: 'Hank Calder',
    title: 'Sunday Biker',
    payMult: 1.18,
    flinches: true,
    quotes: [
      'Something bold for the forearm. Keep it classic.',
      'I sit still… mostly. Watch the tender spots.',
      'Give me a piece that looks like it earned the miles.',
    ],
    thanks: [
      'Solid. Feels like it belongs on the road.',
      'You kept a steady hand. Respect.',
      'That’s shop-worthy. Tip’s on the counter.',
    ],
  },
  {
    id: 'vip',
    file: 'client_vip.jpg',
    name: 'Marisol Quinn',
    title: 'VIP Client',
    payMult: 1.42,
    flinches: true,
    quotes: [
      'I booked the chair. Make it a masterpiece.',
      'Surprise me—something bold, and make it sing.',
      'I only sit for artists who chase a five-star finish.',
    ],
    thanks: [
      'Exquisite. I’ll send the whole gallery your way.',
      'That’s the parlor standard I came for.',
      'Masterpiece. The tip matches the shine.',
    ],
  },
]

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'rotary',
    name: 'Rotary Coil Machine',
    blurb: 'Widens the linework speed sweet spot so crisp passes come easier.',
    cost: 120,
  },
  {
    id: 'deepCaps',
    name: 'Deep Ink Caps',
    blurb: 'Needle ink drains 40% slower between dips.',
    cost: 140,
  },
  {
    id: 'balm',
    name: 'Numbskull Balm',
    blurb: 'Longer flinch telegraph and calmer clients in the chair.',
    cost: 160,
  },
  {
    id: 'chair',
    name: 'Plush Teal Chair',
    blurb: 'Happy clients leave 25% bigger tips.',
    cost: 180,
  },
  {
    id: 'masterInk',
    name: 'Master Ink Set',
    blurb: 'Faster color saturation and a bonus finish shine.',
    cost: 220,
  },
]

export const INK_HEX: Record<InkColor, string> = {
  black: '#1C1B1A',
  crimson: '#E03131',
  teal: '#1CA8A0',
  gold: '#F5B82E',
}

export const BODY_SPOTS: BodySpotDef[] = [
  {
    id: 'arm',
    file: 'arm_canvas.jpg',
    label: 'FOREARM',
    short: 'Arm',
    payMult: 1,
    centerX: 0.5,
    centerY: 0.5,
    sizeFrac: 0.72,
    defaultScale: 1,
    clamp: { left: 0.16, right: 0.84, top: 0.38, bottom: 0.62 },
    doodleX: 0.5,
    doodleY: 0.5,
    doodleFrac: 0.42,
    flinchWait: 1800,
    flinchTelegraph: 1.2,
    flinchWindow: 0.6,
  },
  {
    id: 'back',
    file: 'back_canvas.jpg',
    label: 'UPPER BACK',
    short: 'Back',
    payMult: 1.4,
    centerX: 0.5,
    centerY: 0.4,
    sizeFrac: 0.5,
    defaultScale: 0.92,
    clamp: { left: 0.4, right: 0.6, top: 0.32, bottom: 0.52 },
    doodleX: 0.5,
    doodleY: 0.42,
    doodleFrac: 0.4,
    flinchWait: 1600,
    flinchTelegraph: 0.8,
    flinchWindow: 0.55,
  },
  {
    id: 'leg',
    file: 'leg_canvas.jpg',
    label: 'LOWER LEG',
    short: 'Leg',
    payMult: 1.2,
    centerX: 0.4,
    centerY: 0.34,
    sizeFrac: 0.5,
    defaultScale: 0.82,
    clamp: { left: 0.28, right: 0.56, top: 0.22, bottom: 0.48 },
    doodleX: 0.4,
    doodleY: 0.34,
    doodleFrac: 0.46,
    flinchWait: 1500,
    flinchTelegraph: 1.05,
    flinchWindow: 0.42,
  },
]

export const SPOT_ORDER: BodySpotId[] = ['arm', 'back', 'leg']

export function bodySpot(id: BodySpotId): BodySpotDef {
  const found = BODY_SPOTS.find((spot) => spot.id === id)
  if (!found) throw new Error(`Unknown body spot ${id}`)
  return found
}

export function spotForIndex(index: number): BodySpotId {
  return SPOT_ORDER[Math.abs(index) % SPOT_ORDER.length]
}

export const STARTING_UNLOCKS: FlashId[] = ['panther_rose', 'dagger_rose']

export function flashById(id: FlashId): FlashDef {
  const found = FLASH.find((f) => f.id === id)
  if (!found) throw new Error(`Unknown flash ${id}`)
  return found
}

export function assetUrl(file: string): string {
  return `${import.meta.env.BASE_URL}assets/${file}`
}
