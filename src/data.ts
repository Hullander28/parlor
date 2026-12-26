import type {
  BodySpotDef,
  BodySpotId,
  ClientDef,
  FlashChapterDef,
  FlashChapterId,
  FlashDef,
  FlashId,
  InkColor,
  InkDef,
  SkinToneDef,
  SkinToneId,
  UpgradeDef,
} from './types'

export const FLASH_CHAPTERS: FlashChapterDef[] = [
  { id: 'traditional', label: 'Traditional', short: 'Trad' },
  { id: 'japanese', label: 'Japanese', short: 'Japan' },
  { id: 'wildlife', label: 'Wildlife', short: 'Wild' },
  { id: 'neotrad', label: 'Neo-Trad & Dark', short: 'Dark' },
  { id: 'botanical', label: 'Botanical & Celestial', short: 'Bloom' },
  { id: 'americana', label: 'Americana & Workshop', short: 'Shop' },
]

function flash(
  id: FlashId,
  name: string,
  chapter: FlashChapterId,
  unlockCost: number,
  basePay: number,
  tier: number,
  idealSpot: BodySpotId,
  colors: InkColor[],
): FlashDef {
  return { id, file: `flash_${id}.jpg`, name, chapter, unlockCost, basePay, tier, idealSpot, colors }
}

