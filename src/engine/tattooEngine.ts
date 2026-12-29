import { parlorAudio } from '../audio'
import { assetUrl, bodySpot, INK_HEX, inkById } from '../data'
import {
  classifyPixel,
  inkAt,
  inkIndex,
  nearestUsable,
  paletteFor,
  snapToPalette,
} from './inkMatch'
import { loadImage, processFlashImage } from '../flashProcess'
import { gradeSkinCanvas } from '../skinTone'
import type {
  BodySpotDef,
  BodySpotId,
  FlashDef,
  InkColor,
  ProcessedFlash,
  SkinToneId,
  SpeedZone,
  Stage,
  StencilPlacement,
  WorkStats,
} from '../types'

export interface EngineUpgrades {
  rotary: boolean
  deepCaps: boolean
  balm: boolean
  masterInk: boolean
}

export interface EngineHud {
  stage: Stage
  ink: number
  speed: number
  zone: SpeedZone
  lineCoverage: number
  colorCoverage: number
  wipe: number
  combo: number
  flinch: 'none' | 'telegraph' | 'window'
  flinchText: string
  needleColor: InkColor
  canWipe: boolean
  shine: number
  rotationDeg: number
  scale: number
  offsetX: number
  offsetY: number
  flipX: boolean
  spot: BodySpotId
  flowBonus: boolean
  /** Inks this piece needs in the shader (all usable by the player). */
  neededInks: InkColor[]
  /** Comma-joined needed inks, handy for UI comparisons and tests. */
  neededKey: string
  /** Ink the zone under a wrong-color stroke wants, while the cue is showing. */
  wrongInk: InkColor | null
}

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  max: number
  color: string
  size: number
}

interface Sample {
  x: number
  y: number
  hit: boolean
}

interface ColorSample extends Sample {
  /** Effective target ink index for this zone (always an unlocked ink). */
  ink: number
  /** Client-requested ink accepted here as an alternate, or -1. */
  alt: number
}

interface EngineOptions {
  canvas: HTMLCanvasElement
  flash: FlashDef
  spot: BodySpotId
  skinTone: SkinToneId
  unlockedInks: InkColor[]
  requestedInk?: InkColor | null
  coverUp: boolean
  flinches: boolean
  rush: boolean
  upgrades: EngineUpgrades
  onHud: (hud: EngineHud) => void
  onComplete: (stats: WorkStats, snapshot: string) => void
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function dist(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx
  const dy = ay - by
  return Math.hypot(dx, dy)
}

/** Pick the host zone for a requested ink: prefer related colors, deterministic tie-break. */
function nearestDistance(requested: number, zone: number): number {
  const pref = HOST_PREFERENCE[inkAt(requested)] ?? []
  const idx = pref.indexOf(inkAt(zone))
  if (idx >= 0) return idx
  return 50 + (zone === 0 ? 20 : 0) + Math.abs(zone - requested) * 0.01
}

const HOST_PREFERENCE: Partial<Record<InkColor, InkColor[]>> = {
  crimson: ['crimson', 'pink', 'orange', 'magenta', 'umber'],
  pink: ['pink', 'magenta', 'crimson'],
  magenta: ['magenta', 'pink', 'crimson', 'purple'],
  orange: ['orange', 'gold', 'crimson', 'umber'],
  gold: ['gold', 'orange', 'umber'],
  umber: ['umber', 'orange', 'gold'],
  emerald: ['emerald', 'teal'],
  teal: ['teal', 'cobalt', 'emerald'],
  cobalt: ['cobalt', 'teal', 'purple'],
  purple: ['purple', 'cobalt', 'magenta'],
  white: ['white', 'gold'],
}

export class TattooEngine {

  private canvas: HTMLCanvasElement
  private ctx: CanvasRenderingContext2D
  private opts: EngineOptions
  private skin: HTMLCanvasElement | null = null
  private spot: BodySpotDef
  private flash: ProcessedFlash | null = null
  private raf = 0
  private running = false
  private dpr = 1
  private cssW = 0
  private cssH = 0

  private stage: Stage = 'stamp'
  private ink = 1
  private needleColor: InkColor = 'black'
  private drawing = false
  private lastX = 0
  private lastY = 0
  private lastT = 0
  private speed = 0
  private zone: SpeedZone = 'idle'
  private pointerX = 0
  private pointerY = 0
  private pointerOn = false

  private lineMask: HTMLCanvasElement | null = null
  private colorMask: HTMLCanvasElement | null = null
  private smudge: HTMLCanvasElement | null = null
  private lineSamples: Sample[] = []
  private colorSamples: ColorSample[] = []
  /** Per-pixel natural ink zone (palette index) of the placed color art, 255 = not a color pixel. */
  private zoneNatural: Uint8Array | null = null
  /** Per-pixel effective target ink after snapping to usable inks. */
  private zoneTarget: Uint8Array | null = null
  /** Per-pixel alternate accepted ink (client request), 255 = none. */
  private zoneAlt: Uint8Array | null = null
  private zoneW = 0
  private zoneH = 0
  private zoneMasks = new Map<number, HTMLCanvasElement>()
  private strokeCanvas: HTMLCanvasElement | null = null
  private palette: number[] = [0]
  private neededInks: InkColor[] = []
  private wrongInk: InkColor | null = null
  private wrongUntil = 0
  private wrongCueAt = 0
  private stray = 0
  private hits = 0
  private sweetMs = 0
  private moveMs = 0
  private combo = 0
  private inkDips = 0

  private base = { cx: 0, cy: 0, s: 0 }
  private doodle = { x: 0, y: 0, s: 0 }
  private place: StencilPlacement = { offsetX: 0, offsetY: 0, rotationDeg: 0, scale: 1, flipX: false }
  private flowLocked = false
  private usedInks = new Set<InkColor>()
  private pointers = new Map<number, { x: number; y: number }>()
  private drag: { x: number; y: number; ox: number; oy: number } | null = null
  private gesture: {
    dist: number
    angle: number
    scale: number
    rotation: number
    midX: number
    midY: number
    offsetX: number
    offsetY: number
  } | null = null
  private stampPop = 0
  private shine = 0
  private wipeProgress = 0

  private flinchState: 'none' | 'telegraph' | 'window' = 'none'
  private flinchTimer = 0
  private flinchTotal = 0
  private flinchDodged = 0
  private flinchArmed = false
  private flinchResolved = false
  private precisionDock = 0
  private jitter = 0

  private particles: Particle[] = []
  private completed = false
  private disposed = false
  private hudTick = 0
  private lastHud: EngineHud | null = null
  private blitCanvas: HTMLCanvasElement | null = null
  private guidePhase = 0
  private lastTs = 0
  private paused = false
  private flinchTimeout = 0
  private lineHits = 0
  private colorHits = 0
  private lineCtx: CanvasRenderingContext2D | null = null
  private colorCtx: CanvasRenderingContext2D | null = null
  private smudgeCtx: CanvasRenderingContext2D | null = null
  private placedLine: HTMLCanvasElement | null = null
  private placedColor: HTMLCanvasElement | null = null
  private placedStencil: HTMLCanvasElement | null = null
  private placedGuide: HTMLCanvasElement | null = null
  private hintCanvas: HTMLCanvasElement | null = null
  private hintsDirty = true
  private linePlate: HTMLCanvasElement | null = null
  private colorPlate: HTMLCanvasElement | null = null
  private linePlateDirty = true
  private colorPlateDirty = true
  private bgPlate: HTMLCanvasElement | null = null
  private bgPlateDirty = true
  private lastDrawnStage: Stage | null = null
  private canvasRect: DOMRect | null = null
  private readonly sampleCell = 28
  private binCols = 0
  private binRows = 0
  private lineBins: number[][] = []
  private colorBins: number[][] = []

  constructor(opts: EngineOptions) {
    this.opts = opts
    this.spot = bodySpot(opts.spot)
    this.place.scale = this.spot.defaultScale
    this.place.rotationDeg = this.spot.defaultRotation
    this.canvas = opts.canvas
    const ctx = opts.canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unsupported')
    this.ctx = ctx
  }

