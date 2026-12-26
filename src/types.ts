export type Screen =
  | 'boot'
  | 'title'
  | 'flashbook'
  | 'shop'
  | 'walkin'
  | 'workbench'
  | 'payout'
  | 'rush-result'

export type Mode = 'career' | 'rush'

export type Stage = 'stamp' | 'linework' | 'shader' | 'wipe' | 'reveal'

export type ClientId = 'skater' | 'biker' | 'vip'

export type BodySpotId = 'arm' | 'back' | 'leg'

export type FlashId =
  | 'panther_rose'
  | 'dagger_rose'
  | 'eagle_banner'
  | 'koi_sakura'
  | 'stag_pines'
  | 'serpent_dagger'

export type InkColor = 'black' | 'crimson' | 'teal' | 'gold'

export type UpgradeId = 'rotary' | 'deepCaps' | 'balm' | 'chair' | 'masterInk'

export type SpeedZone = 'slow' | 'sweet' | 'fast' | 'idle'

export interface FlashDef {
  id: FlashId
  file: string
  name: string
  unlockCost: number
  basePay: number
  colors: InkColor[]
  tier: number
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
  mastery: Partial<Record<FlashId, number>>
  upgrades: UpgradeId[]
  highScore: number
  muted: boolean
  portfolio: PortfolioEntry[]
}

export interface PortfolioEntry {
  flashId: FlashId
  stars: number
  pay: number
  thumb: string
  at: number
}

export interface WalkIn {
  client: ClientDef
  flash: FlashDef
  coverUp: boolean
  request: string
  spot: BodySpotId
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
  clamp: { left: number; right: number; top: number; bottom: number }
  doodleX: number
  doodleY: number
  doodleFrac: number
  flinchWait: number
  flinchTelegraph: number
  flinchWindow: number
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
