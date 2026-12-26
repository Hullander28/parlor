import { flashChoices } from '../career'
import { assetUrl } from '../data'
import { Hud } from './Hud'
import type { FlashDef, FlashId, Mode, SaveData, WalkIn } from '../types'

interface Props {
  save: SaveData
  walkIn: WalkIn
  mode: Mode
  chosen: FlashId
  rushLeft?: number
  combo?: number
  onMute: () => void
  onChoose: (id: FlashId) => void
  onStamp: () => void
  onBack: () => void
}

export function WalkInScreen({
  save,
  walkIn,
  mode,
  chosen,
  rushLeft,
  combo,
  onMute,
  onChoose,
  onStamp,
  onBack,
}: Props) {
  const choices: FlashDef[] = flashChoices(save, walkIn.flash.id)
  return (
    <div className="screen" data-testid="walkin-screen">
      <img className="bg-cover" src={assetUrl('bg_lobby.jpg')} alt="" />
      <div className="scrim" />
      <Hud
        save={save}
        onMute={onMute}
        extra={mode === 'rush' ? `${rushLeft ?? 90}s  x${combo ?? 1}` : undefined}
      />
      <div className="client-frame">
        <img src={assetUrl(walkIn.client.file)} alt={walkIn.client.name} />
      </div>
      <div className="speech" data-testid="speech-bubble">
        <strong>{walkIn.client.name}</strong> — {walkIn.request}
        {walkIn.coverUp ? <div className="cover-badge">COVER-UP SPECIAL · 1.5× PAY</div> : null}
      </div>
      <div className="choice-row">
        {choices.map((flash) => (
          <button
            key={flash.id}
            className={`choice-card ${chosen === flash.id ? 'selected' : ''}`}
            data-testid={`flash-choice-${flash.id}`}
            onClick={() => onChoose(flash.id)}
          >
            <img src={assetUrl(flash.file)} alt={flash.name} />
            <h3>{flash.name}</h3>
          </button>
        ))}
      </div>
      <div className="title-actions">
        <button className="comic-btn crimson" data-testid="stamp-stencil" onClick={onStamp}>
          STAMP STENCIL
        </button>
        <button className="comic-btn cream" data-testid="walkin-back" onClick={onBack}>
          BACK TO LOBBY
        </button>
      </div>
    </div>
  )
}
