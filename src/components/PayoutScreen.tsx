import { assetUrl } from '../data'
import { Hud } from './Hud'
import type { FlashDef, SaveData, ScoreBreakdown, WalkIn } from '../types'

function ratingLabel(stars: number): string {
  if (stars >= 5) return 'MASTERPIECE'
  if (stars === 4) return 'CLEAN WORK'
  if (stars === 3) return 'SOLID INK'
  if (stars === 2) return 'ROUGH SESSION'
  return 'WARM-UP'
}

interface Props {
  save: SaveData
  walkIn: WalkIn
  flash: FlashDef
  score: ScoreBreakdown
  snapshot: string
  onMute: () => void
  onSave: () => void
  onNext: () => void
  onShop: () => void
  onFlash: () => void
}

export function PayoutScreen({
  save,
  walkIn,
  flash,
  score,
  snapshot,
  onMute,
  onSave,
  onNext,
  onShop,
  onFlash,
}: Props) {
  return (
    <div className="screen payout-screen" data-testid="payout-screen">
      <img className="bg-cover" src={assetUrl(walkIn.client.file)} alt="" />
      <div className="scrim" />
      <Hud save={save} onMute={onMute} />
      <div className="banner" style={{ marginTop: 8 }}>
        <h1 style={{ fontSize: 42 }}>{score.stars}-STAR</h1>
        <p>{ratingLabel(score.stars)}</p>
      </div>
      <div className="star-row" data-testid="star-row">
        {[1, 2, 3, 4, 5].map((n) => (
          <span key={n} className={`star ${n <= score.stars ? 'on' : ''}`} style={{ animationDelay: `${n * 0.08}s` }}>
            ★
          </span>
        ))}
      </div>
      <div className="payout-art">
        <img src={snapshot} alt={`Finished ${flash.name} tattoo`} data-testid="payout-snapshot" />
      </div>
      <div className="score-list" data-testid="score-list">
        <div>
          <span>Linework</span>
          <span>{score.linework}%</span>
        </div>
        <div>
          <span>Shading</span>
          <span>{score.shading}%</span>
        </div>
        <div>
          <span>Color Pack</span>
          <span>{score.colorPack}%</span>
        </div>
        <div>
          <span>Flinch Dodges</span>
          <span>{score.flinchDodges}%</span>
        </div>
        <div>
          <span>Sweet-Spot Flow</span>
          <span>{score.sweetFlow}%</span>
        </div>
        <div>
          <span>Base Pay</span>
          <span>${score.basePay}</span>
        </div>
        <div>
          <span>+ Tip</span>
          <span>${score.tip}</span>
        </div>
        {score.coverBonus > 0 ? (
          <div>
            <span>Cover-Up Bonus</span>
            <span>${score.coverBonus}</span>
          </div>
        ) : null}
        {score.previewBonus > 0 ? (
          <div>
            <span>{walkIn.client.id === 'vip' ? 'VIP Preview' : 'Flash Preview'}</span>
            <span>${score.previewBonus}</span>
          </div>
        ) : null}
        {score.flowBonus > 0 ? (
          <div data-testid="flow-bonus-line">
            <span>Flow Bonus +15%</span>
            <span>${score.flowBonus}</span>
          </div>
        ) : null}
        {score.pigmentBonus > 0 ? (
          <div data-testid="pigment-bonus-line">
            <span>Pro Pigment Tip +{Math.round(score.pigmentRate * 100)}%</span>
            <span>${score.pigmentBonus}</span>
          </div>
        ) : null}
        <div>
          <span>Total</span>
          <span>${score.total}</span>
        </div>
      </div>
      <div className="speech">{score.quote}</div>
      <div className="payout-actions">
        <button className="comic-btn teal" data-testid="save-portfolio" onClick={onSave}>
          {score.stars >= 4 ? 'SAVED TO PORTFOLIO' : 'SAVE TO PORTFOLIO'}
        </button>
        <button className="comic-btn crimson" data-testid="next-walkin" onClick={onNext}>
          NEXT CLIENT
        </button>
        <button className="comic-btn gold" data-testid="payout-flash" onClick={onFlash}>
          FLASH BOOK
        </button>
        <button className="comic-btn deep" data-testid="payout-shop" onClick={onShop}>
          STUDIO SHOP
        </button>
      </div>
    </div>
  )
}
