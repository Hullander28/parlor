import { inkById } from './data'
import type { ClientDef, FlashDef, InkColor, ScoreBreakdown, WorkStats } from './types'

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, n))
}

export function starsFromScore(score: number): number {
  if (score >= 0.92) return 5
  if (score >= 0.8) return 4
  if (score >= 0.64) return 3
  if (score >= 0.46) return 2
  return 1
}

export function scoreSession(opts: {
  stats: WorkStats
  flash: FlashDef
  client: ClientDef
  coverUp: boolean
  chairBonus: boolean
  rushMult?: number
  spotMult?: number
  preview?: boolean
  requestedInk?: InkColor | null
}): ScoreBreakdown {
  const linework = clamp01(opts.stats.lineCoverage * 0.62 + opts.stats.linePrecision * 0.38)
  const shading = clamp01(opts.stats.colorCoverage)
  const colorPack = clamp01(opts.stats.colorCoverage * 0.85 + opts.stats.sweetRatio * 0.15)
  const flinchDodges =
    opts.stats.flinchTotal === 0 ? 1 : opts.stats.flinchDodged / opts.stats.flinchTotal
  const sweetFlow = clamp01(opts.stats.sweetRatio)
  const composite =
    linework * 0.34 + shading * 0.18 + colorPack * 0.2 + flinchDodges * 0.12 + sweetFlow * 0.16
  const stars = starsFromScore(composite)
  const rushMult = opts.rushMult ?? 1
  const spotMult = opts.spotMult ?? 1
  const rawBase = Math.round(opts.flash.basePay * opts.client.payMult * spotMult * rushMult)
  const previewBonus = opts.preview ? Math.round(rawBase * 0.25) : 0
  const basePay = rawBase
  const tipRate = 0.08 + stars * 0.05
  let tip = Math.round((basePay + previewBonus) * tipRate)
  if (opts.chairBonus) tip = Math.round(tip * 1.25)
  const flowBonus = opts.stats.flowBonus ? Math.round(tip * 0.15) : 0
  const usedPro = opts.stats.usedInks.some((id) => inkById(id).pro)
  const matched = Boolean(opts.requestedInk && opts.stats.usedInks.includes(opts.requestedInk))
  const pigmentRate = matched ? 0.2 : usedPro ? 0.1 : 0
  const pigmentBonus = pigmentRate > 0 ? Math.round((tip + flowBonus) * pigmentRate) : 0
  const coverBonus = opts.coverUp ? Math.round(basePay * 0.5) : 0
  const total = basePay + previewBonus + tip + flowBonus + pigmentBonus + coverBonus
  const quote =
    stars >= 4
      ? opts.client.thanks[Math.min(2, stars - 3)] ?? opts.client.thanks[0]
      : stars === 3
        ? 'Not bad. I’d sit again after a coffee.'
        : 'We’ll call that a warm-up. Next one’s the keeper.'
  return {
    linework: Math.round(linework * 100),
    shading: Math.round(shading * 100),
    colorPack: Math.round(colorPack * 100),
    flinchDodges: Math.round(flinchDodges * 100),
    sweetFlow: Math.round(sweetFlow * 100),
    stars,
    basePay,
    tip,
    coverBonus,
    flowBonus,
    pigmentBonus,
    pigmentRate,
    previewBonus,
    total,
    quote,
  }
}
