import { assetUrl, UPGRADES } from '../data'
import { Hud } from './Hud'
import type { SaveData, UpgradeId } from '../types'

interface Props {
  save: SaveData
  onMute: () => void
  onBack: () => void
  onBuy: (id: UpgradeId) => void
}

export function StudioShop({ save, onMute, onBack, onBuy }: Props) {
  return (
    <div className="screen" data-testid="shop-screen">
      <img className="bg-cover" src={assetUrl('bg_lobby.jpg')} alt="" />
      <div className="scrim" />
      <Hud save={save} onMute={onMute} />
      <div className="sheet">
        <div className="panel">
          <h2>STUDIO SHOP</h2>
          <p className="meta">Tactile upgrades that change the chair, the machine, and the tip jar.</p>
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
        </div>
        <button className="comic-btn cream" data-testid="shop-back" onClick={onBack} style={{ marginTop: 10 }}>
          BACK TO LOBBY
        </button>
      </div>
    </div>
  )
}