export const FLASH: FlashDef[] = [
  flash('panther_rose', 'Panther & Roses', 'traditional', 0, 95, 1, 'arm', ['black', 'crimson', 'emerald']),
  flash('dagger_rose', 'Dagger & Rose', 'traditional', 0, 80, 1, 'arm', ['black', 'crimson', 'gold']),
  flash('eagle_banner', 'Screaming Eagle', 'traditional', 160, 120, 2, 'back', ['black', 'crimson', 'gold']),
  flash('anchor_rope', 'Anchor & Rope', 'traditional', 90, 100, 1, 'arm', ['black', 'gold', 'crimson']),
  flash('swallow_heart', 'Swallow & Heart', 'traditional', 95, 105, 1, 'arm', ['black', 'crimson', 'gold']),
  flash('clipper_ship', 'Clipper Ship', 'traditional', 150, 125, 2, 'back', ['black', 'cobalt', 'gold']),
  flash('lighthouse_storm', 'Lighthouse Storm', 'traditional', 155, 128, 2, 'leg', ['black', 'cobalt', 'gold']),
  flash('horseshoe_dice', 'Horseshoe & Dice', 'traditional', 110, 112, 1, 'arm', ['black', 'crimson', 'gold']),
  flash('rose_compass', 'Rose Compass', 'traditional', 170, 132, 2, 'back', ['black', 'crimson', 'gold']),
  flash('boxing_gloves', 'Boxing Gloves', 'traditional', 120, 115, 1, 'arm', ['black', 'crimson', 'umber']),

  flash('koi_sakura', 'Koi & Sakura', 'japanese', 0, 135, 2, 'leg', ['black', 'crimson', 'pink', 'gold']),
  flash('dragon_clouds', 'Dragon & Clouds', 'japanese', 220, 160, 3, 'back', ['black', 'emerald', 'crimson', 'gold']),
  flash('kitsune_mask', 'Kitsune Mask', 'japanese', 150, 130, 2, 'arm', ['black', 'crimson', 'gold', 'white']),
  flash('oni_mask', 'Oni Mask', 'japanese', 180, 142, 2, 'back', ['black', 'crimson', 'gold']),
  flash('tiger_bamboo', 'Tiger & Bamboo', 'japanese', 190, 148, 2, 'leg', ['black', 'orange', 'emerald', 'gold']),
  flash('crane_sun', 'Crane & Sun', 'japanese', 160, 136, 2, 'back', ['black', 'crimson', 'gold', 'white']),
  flash('samurai_helm', 'Samurai Helm', 'japanese', 175, 140, 2, 'arm', ['black', 'gold', 'crimson']),
  flash('hannya_snake', 'Hannya & Snake', 'japanese', 230, 165, 3, 'back', ['black', 'crimson', 'emerald']),
  flash('daruma_gold', 'Daruma Gold', 'japanese', 145, 128, 2, 'arm', ['black', 'crimson', 'gold']),
  flash('wave_fuji', 'Wave & Fuji', 'japanese', 210, 155, 3, 'back', ['black', 'cobalt', 'white', 'gold']),

  flash('stag_pines', 'Stag & Pines', 'wildlife', 0, 145, 2, 'back', ['black', 'emerald', 'gold', 'umber']),
  flash('wolf_moon', 'Wolf & Moon', 'wildlife', 150, 132, 2, 'arm', ['black', 'gold', 'white']),
  flash('grizzly_mountains', 'Grizzly Mountains', 'wildlife', 200, 152, 3, 'back', ['black', 'umber', 'emerald']),
  flash('owl_lantern', 'Owl & Lantern', 'wildlife', 140, 126, 2, 'arm', ['black', 'gold', 'umber']),
  flash('elk_antlers', 'Elk Antlers', 'wildlife', 165, 138, 2, 'back', ['black', 'umber', 'emerald']),
  flash('hawk_arrows', 'Hawk & Arrows', 'wildlife', 155, 130, 2, 'arm', ['black', 'crimson', 'gold']),
  flash('trout_fly', 'Trout & Fly', 'wildlife', 125, 118, 1, 'leg', ['black', 'teal', 'gold', 'emerald']),
  flash('boar_tusks', 'Boar Tusks', 'wildlife', 170, 140, 2, 'leg', ['black', 'umber', 'crimson']),
  flash('rattlesnake_cactus', 'Rattlesnake Cactus', 'wildlife', 185, 146, 2, 'leg', ['black', 'emerald', 'gold', 'crimson']),
  flash('shark_waves', 'Shark & Waves', 'wildlife', 195, 150, 3, 'leg', ['black', 'cobalt', 'teal']),

  flash('serpent_dagger', 'Serpent & Dagger', 'neotrad', 0, 165, 2, 'arm', ['black', 'crimson', 'emerald', 'gold']),
  flash('reaper_scythe', 'Reaper Scythe', 'neotrad', 210, 158, 3, 'back', ['black', 'purple', 'crimson']),
  flash('raven_skull', 'Raven Skull', 'neotrad', 160, 136, 2, 'arm', ['black', 'purple', 'gold']),
  flash('moth_moon', 'Moth & Moon', 'neotrad', 150, 130, 2, 'arm', ['black', 'gold', 'purple']),
  flash('plague_lantern', 'Plague Lantern', 'neotrad', 190, 148, 2, 'leg', ['black', 'emerald', 'gold', 'umber']),
  flash('crown_skull', 'Crown Skull', 'neotrad', 200, 154, 3, 'back', ['black', 'gold', 'crimson']),
  flash('goblet_viper', 'Goblet Viper', 'neotrad', 175, 142, 2, 'arm', ['black', 'crimson', 'gold', 'emerald']),
  flash('spider_hourglass', 'Spider Hourglass', 'neotrad', 165, 138, 2, 'leg', ['black', 'crimson', 'gold']),
  flash('bat_castle', 'Bat Castle', 'neotrad', 180, 146, 2, 'back', ['black', 'purple', 'crimson']),
  flash('phoenix_flames', 'Phoenix Flames', 'neotrad', 240, 170, 3, 'back', ['black', 'orange', 'crimson', 'gold']),

  flash('sun_moon', 'Sun & Moon', 'botanical', 0, 110, 1, 'back', ['black', 'gold', 'cobalt', 'white']),
  flash('lotus_jewel', 'Lotus Jewel', 'botanical', 120, 116, 1, 'arm', ['black', 'pink', 'gold', 'emerald']),
  flash('sunflower_bee', 'Sunflower Bee', 'botanical', 115, 114, 1, 'arm', ['black', 'gold', 'umber']),
  flash('mushroom_fern', 'Mushroom Fern', 'botanical', 110, 112, 1, 'leg', ['black', 'crimson', 'emerald', 'umber']),
  flash('monarch_peony', 'Monarch Peony', 'botanical', 145, 128, 2, 'arm', ['black', 'orange', 'pink', 'emerald']),
  flash('compass_stars', 'Compass Stars', 'botanical', 150, 130, 2, 'back', ['black', 'gold', 'cobalt']),
  flash('crystal_ball', 'Crystal Ball', 'botanical', 160, 134, 2, 'arm', ['black', 'purple', 'teal', 'gold']),
  flash('lavender_moth', 'Lavender Moth', 'botanical', 135, 122, 1, 'arm', ['black', 'purple', 'emerald']),
  flash('cactus_sunset', 'Cactus Sunset', 'botanical', 125, 118, 1, 'leg', ['black', 'orange', 'emerald', 'gold']),
  flash('cherry_branch', 'Cherry Branch', 'botanical', 0, 108, 1, 'arm', ['black', 'pink', 'emerald', 'umber']),

  flash('v8_piston', 'V8 Piston', 'americana', 130, 120, 1, 'arm', ['black', 'gold', 'crimson']),
  flash('guitar_roses', 'Guitar & Roses', 'americana', 140, 124, 2, 'back', ['black', 'crimson', 'umber', 'gold']),
  flash('pocket_watch', 'Pocket Watch', 'americana', 135, 122, 1, 'arm', ['black', 'gold', 'umber']),
  flash('cowboy_skull', 'Cowboy Skull', 'americana', 170, 140, 2, 'back', ['black', 'umber', 'crimson', 'gold']),
  flash('moto_helmet', 'Moto Helmet', 'americana', 155, 132, 2, 'arm', ['black', 'crimson', 'gold']),
  flash('tattoo_machine', 'Tattoo Machine', 'americana', 125, 118, 1, 'arm', ['black', 'gold', 'crimson']),
  flash('ace_spades', 'Ace of Spades', 'americana', 0, 112, 1, 'arm', ['black', 'orange', 'gold']),
  flash('winged_key', 'Winged Key', 'americana', 145, 128, 2, 'arm', ['black', 'gold', 'white']),
  flash('camp_lantern', 'Camp Lantern', 'americana', 120, 116, 1, 'leg', ['black', 'gold', 'umber', 'orange']),
  flash('muscle_car', 'Muscle Car', 'americana', 185, 148, 2, 'back', ['black', 'crimson', 'gold', 'cobalt']),
]

