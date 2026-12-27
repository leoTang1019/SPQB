import { chromium } from 'playwright-core'
import { build } from 'esbuild'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import path from 'node:path'

const out = await build({ entryPoints: ['src/data.ts'], bundle: true, format: 'cjs', platform: 'node', write: false })
const mod = { exports: {} }
new Function('module', 'exports', out.outputFiles[0].text)(mod, mod.exports)
const data = mod.exports
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const URL = pathToFileURL(path.join(process.cwd(), 'index.html')).href
const OUTDIR = process.argv[2] || 'reports/visual/before'
const MODE = process.argv[3] || 'all'
mkdirSync(OUTDIR, { recursive: true })

function rich(cleared = 30) {
  const s = data.fresh()
  s.cleared = cleared
  s.coins = 4820
  s.jade = 160
  s.starTokens = 12
  s.chapterSeals = 3
  s.levels = [12, 9, 8, 7, 6, 5, 4, 3, 2]
  s.unlockedUnits = [0, 1, 2, 3, 4, 5, 6, 7, 8]
  s.skills = data.stars.map((_, i) => [2, 1, 0, 3, 0, 2, 0, 1, 0, 0, 0, 2, 1, 0, 0, 0, 2, 0, 1, 0, 0, 0, 0][i] ?? 0)
  s.loadout = [0, 3, 1, 10, 12]
  s.owned = [...data.tools.map((_, i) => i), ...data.talismans.map((_, i) => 10 + i)]
  s.ownedTools = data.tools.map((_, i) => i)
  s.best = data.stages.map((_, i) => i < cleared ? 62 + i * 2 : 0)
  s.hardBest = data.stages.map((_, i) => i < Math.max(12, cleared - 6) ? 68 + i : 0)
  s.nightmareBest = data.stages.map((_, i) => i < 8 ? 78 + i : 0)
  s.seals = [1, 0, 0]
  s.fragments = [3, 4, 3]
  s.fragLevels = [2, 1, 0]
  s.tutorial = 6
  s.battles = 52
  s.wins = 38
  s.totalKills = 980
  s.bossKills = Math.min(3, Math.floor(cleared / 12))
  s.endlessBestWave = 20
  s.endlessBest = 610
  s.daily = { date: data.todayKey(), progress: [1, 42, 2, 0, 1, 3], claimed: [true, false, false, false, false, false] }
  s.mailClaimed = ['welcome']
  s.shopClaimed = [`daily-${data.todayKey()}-daily-wage`]
  s.achievements = ['first-win']
  s.codex = { enemies: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], bosses: [0, 1] }
  return s
}
function complete() {
  const s = rich(36)
  s.best = data.stages.map((_, i) => 60 + i * 2)
  s.hardBest = data.stages.map((_, i) => 64 + i)
  s.nightmareBest = data.stages.map((_, i) => 74 + i)
  s.seals = [1, 1, 0]
  s.chapterSeals = 2
  s.mailClaimed = ['welcome', 'vol-1']
  s.achievements = ['first-win', 'clear-12']
  s.shopClaimed = [`daily-${data.todayKey()}-daily-wage`]
  return s
}
const profile = (slots, active = 0) => ({ version: 1, active, slots })

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--allow-file-access-from-files'] })
const errors = []

