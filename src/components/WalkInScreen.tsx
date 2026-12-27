import { flashChoices, toneLabel } from '../career'
import { assetUrl, bodySpot, inkById } from '../data'
import { Hud } from './Hud'
import { SpotPicker } from './SpotPicker'
import type { BodySpotId, FlashDef, FlashId, Mode, SaveData, WalkIn } from '../types'

interface Props {
  save: SaveData
  walkIn: WalkIn
  mode: Mode
  chosen: FlashId
  spot: BodySpotId
  rushLeft?: number
  combo?: number
  onMute: () => void
  onChoose: (id: FlashId) => void
  onSpot: (id: BodySpotId) => void
  onStamp: () => void
  onBack: () => void
}

export function WalkInScreen({
  save,
  walkIn,
  mode,
  chosen,
  spot,
  rushLeft,
  combo,
  onMute,
  onChoose,
  onSpot,
  onStamp,
  onBack,
}: Props) {
  const choices: FlashDef[] = flashChoices(save, walkIn.flash.id)
  const asked = bodySpot(walkIn.spot)
  return (
    <div className="screen walkin" data-testid="walkin-screen">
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
        <div className="badge-row">
          <div className="spot-badge" data-testid="spot-badge">
            {asked.label} · {asked.payMult.toFixed(1)}×
          </div>
          <div className="tone-badge" data-testid="tone-badge">
            {toneLabel(walkIn.tone)}
          </div>
          {walkIn.requestedInk ? (
            <div className="ink-request" data-testid="ink-request">
              Requested: {inkById(walkIn.requestedInk).name}
            </div>
          ) : null}
          {walkIn.preview ? (
            <div className="cover-badge">
              {walkIn.client.id === 'vip' ? 'VIP PREVIEW' : 'FLASH PREVIEW'} · 1.25× PAY
            </div>
          ) : null}
          {walkIn.coverUp ? <div className="cover-badge">COVER-UP SPECIAL · 1.5× PAY</div> : null}
        </div>
      </div>
      <SpotPicker requested={walkIn.spot} selected={spot} onSelect={onSpot} />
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
            {!save.unlocked.includes(flash.id) ? (
              <div className="meta">{walkIn.client.id === 'vip' ? 'VIP PREVIEW' : 'FLASH PREVIEW'}</div>
            ) : null}
          </button>
        ))}
      </div>
      <div className="title-actions">
        <button className="comic-btn crimson" data-testid="stamp-stencil" onClick={onStamp}>
          PLACE STENCIL
        </button>
        <button className="comic-btn cream" data-testid="walkin-back" onClick={onBack}>
          BACK TO LOBBY
        </button>
      </div>
    </div>
  )
}