export const ASSET_FILES = [
  'bg_lobby.jpg',
  'arm_canvas.jpg',
  'back_canvas.jpg',
  'leg_canvas.jpg',
  'client_skater.jpg',
  'client_biker.jpg',
  'client_vip.jpg',
  ...FLASH.map((piece) => piece.file),
] as const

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

export const INKS: InkDef[] = [
  { id: 'black', name: 'Jet Black', hex: '#141418', cost: 0, pro: false },
  { id: 'crimson', name: 'Crimson Red', hex: '#C62828', cost: 0, pro: false },
  { id: 'gold', name: 'Marigold Gold', hex: '#E09F1F', cost: 0, pro: false },
  { id: 'emerald', name: 'Forest Emerald', hex: '#1E6B47', cost: 0, pro: false },
  { id: 'cobalt', name: 'Cobalt Blue', hex: '#1D4ED8', cost: 90, pro: true },
  { id: 'purple', name: 'Royal Purple', hex: '#6D28D9', cost: 110, pro: true },
  { id: 'teal', name: 'Turquoise Teal', hex: '#0D9488', cost: 120, pro: true },
  { id: 'pink', name: 'Sakura Pink', hex: '#DB2777', cost: 130, pro: true },
  { id: 'orange', name: 'Sunset Orange', hex: '#EA580C', cost: 140, pro: true },
  { id: 'umber', name: 'Warm Umber', hex: '#92400E', cost: 150, pro: true },
  { id: 'white', name: 'Pearl White', hex: '#F8FAFC', cost: 180, pro: true },
  { id: 'magenta', name: 'Neon Magenta', hex: '#E11D84', cost: 220, pro: true },
]

export const INK_HEX: Record<InkColor, string> = Object.fromEntries(INKS.map((ink) => [ink.id, ink.hex])) as Record<
  InkColor,
  string
>