async function makePage(save, viewport = { width: 1440, height: 810 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, hasTouch: true })
  const page = await context.newPage()
  page.on('pageerror', e => errors.push(e.message))
  await page.addInitScript(() => {
    let t = 100, cb
    window.requestAnimationFrame = f => { cb = f; return 1 }
    window.framesFor = n => { for (let j = 0; j < n; j++) cb?.(t += 100) }
    const Original = window.Audio
    window.Audio = class extends Original { constructor() { super(); window.__tracks = window.__tracks || []; window.__tracks.push(this) } }
    Math.random = () => .317
  })
  await page.goto(URL)
  await page.evaluate(p => localStorage.setItem('spqb-profile-3', JSON.stringify(p)), save)
  await page.reload()
  await page.waitForFunction(() => !!window.__art)
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(25)
    await page.evaluate(() => window.framesFor?.(1))
    const ready = await page.evaluate(() => !!document.querySelector('canvas')?.dataset.screen)
    if (ready) break
  }
  await page.evaluate(() => window.framesFor?.(2))
  return page
}
async function draw(page, n = 1) { await page.evaluate(n => window.framesFor?.(n), n) }
async function shot(page, name) {
  await draw(page, 1)
  await page.screenshot({ path: path.join(OUTDIR, name + '.png') })
  console.log('shot', name)
}
async function tap(page, x, y, n = 1) {
  const vp = page.viewportSize()
  const scale = Math.min(vp.width / 1440, vp.height / 810)
  const ox = (vp.width - 1440 * scale) / 2
  const oy = (vp.height - 810 * scale) / 2
  await page.mouse.click(ox + x * scale, oy + y * scale)
  await draw(page, n)
}
async function screen(page) { return page.evaluate(() => document.querySelector('canvas')?.dataset.screen) }
async function campTab(page, i) { await tap(page, 144, 141 + i * 56); await draw(page, 1) }
async function openCampFromHome(page) { await tap(page, 430, 698); await draw(page, 1) }
async function openBattle(page, stageIndex, chapter, opts = {}) {
  // from home, go map, choose chapter and card, then prep -> start
  await tap(page, 269, 544)
  if (opts.clickChapter) await tap(page, 201 + (opts.clickChapter - 1) * 332, 124)
  const k = stageIndex % 12, col = k % 4, row = Math.floor(k / 4)
  await tap(page, 44 + col * 342 + 163, 212 + row * 174 + 78)
  if (opts.difficulty) await tap(page, 740 + opts.difficulty * 202 + 94, 207)
  await tap(page, 877, 668)
  await draw(page, 1)
}

