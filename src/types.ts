export type Screen =
  | 'boot'
  | 'title'
  | 'flashbook'
  | 'shop'
  | 'portfolio'
  | 'walkin'
  | 'workbench'
  | 'payout'
  | 'rush-result'

export type Mode = 'career' | 'rush'

export type Stage = 'stamp' | 'linework' | 'shader' | 'wipe' | 'reveal'

export type ClientId = 'skater' | 'biker' | 'vip'

export type BodySpotId = 'arm' | 'back' | 'leg'

export type SkinToneId = 'fair' | 'olive' | 'tan' | 'deep'

export type FlashChapterId =
  | 'traditional'
  | 'japanese'
  | 'wildlife'
  | 'neotrad'
  | 'botanical'
  | 'americana'

export type FlashId =
  | 'panther_rose'
  | 'dagger_rose'
  | 'eagle_banner'
  | 'anchor_rope'
  | 'swallow_heart'
  | 'clipper_ship'
  | 'lighthouse_storm'
  | 'horseshoe_dice'
  | 'rose_compass'
  | 'boxing_gloves'
  | 'koi_sakura'
  | 'dragon_clouds'
  | 'kitsune_mask'
  | 'oni_mask'
  | 'tiger_bamboo'
  | 'crane_sun'
  | 'samurai_helm'
  | 'hannya_snake'
  | 'daruma_gold'
  | 'wave_fuji'
  | 'stag_pines'
  | 'wolf_moon'
  | 'grizzly_mountains'
  | 'owl_lantern'
  | 'elk_antlers'
  | 'hawk_arrows'
  | 'trout_fly'
  | 'boar_tusks'
  | 'rattlesnake_cactus'
  | 'shark_waves'
  | 'serpent_dagger'
  | 'reaper_scythe'
  | 'raven_skull'
  | 'moth_moon'
  | 'plague_lantern'
  | 'crown_skull'
  | 'goblet_viper'
  | 'spider_hourglass'
  | 'bat_castle'
  | 'phoenix_flames'
  | 'sun_moon'
  | 'lotus_jewel'
  | 'sunflower_bee'
  | 'mushroom_fern'
  | 'monarch_peony'
  | 'compass_stars'
  | 'crystal_ball'
  | 'lavender_moth'
  | 'cactus_sunset'
  | 'cherry_branch'
  | 'v8_piston'
  | 'guitar_roses'
  | 'pocket_watch'
  | 'cowboy_skull'
  | 'moto_helmet'
  | 'tattoo_machine'
  | 'ace_spades'
  | 'winged_key'
  | 'camp_lantern'
  | 'muscle_car'

export type InkColor =
  | 'black'
  | 'crimson'
  | 'gold'
  | 'emerald'
  | 'cobalt'
  | 'purple'
  | 'teal'
  | 'pink'
  | 'orange'
  | 'umber'
  | 'white'
  | 'magenta'

export type UpgradeId = 'rotary' | 'deepCaps' | 'balm' | 'chair' | 'masterInk'

export type SpeedZone = 'slow' | 'sweet' | 'fast' | 'idle'

export interface FlashChapterDef {
  id: FlashChapterId
  label: string
  short: string
}

export interface FlashDef {
  id: FlashId
  file: string
  name: string
  chapter: FlashChapterId
  unlockCost: number
  basePay: number
  colors: InkColor[]
  tier: number
  idealSpot: BodySpotId
}

export interface InkDef {
  id: InkColor
  name: string
  hex: string
  cost: number
  pro: boolean
}

export interface SkinToneDef {
  id: SkinToneId
  label: string
}

export interface ClientDef {
  id: ClientId
  file: string
  name: string
  title: string
  payMult: number
  flinches: boolean
  quotes: string[]
  thanks: string[]
}

export interface UpgradeDef {
  id: UpgradeId
  name: string
  blurb: string
  cost: number
}

export interface SaveData {
  cash: number
  stars: number
  walkIns: number
  unlocked: FlashId[]
  unlockedInks: InkColor[]
  mastery: Partial<Record<FlashId, number>>
  upgrades: UpgradeId[]
  highScore: number
  muted: boolean
  portfolio: PortfolioEntry[]
}

export interface PortfolioEntry {
  flashId: FlashId
  name: string
  stars: number
  pay: number
  thumb: string
  at: number
  spot: BodySpotId
  tone: SkinToneId
}

export interface WalkIn {
  client: ClientDef
  flash: FlashDef
  coverUp: boolean
  request: string
  spot: BodySpotId
  tone: SkinToneId
  requestedInk: InkColor | null
  preview: boolean
}

export interface ScoreBreakdown {
  linework: number
  shading: number
  colorPack: number
  flinchDodges: number
  sweetFlow: number
  stars: number
  basePay: number
  tip: number
  coverBonus: number
  flowBonus: number
  pigmentBonus: number
  pigmentRate: number
  previewBonus: number
  total: number
  quote: string
}

export interface WorkStats {
  lineCoverage: number
  colorCoverage: number
  linePrecision: number
  sweetRatio: number
  flinchTotal: number
  flinchDodged: number
  inkDips: number
  flowBonus: boolean
  usedInks: InkColor[]
}

export interface StencilPlacement {
  offsetX: number
  offsetY: number
  rotationDeg: number
  scale: number
  flipX: boolean
}

export interface BodySpotDef {
  id: BodySpotId
  file: string
  label: string
  short: string
  payMult: number
  centerX: number
  centerY: number
  sizeFrac: number
  defaultScale: number
  defaultRotation: number
  clamp: { left: number; right: number; top: number; bottom: number }
  doodleX: number
  doodleY: number
  doodleFrac: number
  flinchWait: number
  flinchTelegraph: number
  flinchWindow: number
  flowPos: number
  flowScale: number
  flowRot: number
  flowAxis: number
}

export interface ProcessedFlash {
  color: HTMLCanvasElement
  stencil: HTMLCanvasElement
  linework: HTMLCanvasElement
  guides: { x: number; y: number }[][]
  guideArt: HTMLCanvasElement
  colorsUsed: InkColor[]
}

declare global {
  interface Window {
    __PARLOR__?: {
      screen: Screen
      stage: Stage | null
      mode: Mode | null
      cash: number
      stars: number
      highScore: number
      lineCoverage: number
      colorCoverage: number
      ink: number
      wipe: number
      muted: boolean
    }
  }
}
