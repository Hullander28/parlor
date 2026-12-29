import puppeteer from 'puppeteer-core'
import { mkdirSync, readdirSync } from 'node:fs'

const BASE = process.env.PARLOR_URL ?? 'http://127.0.0.1:4173'
const OUT = '/tmp/parlor-smoke'
mkdirSync(OUT, { recursive: true })

const FLASH_ASSETS = readdirSync(new URL('../public/assets', import.meta.url))
  .filter((file) => file.startsWith('flash_') && file.endsWith('.jpg'))
  .sort()

const ASSETS = [
  'bg_lobby.jpg',
  'arm_canvas.jpg',
  'back_canvas.jpg',
  'leg_canvas.jpg',
  'client_skater.jpg',
  'client_biker.jpg',
  'client_vip.jpg',
  ...FLASH_ASSETS,
]

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms))
}

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png` })
}

async function sweepCanvas(page, { dipEvery = 8 } = {}) {
  const canvas = await page.$('[data-testid="tattoo-canvas"]')
  if (!canvas) return false
  const box = await canvas.boundingBox()
  if (!box) throw new Error('canvas box missing')
  const left = box.x + box.width * 0.18
  const right = box.x + box.width * 0.82
  const top = box.y + box.height * 0.18
  const bottom = box.y + box.height * 0.82
  let stroke = 0
  for (let y = top; y <= bottom; y += 10) {
    const yJitter = y + ((stroke % 2) * 2)
    await page.mouse.move(left, yJitter)
    await page.mouse.down()
    const steps = 18
    for (let i = 1; i <= steps; i++) {
      const x = left + ((right - left) * i) / steps
      await page.mouse.move(x, yJitter + Math.sin(i / 2) * 1.5)
    }
    await page.mouse.up()
    stroke++
    const screen = await page.$('[data-testid="workbench-screen"]')
    if (!screen) return true
    const ink = await page.$eval('[data-testid="workbench-screen"]', (el) => Number(el.getAttribute('data-ink') || '1'))
    if (ink < 0.35 || stroke % dipEvery === 0) {
      const needle = await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-needle') || 'black')
      const cap = `[data-testid="ink-${needle}"]`
      if (await page.$(cap)) await page.click(cap)
    }
  }
  return true
}

async function setRange(page, selector, value) {
  await page.$eval(
    selector,
    (el, next) => {
      const input = el
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
      setter?.call(input, String(next))
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('change', { bubbles: true }))
    },
    value,
  )
}

async function placeStencil(page, { rotate = 35, scale = 1.12, drag = true, flip = false } = {}) {
  await waitFor(
    page,
    async () => (await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-stage'))) === 'stamp',
    10000,
    'stencil placement',
  )
  if (drag) {
    const canvas = await page.$('[data-testid="tattoo-canvas"]')
    const box = await canvas.boundingBox()
    if (!box) throw new Error('canvas box missing during placement')
    const startX = box.x + box.width * 0.5
    const startY = box.y + box.height * 0.5
    const beforeX = Number(await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-ox')))
    const beforeY = Number(await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-oy')))
    await page.mouse.move(startX, startY)
    await page.mouse.down()
    await page.mouse.move(startX + 28, startY + 16, { steps: 8 })
    await page.mouse.up()
    await sleep(80)
    const afterX = Number(await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-ox')))
    const afterY = Number(await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-oy')))
    if (Math.hypot(afterX - beforeX, afterY - beforeY) < 8) {
      throw new Error(`Stencil drag did not move placement (${beforeX},${beforeY}) -> (${afterX},${afterY})`)
    }
  }
  await setRange(page, '[data-testid="rotate-slider"]', rotate)
  await waitFor(
    page,
    async () => Math.abs(Number(await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-rot'))) - rotate) < 0.6,
    4000,
    'rotation',
  )
  const readout = await page.$eval('[data-testid="rotate-readout"]', (el) => el.textContent || '')
  if (!readout.includes(String(rotate))) throw new Error(`Rotate readout missing ${rotate}: ${readout}`)
  await setRange(page, '[data-testid="size-slider"]', scale)
  await waitFor(
    page,
    async () => Math.abs(Number(await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-scale'))) - scale) < 0.02,
    4000,
    'scale',
  )
  if (flip) {
    await page.click('[data-testid="stencil-flip"]')
    await waitFor(
      page,
      async () => (await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-flip'))) === '1',
      4000,
      'flip',
    )
  }
  await page.click('[data-testid="stamp-on-arm"]')
}

async function finishPiece(page, label) {
  await waitFor(
    page,
    async () => {
      const stage = await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-stage'))
      return stage === 'linework' || stage === 'shader'
    },
    10000,
    `${label} stamp`,
  )
  const lineworkStage = await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-stage'))
  if (lineworkStage === 'linework') {
    await page.click('[data-testid="ink-black"]')
    for (let pass = 0; pass < 4; pass++) {
      await sweepCanvas(page)
      const stage = await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-stage'))
      const line = Number(await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-line')))
      console.log(label, 'linework pass', pass, stage, line)
      if (stage === 'shader' || line >= 0.85) break
    }
  }
  await waitFor(
    page,
    async () => {
      const stage = await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-stage'))
      return stage === 'shader' || stage === 'wipe' || stage === 'reveal'
    },
    8000,
    `${label} shader`,
  )
  await page.click('[data-testid="machine-shader"]').catch(() => {})
  for (let pass = 0; pass < 5; pass++) {
    const needed = (await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-needed') || ''))
      .split(',')
      .map((id) => id.trim())
      .filter((id) => id && id !== 'black')
    const palette = needed.length ? [...needed, 'black'] : ['crimson', 'gold', 'emerald', 'black']
    for (const ink of palette) {
      const cap = `[data-testid="ink-${ink}"]`
      if (await page.$(cap)) await page.click(cap)
      await sweepCanvas(page, { dipEvery: 6 })
    }
    const color = Number(await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-color')))
    const canWipe = await page.$('[data-testid="wipe-reveal"]:not([disabled])')
    console.log(label, 'shader pass', pass, color, Boolean(canWipe), palette.join('+'))
    if (canWipe || color >= 0.85) break
  }
  await waitFor(
    page,
    async () => page.evaluate(() => {
      const btn = document.querySelector('[data-testid="wipe-reveal"]')
      return btn instanceof HTMLButtonElement && !btn.disabled
    }),
    10000,
    `${label} wipe trigger`,
  )
  await page.evaluate(() => {
    const btn = document.querySelector('[data-testid="wipe-reveal"]')
    if (!(btn instanceof HTMLButtonElement) || btn.disabled) throw new Error('wipe button unavailable')
    btn.click()
  })
  await waitFor(
    page,
    async () => (await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-stage'))) === 'wipe',
    4000,
    `${label} wipe stage`,
  )
  for (let i = 0; i < 8; i++) {
    if (await page.$('[data-testid="payout-screen"]')) break
    await sweepCanvas(page, { dipEvery: 99 })
  }
  await page.waitForSelector('[data-testid="payout-screen"]', { timeout: 12000 })
  const snapOk = await page.$eval('[data-testid="payout-snapshot"]', (img) => img instanceof HTMLImageElement && img.naturalWidth > 0)
  if (!snapOk) throw new Error(`${label} payout snapshot missing`)
}

async function waitFor(page, fn, timeout = 12000, label = 'condition') {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (await fn()) return
    await sleep(120)
  }
  throw new Error(`Timed out waiting for ${label}`)
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--disable-gpu', '--window-size=390,844'],
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })

  const errors = []
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`)
  })

  await page.goto(BASE, { waitUntil: 'networkidle0' })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle0' })
  await page.waitForSelector('[data-testid="title-screen"]', { timeout: 15000 })
  await shot(page, '01-title')

  const assetReport = await page.evaluate(async (files) => {
    const results = []
    for (const file of files) {
      const img = new Image()
      img.src = `./assets/${file}`
      await img.decode().catch(() => {})
      results.push({ file, w: img.naturalWidth, h: img.naturalHeight })
    }
    return results
  }, ASSETS)
  for (const row of assetReport) {
    if (!(row.w > 0)) throw new Error(`Asset failed: ${row.file}`)
  }

  await page.click('[data-testid="flash-book"]')
  await page.waitForSelector('[data-testid="flashbook-screen"]')
  await shot(page, '02-flashbook')
  const flashCount = await page.$$eval('[data-testid^="flash-card-"]', (els) => els.length)
  if (flashCount !== 60) throw new Error(`Expected 60 flash cards, got ${flashCount}`)
  const flashBadge = await page.$eval('[data-testid="flash-count"]', (el) => el.textContent || '')
  if (!flashBadge.includes('8 / 60')) throw new Error(`Expected starter badge 8 / 60, got ${flashBadge}`)
  const chapterTabs = await page.$$eval('.chapter-tab', (els) => els.length)
  if (chapterTabs !== 7) throw new Error(`Expected All + 6 chapter tabs, got ${chapterTabs}`)
  if (FLASH_ASSETS.length !== 60) throw new Error(`Expected 60 flash files, got ${FLASH_ASSETS.length}`)
  await page.click('[data-testid="chapter-japanese"]')
  const japaneseCount = await page.$$eval('[data-testid^="flash-card-"]', (els) => els.length)
  if (japaneseCount !== 10) throw new Error(`Japanese chapter should show 10 pieces, got ${japaneseCount}`)
  await page.click('[data-testid="chapter-all"]')
  await page.click('[data-testid="flash-back"]')
  await page.waitForSelector('[data-testid="title-screen"]')

  await page.click('[data-testid="studio-shop"]')
  await page.waitForSelector('[data-testid="shop-screen"]')
  await shot(page, '03-shop')
  const upgradeCount = await page.$$eval('[data-testid^="upgrade-"]', (els) => els.length)
  if (upgradeCount !== 5) throw new Error(`Expected 5 upgrades, got ${upgradeCount}`)
  const packCount = await page.$$eval('[data-testid^="pack-"]', (els) => els.length)
  if (packCount !== 6) throw new Error(`Expected 6 chapter packs, got ${packCount}`)
  const inkShopCount = await page.$$eval('[data-testid^="ink-shop-"]', (els) => els.length)
  if (inkShopCount !== 8) throw new Error(`Expected 8 pro inks, got ${inkShopCount}`)
  await page.click('[data-testid="shop-back"]')
  await page.waitForSelector('[data-testid="title-screen"]')

  await page.click('[data-testid="portfolio"]')
  await page.waitForSelector('[data-testid="portfolio-screen"]')
  await shot(page, '03b-portfolio')
  await page.click('[data-testid="portfolio-back"]')
  await page.waitForSelector('[data-testid="title-screen"]')

  await page.click('[data-testid="weekend-rush"]')
  await page.waitForSelector('[data-testid="walkin-screen"]')
  await shot(page, '04-rush-walkin')
  await page.click('[data-testid="walkin-back"]')
  await page.waitForSelector('[data-testid="title-screen"]')

  await page.click('[data-testid="play-shift"]')
  await page.waitForSelector('[data-testid="walkin-screen"]')
  await shot(page, '05-walkin')
  const firstBadge = await page.$eval('[data-testid="spot-badge"]', (el) => el.textContent || '')
  if (!firstBadge.includes('FOREARM')) throw new Error(`First walk-in should be forearm, got ${firstBadge}`)
  const toneBadge = await page.$eval('[data-testid="tone-badge"]', (el) => el.textContent || '')
  if (!toneBadge.trim()) throw new Error('Walk-in tone badge missing')
  await page.click('[data-testid="stamp-stencil"]')
  await page.waitForSelector('[data-testid="workbench-screen"]')
  await shot(page, '06-place')
  const flowReady = await page.$('[data-testid="flow-bonus"]')
  if (!flowReady) throw new Error('Flow zone pill missing')
  const flowOn = await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-flow'))
  if (flowOn !== '1') throw new Error(`Default forearm placement should sit in the flow zone, got ${flowOn}`)
  await placeStencil(page, { rotate: 35, scale: 1.12, drag: true })
  await waitFor(
    page,
    async () => (await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-stage'))) === 'linework',
    8000,
    'linework after stamp',
  )
  const trayCount = await page.$$eval('[data-testid="ink-tray"] .ink-cap', (els) => els.length)
  if (trayCount !== 12) throw new Error(`Expected 12 ink caps, got ${trayCount}`)
  const lockedTeal = await page.$('[data-testid="ink-teal"].locked')
  if (!lockedTeal) throw new Error('Pro teal ink should start locked in the tray')
  await finishPiece(page, 'arm')
  await shot(page, '10-payout')
  const stars = await page.$$eval('[data-testid="star-row"] .star.on', (els) => els.length)
  if (stars < 1) throw new Error('No stars on payout')
  const cash = await page.$eval('[data-testid="cash-pill"]', (el) => Number((el.textContent || '').replace(/[^0-9]/g, '')))
  if (!(cash > 0)) throw new Error(`Payout cash did not update, got ${cash}`)
  if (stars >= 4) {
    await waitFor(
      page,
      async () =>
        page.evaluate(() => {
          const raw = localStorage.getItem('parlor-save-v1')
          const parsed = raw ? JSON.parse(raw) : { portfolio: [] }
          return Array.isArray(parsed.portfolio) && parsed.portfolio.length > 0
        }),
      6000,
      'portfolio polaroid',
    )
  }

  await page.click('[data-testid="next-walkin"]')
  await page.waitForSelector('[data-testid="walkin-screen"]')
  const backBadge = await page.$eval('[data-testid="spot-badge"]', (el) => el.textContent || '')
  if (!backBadge.includes('UPPER BACK') || !backBadge.includes('1.4')) {
    throw new Error(`Second walk-in should be upper back, got ${backBadge}`)
  }
  await page.click('[data-testid="stamp-stencil"]')
  await page.waitForSelector('[data-testid="workbench-screen"]')
  await waitFor(
    page,
    async () => (await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-spot'))) === 'back',
    8000,
    'back canvas',
  )
  await shot(page, '10b-back-place')
  await placeStencil(page, { rotate: 35, scale: 1.05, drag: true, flip: true })
  await finishPiece(page, 'back')
  await shot(page, '10c-back-payout')

  await page.click('[data-testid="next-walkin"]')
  await page.waitForSelector('[data-testid="walkin-screen"]')
  const legBadge = await page.$eval('[data-testid="spot-badge"]', (el) => el.textContent || '')
  if (!legBadge.includes('LOWER LEG') || !legBadge.includes('1.2')) {
    throw new Error(`Third walk-in should be lower leg, got ${legBadge}`)
  }
  await page.click('[data-testid="stamp-stencil"]')
  await page.waitForSelector('[data-testid="workbench-screen"]')
  await waitFor(
    page,
    async () => (await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-spot'))) === 'leg',
    8000,
    'leg canvas',
  )
  await shot(page, '10d-leg-place')
  await placeStencil(page, { rotate: -35, scale: 0.9, drag: true, flip: true })
  await finishPiece(page, 'leg')
  await shot(page, '10e-leg-payout')

  await page.click('[data-testid="next-walkin"]')
  await page.waitForSelector('[data-testid="walkin-screen"]')
  await page.click('[data-testid="walkin-back"]')
  await page.waitForSelector('[data-testid="title-screen"]')

  await page.click('[data-testid="weekend-rush"]')
  await page.waitForSelector('[data-testid="walkin-screen"]')
  await page.click('[data-testid="stamp-stencil"]')
  await page.waitForSelector('[data-testid="workbench-screen"]')
  await waitFor(
    page,
    async () => (await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-stage'))) === 'stamp',
    8000,
    'rush placement',
  )
  const rushRot = Number(await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-rot')))
  const rushScale = Number(await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-scale')))
  if (Math.abs(rushRot) > 0.1 || Math.abs(rushScale - 1) > 0.01) {
    throw new Error(`Rush stencil should start centered, got rot ${rushRot} scale ${rushScale}`)
  }
  await page.click('[data-testid="stamp-on-arm"]')
  await waitFor(
    page,
    async () => (await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-stage'))) === 'shader',
    8000,
    'rush ink stage',
  )
  await shot(page, '11-rush-workbench')
  for (let pass = 0; pass < 4; pass++) {
    const needed = (await page.$eval('[data-testid="workbench-screen"]', (el) => el.getAttribute('data-needed') || 'black'))
      .split(',')
      .map((id) => id.trim())
      .filter(Boolean)
    for (const ink of needed.length ? needed : ['black']) {
      const cap = `[data-testid="ink-${ink}"]`
      if (await page.$(cap)) await page.click(cap)
      await sweepCanvas(page)
    }
    const canWipe = await page.evaluate(() => {
      const btn = document.querySelector('[data-testid="wipe-reveal"]')
      return btn instanceof HTMLButtonElement && !btn.disabled
    })
    if (canWipe) break
  }
  await page.evaluate(() => {
    const btn = document.querySelector('[data-testid="wipe-reveal"]')
    if (btn instanceof HTMLButtonElement && !btn.disabled) btn.click()
  })
  for (let i = 0; i < 8; i++) {
    if (await page.$('[data-testid="walkin-screen"]')) break
    await sweepCanvas(page, { dipEvery: 99 })
  }
  await waitFor(
    page,
    async () => Boolean(await page.$('[data-testid="walkin-screen"]')),
    10000,
    'rush next walk-in',
  )
  await shot(page, '12-rush-next')

  if (errors.length) {
    console.error(errors.join('\n'))
    throw new Error(`Browser errors: ${errors.length}`)
  }

  console.log(JSON.stringify({ ok: true, assets: assetReport, stars, errors }, null, 2))
  await browser.close()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