const run = async () => {
  // HOME fresh + help/slots/nav
  let p = await makePage(profile([data.fresh(), data.fresh(), data.fresh()]))
  await shot(p, 'home-fresh')
  await tap(p, 204, 698) // help
  console.log('home->help', await screen(p))
  await shot(p, 'help')
  await tap(p, 1321, 41) // header back -> home
  console.log('help->back', await screen(p))
  await tap(p, 229, 625) // slots
  console.log('home->slots', await screen(p))
  await shot(p, 'slots-fresh')
  await tap(p, 1321, 41)
  console.log('slots->back', await screen(p))
  await p.context().close()

  // SLOTS with distinct data
  const s0 = rich(30), s1 = data.fresh(), s2 = complete()
  p = await makePage(profile([s0, s1, s2], 0))
  await shot(p, 'home-progress-30')
  await tap(p, 229, 625)
  await shot(p, 'slots-distinct')
  await tap(p, 90 + 430 + 28 + 80, 458) // enter slot 2 (fresh)
  await shot(p, 'slots-active-2')
  const st = await p.evaluate(() => JSON.parse(localStorage.getItem('spqb-profile-3')))
  console.log('slot active after switch', st.active, 'cleared', st.slots.map(x => x.cleared))
  await p.context().close()

  // HOME complete
  p = await makePage(profile([complete(), data.fresh(), data.fresh()], 0))
  await shot(p, 'home-complete')
  // MAP chapters
  await tap(p, 269, 544) // continue -> map
  await shot(p, 'map-ch3-default')
  await tap(p, 201, 124)
  await shot(p, 'map-ch1-all')
  await tap(p, 201 + 332, 124)
  await shot(p, 'map-ch2-all')
  await tap(p, 201 + 664, 124)
  await shot(p, 'map-ch3-all')
  // prep three difficulties on 1-1
  await tap(p, 201, 124)
  await tap(p, 44 + 163, 212 + 78) // 1-1
  await shot(p, 'prep-normal')
  await tap(p, 740 + 202 + 94, 207)
  await shot(p, 'prep-hard')
  await tap(p, 740 + 404 + 94, 207)
  await shot(p, 'prep-nightmare')
  // long title prep (2-3)
  await tap(p, 1321, 41) // map
  await tap(p, 201 + 332, 124)
  await tap(p, 44 + 2 * 342 + 163, 212 + 78) // 2-3
  await shot(p, 'prep-long-title')
  await p.context().close()

  // MAP early (locked chapters)
  p = await makePage(profile([rich(5), data.fresh(), data.fresh()], 0))
  await tap(p, 269, 544)
  await shot(p, 'map-progress-5-locked')
  await p.context().close()

  // CAMP all tabs
  p = await makePage(profile([rich(30), data.fresh(), data.fresh()], 0))
  await openCampFromHome(p)
  await shot(p, 'camp-overview')
  const tabNames = ['overview', 'units', 'tools', 'talismans', 'stars', 'seals', 'daily', 'mail', 'shop', 'codex', 'achievements']
  for (let i = 1; i < tabNames.length; i++) {
    await campTab(p, i)
    if (i === 4) {
      await shot(p, 'camp-stars-before')
      // draw boon: button 312..562,158..202
      await tap(p, 437, 180)
      await shot(p, 'camp-stars-after-draw')
      // cancel refund
      const before = await p.evaluate(() => { const x = JSON.parse(localStorage.getItem('spqb-profile-3')).slots[0]; return { tokens: x.starTokens, skills: x.skills } })
      await tap(p, 720, 726)
      const mid = await p.evaluate(() => JSON.parse(localStorage.getItem('spqb-profile-3')).slots[0])
      console.log('camp cancel tokens disk before/mid', before.tokens, mid.starTokens, 'skills same', JSON.stringify(before.skills) === JSON.stringify(mid.skills))
      await shot(p, 'camp-stars-after-cancel')
      // draw and pick once, then click same spot again
      await tap(p, 437, 180)
      await tap(p, 340 + 159, 606) // choose first card
      const picked = await p.evaluate(() => JSON.parse(localStorage.getItem('spqb-profile-3')).slots[0])
      await tap(p, 340 + 159, 606)
      const again = await p.evaluate(() => JSON.parse(localStorage.getItem('spqb-profile-3')).slots[0])
      console.log('camp pick tokens', mid.starTokens, '->', picked.starTokens, 'again', again.starTokens, 'skills increment total', picked.skills.reduce((a, b) => a + b, 0) - mid.skills.reduce((a, b) => a + b, 0))
      await shot(p, 'camp-stars-after-pick')
      continue
    }
    await shot(p, 'camp-' + tabNames[i])
  }
  await p.context().close()

  // BATTLE: tutorial fresh, choices, win, lose, pause/help
  p = await makePage(profile([data.fresh(), data.fresh(), data.fresh()], 0))
  await tap(p, 269, 544) // home -> prep
  await tap(p, 877, 668) // start 1-1
  await shot(p, 'battle-raid-tutorial')
  // pause & pause help & click-through check
  await tap(p, 1306, 60)
  await shot(p, 'pause')
  await tap(p, 720, 360) // continue
  await tap(p, 1382, 60) // HUD help -> pause help
  await shot(p, 'pause-help')
  const alliesBefore = await p.evaluate(() => document.querySelector('canvas').dataset.allies)
  await tap(p, 185, 720) // hidden HUD unit card
  const alliesAfter = await p.evaluate(() => document.querySelector('canvas').dataset.allies)
  console.log('pause-help click-through unit allies before/after', alliesBefore, alliesAfter)
  await tap(p, 720, 620) // back to pause
  await tap(p, 720, 515) // abandon -> result lose
  await shot(p, 'result-lose')
  await p.context().close()

  // WIN + choices via autoplay fresh
  p = await makePage(profile([data.fresh(), data.fresh(), data.fresh()], 0))
  await tap(p, 269, 544)
  await tap(p, 877, 668)
  // Auto-play until first choice or result
  const playUntilChoice = async (page, stopAtChoice = true, max = 700) => page.evaluate(({ stopAtChoice, max }) => {
    const cv = document.querySelector('canvas')
    const fire = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, repeat: false, bubbles: true }))
    for (let i = 0; i < max; i++) {
      const ds = cv.dataset
      if (ds.screen === 'result') return { screen: ds.screen, i }
      if (ds.choice === '3') {
        if (stopAtChoice) return { screen: ds.screen, choice: ds.choice, i }
        // choose first via direct pointer click at logical center of first choice button (265+38+107=410, 529)
        const scale = Math.min(innerWidth / 1440, innerHeight / 810)
        const ox = (innerWidth - 1440 * scale) / 2, oy = (innerHeight - 810 * scale) / 2
        cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: ox + 410 * scale, clientY: oy + 529 * scale, pointerId: 99, bubbles: true, pointerType: 'mouse' }))
        window.framesFor(1)
      }
      const x = Number(ds.heroX), front = Number(ds.front), flag = Number(ds.rally)
      const goal = flag && front > flag - 130 ? flag : Math.max(214, front - 64)
      const dir = goal > x + 38 ? 'ArrowRight' : goal < x - 38 ? 'ArrowLeft' : null
      if (dir) fire('keydown', dir)
      fire('keydown', 'Digit1'); fire('keyup', 'Digit1')
      fire('keydown', 'KeyJ'); fire('keyup', 'KeyJ')
      window.framesFor(5)
      if (dir) fire('keyup', dir)
    }
    return { screen: cv.dataset.screen, choice: cv.dataset.choice, timeout: true }
  }, { stopAtChoice, max })
  const r1 = await playUntilChoice(p, true)
  console.log('autoplay to choice', r1)
  await shot(p, 'battle-choices')
  // Click first choice via real mouse
  await tap(p, 410, 529)
  const choiceAfter = await p.evaluate(() => ({ choice: document.querySelector('canvas').dataset.choice, saved: JSON.parse(localStorage.getItem('spqb-profile-3')).slots[0].skills[0] }))
  console.log('after choice click', choiceAfter)
  await shot(p, 'battle-after-choice')
  const r2 = await playUntilChoice(p, false, 900)
  console.log('autoplay finish', r2)
  await draw(p, 2)
  await shot(p, 'result-win')
  await p.context().close()

  // BATTLE all six modes using rich save, via map navigation
  // raid 1-1, trial 1-3, escort 1-6, defense 1-9, boss 1-12; endless button
  p = await makePage(profile([complete(), data.fresh(), data.fresh()], 0))
  const modeTargets = [
    ['raid', 0], ['trial', 2], ['escort', 5], ['defense', 8], ['boss', 11],
  ]
  for (const [name, idx] of modeTargets) {
    // go home -> map (click continue)
    await tap(p, 269, 544)
    await tap(p, 201, 124) // chapter 1
    const col = idx % 4, row = Math.floor(idx / 4)
    await tap(p, 44 + col * 342 + 163, 212 + row * 174 + 78)
    await tap(p, 877, 668)
    await draw(p, 1)
    // summon units and move a bit, 2-5 sec
    await p.evaluate(() => {
      const fire = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, repeat: false, bubbles: true }))
      for (let i = 0; i < 8; i++) {
        fire('keydown', 'Digit1'); fire('keyup', 'Digit1')
        fire('keydown', 'Digit2'); fire('keyup', 'Digit2')
        fire('keydown', 'KeyJ'); fire('keyup', 'KeyJ')
        window.framesFor(6)
      }
    })
    if (name === 'boss') {
      // advance until warning appears
      await p.evaluate(() => {
        const fire = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, repeat: false, bubbles: true }))
        for (let i = 0; i < 300; i++) {
          if (document.querySelector('canvas').dataset.heavy === 'true') break
          fire('keydown', 'Digit1'); fire('keyup', 'Digit1')
          fire('keydown', 'KeyJ'); fire('keyup', 'KeyJ')
          fire('keydown', 'ArrowRight')
          window.framesFor(5)
          fire('keyup', 'ArrowRight')
        }
      })
    }
    await shot(p, 'battle-' + name)
    console.log('battle mode', name, await p.evaluate(() => ({ ...document.querySelector('canvas').dataset })))
    // abandon via pause to reset to result then map
    await tap(p, 1306, 60)
    await tap(p, 720, 515)
    await tap(p, 880, 599) // return map (third button center 826..? x=330+526+100=956 actually)
    console.log('after abandon map?', await screen(p))
  }
  // endless direct from map
  await tap(p, 269, 544)
  await tap(p, 1156, 124) // endless button
  await draw(p, 1)
  await p.evaluate(() => {
    const fire = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, repeat: false, bubbles: true }))
    for (let i = 0; i < 12; i++) {
      fire('keydown', 'Digit1'); fire('keyup', 'Digit1')
      fire('keydown', 'Digit2'); fire('keyup', 'Digit2')
      fire('keydown', 'KeyJ'); fire('keyup', 'KeyJ')
      window.framesFor(5)
    }
  })
  await shot(p, 'battle-endless')
  // verify return map button coords variant if stuck
  await p.context().close()

  // narrow viewport
  p = await makePage(profile([rich(30), data.fresh(), data.fresh()], 0), { width: 844, height: 390 })
  await shot(p, 'narrow-844x390-home')
  await openCampFromHome(p)
  await campTab(p, 0)
  await shot(p, 'narrow-844x390-camp')
  await tap(p, 1321, 41)
  await p.context().close()
  p = await makePage(profile([rich(30), data.fresh(), data.fresh()], 0), { width: 720, height: 1280 })
  await shot(p, 'portrait-720x1280')
  await p.context().close()

  console.log('PAGE ERRORS', JSON.stringify(errors))
}

try { await run() } finally { await browser.close() }
