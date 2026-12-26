import { assetUrl, bodySpot, skinTone } from '../data'
import { Hud } from './Hud'
import type { PortfolioEntry, SaveData } from '../types'

interface Props {
  save: SaveData
  selected: PortfolioEntry | null
  onMute: () => void
  onBack: () => void
  onOpen: (entry: PortfolioEntry) => void
  onClose: () => void
  onDelete: (at: number) => void
}

export function PortfolioScreen({ save, selected, onMute, onBack, onOpen, onClose, onDelete }: Props) {
  const savePhoto = async () => {
    if (!selected) return
    const filename = `paragon-parlor-${selected.flashId}.jpg`
    // Native apps (iOS WKWebView / Android WebView): hand the JPEG to the system share sheet,
    // which offers "Save Image" to Photos. Plain <a download> does nothing inside app wrappers.
    try {
      const blob = await (await fetch(selected.thumb)).blob()
      const file = new File([blob], filename, { type: 'image/jpeg' })
      if (
        typeof navigator.share === 'function' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({ files: [file], title: 'Paragon Parlor Tattoo' })
          return
        } catch (err) {
          if (err instanceof DOMException && err.name === 'AbortError') return
          // fall through to download
        }
      }
    } catch {
      // fall through to download
    }
    const link = document.createElement('a')
    link.href = selected.thumb
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  return (
    <div className="screen" data-testid="portfolio-screen">
      <img className="bg-cover" src={assetUrl('bg_lobby.jpg')} alt="" />
      <div className="scrim" />
      <Hud save={save} onMute={onMute} />
      <div className="sheet">
        <div className="panel">
          <h2>PORTFOLIO</h2>
          <p className="meta">Polaroids from 4★ and 5★ finishes, plus any piece you saved by hand.</p>
        </div>
        <div className="scroll polaroid-grid" data-testid="polaroid-grid">
          {save.portfolio.length === 0 ? (
            <div className="panel">
              <p className="meta">Finish a sharp tattoo and the wall starts filling in.</p>
            </div>
          ) : (
            save.portfolio.map((entry) => (
              <button
                key={entry.at}
                type="button"
                className="polaroid"
                data-testid={`polaroid-${entry.at}`}
                onClick={() => onOpen(entry)}
              >
                <img src={entry.thumb} alt={entry.name} />
                <strong>{entry.name}</strong>
                <span className="spot-badge">{bodySpot(entry.spot).label}</span>
                <span className="meta">
                  {'★'.repeat(entry.stars)}
                  {'☆'.repeat(5 - entry.stars)} · ${entry.pay}
                </span>
              </button>
            ))
          )}
        </div>
        <button className="comic-btn cream" data-testid="portfolio-back" onClick={onBack} style={{ marginTop: 10 }}>
          BACK TO LOBBY
        </button>
      </div>
      {selected ? (
        <div className="inspect-modal" data-testid="polaroid-modal">
          <div className="inspect-card">
            <img src={selected.thumb} alt={selected.name} />
            <h3>{selected.name}</h3>
            <p className="meta">
              {bodySpot(selected.spot).label} · {skinTone(selected.tone).label} · {'★'.repeat(selected.stars)} · $
              {selected.pay}
            </p>
            <button className="comic-btn teal" data-testid="save-photo" onClick={() => void savePhoto()}>
              SAVE PHOTO
            </button>
            <button className="comic-btn crimson" data-testid="delete-polaroid" onClick={() => onDelete(selected.at)}>
              DELETE
            </button>
            <button className="comic-btn cream" data-testid="close-polaroid" onClick={onClose}>
              CLOSE
            </button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
