import { useEffect, useRef, useState } from 'react'
import { TattooEngine, type EngineHud } from '../engine/tattooEngine'
import { hasUpgrade } from '../persist'
import { Hud } from './Hud'
import type { FlashDef, InkColor, Mode, SaveData, WalkIn, WorkStats } from '../types'

interface Props {
  save: SaveData
  walkIn: WalkIn
  flash: FlashDef
  mode: Mode
  rushLeft?: number
  combo?: number
  onMute: () => void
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
}

export function Workbench({ save, walkIn, flash, mode, rushLeft, combo, onMute, onDone }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<TattooEngine | null>(null)
  const onDoneRef = useRef(onDone)
  const [hud, setHud] = useState<EngineHud>(EMPTY_HUD)
  const [ready, setReady] = useState(false)
  onDoneRef.current = onDone
  const upgradeKey = save.upgrades.join(',')

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    setReady(false)
    setHud(EMPTY_HUD)
    const engine = new TattooEngine({
      canvas,
      flash,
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
      engine.stamp()
    })
    return () => {
      alive = false
      engine.dispose()
      engineRef.current = null
    }
    // Restart only when the piece identity or machine upgrades change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flash.id, mode, walkIn.client.flinches, walkIn.coverUp, upgradeKey])

  const colors: InkColor[] = ['black', 'crimson', 'teal', 'gold']
  const used = flash.colors
  const stageLabel =
    hud.stage === 'stamp'
      ? 'STENCIL'
      : hud.stage === 'linework'
        ? 'LINEWORK'
        : hud.stage === 'shader'
          ? mode === 'rush'
            ? 'QUICK INK'
            : 'SHADER'
          : hud.stage === 'wipe'
            ? 'WIPE'
            : 'REVEAL'

  return (
    <div
      className="screen workbench"
      data-testid="workbench-screen"
      data-stage={hud.stage}
      data-line={hud.lineCoverage.toFixed(3)}
      data-color={hud.colorCoverage.toFixed(3)}
      data-ink={hud.ink.toFixed(3)}
      data-wipe={hud.wipe.toFixed(3)}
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
          {walkIn.client.name} · {flash.name}
          {walkIn.coverUp ? ' · COVER-UP' : ''}
          {hud.ink < 0.12 ? ' · DIP AN INK CAP' : ''}
        </div>
      </div>
      <div className={`canvas-wrap ${hud.stage !== 'stamp' ? 'stamp-pop' : ''}`}>
        <canvas ref={canvasRef} data-testid="tattoo-canvas" />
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
      <div className="tray">
        {colors.map((color) => (
          <button
            key={color}
            className={`ink-cap ${color} ${hud.needleColor === color ? 'hot' : ''}`}
            data-testid={`ink-${color}`}
            aria-label={`${color} ink cap`}
            style={{ opacity: used.includes(color) || color === 'black' ? 1 : 0.45 }}
            onClick={() => engineRef.current?.dip(color)}
          />
        ))}
      </div>
      {!ready || hud.stage === 'stamp' ? (
        <div className="title-actions">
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
