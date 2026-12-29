import type { SkinToneId } from './types'

const TARGET: Record<SkinToneId, { r: number; g: number; b: number; lift: number; mix: number }> = {
  fair: { r: 236, g: 196, b: 168, lift: 1.06, mix: 0 },
  olive: { r: 176, g: 148, b: 86, lift: 0.96, mix: 0.82 },
  tan: { r: 186, g: 122, b: 62, lift: 0.92, mix: 0.8 },
  deep: { r: 86, g: 54, b: 36, lift: 0.72, mix: 0.84 },
}

const PEACH = { r: 232, g: 158, b: 100 }

function warmSkin(r: number, g: number, b: number): boolean {
  const lum = 0.299 * r + 0.587 * g + 0.114 * b
  if (lum < 56 || lum > 238) return false
  if (r < 92 || r < g - 4 || g + 14 < b) return false
  if (r - b < 18) return false
  return true
}

function skinMask(data: Uint8ClampedArray, w: number, h: number): Uint8Array {
  const mask = new Uint8Array(w * h)
  const seen = new Uint8Array(w * h)
  const queue: number[] = []
  const trySeed = (x: number, y: number) => {
    const i = (y * w + x) * 4
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    if (!warmSkin(r, g, b)) return
    const dist = Math.abs(r - PEACH.r) + Math.abs(g - PEACH.g) + Math.abs(b - PEACH.b)
    if (dist > 120) return
    const idx = y * w + x
    if (seen[idx]) return
    seen[idx] = 1
    queue.push(idx)
  }

  for (let y = Math.round(h * 0.28); y < h * 0.62; y += 3) {
    for (let x = Math.round(w * 0.28); x < w * 0.72; x += 3) trySeed(x, y)
  }

  while (queue.length) {
    const idx = queue.pop()!
    const x = idx % w
    const y = (idx - x) / w
    const i = idx * 4
    if (!warmSkin(data[i], data[i + 1], data[i + 2])) continue
    mask[idx] = 1
    const neighbors = [idx - 1, idx + 1, idx - w, idx + w]
    for (const next of neighbors) {
      if (next < 0 || next >= w * h || seen[next]) continue
      const nx = next % w
      if (Math.abs(nx - x) + Math.abs((next - nx) / w - y) !== 1) continue
      seen[next] = 1
      queue.push(next)
    }
  }
  return mask
}

const gradedSkin = new Map<string, HTMLCanvasElement>()

export function gradeSkinCanvas(img: HTMLImageElement, tone: SkinToneId, cacheKey?: string): HTMLCanvasElement {
  if (cacheKey) {
    const hit = gradedSkin.get(cacheKey)
    if (hit) return hit
  }
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0)
  if (tone === 'fair') {
    if (cacheKey) gradedSkin.set(cacheKey, canvas)
    return canvas
  }
  const frame = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = frame.data
  const mask = skinMask(data, canvas.width, canvas.height)
  const target = TARGET[tone]
  for (let p = 0; p < mask.length; p++) {
    if (!mask[p]) continue
    const i = p * 4
    const r = data[i]
    const g = data[i + 1]
    const b = data[i + 2]
    const lum = 0.299 * r + 0.587 * g + 0.114 * b
    const shade = Math.max(0.42, Math.min(1.18, (lum / 168) * target.lift))
    const nr = Math.round(target.r * shade)
    const ng = Math.round(target.g * shade)
    const nb = Math.round(target.b * shade)
    data[i] = Math.round(r * (1 - target.mix) + nr * target.mix)
    data[i + 1] = Math.round(g * (1 - target.mix) + ng * target.mix)
    data[i + 2] = Math.round(b * (1 - target.mix) + nb * target.mix)
  }
  ctx.putImageData(frame, 0, 0)
  if (cacheKey) gradedSkin.set(cacheKey, canvas)
  return canvas
}

export function polaroidFromSnapshot(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = 320
      canvas.height = 320
      const ctx = canvas.getContext('2d')!
      const side = Math.min(img.naturalWidth, img.naturalHeight)
      const sx = (img.naturalWidth - side) / 2
      const sy = (img.naturalHeight - side) / 2
      ctx.fillStyle = '#fff7e8'
      ctx.fillRect(0, 0, 320, 320)
      ctx.drawImage(img, sx, sy, side, side, 10, 10, 300, 300)
      resolve(canvas.toDataURL('image/jpeg', 0.78))
    }
    img.onerror = () => reject(new Error('Polaroid capture failed'))
    img.src = src
  })
}