  async start(): Promise<void> {
    const startedSpot = this.spot.id
    const [skin, flashImg] = await Promise.all([
      loadImage(assetUrl(this.spot.file)),
      loadImage(assetUrl(this.opts.flash.file)),
    ])
    if (this.disposed) return
    if (this.spot.id === startedSpot) {
      this.skin = gradeSkinCanvas(skin, this.opts.skinTone, `${this.spot.file}:${this.opts.skinTone}`)
    }
    this.flash = processFlashImage(flashImg, this.opts.flash.file)
    this.resize()
    this.bind()
    this.running = true
    this.lastTs = 0
    this.loop(performance.now())
    this.emitHud()
  }

  dispose(): void {
    this.disposed = true
    this.running = false
    this.paused = false
    cancelAnimationFrame(this.raf)
    if (this.flinchTimeout) window.clearTimeout(this.flinchTimeout)
    this.flinchTimeout = 0
    this.unbind()
    parlorAudio.stopBuzz()
  }

  resize(): void {
    const parent = this.canvas.parentElement
    const cssW = Math.max(280, parent?.clientWidth ?? 360)
    const cssH = Math.round(cssW * 0.75)
    // Cap at 1.25 so mid-range phones keep the workbench near 60fps without a soft canvas.
    const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
    // Mobile browsers fire resize when the address bar shows/hides without changing the canvas
    // box. Rebuilding masks in that case used to wipe the player's progress, so skip no-op resizes.
    if (
      cssW === this.cssW &&
      cssH === this.cssH &&
      dpr === this.dpr &&
      this.canvas.width === Math.round(cssW * dpr)
    ) {
      return
    }
    const prevW = this.cssW
    const prevH = this.cssH
    const keepProgress = this.stage !== 'stamp' && prevW > 0 && prevH > 0 && !!this.lineMask && !!this.colorMask
    const prevLine = keepProgress ? this.lineMask : null
    const prevColor = keepProgress ? this.colorMask : null
    const prevSmudge = keepProgress ? this.smudge : null
    this.cssW = cssW
    this.cssH = cssH
    this.dpr = dpr
    this.canvas.style.width = `${cssW}px`
    this.canvas.style.height = `${cssH}px`
    this.canvas.width = Math.round(cssW * dpr)
    this.canvas.height = Math.round(cssH * dpr)
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    this.canvasRect = null
    this.hintsDirty = true
    this.linePlateDirty = true
    this.colorPlateDirty = true
    this.bgPlateDirty = true
    const prev = this.base.s
    this.layoutTattoo()
    if (prev > 0) {
      const k = this.base.s / prev
      this.place.offsetX *= k
      this.place.offsetY *= k
    }
    this.clampPlacement()
    this.rebuildMasks()
    if (keepProgress && prevLine && prevColor) {
      // Carry the drawn ink over by rescaling the old masks onto the new canvas size.
      this.rescaleMask(prevLine, this.lineMask)
      this.rescaleMask(prevColor, this.colorMask)
      if (prevSmudge) this.rescaleMask(prevSmudge, this.smudge)
      this.markSamplesFromMask(this.lineMask, this.lineSamples)
      this.markSamplesFromMask(this.colorMask, this.colorSamples)
      this.recountHits()
      this.emitHud()
    }
  }

  private rescaleMask(from: HTMLCanvasElement, to: HTMLCanvasElement | null): void {
    if (!to) return
    const ctx = to.getContext('2d')
    if (!ctx) return
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(from, 0, 0, from.width, from.height, 0, 0, to.width, to.height)
    ctx.restore()
  }

  /** Re-derive sample hits from a restored mask so coverage survives a resize or rotation. */
  private markSamplesFromMask(mask: HTMLCanvasElement | null, samples: Sample[]): void {
    if (!mask) return
    const ctx = mask.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const w = mask.width
    const h = mask.height
    const data = ctx.getImageData(0, 0, w, h).data
    for (const s of samples) {
      const x = Math.max(0, Math.min(w - 1, Math.round(s.x)))
      const y = Math.max(0, Math.min(h - 1, Math.round(s.y)))
      if (data[(y * w + x) * 4 + 3] > 40) s.hit = true
    }
  }

  private recountHits(): void {
    this.lineHits = 0
    this.colorHits = 0
    for (const s of this.lineSamples) if (s.hit) this.lineHits++
    for (const s of this.colorSamples) if (s.hit) this.colorHits++
    this.hintsDirty = true
  }

  setRotation(deg: number): void {
    if (this.stage !== 'stamp') return
    this.place.rotationDeg = this.normalizeDeg(deg)
    this.emitHud()
  }

  nudgeRotation(delta: number): void {
    this.setRotation(this.place.rotationDeg + delta)
  }

  setScale(scale: number): void {
    if (this.stage !== 'stamp') return
    this.place.scale = Math.max(0.7, Math.min(1.35, scale))
    this.clampPlacement()
    this.emitHud()
  }

  resetPlacement(): void {
    if (this.stage !== 'stamp') return
    this.place = {
      offsetX: 0,
      offsetY: 0,
      rotationDeg: this.spot.defaultRotation,
      scale: this.spot.defaultScale,
      flipX: false,
    }
    this.emitHud()
  }

  toggleFlip(): void {
    if (this.stage !== 'stamp') return
    this.place.flipX = !this.place.flipX
    this.emitHud()
  }

  async setBodySpot(id: BodySpotId): Promise<void> {
    if (this.stage !== 'stamp' || this.spot.id === id) return
    const next = bodySpot(id)
    const skin = await loadImage(assetUrl(next.file))
    if (this.disposed || this.stage !== 'stamp') return
    this.spot = next
    this.skin = gradeSkinCanvas(skin, this.opts.skinTone, `${next.file}:${this.opts.skinTone}`)
    this.place.offsetX = 0
    this.place.offsetY = 0
    this.place.rotationDeg = next.defaultRotation
    this.place.scale = next.defaultScale
    this.layoutTattoo()
    this.clampPlacement()
    this.rebuildMasks()
    this.emitHud()
  }

  stamp(): void {
    if (this.stage !== 'stamp') return
    this.clampPlacement()
    this.flowLocked = this.inFlowZone()
    this.rebuildMasks()
    this.stage = this.opts.rush ? 'shader' : 'linework'
    this.stampPop = 1
    this.needleColor = 'black'
    this.drag = null
    this.gesture = null
    parlorAudio.stamp()
    const frame = this.frame()
    this.burst(frame.cx, frame.cy, '#7A3CB0', 18)
    if (this.opts.flinches) this.armFlinch()
    this.emitHud()
  }

  setUnlockedInks(ids: InkColor[]): void {
    this.opts.unlockedInks = ids
    // Newly bought inks take back the zones that were standing in for them.
    this.assignZoneInks()
    this.emitHud()
  }

  dip(color: InkColor = 'black'): void {
    if (!this.opts.unlockedInks.includes(color)) return
    this.needleColor = color
    this.hintsDirty = true
    if (color === 'black' || this.stage === 'linework') this.ink = 1
    else this.ink = Math.min(1, this.ink + 0.85)
    this.inkDips++
    parlorAudio.dip()
    this.burst(this.pointerX || this.cssW * 0.5, this.cssH - 8, INK_HEX[color], 14)
    this.emitHud()
  }

  setMachine(kind: 'liner' | 'shader'): void {
    if (this.stage === 'stamp' || this.stage === 'wipe' || this.stage === 'reveal') return
    if (kind === 'shader' && this.lineCoverage() >= (this.opts.rush ? 0.55 : 0.72)) {
      this.stage = 'shader'
      this.needleColor = this.pickShaderInk()
    } else if (kind === 'liner' && !this.opts.rush) {
      this.stage = 'linework'
      this.needleColor = 'black'
    }
    this.emitHud()
  }

