import { INKS, INK_HEX } from '../data'
import type { InkColor } from '../types'

/**
 * Per-zone ink matching for the shader.
 *
 * Flash art is shaded, not flat, so a raw nearest-RGB match turns dark shading into black and
 * light tints into white. Instead each colored pixel is classified by hue into the ink palette,
 * then snapped onto the piece's own palette (its declared colors plus black). Neutral pixels
 * (outlines, grey shading, pale highlights) become black or white. The result is then remapped
 * onto inks the player can actually use, so a locked ink can never be required.
 */

const IDS: InkColor[] = INKS.map((ink) => ink.id)

function hexRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const RGB: [number, number, number][] = IDS.map((id) => hexRgb(INK_HEX[id]))

function hueSatVal(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const d = mx - mn
  const s = mx > 0 ? d / mx : 0
  let h = 0
  if (d > 0) {
    if (mx === r) h = ((g - b) / d) % 6
    else if (mx === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h *= 60
    if (h < 0) h += 360
  }
  return [h, s, mx / 255]
}

const HSV = RGB.map(([r, g, b]) => hueSatVal(r, g, b))

function lab(r: number, g: number, b: number): [number, number, number] {
  const lin = (v: number) => {
    const c = v / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  const rl = lin(r)
  const gl = lin(g)
  const bl = lin(b)
  const x = (0.4124 * rl + 0.3576 * gl + 0.1805 * bl) / 0.95047
  const y = 0.2126 * rl + 0.7152 * gl + 0.0722 * bl
  const z = (0.0193 * rl + 0.1192 * bl + 0.9505 * bl) / 1.08883
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)
  const fx = f(x)
  const fy = f(y)
  const fz = f(z)
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

const LAB = RGB.map(([r, g, b]) => lab(r, g, b))

const BLACK = IDS.indexOf('black')
const WHITE = IDS.indexOf('white')
const CHROMATIC = IDS.map((_, i) => i).filter((i) => i !== BLACK && i !== WHITE)

function hueDist(a: number, b: number): number {
  const d = Math.abs(a - b)
  return Math.min(d, 360 - d)
}

export function inkIndex(id: InkColor): number {
  return IDS.indexOf(id)
}

export function inkAt(index: number): InkColor {
  return IDS[index] ?? 'black'
}

/** Classify one flash pixel into the ink palette (index into INKS). */
export function classifyPixel(r: number, g: number, b: number): number {
  const [h, s, v] = hueSatVal(r, g, b)
  const chroma = Math.max(r, g, b) - Math.min(r, g, b)
  const lum = 0.299 * r + 0.587 * g + 0.114 * b
  if (s < 0.22 || chroma < 26) return lum >= 150 ? WHITE : BLACK
  if (v < 0.12) return BLACK
  let best = BLACK
  let bestD = Infinity
  for (const i of CHROMATIC) {
    const dh = hueDist(h, HSV[i][0]) / 25
    const ds = (s - HSV[i][1]) * 1.2
    const d = dh * dh + ds * ds
    if (d < bestD) {
      bestD = d
      best = i
    }
  }
  return best
}

/** Snap a classified ink onto the piece palette (declared colors + black). */
export function snapToPalette(ink: number, palette: number[]): number {
  if (palette.includes(ink)) return ink
  if (ink === WHITE) return palette.includes(WHITE) ? WHITE : BLACK
  const chrom = palette.filter((p) => p !== BLACK && p !== WHITE)
  if (!chrom.length) return BLACK
  let best = chrom[0]
  let bestD = Infinity
  for (const p of chrom) {
    const d = hueDist(HSV[ink][0], HSV[p][0])
    if (d < bestD) {
      bestD = d
      best = p
    }
  }
  return best
}

/** Nearest usable ink for a zone whose ink is locked. Never returns a locked ink. */
export function nearestUsable(ink: number, usable: number[]): number {
  if (usable.includes(ink)) return ink
  if (!usable.length) return BLACK
  let best = usable[0]
  let bestD = Infinity
  const a = LAB[ink]
  for (const u of usable) {
    const c = LAB[u]
    const dl = (a[0] - c[0]) * 0.6
    const d = dl * dl + (a[1] - c[1]) ** 2 + (a[2] - c[2]) ** 2
    if (d < bestD) {
      bestD = d
      best = u
    }
  }
  return best
}

export function paletteFor(declared: InkColor[]): number[] {
  const set = new Set<number>([BLACK])
  for (const id of declared) set.add(inkIndex(id))
  return [...set]
}
