import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { parlorAudio } from './audio'
import { nextWalkIn } from './career'
import { FlashBook } from './components/FlashBook'
import { PayoutScreen } from './components/PayoutScreen'
import { PortfolioScreen } from './components/PortfolioScreen'
import { RushResult } from './components/RushResult'
import { StudioShop } from './components/StudioShop'
import { TitleScreen } from './components/TitleScreen'
import { WalkInScreen } from './components/WalkInScreen'
import { Workbench } from './components/Workbench'
import {
  ASSET_FILES,
  assetUrl,
  bodySpot,
  chapterFlash,
  chapterPackCost,
  flashById,
  inkById,
  PIGMENT_CASE_COST,
  PRO_INKS,
  STARTING_UNLOCKS,
} from './data'
import { loadImage } from './flashProcess'
import { onSessionCompleted, remountIapBars, setMonetizationLifecycleHooks } from './monetization'
import { loadSave, rememberPolaroid, writeSave } from './persist'
import { scoreSession } from './scoring'
import { polaroidFromSnapshot } from './skinTone'
import type {
  BodySpotId,
  FlashChapterId,
  FlashId,
  InkColor,
  Mode,
  PortfolioEntry,
  SaveData,
  ScoreBreakdown,
  Screen,
  Stage,
  UpgradeId,
  WalkIn,
  WorkStats,
} from './types'