  requestWipe(): void {
    if (!this.canWipe()) return
    this.stage = 'wipe'
    parlorAudio.wipe()
    this.emitHud()
  }

  snapshot(): string {
    return this.canvas.toDataURL('image/jpeg', 0.88)
  }

  stats(): WorkStats {
    const precision = this.hits + this.stray === 0 ? 0 : this.hits / (this.hits + this.stray)
    const sweetRatio = this.moveMs === 0 ? 0 : this.sweetMs / this.moveMs
    return {
      lineCoverage: this.lineCoverage(),
      colorCoverage: this.colorCoverage(),
      linePrecision: Math.max(0, precision - this.precisionDock),
      sweetRatio,
      flinchTotal: this.flinchTotal,
      flinchDodged: this.flinchDodged,
      inkDips: this.inkDips,
      flowBonus: this.flowLocked,
      usedInks: [...this.usedInks],
    }
  }

  private canWipe(): boolean {
    const lineNeed = this.opts.rush ? 0.7 : 0.85
    const colorNeed = this.opts.rush ? 0.7 : 0.85
    return this.lineCoverage() >= lineNeed && this.colorCoverage() >= colorNeed
  }

  private lineCoverage(): number {
    if (this.opts.rush) return this.colorCoverage()
    if (!this.lineSamples.length) return 0
    return this.lineHits / this.lineSamples.length
  }

  private colorCoverage(): number {
    if (!this.colorSamples.length) return 0
    return this.colorHits / this.colorSamples.length
  }

  private layoutTattoo(): void {
    const size = Math.min(this.cssW, this.cssH) * this.spot.sizeFrac
    const cx = this.cssW * this.spot.centerX
    const cy = this.cssH * this.spot.centerY
    const doodleSize = Math.min(this.cssW, this.cssH) * this.spot.doodleFrac
    this.doodle = {
      x: this.cssW * this.spot.doodleX - doodleSize / 2,
      y: this.cssH * this.spot.doodleY - doodleSize / 2,
      s: doodleSize,
    }
    this.base = { cx, cy, s: size }
  }

  private frame(pop = 1): { cx: number; cy: number; size: number; rot: number } {
    return {
      cx: this.base.cx + this.place.offsetX,
      cy: this.base.cy + this.place.offsetY,
      size: this.base.s * this.place.scale * pop,
      rot: (this.place.rotationDeg * Math.PI) / 180,
    }
  }

  private normalizeDeg(deg: number): number {
    let next = deg
    while (next > 180) next -= 360
    while (next < -180) next += 360
    return next
  }

  private clampPlacement(): void {
    const left = this.cssW * this.spot.clamp.left
    const right = this.cssW * this.spot.clamp.right
    const top = this.cssH * this.spot.clamp.top
    const bottom = this.cssH * this.spot.clamp.bottom
    const cx = Math.max(left, Math.min(right, this.base.cx + this.place.offsetX))
    const cy = Math.max(top, Math.min(bottom, this.base.cy + this.place.offsetY))
    this.place.offsetX = cx - this.base.cx
    this.place.offsetY = cy - this.base.cy
    this.place.scale = Math.max(0.7, Math.min(1.35, this.place.scale))
    this.place.rotationDeg = this.normalizeDeg(this.place.rotationDeg)
  }

  private drawPlaced(ctx: CanvasRenderingContext2D, art: CanvasImageSource, pop = 1): void {
    const f = this.frame(pop)
    ctx.translate(f.cx, f.cy)
    ctx.rotate(f.rot)
    if (this.place.flipX) ctx.scale(-1, 1)
    ctx.drawImage(art, -f.size / 2, -f.size / 2, f.size, f.size)
  }

