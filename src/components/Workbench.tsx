import { useEffect, useRef, useState } from 'react'
import { bodySpot, INKS, inkById, skinTone } from '../data'
import { TattooEngine, type EngineHud } from '../engine/tattooEngine'
import { hasUpgrade } from '../persist'
import { Hud } from './Hud'
import { SpotPicker } from './SpotPicker'
import type { BodySpotId, FlashDef, InkColor, Mode, SaveData, WalkIn, WorkStats } from '../types'

interface Props {
  save: SaveData
  walkIn: WalkIn
  flash: FlashDef
  spot: BodySpotId
  mode: Mode
  rushLeft?: number
  combo?: number
  onMute: () => void
  onSpot: (id: BodySpotId) => void
  onBuyInk: (id: InkColor) => void
  onDone: (stats: WorkStats, snapshot: string) => void
}

const EMPTY_HUD: EngineHud = {
  stage: 'stamp',
  ink: 1,
  speed: 0,
  zone: 'idle',
  lineCoverage: 0,
  colorCoverage: 0,
  wipe: 0,
  combo: 0,
  flinch: 'none',
  flinchText: '',
  needleColor: 'black',
  canWipe: false,
  shine: 0,
  rotationDeg: 0,
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  flipX: false,
  spot: 'arm',
  flowBonus: false,
  neededInks: [],
  neededKey: '',
  wrongInk: null,
}

function formatDeg(deg: number): string {
  const rounded = Math.round(deg)
  if (rounded > 0) return `+${rounded}°`
  return `${rounded}°`
}

