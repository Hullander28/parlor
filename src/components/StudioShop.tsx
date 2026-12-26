import { useEffect, useRef } from 'react'
import {
  assetUrl,
  chapterFlash,
  chapterPackCost,
  FLASH_CHAPTERS,
  PIGMENT_CASE_COST,
  PRO_INKS,
  UPGRADES,
} from '../data'
import { Hud } from './Hud'
import type { FlashChapterId, InkColor, SaveData, UpgradeId } from '../types'

interface Props {
  save: SaveData
  focusInk?: InkColor | null
  onMute: () => void
  onBack: () => void
  onBuy: (id: UpgradeId) => void
  onBuyInk: (id: InkColor) => void
  onBuyCase: () => void
  onBuyPack: (chapter: FlashChapterId) => void
}

export function StudioShop({ save, focusInk, onMute, onBack, onBuy, onBuyInk, onBuyCase, onBuyPack }: Props) {
  const rackRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!focusInk) return
    rackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [focusInk])

  const caseOwned = PRO_INKS.every((ink) => save.unlockedInks.includes(ink.id))

  return (
    <div className="screen" data-testid="shop-screen">
      <img className="bg-cover" src={assetUrl('bg_lobby.jpg')} alt="" />
      <div className="scrim" />
      <Hud save={save} onMute={onMute} />
      <div className="sheet">
        <div className="panel">
          <h2>STUDIO SHOP</h2>
          <p className="meta">Machines, chapter flash packs, and the pro ink rack.</p>
        </div>
        <div className="scroll shop-grid">
          {UPGRADES.map((item) => {
            const owned = save.upgrades.includes(item.id)
            return (
              <div key={item.id} className="shop-card" data-testid={`upgrade-${item.id}`}>
                <h3>{item.name}</h3>
                <p className="meta">{item.blurb}</p>
                <button
                  className={`comic-btn ${owned ? 'teal' : 'gold'}`}
                  style={{ marginTop: 8, fontSize: 22 }}
                  data-testid={`buy-${item.id}`}
                  disabled={owned || save.cash < item.cost}
                  onClick={() => onBuy(item.id)}
                >
                  {owned ? 'OWNED' : `BUY $${item.cost}`}
                </button>
              </div>
            )
          })}

          <div className="panel shop-section">
            <h2>CHAPTER PACKS</h2>
            <p className="meta">Unlock every remaining piece in a chapter for about 30% off.</p>
          </div>
          {FLASH_CHAPTERS.map((chapter) => {
            const cost = chapterPackCost(chapter.id, save.unlocked)
            const left = chapterFlash(chapter.id).filter((piece) => !save.unlocked.includes(piece.id)).length
            return (
              <div key={chapter.id} className="shop-card" data-testid={`pack-${chapter.id}`}>
                <h3>{chapter.label} Pack</h3>
                <p className="meta">{left ? `${left} locked pieces · 30% off` : 'Chapter complete'}</p>
                <button
                  className={`comic-btn ${left ? 'gold' : 'teal'}`}
                  style={{ marginTop: 8, fontSize: 22 }}
                  data-testid={`buy-pack-${chapter.id}`}
                  disabled={!left || save.cash < cost}
                  onClick={() => onBuyPack(chapter.id)}
                >
                  {left ? `BUY $${cost}` : 'OWNED'}
                </button>
              </div>
            )
          })}

          <div className="panel shop-section" ref={rackRef} data-testid="ink-rack">
            <h2>INK RACK</h2>
            <p className="meta">Four starter pigments are free. Pro inks tip harder in the chair.</p>
          </div>
          <div className="shop-card" data-testid="pigment-case">
            <h3>Master Pigment Case</h3>
            <p className="meta">All 8 pro inks · about 30% off the rack.</p>
            <button
              className={`comic-btn ${caseOwned ? 'teal' : 'gold'}`}
              style={{ marginTop: 8, fontSize: 22 }}
              data-testid="buy-pigment-case"
              disabled={caseOwned || save.cash < PIGMENT_CASE_COST}
              onClick={onBuyCase}
            >
              {caseOwned ? 'OWNED' : `BUY $${PIGMENT_CASE_COST}`}
            </button>
          </div>
          {PRO_INKS.map((ink) => {
            const owned = save.unlockedInks.includes(ink.id)
            return (
              <div
                key={ink.id}
                className={`shop-card ink-shop-card ${focusInk === ink.id ? 'focus' : ''}`}
                data-testid={`ink-shop-${ink.id}`}
              >
                <div className="ink-shop-row">
                  <span className={`ink-cap ${ink.id}`} aria-hidden="true" />
                  <div>
                    <h3>{ink.name}</h3>
                    <p className="meta">{ink.hex}</p>
                  </div>
                </div>
                <button
                  className={`comic-btn ${owned ? 'teal' : 'gold'}`}
                  style={{ marginTop: 8, fontSize: 22 }}
                  data-testid={`buy-ink-${ink.id}`}
                  disabled={owned || save.cash < ink.cost}
                  onClick={() => onBuyInk(ink.id)}
                >
                  {owned ? 'OWNED' : `BUY $${ink.cost}`}
                </button>
              </div>
            )
          })}
        </div>
        <div id="parlor-iap-shop" className="iap-host" data-testid="iap-shop" />
        <button className="comic-btn cream" data-testid="shop-back" onClick={onBack} style={{ marginTop: 10 }}>
          BACK TO LOBBY
        </button>
      </div>
    </div>
  )
}
