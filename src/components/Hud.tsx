import { reputationLevel } from '../persist'
import type { SaveData } from '../types'

interface HudProps {
  save: SaveData
  onMute: () => void
  extra?: string
}

export function Hud({ save, onMute, extra }: HudProps) {
  return (
    <div className="hud">
      <div className="pill" data-testid="cash-pill">
        ${save.cash}
      </div>
      <div className="pill" data-testid="stars-pill">
        ★ {save.stars} · LV {reputationLevel(save)}
      </div>
      {extra ? <div className="pill timer">{extra}</div> : null}
      <button
        className="mute-btn"
        data-testid="mute-btn"
        aria-label={save.muted ? 'Unmute' : 'Mute'}
        onClick={onMute}
      >
        {save.muted ? '🔇' : '🔊'}
      </button>
    </div>
  )
}