export default function App() {
  const [save, setSave] = useState<SaveData>(() => loadSave())
  const [screen, setScreen] = useState<Screen>('boot')
  const [mode, setMode] = useState<Mode | null>(null)
  const [walkIn, setWalkIn] = useState<WalkIn | null>(null)
  const [chosen, setChosen] = useState<FlashId>('panther_rose')
  const [spot, setSpot] = useState<BodySpotId>('arm')
  const [score, setScore] = useState<ScoreBreakdown | null>(null)
  const [snapshot, setSnapshot] = useState('')
  const [bootError, setBootError] = useState('')
  const [rushLeft, setRushLeft] = useState(90)
  const [rushScore, setRushScore] = useState(0)
  const [rushPieces, setRushPieces] = useState(0)
  const [rushCombo, setRushCombo] = useState(1)
  const [rushBest, setRushBest] = useState(1)
  const [stage, setStage] = useState<Stage | null>(null)
  const [shopInk, setShopInk] = useState<InkColor | null>(null)
  const [inspect, setInspect] = useState<PortfolioEntry | null>(null)
  const [pageHidden, setPageHidden] = useState(() => typeof document !== 'undefined' && document.hidden)
  const saveRef = useRef(save)
  const walkInRef = useRef(walkIn)
  const modeRef = useRef(mode)
  const chosenRef = useRef(chosen)
  const spotRef = useRef(spot)
  const rushRef = useRef({ left: rushLeft, combo: rushCombo, pieces: rushPieces, score: rushScore })
  // Mirror the latest state into refs after each commit (never during render) for async callbacks.
  useEffect(() => {
    saveRef.current = save
    walkInRef.current = walkIn
    modeRef.current = mode
    chosenRef.current = chosen
    spotRef.current = spot
    rushRef.current = { left: rushLeft, combo: rushCombo, pieces: rushPieces, score: rushScore }
  })

  const persist = useCallback((next: SaveData) => {
    saveRef.current = next
    setSave(next)
    writeSave(next)
  }, [])

  useEffect(() => {
    parlorAudio.setMuted(save.muted)
  }, [save.muted])

  // Pause game audio while an interstitial is on screen (native apps only).
  useEffect(() => {
    setMonetizationLifecycleHooks({
      pause: () => {
        parlorAudio.stopBuzz()
      },
    })
  }, [])

  // Lobby / Shop mount after boot, so (re)inject the native Remove Ads bar when they appear.
  useEffect(() => {
    if (screen === 'title' || screen === 'shop') remountIapBars()
  }, [screen])

  // Interstitial between sessions: only on the end-of-shift payout or the Weekend Rush results.
  useEffect(() => {
    if (screen === 'payout') onSessionCompleted('shift_complete')
    else if (screen === 'rush-result') onSessionCompleted('rush_complete')
  }, [screen])

  useEffect(() => {
    const onVis = () => setPageHidden(document.hidden)
    const onHide = () => setPageHidden(true)
    const onShow = () => setPageHidden(document.hidden)
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('pagehide', onHide)
    window.addEventListener('pageshow', onShow)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('pageshow', onShow)
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    const bootFiles = [
      ...ASSET_FILES.filter((file) => !file.startsWith('flash_')),
      ...STARTING_UNLOCKS.map((id) => flashById(id).file),
    ]
    Promise.all(bootFiles.map((file) => loadImage(assetUrl(file))))
      .then((images) => {
        if (cancelled) return
        const bad = images.find((img) => img.naturalWidth <= 0)
        if (bad) throw new Error('An asset failed to decode')
        setScreen('title')
        const rest = ASSET_FILES.filter((file) => !bootFiles.includes(file))
        void Promise.all(rest.map((file) => loadImage(assetUrl(file)))).catch(() => undefined)
      })
      .catch((err: unknown) => {
        if (!cancelled) setBootError(err instanceof Error ? err.message : 'Asset load failed')
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    window.__PARLOR__ = {
      screen,
      stage,
      mode,
      cash: save.cash,
      stars: save.stars,
      highScore: save.highScore,
      lineCoverage: 0,
      colorCoverage: 0,
      ink: 1,
      wipe: 0,
      muted: save.muted,
    }
  }, [mode, save.cash, save.highScore, save.muted, save.stars, screen, stage])

  useEffect(() => {
    if (pageHidden || mode !== 'rush' || (screen !== 'walkin' && screen !== 'workbench')) return
    const id = window.setInterval(() => {
      setRushLeft((t) => {
        if (t <= 1) {
          window.clearInterval(id)
          return 0
        }
        return t - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [mode, pageHidden, screen])

  useEffect(() => {
    if (mode === 'rush' && rushLeft === 0 && (screen === 'walkin' || screen === 'workbench')) {
      const next = { ...saveRef.current, highScore: Math.max(saveRef.current.highScore, rushScore) }
      persist(next)
      setScreen('rush-result')
      parlorAudio.cash()
    }
  }, [mode, persist, rushLeft, rushScore, screen])

  const unlockAudio = () => {
    void parlorAudio.unlock()
  }

  const toggleMute = () => {
    unlockAudio()
    parlorAudio.click()
    persist({ ...save, muted: !save.muted })
  }

  const startWalkIn = (nextMode: Mode) => {
    unlockAudio()
    parlorAudio.click()
    const current = saveRef.current
    const incoming = nextWalkIn(current, nextMode === 'rush', nextMode === 'rush' ? 0 : current.walkIns)
    setMode(nextMode)
    setWalkIn(incoming)
    setChosen(incoming.flash.id)
    setSpot(incoming.spot)
    setScore(null)
    setSnapshot('')
    setStage('stamp')
    if (nextMode === 'rush') {
      setRushLeft(90)
      setRushScore(0)
      setRushPieces(0)
      setRushCombo(1)
      setRushBest(1)
    }
    setScreen('walkin')
  }

  const beginWorkbench = () => {
    unlockAudio()
    parlorAudio.click()
    setScreen('workbench')
    setStage('stamp')
  }

  const storePolaroid = useCallback(
    async (breakdown: ScoreBreakdown, shot: string, flashId: FlashId, force = false) => {
      if (!force && breakdown.stars < 4) return
      const currentWalkIn = walkInRef.current
      if (!currentWalkIn) return
      const thumb = await polaroidFromSnapshot(shot)
      const flash = flashById(flashId)
      const entry: PortfolioEntry = {
        flashId,
        name: flash.name,
        stars: breakdown.stars,
        pay: breakdown.total,
        thumb,
        at: Date.now(),
        spot: spotRef.current,
        tone: currentWalkIn.tone,
      }
      const current = saveRef.current
      persist({ ...current, portfolio: rememberPolaroid(current.portfolio, entry) })
    },
    [persist],
  )

  const finishPiece = useCallback(
    (stats: WorkStats, shot: string) => {
      const currentWalkIn = walkInRef.current
      const currentMode = modeRef.current
      if (!currentWalkIn || !currentMode) return
      const flash = flashById(chosenRef.current)
      const rush = rushRef.current
      const breakdown = scoreSession({
        stats,
        flash,
        client: currentWalkIn.client,
        coverUp: currentWalkIn.coverUp,
        chairBonus: saveRef.current.upgrades.includes('chair'),
        rushMult: currentMode === 'rush' ? rush.combo : 1,
        spotMult: bodySpot(spotRef.current).payMult,
        preview: currentWalkIn.preview && chosenRef.current === currentWalkIn.flash.id,
        requestedInk: currentWalkIn.requestedInk,
      })
      parlorAudio.cash()
      if (currentMode === 'rush') {
        const gained = breakdown.total
        const nextCombo = Math.min(4, rush.combo + (breakdown.stars >= 3 ? 1 : 0))
        setRushScore((s) => s + gained)
        setRushPieces((n) => n + 1)
        setRushBest((b) => Math.max(b, nextCombo))
        setRushCombo(nextCombo)
        const current = saveRef.current
        persist({
          ...current,
          cash: current.cash + gained,
          stars: current.stars + breakdown.stars,
          mastery: {
            ...current.mastery,
            [flash.id]: Math.max(current.mastery[flash.id] ?? 0, breakdown.stars),
          },
        })
        void storePolaroid(breakdown, shot, flash.id)
        if (rush.left <= 0) {
          setScreen('rush-result')
          return
        }
        const incoming = nextWalkIn({ ...current, walkIns: current.walkIns + rush.pieces + 1 }, true, rush.pieces + 1)
        setWalkIn(incoming)
        setChosen(incoming.flash.id)
        setSpot(incoming.spot)
        setScreen('walkin')
        setStage('stamp')
        return
      }
      const current = saveRef.current
      persist({
        ...current,
        cash: current.cash + breakdown.total,
        stars: current.stars + breakdown.stars,
        walkIns: current.walkIns + 1,
        mastery: {
          ...current.mastery,
          [flash.id]: Math.max(current.mastery[flash.id] ?? 0, breakdown.stars),
        },
      })
      setScore(breakdown)
      setSnapshot(shot)
      setScreen('payout')
      setStage('reveal')
      void storePolaroid(breakdown, shot, flash.id)
    },
    [persist, storePolaroid],
  )

  const collectPayout = (go: Screen | 'next') => {
    if (!score || !walkIn) return
    if (go === 'next') startWalkIn('career')
    else setScreen(go)
  }

  const savePortfolio = () => {
    if (!score || !snapshot) return
    parlorAudio.click()
    void storePolaroid(score, snapshot, chosen, true)
  }

  const unlockFlash = (id: FlashId) => {
    const flash = flashById(id)
    if (save.unlocked.includes(id) || save.cash < flash.unlockCost) return
    parlorAudio.cash()
    persist({
      ...save,
      cash: save.cash - flash.unlockCost,
      unlocked: [...save.unlocked, id],
    })
  }

  const buyUpgrade = (id: UpgradeId) => {
    const itemCost = { rotary: 120, deepCaps: 140, balm: 160, chair: 180, masterInk: 220 }[id]
    if (save.upgrades.includes(id) || save.cash < itemCost) return
    parlorAudio.cash()
    persist({
      ...save,
      cash: save.cash - itemCost,
      upgrades: [...save.upgrades, id],
    })
  }

  const buyInk = (id: InkColor) => {
    const ink = inkById(id)
    if (!ink.pro || save.unlockedInks.includes(id) || save.cash < ink.cost) return
    parlorAudio.cash()
    persist({
      ...save,
      cash: save.cash - ink.cost,
      unlockedInks: [...save.unlockedInks, id],
    })
  }

  const buyPigmentCase = () => {
    if (PRO_INKS.every((ink) => save.unlockedInks.includes(ink.id)) || save.cash < PIGMENT_CASE_COST) return
    parlorAudio.cash()
    persist({
      ...save,
      cash: save.cash - PIGMENT_CASE_COST,
      unlockedInks: Array.from(new Set([...save.unlockedInks, ...PRO_INKS.map((ink) => ink.id)])),
    })
  }

  const buyPack = (chapter: FlashChapterId) => {
    const cost = chapterPackCost(chapter, save.unlocked)
    const missing = chapterFlash(chapter).filter((piece) => !save.unlocked.includes(piece.id))
    if (!missing.length || save.cash < cost) return
    parlorAudio.cash()
    persist({
      ...save,
      cash: save.cash - cost,
      unlocked: [...save.unlocked, ...missing.map((piece) => piece.id)],
    })
  }

  const selectedFlash = useMemo(() => flashById(chosen), [chosen])

  return (
    <div className="studio">
      <div className="phone">
        {screen === 'boot' ? (
          <div className="boot" data-testid="boot-screen">
            {bootError || 'PARAGON PARLOR'}
          </div>
        ) : null}
        {screen === 'title' ? (
          <TitleScreen
            save={save}
            onMute={toggleMute}
            onPlay={() => startWalkIn('career')}
            onRush={() => startWalkIn('rush')}
            onFlash={() => {
              parlorAudio.click()
              setScreen('flashbook')
            }}
            onShop={() => {
              parlorAudio.click()
              setShopInk(null)
              setScreen('shop')
            }}
            onPortfolio={() => {
              parlorAudio.click()
              setInspect(null)
              setScreen('portfolio')
            }}
          />
        ) : null}
        {screen === 'flashbook' ? (
          <FlashBook
            save={save}
            onMute={toggleMute}
            onBack={() => setScreen('title')}
            onUnlock={unlockFlash}
          />
        ) : null}
        {screen === 'shop' ? (
          <StudioShop
            save={save}
            focusInk={shopInk}
            onMute={toggleMute}
            onBack={() => setScreen('title')}
            onBuy={buyUpgrade}
            onBuyInk={buyInk}
            onBuyCase={buyPigmentCase}
            onBuyPack={buyPack}
          />
        ) : null}
        {screen === 'portfolio' ? (
          <PortfolioScreen
            save={save}
            selected={inspect}
            onMute={toggleMute}
            onBack={() => setScreen('title')}
            onOpen={setInspect}
            onClose={() => setInspect(null)}
            onDelete={(at) => {
              persist({ ...save, portfolio: save.portfolio.filter((entry) => entry.at !== at) })
              setInspect(null)
            }}
          />
        ) : null}
        {screen === 'walkin' && walkIn && mode ? (
          <WalkInScreen
            save={save}
            walkIn={walkIn}
            mode={mode}
            chosen={chosen}
            spot={spot}
            rushLeft={rushLeft}
            combo={rushCombo}
            onMute={toggleMute}
            onChoose={setChosen}
            onSpot={setSpot}
            onStamp={beginWorkbench}
            onBack={() => {
              setMode(null)
              setScreen('title')
            }}
          />
        ) : null}
        {screen === 'workbench' && walkIn && mode ? (
          <Workbench
            save={save}
            walkIn={walkIn}
            flash={selectedFlash}
            spot={spot}
            mode={mode}
            rushLeft={rushLeft}
            combo={rushCombo}
            onMute={toggleMute}
            onSpot={setSpot}
            onBuyInk={buyInk}
            onDone={finishPiece}
          />
        ) : null}
        {screen === 'payout' && walkIn && score ? (
          <PayoutScreen
            save={save}
            walkIn={walkIn}
            flash={selectedFlash}
            score={score}
            snapshot={snapshot}
            onMute={toggleMute}
            onSave={savePortfolio}
            onNext={() => collectPayout('next')}
            onShop={() => collectPayout('shop')}
            onFlash={() => collectPayout('flashbook')}
          />
        ) : null}
        {screen === 'rush-result' ? (
          <RushResult
            save={save}
            score={rushScore}
            pieces={rushPieces}
            bestCombo={rushBest}
            onMute={toggleMute}
            onAgain={() => startWalkIn('rush')}
            onTitle={() => {
              setMode(null)
              setScreen('title')
            }}
          />
        ) : null}
      </div>
    </div>
  )
}
