import { useState } from 'react'
import { assetUrl, bodySpot, FLASH, FLASH_CHAPTERS, inkById } from '../data'
import { Hud } from './Hud'
import type { FlashChapterId, FlashId, SaveData } from '../types'

interface Props {
  save: SaveData
  onMute: () => void
  onBack: () => void
  onUnlock: (id: FlashId) => void
}

export function FlashBook({ save, onMute, onBack, onUnlock }: Props) {
  const [chapter, setChapter] = useState<FlashChapterId | 'all'>('all')
  const pieces = chapter === 'all' ? FLASH : FLASH.filter((piece) => piece.chapter === chapter)
  return (
    <div className="screen" data-testid="flashbook-screen">
      <img className="bg-cover" src={assetUrl('bg_lobby.jpg')} alt="" />
      <div className="scrim" />
      <Hud save={save} onMute={onMute} />
      <div className="sheet">
        <div className="panel">
          <div className="book-head">
            <h2>FLASH BOOK</h2>
            <div className="count-badge" data-testid="flash-count">
              {save.unlocked.length} / {FLASH.length}
            </div>
          </div>
          <p className="meta">Six chapters of Paragon Parlor flash. Master a piece to raise its stars.</p>
          <div className="chapter-tabs" data-testid="chapter-tabs">
            <button
              type="button"
              className={`chapter-tab ${chapter === 'all' ? 'on' : ''}`}
              data-testid="chapter-all"
              onClick={() => setChapter('all')}
            >
              All
            </button>
            {FLASH_CHAPTERS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`chapter-tab ${chapter === item.id ? 'on' : ''}`}
                data-testid={`chapter-${item.id}`}
                onClick={() => setChapter(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
        <div className="scroll flash-grid">
          {pieces.map((flash) => {
            const open = save.unlocked.includes(flash.id)
            const stars = save.mastery[flash.id] ?? 0
            return (
              <div
                key={flash.id}
                className={`flash-card ${open ? '' : 'locked'}`}
                data-testid={`flash-card-${flash.id}`}
              >
                <img src={assetUrl(flash.file)} alt={flash.name} loading="lazy" decoding="async" />
                <h3>{flash.name}</h3>
                <div className="meta">
                  {open ? `Mastery ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}` : `Locked · $${flash.unlockCost}`}
                </div>
                <div className="meta">
                  Tier {flash.tier} · ${flash.basePay} base · {bodySpot(flash.idealSpot).short}
                </div>
                <div className="meta">
                  {flash.colors.map((color) => inkById(color).name).join(' · ')}
                </div>
                {!open ? (
                  <button
                    className="comic-btn gold"
                    style={{ marginTop: 8, fontSize: 22 }}
                    data-testid={`unlock-${flash.id}`}
                    disabled={save.cash < flash.unlockCost}
                    onClick={() => onUnlock(flash.id)}
                  >
                    UNLOCK ${flash.unlockCost}
                  </button>
                ) : null}
              </div>
            )
          })}
        </div>
        <button className="comic-btn cream" data-testid="flash-back" onClick={onBack} style={{ marginTop: 10 }}>
          BACK TO LOBBY
        </button>
      </div>
    </div>
  )
}
