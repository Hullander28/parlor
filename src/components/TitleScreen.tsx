import { assetUrl } from '../data'
import { Hud } from './Hud'
import type { SaveData } from '../types'

interface Props {
  save: SaveData
  onMute: () => void
  onPlay: () => void
  onRush: () => void
  onFlash: () => void
  onShop: () => void
  onPortfolio: () => void
}

export function TitleScreen({ save, onMute, onPlay, onRush, onFlash, onShop, onPortfolio }: Props) {
  return (
    <div className="screen" data-testid="title-screen">
      <img className="bg-cover" src={assetUrl('bg_lobby.jpg')} alt="Sunlit Paragon Parlor lobby" />
      <div className="scrim" />
      <Hud save={save} onMute={onMute} />
      <div className="banner">
        <div className="stars">★ ★ ★</div>
        <h1>PARAGON<br />PARLOR</h1>
        <p>TATTOO STUDIO</p>
        <div className="stars">★ ★ ★</div>
      </div>
      <div className="title-actions">
        <button className="comic-btn crimson" data-testid="play-shift" onClick={onPlay}>
          PLAY SHIFT
        </button>
        <button className="comic-btn teal" data-testid="weekend-rush" onClick={onRush}>
          WEEKEND RUSH
        </button>
        <button className="comic-btn gold" data-testid="flash-book" onClick={onFlash}>
          FLASH BOOK
        </button>
        <div className="title-row">
          <button className="comic-btn cream" data-testid="portfolio" onClick={onPortfolio}>
            PORTFOLIO
          </button>
          <button className="comic-btn deep" data-testid="studio-shop" onClick={onShop}>
            STUDIO
          </button>
        </div>
        <div id="parlor-iap-lobby" className="iap-host" data-testid="iap-lobby" />
      </div>
    </div>
  )
}
