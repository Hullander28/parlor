import { assetUrl, FLASH } from '../data'
import { Hud } from './Hud'
import type { FlashId, SaveData } from '../types'

interface Props {
  save: SaveData
  onMute: () => void
  onBack: () => void
  onUnlock: (id: FlashId) => void
}

export function FlashBook({ save, onMute, onBack, onUnlock }: Props) {
  return (
    <div className="screen" data-testid="flashbook-screen">
      <img className="bg-cover" src={assetUrl('bg_lobby.jpg')} alt="" />
      <div className="scrim" />
      <Hud save={save} onMute={onMute} />
      <div className="sheet">
        <div className="panel">
          <h2>FLASH BOOK</h2>
          <p className="meta">Parchment binder of parlor flash. Master a piece to raise its stars.</p>
        </div>
        <div className="scroll flash-grid">
          {FLASH.map((flash) => {
            const open = save.unlocked.includes(flash.id)
            const stars = save.mastery[flash.id] ?? 0
            return (
              <div
                key={flash.id}
                className={`flash-card ${open ? '' : 'locked'}`}
                data-testid={`flash-card-${flash.id}`}
              >
                <img src={assetUrl(flash.file)} alt={flash.name} />
                <h3>{flash.name}</h3>
                <div className="meta">
                  {open ? `Mastery ${'★'.repeat(stars)}${'☆'.repeat(5 - stars)}` : `Locked · $${flash.unlockCost}`}
                  {' · '}
                  Tier {flash.tier} · ${flash.basePay} base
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
