import { INKS } from './data'
import type { InkColor, ProcessedFlash } from './types'

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function luminance(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b
}

function hexRgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const INK_RGB = INKS.map((ink) => ({ id: ink.id, rgb: hexRgb(ink.hex) }))

function nearestInk(r: number, g: number, b: number): InkColor {
  let best: InkColor = 'black'
  let bestDist = Infinity
  for (const ink of INK_RGB) {
    const dr = r - ink.rgb[0]
    const dg = g - ink.rgb[1]
    const db = b - ink.rgb[2]
    const dist = dr * dr + dg * dg + db * db
    if (dist < bestDist) {
      bestDist = dist
      best = ink.id
    }
  }
  return best
}

function detectColors(data: Uint8ClampedArray): InkColor[] {
  const counts = new Map<InkColor, number>()
  let total = 0
  for (let i = 0; i < data.length; i += 16) {
    const a = data[i + 3]
    if (a < 40) continue
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    total++
    if (r < 70 && g < 70 && b < 70) continue
    const ink = nearestInk(r, g, b)
    if (ink === 'black' || ink === 'white') continue
    counts.set(ink, (counts.get(ink) ?? 0) + 1)
  }
  const used: InkColor[] = ['black']
  for (const ink of INKS) {
    if (ink.id === 'black') continue
    if ((counts.get(ink.id) ?? 0) / Math.max(1, total) > 0.03) used.push(ink.id)
  }
  return used
}

const processedFlash = new Map<string, ProcessedFlash>()

export function processFlashImage(img: HTMLImageElement, cacheKey?: string): ProcessedFlash {
  if (cacheKey) {
    const hit = processedFlash.get(cacheKey)
    if (hit) return hit
  }
  const w = img.naturalWidth
  const h = img.naturalHeight
  const src = makeCanvas(w, h)
  const sctx = src.getContext('2d', { willReadFrequently: true })!
  sctx.drawImage(img, 0, 0)
  const raw = sctx.getImageData(0, 0, w, h)
  const color = sctx.createImageData(w, h)
  const stencil = sctx.createImageData(w, h)
  const line = sctx.createImageData(w, h)

  for (let i = 0; i < raw.data.length; i += 4) {
    const r = raw.data[i]
    const g = raw.data[i + 1]
    const b = raw.data[i + 2]
    const lum = luminance(r, g, b)
    let alpha = 255
    if (lum >= 246) alpha = 0
    else if (lum >= 214) alpha = Math.round((255 * (246 - lum)) / 32)

    color.data[i] = r
    color.data[i + 1] = g
    color.data[i + 2] = b
    color.data[i + 3] = alpha

    stencil.data[i] = 118
    stencil.data[i + 1] = 52
    stencil.data[i + 2] = 176
    stencil.data[i + 3] = Math.round(alpha * 0.9)

    const lineAlpha = lum < 62 ? alpha : lum < 108 ? Math.round(alpha * ((108 - lum) / 46)) : 0
    line.data[i] = 24
    line.data[i + 1] = 22
    line.data[i + 2] = 20
    line.data[i + 3] = lineAlpha
  }

  const colorCanvas = makeCanvas(w, h)
  colorCanvas.getContext('2d')!.putImageData(color, 0, 0)
  const stencilCanvas = makeCanvas(w, h)
  stencilCanvas.getContext('2d')!.putImageData(stencil, 0, 0)
  const lineCanvas = makeCanvas(w, h)
  lineCanvas.getContext('2d')!.putImageData(line, 0, 0)
  const guide = sctx.createImageData(w, h)
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = (y * w + x) * 4
      const a = line.data[i + 3]
      if (a < 70) continue
      const edge =
        line.data[i - 4 + 3] < 36 ||
        line.data[i + 4 + 3] < 36 ||
        line.data[i - w * 4 + 3] < 36 ||
        line.data[i + w * 4 + 3] < 36
      if (!edge) continue
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const gi = ((y + oy) * w + (x + ox)) * 4
          guide.data[gi] = 255
          guide.data[gi + 1] = 206
          guide.data[gi + 2] = 64
          guide.data[gi + 3] = 255
        }
      }
    }
  }
  const guideArt = makeCanvas(w, h)
  guideArt.getContext('2d')!.putImageData(guide, 0, 0)

  const processed: ProcessedFlash = {
    color: colorCanvas,
    stencil: stencilCanvas,
    linework: lineCanvas,
    guideArt,
    colorsUsed: detectColors(color.data),
  }
  if (cacheKey) processedFlash.set(cacheKey, processed)
  return processed
}

const imageCache = new Map<string, Promise<HTMLImageElement>>()

export function loadImage(src: string): Promise<HTMLImageElement> {
  const hit = imageCache.get(src)
  if (hit) return hit
  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => resolve(img)
    img.onerror = () => {
      imageCache.delete(src)
      reject(new Error(`Failed to load ${src}`))
    }
    img.src = src
  })
  imageCache.set(src, pending)
  return pending
}