export function Workbench({
  save,
  walkIn,
  flash,
  spot,
  mode,
  rushLeft,
  combo,
  onMute,
  onSpot,
  onBuyInk,
  onDone,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<TattooEngine | null>(null)
  const onDoneRef = useRef(onDone)
  const [hud, setHud] = useState<EngineHud>(EMPTY_HUD)
  const [ready, setReady] = useState(false)
  const [previewInk, setPreviewInk] = useState<InkColor | null>(null)
  useEffect(() => {
    onDoneRef.current = onDone
  })
  const upgradeKey = save.upgrades.join(',')
  const inkKey = save.unlockedInks.join(',')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    setReady(false)
    setHud(EMPTY_HUD)
    const engine = new TattooEngine({
      canvas,
      flash,
      spot,
      skinTone: walkIn.tone,
      unlockedInks: save.unlockedInks,
      requestedInk: walkIn.requestedInk,
      coverUp: walkIn.coverUp,
      flinches: walkIn.client.flinches && mode === 'career',
      rush: mode === 'rush',
      upgrades: {
        rotary: hasUpgrade(save, 'rotary'),
        deepCaps: hasUpgrade(save, 'deepCaps'),
        balm: hasUpgrade(save, 'balm'),
        masterInk: hasUpgrade(save, 'masterInk'),
      },
      onHud: setHud,
      onComplete: (stats, snapshot) => onDoneRef.current(stats, snapshot),
    })
    engineRef.current = engine
    let alive = true
    engine.start().then(() => {
      if (!alive) return
      setReady(true)
    }).catch(() => {
      if (!alive) return
      setReady(false)
    })
    return () => {
      alive = false
      engine.dispose()
      engineRef.current = null
    }
    // Restart only when the piece identity or machine upgrades change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flash.id, mode, walkIn.client.flinches, walkIn.coverUp, walkIn.tone, upgradeKey])

  useEffect(() => {
    void engineRef.current?.setBodySpot(spot)
  }, [spot])

  useEffect(() => {
    engineRef.current?.setUnlockedInks(save.unlockedInks)
  }, [inkKey, save.unlockedInks])

  const placing = hud.stage === 'stamp'
  const stageLabel =
    hud.stage === 'stamp'
      ? 'PLACE STENCIL'
      : hud.stage === 'linework'
        ? 'LINEWORK'
        : hud.stage === 'shader'
          ? mode === 'rush'
            ? 'QUICK INK'
            : 'SHADER'
          : hud.stage === 'wipe'
            ? 'WIPE'
            : 'REVEAL'
  const preview = previewInk ? inkById(previewInk) : null

  return (
    <div
      className="screen workbench"
      data-testid="workbench-screen"
      data-stage={hud.stage}
      data-line={hud.lineCoverage.toFixed(3)}
      data-color={hud.colorCoverage.toFixed(3)}
      data-ink={hud.ink.toFixed(3)}
      data-wipe={hud.wipe.toFixed(3)}
      data-rot={hud.rotationDeg.toFixed(1)}
      data-scale={hud.scale.toFixed(3)}
      data-ox={hud.offsetX.toFixed(1)}
      data-oy={hud.offsetY.toFixed(1)}
      data-flip={hud.flipX ? '1' : '0'}
      data-spot={hud.spot}
      data-flow={hud.flowBonus ? '1' : '0'}
      data-needle={hud.needleColor}
      data-needed={hud.neededKey}
      data-wrong={hud.wrongInk ?? ''}
      data-tone={walkIn.tone}
    >
      <Hud
        save={save}
        onMute={onMute}
        extra={mode === 'rush' ? `${rushLeft ?? 90}s  x${combo ?? 1}` : undefined}
      />
      <div className="work-top">
        <div className="stage-label" data-testid="stage-label">
          {stageLabel}
        </div>
        <div className="tiny">
          {walkIn.client.name} · {flash.name} · {bodySpot(spot).label} · {skinTone(walkIn.tone).label}
          {walkIn.coverUp ? ' · COVER-UP' : ''}
          {walkIn.requestedInk ? ` · Requested: ${inkById(walkIn.requestedInk).name}` : ''}
          {hud.ink < 0.12 ? ' · DIP AN INK CAP' : ''}
        </div>
      </div>
      <div className={`canvas-wrap ${placing ? 'placing' : 'stamp-pop'}`}>
        <canvas ref={canvasRef} data-testid="tattoo-canvas" />
        {placing ? (
          <div className="place-hint" data-testid="place-hint">
            {mode === 'rush' ? 'CENTERED · NUDGE OR STAMP' : 'DRAG · TWIST · PINCH'}
          </div>
        ) : null}
        {placing ? (
          <div className={`flow-pill ${hud.flowBonus ? 'on' : ''}`} data-testid="flow-bonus">
            {hud.flowBonus ? 'Flow Bonus +15%' : 'Flow Zone'}
          </div>
        ) : null}
        {hud.flinch !== 'none' ? (
          <div className="warn-bubble" data-testid="flinch-bubble">
            {hud.flinchText}
          </div>
        ) : null}
        {hud.canWipe && hud.stage !== 'wipe' && hud.stage !== 'reveal' ? (
          <div className="warn-bubble" style={{ top: 'auto', bottom: 10 }}>
            SWIPE TO WIPE!
          </div>
        ) : null}
        {hud.stage === 'wipe' ? (
          <div className="warn-bubble" data-testid="wipe-prompt">
            SWIPE TO WIPE!
          </div>
        ) : null}
      </div>
      {placing ? (
        <SpotPicker requested={walkIn.spot} selected={spot} onSelect={onSpot} />
      ) : null}
      {placing ? (
        <div className="place-panel" data-testid="place-panel">
          <div className="place-row">
            <span className="place-label">ROTATE</span>
            <button
              className="nudge-btn"
              data-testid="nudge-minus"
              type="button"
              onClick={() => engineRef.current?.nudgeRotation(-15)}
            >
              −15°
            </button>
            <input
              className="place-slider"
              data-testid="rotate-slider"
              type="range"
              min={-180}
              max={180}
              step={1}
              value={Math.round(hud.rotationDeg)}
              aria-label="Stencil rotation"
              onChange={(e) => engineRef.current?.setRotation(Number(e.target.value))}
            />
            <button
              className="nudge-btn"
              data-testid="nudge-plus"
              type="button"
              onClick={() => engineRef.current?.nudgeRotation(15)}
            >
              +15°
            </button>
            <span className="place-readout" data-testid="rotate-readout">
              {formatDeg(hud.rotationDeg)}
            </span>
          </div>
          <div className="place-row">
            <span className="place-label">SIZE</span>
            <input
              className="place-slider"
              data-testid="size-slider"
              type="range"
              min={0.7}
              max={1.35}
              step={0.01}
              value={hud.scale}
              aria-label="Stencil size"
              onChange={(e) => engineRef.current?.setScale(Number(e.target.value))}
            />
            <span className="place-readout" data-testid="size-readout">
              {hud.scale.toFixed(2)}×
            </span>
            <button
              className={`nudge-btn flip ${hud.flipX ? 'on' : ''}`}
              data-testid="stencil-flip"
              type="button"
              aria-pressed={hud.flipX}
              onClick={() => engineRef.current?.toggleFlip()}
            >
              ⇄ Flip
            </button>
            <button
              className="nudge-btn reset"
              data-testid="placement-reset"
              type="button"
              onClick={() => engineRef.current?.resetPlacement()}
            >
              RESET
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="meters">
            <div className="meter">
              <label>SPEED · {hud.zone.toUpperCase()}</label>
              <div className="bar">
                <span
                  className={`zone-${hud.zone}`}
                  style={{ width: `${Math.min(100, hud.speed / 4)}%` }}
                />
              </div>
            </div>
            <div className="meter">
              <label>NEEDLE INK</label>
              <div className="bar">
                <span className="ink-fill" style={{ width: `${Math.round(hud.ink * 100)}%` }} />
              </div>
            </div>
          </div>
          <div className="tray" data-testid="ink-tray">
            {INKS.map((ink) => {
              const open = save.unlockedInks.includes(ink.id)
              const needed = hud.stage === 'shader' && open && hud.neededInks.includes(ink.id)
              return (
                <button
                  key={ink.id}
                  className={`ink-cap ${ink.id} ${hud.needleColor === ink.id ? 'hot' : ''} ${open ? '' : 'locked'} ${needed ? 'needed' : ''}`}
                  data-needed={needed ? '1' : '0'}
                  data-testid={`ink-${ink.id}`}
                  aria-label={open ? `${ink.name} ink cap${needed ? ', used on this piece' : ''}` : `${ink.name} locked`}
                  onClick={() => {
                    if (open) engineRef.current?.dip(ink.id)
                    else setPreviewInk(ink.id)
                  }}
                />
              )
            })}
          </div>
          {preview ? (
            <div className="ink-preview" data-testid="ink-preview">
              <strong>{preview.name}</strong>
              <span className="meta">Pro pigment · ${preview.cost}</span>
              <button
                className="comic-btn gold"
                data-testid="preview-buy-ink"
                disabled={save.cash < preview.cost}
                onClick={() => {
                  onBuyInk(preview.id)
                  setPreviewInk(null)
                }}
              >
                UNLOCK ${preview.cost}
              </button>
              <button className="comic-btn cream" data-testid="preview-close" onClick={() => setPreviewInk(null)}>
                CLOSE
              </button>
            </div>
          ) : null}
        </>
      )}
      {!ready || placing ? (
        <div className="title-actions place-stamp">
          <button
            className="comic-btn crimson"
            data-testid="stamp-on-arm"
            disabled={!ready}
            onClick={() => engineRef.current?.stamp()}
          >
            STAMP STENCIL
          </button>
        </div>
      ) : (
        <div className="machine-row">
          <button
            className={`machine-btn ${hud.stage === 'linework' ? 'on' : ''}`}
            data-testid="machine-liner"
            onClick={() => engineRef.current?.setMachine('liner')}
          >
            LINER
          </button>
          <button
            className={`machine-btn ${hud.stage === 'shader' ? 'on' : ''}`}
            data-testid="machine-shader"
            onClick={() => engineRef.current?.setMachine('shader')}
          >
            SHADER
          </button>
          <button
            className="comic-btn gold"
            data-testid="wipe-reveal"
            disabled={!hud.canWipe || hud.stage === 'wipe' || hud.stage === 'reveal'}
            onClick={() => engineRef.current?.requestWipe()}
            style={{ gridColumn: '1 / -1', fontSize: 24 }}
          >
            WIPE & REVEAL
          </button>
        </div>
      )}
    </div>
  )
}
