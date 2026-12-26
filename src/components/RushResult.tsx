import { assetUrl } from '../data'
import { Hud } from './Hud'
import type { SaveData } from '../types'

interface Props {
  save: SaveData
  score: number
  pieces: number
  bestCombo: number
  onMute: () => void
  onAgain: () => void
  onTitle: () => void
}

export function RushResult({ save, score, pieces, bestCombo, onMute, onAgain, onTitle }: Props) {
  return (
    <div className="screen" data-testid="rush-result-screen">
      <img className="bg-cover" src={assetUrl('bg_lobby.jpg')} alt="" />
      <div className="scrim" />
      <Hud save={save} onMute={onMute} />
      <div className="banner">
        <h1 style={{ fontSize: 46 }}>RUSH OVER</h1>
        <p>WEEKEND BLITZ</p>
      </div>
      <div className="score-list" style={{ marginTop: 16 }}>
        <div>
          <span>Score</span>
          <span data-testid="rush-score">{score}</span>
        </div>
        <div>
          <span>High Score</span>
          <span data-testid="rush-high">{save.highScore}</span>
        </div>
        <div>
          <span>Pieces</span>
          <span>{pieces}</span>
        </div>
        <div>
          <span>Best Combo</span>
          <span>x{bestCombo}</span>
        </div>
      </div>
      <div className="title-actions">
        <button className="comic-btn teal" data-testid="rush-again" onClick={onAgain}>
          RUN IT AGAIN
        </button>
        <button className="comic-btn cream" data-testid="rush-title" onClick={onTitle}>
          BACK TO LOBBY
        </button>
      </div>
    </div>
  )
}