export const STARTER_INKS: InkColor[] = INKS.filter((ink) => !ink.pro).map((ink) => ink.id)
export const PRO_INKS: InkDef[] = INKS.filter((ink) => ink.pro)
export const PIGMENT_CASE_COST = Math.round(PRO_INKS.reduce((sum, ink) => sum + ink.cost, 0) * 0.7)

export const SKIN_TONES: SkinToneDef[] = [
  { id: 'fair', label: 'Fair' },
  { id: 'olive', label: 'Warm Olive' },
  { id: 'tan', label: 'Golden Tan' },
  { id: 'deep', label: 'Deep Brown' },
]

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
    defaultRotation: 0,
    clamp: { left: 0.16, right: 0.84, top: 0.38, bottom: 0.62 },
    doodleX: 0.5,
    doodleY: 0.5,
    doodleFrac: 0.42,
    flinchWait: 1800,
    flinchTelegraph: 1.2,
    flinchWindow: 0.6,
    flowPos: 0.07,
    flowScale: 0.12,
    flowRot: 18,
    flowAxis: 0,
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
    defaultRotation: 0,
    clamp: { left: 0.4, right: 0.6, top: 0.32, bottom: 0.52 },
    doodleX: 0.5,
    doodleY: 0.42,
    doodleFrac: 0.4,
    flinchWait: 1600,
    flinchTelegraph: 0.8,
    flinchWindow: 0.55,
    flowPos: 0.06,
    flowScale: 0.1,
    flowRot: 16,
    flowAxis: 90,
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
    defaultRotation: -28,
    clamp: { left: 0.28, right: 0.56, top: 0.22, bottom: 0.48 },
    doodleX: 0.4,
    doodleY: 0.34,
    doodleFrac: 0.46,
    flinchWait: 1500,
    flinchTelegraph: 1.05,
    flinchWindow: 0.42,
    flowPos: 0.06,
    flowScale: 0.1,
    flowRot: 16,
    flowAxis: -28,
  },
]

export const SPOT_ORDER: BodySpotId[] = ['arm', 'back', 'leg']
export const TONE_ORDER: SkinToneId[] = ['fair', 'olive', 'tan', 'deep']

export function bodySpot(id: BodySpotId): BodySpotDef {
  const found = BODY_SPOTS.find((spot) => spot.id === id)
  if (!found) throw new Error(`Unknown body spot ${id}`)
  return found
}

export function spotForIndex(index: number): BodySpotId {
  return SPOT_ORDER[Math.abs(index) % SPOT_ORDER.length]
}

export function toneForIndex(index: number): SkinToneId {
  return TONE_ORDER[Math.abs(index) % TONE_ORDER.length]
}

export function skinTone(id: SkinToneId): SkinToneDef {
  const found = SKIN_TONES.find((tone) => tone.id === id)
  if (!found) throw new Error(`Unknown skin tone ${id}`)
  return found
}

export function inkById(id: InkColor): InkDef {
  const found = INKS.find((ink) => ink.id === id)
  if (!found) throw new Error(`Unknown ink ${id}`)
  return found
}

export const STARTING_UNLOCKS: FlashId[] = [
  'panther_rose',
  'dagger_rose',
  'koi_sakura',
  'stag_pines',
  'serpent_dagger',
  'sun_moon',
  'cherry_branch',
  'ace_spades',
]

export function flashById(id: FlashId): FlashDef {
  const found = FLASH.find((f) => f.id === id)
  if (!found) throw new Error(`Unknown flash ${id}`)
  return found
}

export function chapterFlash(chapter: FlashChapterId): FlashDef[] {
  return FLASH.filter((piece) => piece.chapter === chapter)
}

export function chapterPackCost(chapter: FlashChapterId, unlocked: FlashId[]): number {
  const remaining = chapterFlash(chapter).filter((piece) => !unlocked.includes(piece.id))
  if (!remaining.length) return 0
  return Math.round(remaining.reduce((sum, piece) => sum + piece.unlockCost, 0) * 0.7)
}

export function assetUrl(file: string): string {
  return `${import.meta.env.BASE_URL}assets/${file}`
}