  private rebuildMasks(): void {
    const w = Math.max(1, Math.round(this.cssW))
    const h = Math.max(1, Math.round(this.cssH))
    this.lineMask = makeCanvas(w, h)
    this.colorMask = makeCanvas(w, h)
    this.smudge = makeCanvas(w, h)
    this.lineCtx = this.lineMask.getContext('2d')
    this.colorCtx = this.colorMask.getContext('2d')
    this.smudgeCtx = this.smudge.getContext('2d')
    this.lineSamples = []
    this.colorSamples = []
    this.lineHits = 0
    this.colorHits = 0
    this.hintsDirty = true
    this.linePlateDirty = true
    this.colorPlateDirty = true
    this.bgPlateDirty = true
    if (!this.flash) return
    const placedLine = makeCanvas(w, h)
    const placedColor = makeCanvas(w, h)
    const placedStencil = makeCanvas(w, h)
    const placedGuide = makeCanvas(w, h)
    const lctx = placedLine.getContext('2d', { willReadFrequently: true })!
    const cctx = placedColor.getContext('2d', { willReadFrequently: true })!
    const sctx = placedStencil.getContext('2d')!
    const gctx = placedGuide.getContext('2d')!
    lctx.save()
    this.drawPlaced(lctx, this.flash.linework)
    lctx.restore()
    cctx.save()
    this.drawPlaced(cctx, this.flash.color)
    cctx.restore()
    sctx.save()
    this.drawPlaced(sctx, this.flash.stencil)
    sctx.restore()
    gctx.save()
    this.drawPlaced(gctx, this.flash.guideArt)
    gctx.restore()
    this.placedLine = placedLine
    this.placedColor = placedColor
    this.placedStencil = placedStencil
    this.placedGuide = placedGuide
    const lineData = lctx.getImageData(0, 0, w, h).data
    const colorData = cctx.getImageData(0, 0, w, h).data
    this.palette = paletteFor(this.opts.flash.colors)
    const natural = new Uint8Array(w * h).fill(255)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        if (colorData[i + 3] > 50) {
          natural[y * w + x] = snapToPalette(classifyPixel(colorData[i], colorData[i + 1], colorData[i + 2]), this.palette)
        }
      }
    }
    this.zoneNatural = natural
    this.zoneW = w
    this.zoneH = h
    this.assignZoneInks()
    const target = this.zoneTarget!
    const alt = this.zoneAlt!
    for (let y = 0; y < h; y += 4) {
      for (let x = 0; x < w; x += 4) {
        const i = (y * w + x) * 4
        if (lineData[i + 3] > 70) this.lineSamples.push({ x, y, hit: false })
        if (colorData[i + 3] > 50) {
          const z = y * w + x
          this.colorSamples.push({ x, y, hit: false, ink: target[z], alt: alt[z] === 255 ? -1 : alt[z] })
        }
      }
    }
    this.rebuildSampleBins()
  }

  private rebuildSampleBins(): void {
    this.binCols = Math.max(1, Math.ceil(this.cssW / this.sampleCell))
    this.binRows = Math.max(1, Math.ceil(this.cssH / this.sampleCell))
    const n = this.binCols * this.binRows
    this.lineBins = Array.from({ length: n }, () => [])
    this.colorBins = Array.from({ length: n }, () => [])
    for (let i = 0; i < this.lineSamples.length; i++) {
      const s = this.lineSamples[i]
      this.lineBins[this.binIndex(s.x, s.y)].push(i)
    }
    for (let i = 0; i < this.colorSamples.length; i++) {
      const s = this.colorSamples[i]
      this.colorBins[this.binIndex(s.x, s.y)].push(i)
    }
  }

  private binIndex(x: number, y: number): number {
    const cx = Math.max(0, Math.min(this.binCols - 1, Math.floor(x / this.sampleCell)))
    const cy = Math.max(0, Math.min(this.binRows - 1, Math.floor(y / this.sampleCell)))
    return cy * this.binCols + cx
  }

  private visitNear(
    bins: number[][],
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    r: number,
    visit: (index: number) => void,
  ): void {
    if (!bins.length) return
    const minCX = Math.max(0, Math.floor((Math.min(x0, x1) - r) / this.sampleCell))
    const maxCX = Math.min(this.binCols - 1, Math.floor((Math.max(x0, x1) + r) / this.sampleCell))
    const minCY = Math.max(0, Math.floor((Math.min(y0, y1) - r) / this.sampleCell))
    const maxCY = Math.min(this.binRows - 1, Math.floor((Math.max(y0, y1) + r) / this.sampleCell))
    for (let cy = minCY; cy <= maxCY; cy++) {
      for (let cx = minCX; cx <= maxCX; cx++) {
        const bucket = bins[cy * this.binCols + cx]
        for (let i = 0; i < bucket.length; i++) visit(bucket[i])
      }
    }
  }

  /** Map natural zones onto inks the player can use right now, honoring an unlocked client request. */
  private assignZoneInks(): void {
    const natural = this.zoneNatural
    if (!natural) return
    const usable = new Set<number>([0])
    for (const id of this.opts.unlockedInks) usable.add(inkIndex(id))
    const usableList = [...usable]
    const remap = new Map<number, number>()
    const target = new Uint8Array(natural.length).fill(255)
    const present = new Set<number>()
    for (let i = 0; i < natural.length; i++) {
      const n = natural[i]
      if (n === 255) continue
      let t = remap.get(n)
      if (t === undefined) {
        t = nearestUsable(n, usableList)
        remap.set(n, t)
      }
      target[i] = t
      present.add(t)
    }
    const alt = new Uint8Array(natural.length).fill(255)
    const req = this.opts.requestedInk
    if (req && req !== 'black' && usable.has(inkIndex(req)) && !present.has(inkIndex(req)) && present.size) {
      // Requested ink isn't naturally on this piece: accept it on the zone closest to it in color.
      const ri = inkIndex(req)
      let host = -1
      let bestD = Infinity
      for (const t of present) {
        const d = nearestDistance(ri, t)
        if (d < bestD) {
          bestD = d
          host = t
        }
      }
      if (host >= 0) {
        for (let i = 0; i < target.length; i++) if (target[i] === host) alt[i] = ri
        present.add(ri)
      }
    }
    this.zoneTarget = target
    this.zoneAlt = alt
    this.zoneMasks.clear()
    this.hintsDirty = true
    const order = [...present].sort((a, b) => a - b)
    this.neededInks = order.map((i) => inkAt(i))
    for (const s of this.colorSamples) {
      const x = Math.max(0, Math.min(this.zoneW - 1, Math.round(s.x)))
      const y = Math.max(0, Math.min(this.zoneH - 1, Math.round(s.y)))
      const z = y * this.zoneW + x
      if (target[z] !== 255) {
        s.ink = target[z]
        s.alt = alt[z] === 255 ? -1 : alt[z]
      }
    }
  }

  private zoneMaskFor(ink: number): HTMLCanvasElement | null {
    const target = this.zoneTarget
    const alt = this.zoneAlt
    if (!target || !alt) return null
    const cached = this.zoneMasks.get(ink)
    if (cached) return cached
    const c = makeCanvas(this.zoneW, this.zoneH)
    const ctx = c.getContext('2d')!
    const img = ctx.createImageData(this.zoneW, this.zoneH)
    const d = img.data
    for (let i = 0; i < target.length; i++) {
      if (target[i] === ink || alt[i] === ink) {
        const o = i * 4
        d[o] = 255
        d[o + 1] = 255
        d[o + 2] = 255
        d[o + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    this.zoneMasks.set(ink, c)
    return c
  }

  private bind(): void {
    this.canvas.addEventListener('pointerdown', this.onDown)
    this.canvas.addEventListener('pointermove', this.onMove)
    window.addEventListener('pointerup', this.onUp)
    window.addEventListener('pointercancel', this.onUp)
    window.addEventListener('resize', this.onResize)
    document.addEventListener('visibilitychange', this.onVisibility)
    window.addEventListener('pagehide', this.onBackground)
    window.addEventListener('pageshow', this.onForeground)
  }

  private unbind(): void {
    this.canvas.removeEventListener('pointerdown', this.onDown)
    this.canvas.removeEventListener('pointermove', this.onMove)
    window.removeEventListener('pointerup', this.onUp)
    window.removeEventListener('pointercancel', this.onUp)
    window.removeEventListener('resize', this.onResize)
    document.removeEventListener('visibilitychange', this.onVisibility)
    window.removeEventListener('pagehide', this.onBackground)
    window.removeEventListener('pageshow', this.onForeground)
  }

  private onVisibility = (): void => {
    if (document.hidden) this.pauseLoop()
    else this.resumeLoop()
  }

  private onBackground = (): void => {
    this.pauseLoop()
  }

  private onForeground = (): void => {
    if (!document.hidden) this.resumeLoop()
  }

  private pauseLoop(): void {
    this.paused = true
    cancelAnimationFrame(this.raf)
    this.raf = 0
    parlorAudio.stopBuzz()
  }

  private resumeLoop(): void {
    if (!this.running || this.disposed || !this.paused) return
    this.paused = false
    this.lastTs = 0
    this.loop(performance.now())
  }

  private beginPlacementGesture(): void {
    const pts = [...this.pointers.values()]
    if (pts.length >= 2) {
      const a = pts[0]
      const b = pts[1]
      this.drag = null
      this.gesture = {
        dist: Math.max(8, dist(a.x, a.y, b.x, b.y)),
        angle: Math.atan2(b.y - a.y, b.x - a.x),
        scale: this.place.scale,
        rotation: this.place.rotationDeg,
        midX: (a.x + b.x) / 2,
        midY: (a.y + b.y) / 2,
        offsetX: this.place.offsetX,
        offsetY: this.place.offsetY,
      }
      return
    }
    this.gesture = null
    const only = pts[0]
    if (!only) {
      this.drag = null
      return
    }
    this.drag = { x: only.x, y: only.y, ox: this.place.offsetX, oy: this.place.offsetY }
  }

  private applyPlacementGesture(): void {
    const pts = [...this.pointers.values()]
    if (pts.length >= 2 && this.gesture) {
      const a = pts[0]
      const b = pts[1]
      const span = Math.max(8, dist(a.x, a.y, b.x, b.y))
      const angle = Math.atan2(b.y - a.y, b.x - a.x)
      let delta = ((angle - this.gesture.angle) * 180) / Math.PI
      delta = this.normalizeDeg(delta)
      this.place.scale = this.gesture.scale * (span / this.gesture.dist)
      this.place.rotationDeg = this.gesture.rotation + delta
      this.place.offsetX = this.gesture.offsetX + ((a.x + b.x) / 2 - this.gesture.midX)
      this.place.offsetY = this.gesture.offsetY + ((a.y + b.y) / 2 - this.gesture.midY)
      this.clampPlacement()
      return
    }
    if (pts.length === 1 && this.drag) {
      const only = pts[0]
      this.place.offsetX = this.drag.ox + (only.x - this.drag.x)
      this.place.offsetY = this.drag.oy + (only.y - this.drag.y)
      this.clampPlacement()
    }
  }

  private onResize = (): void => {
    this.canvasRect = null
    this.resize()
  }

  private localPoint(e: PointerEvent): { x: number; y: number } {
    const rect = this.canvasRect ?? this.canvas.getBoundingClientRect()
    this.canvasRect = rect
    return {
      x: ((e.clientX - rect.left) / rect.width) * this.cssW,
      y: ((e.clientY - rect.top) / rect.height) * this.cssH,
    }
  }

  private onDown = (e: PointerEvent): void => {
    e.preventDefault()
    this.canvas.setPointerCapture(e.pointerId)
    const p = this.localPoint(e)
    this.pointers.set(e.pointerId, p)
    this.pointerOn = true
    this.pointerX = p.x
    this.pointerY = p.y
    if (this.stage === 'stamp') {
      this.beginPlacementGesture()
      this.emitHud()
      return
    }
    this.drawing = true
    this.lastX = p.x
    this.lastY = p.y
    this.lastT = performance.now()
    if (this.stage === 'wipe') this.wipeAt(p.x, p.y)
    else if (this.stage === 'linework' || this.stage === 'shader') this.paint(p.x, p.y, p.x, p.y)
  }

  private onMove = (e: PointerEvent): void => {
    const p = this.localPoint(e)
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, p)
    this.pointerX = p.x
    this.pointerY = p.y
    this.pointerOn = true
    if (this.stage === 'stamp') {
      if (!this.pointers.has(e.pointerId)) return
      e.preventDefault()
      this.applyPlacementGesture()
      this.emitHud()
      return
    }
    if (!this.drawing) return
    e.preventDefault()
    // Touchscreens can deliver several samples per pointermove; using them keeps fast curves smooth.
    let samples: PointerEvent[] = [e]
    if (typeof e.getCoalescedEvents === 'function') {
      const coalesced = e.getCoalescedEvents()
      if (coalesced.length > 0) samples = coalesced
    }
    for (const sample of samples) {
      const q = sample === e ? p : this.localPoint(sample)
      this.strokeTo(q.x, q.y, sample.timeStamp || performance.now())
    }
    this.pointerX = this.lastX
    this.pointerY = this.lastY
  }

  private strokeTo(x: number, y: number, timeStamp: number): void {
    // Fall back to the frame clock if the event timestamp is missing or out of order.
    const now = timeStamp > this.lastT ? timeStamp : performance.now()
    const dt = Math.max(8, now - this.lastT)
    const d = dist(x, y, this.lastX, this.lastY)
    if (d < 0.01 && this.stage !== 'wipe') return
    this.speed = (d / dt) * 1000
    this.updateZone()
    if (this.stage === 'wipe') this.wipeAt(x, y)
    else if (this.stage === 'linework' || this.stage === 'shader') {
      this.paint(this.lastX, this.lastY, x, y)
      this.moveMs += dt
      if (this.zone === 'sweet') this.sweetMs += dt
      parlorAudio.startBuzz(this.speed)
    }
    this.lastX = x
    this.lastY = y
    this.lastT = now
  }

  private onUp = (e: PointerEvent): void => {
    this.pointers.delete(e.pointerId)
    if (this.stage === 'stamp') {
      this.beginPlacementGesture()
      if (this.pointers.size === 0) this.pointerOn = false
      this.emitHud()
      return
    }
    if (this.drawing && this.flinchState === 'window') {
      this.markFlinchDodge()
    }
    this.drawing = false
    this.zone = 'idle'
    this.speed = 0
    parlorAudio.stopBuzz()
    if (this.flinchState === 'window') this.flinchState = 'none'
    this.maybeAdvance()
    this.emitHud()
  }

  private updateZone(): void {
    const wide = this.opts.upgrades.rotary ? 70 : 0
    const slowMax = 48 - wide * 0.15
    const fastMin = 680 + wide
    if (this.speed < slowMax) this.zone = 'slow'
    else if (this.speed > fastMin) this.zone = 'fast'
    else this.zone = 'sweet'
  }

  private paint(x0: number, y0: number, x1: number, y1: number): void {
    if (this.ink <= 0.02) return
    if (this.flinchState === 'window' && this.drawing) {
      this.jitter = 3.5
      this.precisionDock = Math.min(0.18, this.precisionDock + 0.01)
    }
    const jx = this.jitter ? (Math.random() - 0.5) * this.jitter : 0
    const jy = this.jitter ? (Math.random() - 0.5) * this.jitter : 0
    const liner = this.stage === 'linework'
    const radius = liner ? 18 : this.opts.upgrades.masterInk ? 26 : 22
    const mask = liner ? this.lineMask : this.colorMask
    if (!mask) return
    if (liner) this.linePlateDirty = true
    else this.colorPlateDirty = true
    const needle = inkIndex(this.needleColor)
    // Shader ink only lands on zones whose target ink matches the loaded cap.
    const zoneMask = liner ? null : this.zoneMaskFor(needle)
    const strokeTarget = zoneMask ? this.strokeLayer() : mask
    const mctx = zoneMask ? strokeTarget.getContext('2d')! : liner ? this.lineCtx! : this.colorCtx!
    if (zoneMask) mctx.clearRect(0, 0, strokeTarget.width, strokeTarget.height)
    mctx.strokeStyle = '#fff'
    mctx.fillStyle = '#fff'
    mctx.lineCap = 'round'
    mctx.lineJoin = 'round'
    mctx.lineWidth = radius * 2
    mctx.beginPath()
    mctx.moveTo(x0 + jx, y0 + jy)
    mctx.lineTo(x1 + jx, y1 + jy)
    mctx.stroke()
    if (zoneMask) {
      mctx.save()
      mctx.globalCompositeOperation = 'destination-in'
      mctx.drawImage(zoneMask, 0, 0)
      mctx.restore()
      const maskCtx = this.colorCtx ?? mask.getContext('2d')!
      maskCtx.drawImage(strokeTarget, 0, 0)
    }

    const drain = (liner ? 0.011 : 0.008) * (this.opts.upgrades.deepCaps ? 0.6 : 1)
    const travel = dist(x0, y0, x1, y1)
    this.ink = Math.max(0, this.ink - drain * Math.max(0.2, travel / 26))

    let marked = 0
    let wrongNear = false
    let wrongWanted: InkColor | null = null
    if (liner) {
      this.visitNear(this.lineBins, x0, y0, x1, y1, radius + 2, (idx) => {
        const s = this.lineSamples[idx]
        if (s.hit) return
        if (this.nearStroke(s.x, s.y, x0, y0, x1, y1, radius + 2)) {
          s.hit = true
          this.lineHits++
          marked++
        }
      })
    } else {
      this.visitNear(this.colorBins, x0, y0, x1, y1, radius + 2, (idx) => {
        const s = this.colorSamples[idx]
        if (!this.nearStroke(s.x, s.y, x0, y0, x1, y1, radius + 2)) return
        const matches = s.ink === needle || s.alt === needle
        if (!matches) {
          if (!s.hit) {
            wrongNear = true
            if (!wrongWanted) wrongWanted = inkAt(s.ink)
          }
          return
        }
        if (s.hit) return
        s.hit = true
        this.colorHits++
        this.hintsDirty = true
        marked++
      })
      if (wrongNear && marked === 0 && wrongWanted) this.noteWrongInk(wrongWanted)
    }
    if (marked > 0) {
      this.hits += marked
      this.usedInks.add(this.needleColor)
      if (this.zone === 'sweet') this.combo++
    } else if (travel > 4) {
      this.stray += 1
    }

    if (!liner && !(wrongNear && marked === 0)) this.addSmudge(x1, y1, radius)
    if (this.opts.rush) {
      this.linePlateDirty = true
      if (zoneMask) {
        const layer = this.strokeLayer()
        const l2 = layer.getContext('2d')!
        l2.clearRect(0, 0, layer.width, layer.height)
        l2.strokeStyle = '#fff'
        l2.lineCap = 'round'
        l2.lineWidth = radius * 2
        l2.beginPath()
        l2.moveTo(x0, y0)
        l2.lineTo(x1, y1)
        l2.stroke()
        l2.save()
        l2.globalCompositeOperation = 'destination-in'
        l2.drawImage(zoneMask, 0, 0)
        l2.restore()
        const lctx2 = this.lineCtx ?? this.lineMask!.getContext('2d')!
        lctx2.drawImage(layer, 0, 0)
      } else {
        const lctx = this.lineCtx ?? this.lineMask!.getContext('2d')!
        lctx.strokeStyle = '#fff'
        lctx.lineCap = 'round'
        lctx.lineWidth = radius * 2
        lctx.beginPath()
        lctx.moveTo(x0, y0)
        lctx.lineTo(x1, y1)
        lctx.stroke()
      }
      this.visitNear(this.lineBins, x0, y0, x1, y1, radius + 2, (idx) => {
        const s = this.lineSamples[idx]
        if (!s.hit && this.nearStroke(s.x, s.y, x0, y0, x1, y1, radius + 2)) {
          s.hit = true
          this.lineHits++
        }
      })
    }
  }

  private strokeLayer(): HTMLCanvasElement {
    const w = Math.max(1, Math.round(this.cssW))
    const h = Math.max(1, Math.round(this.cssH))
    if (!this.strokeCanvas || this.strokeCanvas.width !== w || this.strokeCanvas.height !== h) {
      this.strokeCanvas = makeCanvas(w, h)
    }
    return this.strokeCanvas
  }

  private noteWrongInk(wanted: InkColor): void {
    const now = performance.now()
    this.wrongInk = wanted
    this.wrongUntil = now + 1400
    if (now - this.wrongCueAt > 900) {
      this.wrongCueAt = now
      this.burst(this.pointerX, this.pointerY, '#E03131', 5)
    }
  }

  private nearStroke(
    px: number,
    py: number,
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    r: number,
  ): boolean {
    const vx = x1 - x0
    const vy = y1 - y0
    const len2 = vx * vx + vy * vy
    let t = 0
    if (len2 > 0) t = Math.max(0, Math.min(1, ((px - x0) * vx + (py - y0) * vy) / len2))
    return dist(px, py, x0 + vx * t, y0 + vy * t) <= r
  }

  private addSmudge(x: number, y: number, r: number): void {
    if (!this.smudge) return
    const ctx = this.smudgeCtx ?? this.smudge.getContext('2d')!
    ctx.fillStyle = INK_HEX[this.needleColor]
    ctx.globalAlpha = 0.07
    ctx.beginPath()
    ctx.ellipse(x + 3, y + 2, r * 0.55, r * 0.32, 0.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
  }

  private wipeAt(x: number, y: number): void {
    if (!this.smudge) return
    const ctx = this.smudgeCtx ?? this.smudge.getContext('2d')!
    ctx.save()
    ctx.globalCompositeOperation = 'destination-out'
    ctx.beginPath()
    ctx.arc(x, y, 34, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
    this.wipeProgress = Math.min(1, this.wipeProgress + 0.035)
    if (this.wipeProgress > 0.2 && Math.random() < 0.2) parlorAudio.wipe()
    if (this.wipeProgress >= 0.92) this.finishReveal()
  }

  private finishReveal(): void {
    if (this.completed) return
    this.stage = 'reveal'
    this.shine = 0.01
    if (this.smudge) {
      const ctx = this.smudgeCtx ?? this.smudge.getContext('2d')!
      ctx.clearRect(0, 0, this.smudge.width, this.smudge.height)
    }
    parlorAudio.combo()
  }

  private maybeAdvance(): void {
    if (this.stage === 'linework' && this.lineCoverage() >= 0.85) {
      this.stage = 'shader'
      this.needleColor = this.pickShaderInk()
      parlorAudio.combo()
    }
    if ((this.stage === 'shader' || this.opts.rush) && this.canWipe()) {
      this.emitHud()
    }
  }

  private armFlinch(): void {
    if (this.flinchArmed || !this.opts.flinches) return
    this.flinchArmed = true
    const wait = this.opts.upgrades.balm ? this.spot.flinchWait + 1000 : this.spot.flinchWait
    this.flinchTimeout = window.setTimeout(() => {
      this.flinchTimeout = 0
      if (!this.running || this.paused || this.stage === 'wipe' || this.stage === 'reveal') return
      this.flinchState = 'telegraph'
      this.flinchResolved = false
      this.flinchTimer = this.opts.upgrades.balm ? this.spot.flinchTelegraph + 0.6 : this.spot.flinchTelegraph
      this.flinchTotal++
      parlorAudio.flinch()
    }, wait)
  }

  private burst(x: number, y: number, color: string, n: number): void {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const sp = 40 + Math.random() * 90
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 20,
        life: 0.45 + Math.random() * 0.25,
        max: 0.7,
        color,
        size: 2 + Math.random() * 3,
      })
    }
  }

  private loop = (ts = 0): void => {
    if (!this.running || this.paused) return
    const dt = this.lastTs ? Math.min(0.05, Math.max(0.008, (ts - this.lastTs) / 1000)) : 1 / 60
    this.lastTs = ts
    this.update(dt)
    this.draw()
    this.hudTick++
    if (this.hudTick % 4 === 0) this.emitHud()
    this.raf = requestAnimationFrame(this.loop)
  }

  private update(dt: number): void {
    if (this.stampPop > 0) this.stampPop = Math.max(0, this.stampPop - dt * 2.4)
    this.guidePhase = (this.guidePhase + dt * 18) % 20
    this.jitter *= 0.86
    if (this.flinchState === 'telegraph') {
      this.flinchTimer -= dt
      if (this.flinchTimer <= 0) {
        this.flinchState = 'window'
        this.flinchTimer = this.spot.flinchWindow
      }
    } else if (this.flinchState === 'window') {
      this.flinchTimer -= dt
      if (this.drawing) {
        this.jitter = 4
        this.precisionDock = Math.min(0.2, this.precisionDock + dt * 0.12)
      }
      if (this.flinchTimer <= 0) {
        if (!this.drawing) this.markFlinchDodge()
        this.flinchState = 'none'
      }
    }
    if (this.shine > 0 && this.shine < 1) {
      this.shine = Math.min(1, this.shine + dt * 0.85)
      if (this.shine >= 1 && !this.completed) {
        this.completed = true
        this.shine = 0
        this.pointerOn = false
        this.draw()
        this.opts.onComplete(this.stats(), this.snapshot())
      }
    }
    let alive = 0
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i]
      p.life -= dt
      if (p.life <= 0) continue
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.vy += 80 * dt
      this.particles[alive++] = p
    }
    this.particles.length = alive
  }

  private ensurePlate(current: HTMLCanvasElement | null): HTMLCanvasElement {
    const w = Math.max(1, Math.round(this.cssW))
    const h = Math.max(1, Math.round(this.cssH))
    if (!current || current.width !== w || current.height !== h) return makeCanvas(w, h)
    return current
  }

  private rebuildBgPlate(): void {
    this.bgPlate = this.ensurePlate(this.bgPlate)
    const ctx = this.bgPlate.getContext('2d')!
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.bgPlate.width, this.bgPlate.height)
    const prev = this.ctx
    this.ctx = ctx
    if (this.skin) this.drawCover(this.skin)
    if (this.opts.coverUp && this.stage !== 'reveal' && this.stage !== 'stamp') this.drawDoodle()
    this.ctx = prev
    if (
      this.flash &&
      this.placedStencil &&
      this.stampPop <= 0 &&
      (this.stage === 'linework' || this.stage === 'shader' || this.stage === 'wipe')
    ) {
      ctx.save()
      ctx.globalAlpha = this.stage === 'linework' ? 0.62 : 0.28
      ctx.drawImage(this.placedStencil, 0, 0, this.cssW, this.cssH)
      ctx.restore()
    }
    this.bgPlateDirty = false
  }

  private draw(): void {
    const ctx = this.ctx
    ctx.clearRect(0, 0, this.cssW, this.cssH)
    if (this.stage !== this.lastDrawnStage) {
      this.bgPlateDirty = true
      this.lastDrawnStage = this.stage
    }
    const usePlate = this.stage !== 'stamp' && this.stampPop <= 0
    if (usePlate) {
      if (this.bgPlateDirty || !this.bgPlate) this.rebuildBgPlate()
      if (this.bgPlate) ctx.drawImage(this.bgPlate, 0, 0, this.cssW, this.cssH)
    } else {
      if (this.skin) this.drawCover(this.skin)
      if (this.opts.coverUp && this.stage !== 'reveal' && this.stage !== 'stamp') this.drawDoodle()
    }
    if (this.flash && this.stage === 'stamp') this.drawPlacement()
    else if (this.flash) this.drawTattoo(usePlate)
    if (this.opts.coverUp && this.stage === 'stamp') this.drawDoodle()
    if (this.smudge && this.stage !== 'reveal' && this.stage !== 'stamp') {
      ctx.drawImage(this.smudge, 0, 0, this.cssW, this.cssH)
    }
    if (this.stage === 'linework') this.drawGuides()
    if (this.stage === 'shader') this.drawColorHints()
    if (this.stage === 'stamp') {
      this.drawFlowGuide()
      this.drawPlacementFrame()
    }
    if (this.shine > 0) this.drawShine()
    this.drawParticles()
    if (this.pointerOn && (this.stage === 'linework' || this.stage === 'shader' || this.stage === 'wipe')) {
      this.drawNeedle()
    }
    if (this.flinchState !== 'none') this.drawFlinchRing()
  }

  private drawCover(img: HTMLCanvasElement): void {
    const ir = img.width / img.height
    const cr = this.cssW / this.cssH
    let dw = this.cssW
    let dh = this.cssH
    let dx = 0
    let dy = 0
    if (ir > cr) {
      dw = this.cssH * ir
      dx = (this.cssW - dw) / 2
    } else {
      dh = this.cssW / ir
      dy = (this.cssH - dh) / 2
    }
    this.ctx.drawImage(img, dx, dy, dw, dh)
  }

  private drawDoodle(): void {
    const ctx = this.ctx
    const { x, y, s } = this.doodle
    ctx.save()
    ctx.globalAlpha = this.stage === 'stamp' ? 0.72 : 0.34
    ctx.strokeStyle = '#5b6b4a'
    ctx.fillStyle = '#6d7d58'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(x + s * 0.5, y + s * 0.48, s * 0.16, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x + s * 0.44, y + s * 0.44, 2.4, 0, Math.PI * 2)
    ctx.arc(x + s * 0.56, y + s * 0.44, 2.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(x + s * 0.5, y + s * 0.52, s * 0.07, 0.15, Math.PI - 0.15)
    ctx.stroke()
    ctx.font = `700 ${Math.round(s * 0.08)}px Fredoka, sans-serif`
    ctx.fillText('MOM?', x + s * 0.38, y + s * 0.74)
    ctx.restore()
  }

  private drawPlacement(): void {
    if (!this.flash) return
    const ctx = this.ctx
    ctx.save()
    ctx.globalAlpha = 0.78
    this.drawPlaced(ctx, this.flash.stencil)
    ctx.restore()
  }

  private drawPlacementFrame(): void {
    const ctx = this.ctx
    const f = this.frame()
    const pad = 8
    const half = f.size / 2 + pad
    ctx.save()
    ctx.translate(f.cx, f.cy)
    ctx.rotate(f.rot)
    ctx.strokeStyle = '#1C1B1A'
    ctx.lineWidth = 2.5
    ctx.setLineDash([8, 5])
    ctx.strokeRect(-half, -half, half * 2, half * 2)
    ctx.setLineDash([])
    const corners: [number, number][] = [
      [-half, -half],
      [half, -half],
      [half, half],
      [-half, half],
    ]
    for (const [x, y] of corners) {
      ctx.fillStyle = '#F5B82E'
      ctx.strokeStyle = '#1C1B1A'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.rect(x - 6, y - 6, 12, 12)
      ctx.fill()
      ctx.stroke()
    }
    ctx.strokeStyle = '#1C1B1A'
    ctx.fillStyle = '#FFF7E8'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(half + 2, -half - 2, 11, 0, Math.PI * 2)
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(half + 2, -half - 2, 6, -0.4, Math.PI * 1.35)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(half + 8, -half - 8)
    ctx.lineTo(half + 12, -half - 3)
    ctx.lineTo(half + 4, -half - 2)
    ctx.closePath()
    ctx.fillStyle = '#E03131'
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }

  private drawTattoo(skipStencil = false): void {
    if (!this.flash) return
    const ctx = this.ctx
    const pop = this.stampPop > 0 ? 1 + this.stampPop * 0.08 : 1

    if (!skipStencil && (this.stage === 'linework' || this.stage === 'shader' || this.stage === 'wipe')) {
      ctx.save()
      ctx.globalAlpha = this.stage === 'linework' ? 0.62 : 0.28
      if (this.stampPop <= 0 && this.placedStencil) ctx.drawImage(this.placedStencil, 0, 0, this.cssW, this.cssH)
      else this.drawPlaced(ctx, this.flash.stencil, pop)
      ctx.restore()
    }

    if (this.lineMask && (this.stage === 'linework' || this.stage === 'shader' || this.stage === 'wipe' || this.stage === 'reveal')) {
      this.blitMasked(this.flash.linework, this.lineMask, this.stage === 'reveal' ? 0.0 : 1, 1, this.placedLine)
    }

    if (
      this.colorMask &&
      (this.stage === 'shader' || this.stage === 'wipe' || this.stage === 'reveal' || this.opts.rush)
    ) {
      this.blitMasked(this.flash.color, this.colorMask, 1, 1, this.placedColor)
    }

    if (this.stage === 'reveal') {
      this.blitMasked(this.flash.color, null, 1, 1, this.placedColor)
    }
  }

  private blitMasked(
    art: HTMLCanvasElement,
    mask: HTMLCanvasElement | null,
    alpha: number,
    pop = 1,
    placed: HTMLCanvasElement | null = null,
  ): void {
    if (alpha <= 0) return
    const plate =
      mask && mask === this.lineMask
        ? 'line'
        : mask && mask === this.colorMask
          ? 'color'
          : null
    if (plate === 'line' && this.linePlate && !this.linePlateDirty && this.stampPop <= 0) {
      this.compositeInk(this.linePlate, alpha)
      return
    }
    if (plate === 'color' && this.colorPlate && !this.colorPlateDirty && this.stampPop <= 0) {
      this.compositeInk(this.colorPlate, alpha)
      return
    }
    const w = Math.max(1, Math.round(this.cssW))
    const h = Math.max(1, Math.round(this.cssH))
    const tmp =
      plate === 'line'
        ? (this.linePlate = this.ensurePlate(this.linePlate))
        : plate === 'color'
          ? (this.colorPlate = this.ensurePlate(this.colorPlate))
          : !this.blitCanvas || this.blitCanvas.width !== w || this.blitCanvas.height !== h
            ? (this.blitCanvas = makeCanvas(w, h))
            : this.blitCanvas
    const tctx = tmp.getContext('2d')!
    tctx.setTransform(1, 0, 0, 1, 0, 0)
    tctx.globalCompositeOperation = 'source-over'
    tctx.globalAlpha = 1
    tctx.clearRect(0, 0, w, h)
    if (placed && this.stampPop <= 0 && pop === 1) {
      tctx.drawImage(placed, 0, 0)
    } else {
      tctx.save()
      this.drawPlaced(tctx, art, pop)
      tctx.restore()
    }
    if (mask) {
      tctx.globalCompositeOperation = 'destination-in'
      tctx.drawImage(mask, 0, 0)
    }
    if (plate === 'line') this.linePlateDirty = false
    if (plate === 'color') this.colorPlateDirty = false
    this.compositeInk(tmp, alpha)
  }

  private compositeInk(src: HTMLCanvasElement, alpha: number): void {
    const deep = this.opts.skinTone === 'deep'
    const tan = this.opts.skinTone === 'tan'
    this.ctx.save()
    this.ctx.globalAlpha = deep ? alpha * 0.42 : tan ? alpha * 0.72 : alpha
    this.ctx.globalCompositeOperation = 'multiply'
    this.ctx.drawImage(src, 0, 0)
    this.ctx.restore()
    this.ctx.save()
    this.ctx.globalAlpha = deep ? alpha : alpha * 0.82
    this.ctx.drawImage(src, 0, 0)
    this.ctx.restore()
  }

  private pickShaderInk(): InkColor {
    const preferred = this.flash?.colorsUsed.find((color) => color !== 'black' && this.opts.unlockedInks.includes(color))
    if (preferred) return preferred
    const signature = this.opts.flash.colors.find((color) => color !== 'black' && this.opts.unlockedInks.includes(color))
    return signature ?? 'crimson'
  }

  private inFlowZone(): boolean {
    const span = Math.min(this.cssW, this.cssH)
    const posOk = Math.hypot(this.place.offsetX, this.place.offsetY) <= span * this.spot.flowPos
    const scaleOk = Math.abs(this.place.scale - this.spot.defaultScale) <= this.spot.flowScale
    let rot = Math.abs(this.normalizeDeg(this.place.rotationDeg - this.spot.defaultRotation))
    if (rot > 180) rot = 360 - rot
    const rotOk = rot <= this.spot.flowRot
    return posOk && scaleOk && rotOk
  }

  private drawFlowGuide(): void {
    const ctx = this.ctx
    const cx = this.cssW * this.spot.centerX
    const cy = this.cssH * this.spot.centerY
    const rx = Math.min(this.cssW, this.cssH) * this.spot.sizeFrac * 0.42
    const ry = rx * (this.spot.id === 'arm' ? 0.42 : 0.72)
    const lit = this.inFlowZone()
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate((this.spot.flowAxis * Math.PI) / 180)
    ctx.strokeStyle = lit ? '#1CA8A0' : 'rgba(28,27,26,0.45)'
    ctx.lineWidth = lit ? 2.5 : 2
    ctx.setLineDash([7, 6])
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([4, 5])
    ctx.beginPath()
    ctx.moveTo(-rx * 0.92, 0)
    ctx.lineTo(rx * 0.92, 0)
    ctx.stroke()
    ctx.restore()
  }

  private drawGuides(): void {
    if (!this.flash) return
    const ctx = this.ctx
    ctx.save()
    ctx.globalAlpha = 0.88 + Math.sin(this.guidePhase / 3) * 0.12
    if (this.placedGuide) {
      ctx.drawImage(this.placedGuide, 0, 0, this.cssW, this.cssH)
      ctx.drawImage(this.placedGuide, 0, 0, this.cssW, this.cssH)
    } else {
      const f = this.frame()
      ctx.translate(f.cx, f.cy)
      ctx.rotate(f.rot)
      if (this.place.flipX) ctx.scale(-1, 1)
      ctx.drawImage(this.flash.guideArt, -f.size / 2, -f.size / 2, f.size, f.size)
      ctx.drawImage(this.flash.guideArt, -f.size / 2, -f.size / 2, f.size, f.size)
    }
    ctx.restore()
  }

  /** Subtle dots on the zones that take the currently loaded ink, plus a wrong-ink cue. */
  private rebuildHintCanvas(): void {
    const w = Math.max(1, Math.round(this.cssW))
    const h = Math.max(1, Math.round(this.cssH))
    if (!this.hintCanvas || this.hintCanvas.width !== w || this.hintCanvas.height !== h) {
      this.hintCanvas = makeCanvas(w, h)
    }
    const ctx = this.hintCanvas.getContext('2d')!
    ctx.clearRect(0, 0, w, h)
    const needle = inkIndex(this.needleColor)
    ctx.fillStyle = INK_HEX[this.needleColor]
    ctx.strokeStyle = 'rgba(255,247,232,0.9)'
    ctx.lineWidth = 1
    for (let i = 0; i < this.colorSamples.length; i += 3) {
      const s = this.colorSamples[i]
      if (s.hit) continue
      if (s.ink !== needle && s.alt !== needle) continue
      ctx.beginPath()
      ctx.arc(s.x, s.y, 2.6, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
    this.hintsDirty = false
  }

  private drawColorHints(): void {
    const ctx = this.ctx
    if (this.hintsDirty) this.rebuildHintCanvas()
    const pulse = 0.55 + Math.sin(this.guidePhase / 3) * 0.2
    if (this.hintCanvas) {
      ctx.save()
      ctx.globalAlpha = pulse
      ctx.drawImage(this.hintCanvas, 0, 0, this.cssW, this.cssH)
      ctx.restore()
    }
    if (this.wrongInk && performance.now() < this.wrongUntil) {
      const label = `Needs ${inkById(this.wrongInk).name}`
      ctx.save()
      ctx.font = '700 15px Fredoka, sans-serif'
      const w = ctx.measureText(label).width + 22
      const x = Math.max(6, Math.min(this.cssW - w - 6, this.pointerX - w / 2))
      const y = Math.max(8, this.pointerY - 58)
      ctx.globalAlpha = Math.min(1, (this.wrongUntil - performance.now()) / 300)
      ctx.fillStyle = '#FFF7E8'
      ctx.strokeStyle = '#1C1B1A'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(x, y, w, 26, 13)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = INK_HEX[this.wrongInk]
      ctx.beginPath()
      ctx.arc(x + 12, y + 13, 5, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#1C1B1A'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, x + 21, y + 14)
      ctx.restore()
    }
  }

  private drawShine(): void {

    const ctx = this.ctx
    const x = -this.cssW + this.shine * this.cssW * 2.2
    const g = ctx.createLinearGradient(x, 0, x + 70, this.cssH)
    g.addColorStop(0, 'rgba(255,255,255,0)')
    g.addColorStop(0.5, 'rgba(255,255,255,0.55)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = g
    ctx.fillRect(0, 0, this.cssW, this.cssH)
    ctx.restore()
  }

  private drawParticles(): void {
    const ctx = this.ctx
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.max)
      ctx.fillStyle = p.color
      ctx.beginPath()
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  private drawNeedle(): void {
    const ctx = this.ctx
    const x = this.pointerX
    const y = this.pointerY
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(-0.7)
    if (this.stage === 'wipe') {
      ctx.fillStyle = '#FFF7E8'
      ctx.strokeStyle = '#1C1B1A'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.roundRect(-18, -10, 36, 22, 4)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#E8D7B8'
      ctx.fillRect(-14, -6, 28, 6)
    } else {
      ctx.fillStyle = '#2A2A2A'
      ctx.strokeStyle = '#1C1B1A'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.roundRect(-7, -34, 14, 28, 4)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = '#C9CDD1'
      ctx.fillRect(-3, -8, 6, 12)
      ctx.strokeStyle = '#1C1B1A'
      ctx.beginPath()
      ctx.moveTo(0, 4)
      ctx.lineTo(0, 16)
      ctx.stroke()
      ctx.fillStyle = INK_HEX[this.needleColor]
      ctx.beginPath()
      ctx.arc(0, 17, 2.2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  private markFlinchDodge(): void {
    if (this.flinchResolved) return
    this.flinchResolved = true
    this.flinchDodged++
    this.combo++
    parlorAudio.combo()
  }

  private drawFlinchRing(): void {
    const ctx = this.ctx
    const pulse = 16 + Math.sin(performance.now() / 80) * 4
    ctx.save()
    ctx.strokeStyle = this.flinchState === 'window' ? '#E03131' : '#F5B82E'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(this.pointerX, this.pointerY, pulse, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  private emitHud(): void {
    if (this.disposed) return
    const next: EngineHud = {
      stage: this.stage,
      ink: this.ink,
      speed: this.speed,
      zone: this.zone,
      lineCoverage: this.lineCoverage(),
      colorCoverage: this.colorCoverage(),
      wipe: this.wipeProgress,
      combo: this.combo,
      flinch: this.flinchState,
      flinchText: this.flinchState === 'none' ? '' : 'Easy—tender spot!',
      needleColor: this.needleColor,
      canWipe: this.canWipe(),
      shine: this.shine,
      rotationDeg: this.place.rotationDeg,
      scale: this.place.scale,
      offsetX: this.place.offsetX,
      offsetY: this.place.offsetY,
      flipX: this.place.flipX,
      spot: this.spot.id,
      flowBonus: this.stage === 'stamp' ? this.inFlowZone() : this.flowLocked,
      neededInks: this.neededInks,
      neededKey: this.neededInks.join(','),
      wrongInk: performance.now() < this.wrongUntil ? this.wrongInk : null,
    }
    const prev = this.lastHud
    if (prev && (Object.keys(next) as (keyof EngineHud)[]).every((key) => prev[key] === next[key])) return
    this.lastHud = next
    this.opts.onHud(next)
  }
}
