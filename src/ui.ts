import { Battle } from './battle.ts'
import {
  stages, chapters, units, tools, talismans, stars, items, talismanOffset, maxUnitLevel,
  price, train, buy, equip, unequip, settle, stageReward, rating, type Save, type Mode,
} from './data.ts'
import {
  seals, unlockSeal, enemyCodex, bossCodex, dailyTasks, claimDaily, claimAllDaily, mails, claimMail, packs, buyPack,
  achievementDefs, claimAchievement, upgradeFragment, drawBoon, pickBoon, recordBattle, recordProgress, tutorialSteps,
  advanceTutorial, nextUnlock, dailyResetHint, stageModeLabel, tutorialFor,
} from './meta.ts'
import { drawPortrait, drawActor } from './actors.ts'

type C = CanvasRenderingContext2D
type UIMode = 'home' | 'map' | 'prep' | 'battle' | 'pause' | 'result' | 'camp' | 'help' | 'slots'
type Btn = { x: number; y: number; w: number; h: number; cb: (id?: number) => void; label?: string }
type CampPage = 'overview' | 'units' | 'tools' | 'talismans' | 'stars' | 'seals' | 'daily' | 'mail' | 'shop' | 'codex' | 'achievements'
const ink = '#f4e8cd', gold = '#edc977', muted = '#b9c4bb', red = '#b94736', jade = '#2f7a6f', deep = '#10262e', panelBg = 'rgba(12,32,38,.92)', panelHi = 'rgba(32,62,63,.94)'
const paper = 'rgba(248,240,219,.95)', paperInk = '#26352f', paperMuted = '#6c6756', paperLine = 'rgba(112,78,42,.42)', sealRed = '#9a3d2f'
const campTabs: { id: CampPage; label: string }[] = [
  { id: 'overview', label: '总览' }, { id: 'units', label: '部众' }, { id: 'tools', label: '军械' }, { id: 'talismans', label: '护符' },
  { id: 'stars', label: '将星签' }, { id: 'seals', label: '梁山法印' }, { id: 'daily', label: '每日任务' }, { id: 'mail', label: '英雄帖' },
  { id: 'shop', label: '市集' }, { id: 'codex', label: '图鉴' }, { id: 'achievements', label: '成就' },
]

function rr(c: C, x: number, y: number, w: number, h: number, r: number) {
  r = Math.min(r, w / 2, h / 2); c.beginPath()
  c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r)
  c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h)
  c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath()
}
function box(c: C, x: number, y: number, w: number, h: number, fill: string, stroke = '', r = 14, lw = 2) {
  const lifted = w >= 250 && h >= 100 && r >= 14
  c.save(); if (lifted) { c.shadowColor = 'rgba(4,13,16,.32)'; c.shadowBlur = 18; c.shadowOffsetY = 7 }
  rr(c, x, y, w, h, r); if (fill) { c.fillStyle = fill; c.fill() } c.shadowColor = 'transparent'
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke() } c.restore()
}
function font(c: C, size: number, weight: '400' | '600' | '700' | '900' = '600', family = 'STSong, Songti SC, SimSun, serif') { c.font = `${weight} ${size}px ${family}` }
function txt(c: C, s: string, x: number, y: number, size: number, color = ink, align: CanvasTextAlign = 'left', weight: '400' | '600' | '700' | '900' = '600') {
  c.fillStyle = color; c.textAlign = align; c.textBaseline = 'middle'; font(c, size, weight); c.fillText(s, x, y)
}
function wrap(c: C, text: string, x: number, y: number, w: number, size: number, lh: number, color = ink, maxLines = 3, weight: '400' | '600' | '700' = '600') {
  c.fillStyle = color; c.textAlign = 'left'; c.textBaseline = 'top'; font(c, size, weight)
  let line = '', row = 0
  for (const ch of text) {
    if (c.measureText(line + ch).width > w && line) { c.fillText(line, x, y + row * lh); row++; line = ch; if (row >= maxLines) { line = ''; break } } else line += ch
  }
  if (line && row < maxLines) c.fillText(line, x, y + row * lh)
  return row + 1
}
const fmtTime = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`

export class UI {
  mode: UIMode = 'home'
  b?: Battle
  s: Save
  pending = false
  hard = false
  difficulty = 0
  held = new Map<number, number>()
  camera = { x: 0, reset(_x: number) { this.x = 0 }, begin(_id: number, _x: number, _y: number) { }, end() { } }
  tutorialStep = 0
  index = 0
  mapChapter = 0
  campPage: CampPage = 'overview'
  campBack: UIMode = 'home'
  back: UIMode = 'home'
  private chapter = 0
  private btns: Btn[] = []
  private keys = new Set<string>()
  private msgText = ''
  private msgLife = 0
  private speed = 1
  private resume = 0
  private boonPicks: number[] = []
  private resultReward = { coins: 0, jade: 0, tokens: 0, seal: 0, loot: [] as number[] }
  private resultRating = 0
  private tutorialDismissed = false
  private time = 0
  private campScroll = 0

  constructor(private c: C, private img: CanvasImageSource[], s: Save, private persist: () => boolean, private sound: (tag: string) => void, private switchSlot?: (slot: number) => Save, private slotSaves?: Save[]) {
    this.s = s
    this.index = Math.min(stages.length, s.cleared)
    if (s.cleared >= 36) this.index = 35
  }

  go(m: UIMode) {
    if (m === 'map') { this.mapChapter = Math.min(2, Math.floor(this.s.cleared / 12)); this.index = Math.min(35, this.s.cleared) }
    if (m !== 'battle' && this.b) this.b.dir = 0
    this.mode = m; this.btns = []; this.held.clear(); this.keys.clear()
  }
  pause() { if (this.mode === 'battle') { this.resume = 0; this.mode = 'pause'; this.btns = [] } }
  resumeGame() { if (this.mode === 'pause') { this.mode = 'battle'; this.resume = 0; this.btns = [] } }
  private save() { this.pending = !this.persist() }
  msg(t: string) { this.msgText = t; this.msgLife = 2.4 }
  private btn(x: number, y: number, w: number, h: number, label: string, cb: (id?: number) => void, color = '#1d4d55', size = 24, disabled = false, border = 'rgba(232,193,104,.4)') {
    const active = !disabled
    box(this.c, x, y, w, h, disabled ? 'rgba(50,60,60,.72)' : color, border, 12, 1.8)
    txt(this.c, label, x + w / 2, y + h / 2 + 1, size, disabled ? '#788581' : ink, 'center', '700')
    if (active) this.btns.push({ x, y, w, h, cb, label })
  }
  press(id: number, x: number, y: number) {
    for (let i = this.btns.length - 1; i >= 0; i--) {
      const b = this.btns[i]
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { this.sound('tap'); b.cb(id); return }
    }
    if (this.mode === 'battle' && !this.b?.choices.length) this.keys.clear()
  }
  drag(_id: number, _x: number, _y: number) { /* 点击式移动与键盘并用 */ }
  release(id: number) { this.held.delete(id) }
  private get down(): number {
    if (this.held.size) return this.held.get([...this.held.keys()][0]) || 0
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) return -1
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) return 1
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) return -2
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) return 2
    return 0
  }
  key(code: string, down: boolean) {
    if (down) this.keys.add(code); else { this.keys.delete(code); return }
    if (code === 'Escape' || code === 'KeyP') {
      if (this.mode === 'battle') this.pause(); else if (this.mode === 'pause') this.resumeGame()
      else if (this.mode === 'camp') { this.campPage = 'overview'; this.go(this.campBack) } else if (this.mode === 'help') this.go(this.back)
      else if (this.mode === 'result') this.go('map'); else if (this.mode === 'slots') this.go('home'); else if (this.mode === 'prep') this.go('map'); else goMapOrHome()
      return
    }
    if (code === 'Enter') {
      if (this.mode === 'home') this.go(this.s.cleared ? 'map' : 'prep')
      else if (this.mode === 'prep') this.start()
      else if (this.mode === 'result') this.next()
      else if (this.mode === 'map') this.go('prep')
      return
    }
    if (this.mode !== 'battle' || !this.b || this.b.choices.length) return
    const digit = Number(code.replace('Digit', '')) - 1
    if (digit >= 0 && digit < 9 && this.b.summon(digit)) this.sound('hire')
    if (code === 'KeyJ') this.cast(0); if (code === 'KeyK') this.cast(1); if (code === 'KeyL') this.cast(2)
    if ((code === 'ArrowUp' || code === 'KeyW') && this.b.switchLane((this.b.lane + 4) % 5)) this.sound('tap')
    if ((code === 'ArrowDown' || code === 'KeyS') && this.b.switchLane((this.b.lane + 1) % 5)) this.sound('tap')
  }
  private cast(slot: number): boolean { if (this.b?.cast(slot)) { this.sound('skill'); return true } return false }
  private choose(index: number) {
    if (!this.b || this.b.choices.length < 1) return
    if (this.b.choose(index)) { this.sound('star'); this.skillsPicked++ }
  }
  private skillsPicked = 0
  private start(index = this.index) {
    if (index < 0) { this.b = new Battle(-1, this.s, Math.floor(Math.random() * 0x7fffffff) + 1, false, 0); this.index = -1; this.mode = 'battle'; this.btns = []; this.resume = 0; this.skillsPicked = 0; this.tutorialDismissed = false; this.b.sound = this.sound; this.save(); return }
    if (index < 0 || index >= stages.length || index > this.s.cleared) return
    if (this.difficulty > 0 && this.difficulty < 2 && !(index < this.s.cleared || this.s.best[index] > 0)) { this.msg('先通关普通难度，才能挑战更高难度'); return }
    if (this.difficulty >= 2 && !this.s.hardBest[index]) { this.msg('先通关困难难度，才能挑战噩梦'); return }
    this.index = index
    this.b = new Battle(index, this.s, Math.floor(Math.random() * 0x7fffffff) + 1, this.difficulty >= 1, this.difficulty)
    this.b.sound = this.sound
    this.mode = 'battle'; this.btns = []; this.resume = 0; this.skillsPicked = 0; this.tutorialDismissed = false; this.save()
  }
  private finishBattle() {
    const b = this.b; if (!b || !b.result || this.mode !== 'battle') return
    const win = b.result === 'win'; const idx = this.index
    if (idx === -1 && win) this.s.endlessBestWave = Math.max(this.s.endlessBestWave, b.waveReached)
    recordBattle(this.s, b.stage, win ? 'win' : 'lose', b.kills)
    if (win) {
      const first = idx >= 0 && idx === this.s.cleared && this.difficulty === 0
      this.resultReward = stageReward(this.s, idx, { hard: this.difficulty >= 1, difficulty: this.difficulty, first, loot: idx >= 0 })
      this.resultRating = idx >= 0 ? rating(idx, b.time, this.difficulty >= 1, this.difficulty) : 3
      settle(this.s, idx, Math.max(1, b.time), b.skills, this.difficulty >= 1, this.difficulty)
    } else {
      this.resultReward = { coins: 0, jade: 0, tokens: 0, seal: 0, loot: [] }; this.resultRating = 0
    }
    this.save(); this.sound(win ? 'win' : 'lose'); this.mode = 'result'; this.btns = []
  }
  private next() {
    if (this.mode !== 'result') return
    const won = this.b?.result === 'win'
    if (won && this.index >= 0 && this.index < this.s.cleared) { this.difficulty = 0; this.index = Math.min(35, this.s.cleared); this.go('prep') }
    else if (won && this.index === -1) this.start(-1)
    else if (won && this.index === stages.length - 1) this.go('map')
    else if (won && this.index === this.s.cleared - 1 && this.index < stages.length - 1) { this.difficulty = 0; this.index++; this.go('prep') }
    else this.go('map')
  }
  update(dt: number) {
    this.time += dt
    if (this.msgLife > 0) this.msgLife = Math.max(0, this.msgLife - dt)
    if (this.mode !== 'battle' || !this.b) return
    if (this.resume > 0) { this.resume = Math.max(0, this.resume - dt); if (this.resume === 0) this.go('battle'); return }
    const b = this.b
    if (!b.choices.length) {
      const d = this.getDownDir()
      if (d === -2) { if (b.switchLane((b.lane + 4) % 5)) this.keys.delete('KeyW'), this.keys.delete('ArrowUp') }
      else if (d === 2) { if (b.switchLane((b.lane + 1) % 5)) this.keys.delete('KeyS'), this.keys.delete('ArrowDown') }
      else b.dir = d as -1 | 0 | 1
    } else b.dir = 0
    b.advance(Math.min(dt, .1) * this.speed)
    if (b.result) this.finishBattle()
  }
  private getDownDir(): number { return this.down }

  // ── 输入与绘制入口 ──
  draw() {
    const c = this.c; this.btns = []
    if (this.mode === 'battle' || this.mode === 'pause' || this.mode === 'result') this.drawBattle()
    else if (this.mode === 'home') this.drawHome()
    else if (this.mode === 'map') this.drawMap()
    else if (this.mode === 'prep') this.drawPrep()
    else if (this.mode === 'camp') this.drawCamp()
    else if (this.mode === 'help') this.drawHelp()
    else if (this.mode === 'slots') this.drawSlots()
    if (this.b?.choices.length && (this.mode === 'battle')) this.drawChoices()
    if (this.mode === 'pause') this.drawPause()
    if (this.mode === 'result') this.drawResult()
    if (this.msgLife > 0) {
      c.globalAlpha = Math.min(1, this.msgLife * 2); box(c, 380, 854 - 150, 680, 56, 'rgba(10,22,27,.94)', gold, 24, 1.5)
      txt(c, this.msgText, 720, 854 - 122, 22, ink, 'center'); c.globalAlpha = 1
    }
    if (this.pending) {
      box(c, 448, 72, 544, 46, 'rgba(122,45,35,.96)', '#f3b38a', 12)
      txt(c, '进度未写入本机 · 点此重试', 720, 95, 20, '#fff4dd', 'center')
      this.btns.push({ x: 448, y: 72, w: 544, h: 46, cb: () => { if (this.persist()) { this.pending = false; this.msg('进度已写入本机') } else this.msg('仍未能写入，请检查存储空间') } })
    }
  }
  private backdrop(alpha = .88) {
    const c = this.c
    c.fillStyle = '#0c242b'; c.fillRect(0, 0, 1440, 810)
    for (let i = 0; i < 3; i++) { c.globalAlpha = .22; c.drawImage(this.img[Math.min(i, this.img.length - 1)], 0, 0, 1440, 810); c.globalAlpha = 1 }
    c.fillStyle = `rgba(8,24,30,${alpha})`; c.fillRect(0, 0, 1440, 810)
    const g = c.createLinearGradient(0, 0, 1440, 810); g.addColorStop(0, 'rgba(31,87,86,.22)'); g.addColorStop(.55, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(96,49,24,.2)')
    c.fillStyle = g; c.fillRect(0, 0, 1440, 810)
  }
  private header(title: string, back?: () => void, sub = '') {
    const c = this.c; c.fillStyle = 'rgba(8,23,29,.82)'; c.fillRect(0, 0, 1440, 80)
    c.fillStyle = gold; c.fillRect(44, 25, 6, 34); txt(c, title, 66, 42, 34, gold, 'left', '700')
    if (sub) txt(c, sub, back ? 1228 : 1400, 42, 19, muted, 'right')
    if (back) this.btn(1246, 18, 150, 46, '返回', back, '#23424a', 21)
  }
  private statChip(x: number, label: string, value: string | number, w = 150) {
    const c = this.c; box(c, x, 18, w, 44, 'rgba(20,50,56,.9)', 'rgba(232,193,104,.26)', 22, 1.3)
    txt(c, label, x + 17, 40, 16, muted); txt(c, String(value), x + w - 16, 40, 21, gold, 'right', '700')
  }

  private drawHome() {
    const c = this.c; this.backdrop(.28)
    c.fillStyle = 'rgba(7,22,28,.58)'; c.fillRect(0, 0, 1440, 810)
    c.fillStyle = jade; c.fillRect(0, 0, 10, 810); c.fillStyle = gold; c.fillRect(10, 0, 2, 810)
    txt(c, '水 泊 奇 兵', 92, 156, 84, '#f5e7bd', 'left', '900'); font(c, 84, '900'); c.strokeStyle = 'rgba(18,42,46,.75)'; c.lineWidth = 2; c.strokeText('水 泊 奇 兵', 92, 156)
    txt(c, '梁 山 画 卷 · 风 雪 聚 义', 102, 224, 27, gold)
    wrap(c, '替天行道，雪夜上梁山。率一百单八将的气魄，从一名步卒、一杆长枪开始，闯过三卷三十六阵。', 104, 274, 520, 22, 34, '#d9ddcb', 3, '400')
    box(c, 92, 390, 520, 88, 'rgba(10,28,34,.72)', 'rgba(232,193,104,.34)', 16)
    const done = Math.min(36, this.s.cleared); const ch = chapters[Math.min(2, Math.floor(done / 12))]
    txt(c, done < 36 ? `当前征途 · ${ch.title}` : '三卷已破 · 水泊聚义', 116, 416, 21, gold)
    txt(c, `${done}/36 回   ·   ${this.s.coins} 铜钱   ·   ${this.s.jade} 玉璧`, 116, 450, 18, muted)
    this.btn(104, 510, 330, 68, done ? '继续征途' : '启程上山', () => this.go(done ? 'map' : 'prep'), '#8a3e2d', 27)
    this.btn(450, 510, 250, 68, '每日军务', () => { this.campBack = 'home'; this.campPage = 'daily'; this.go('camp') }, '#1b4c52', 24)
    this.btn(104, 596, 250, 58, '三档存档', () => this.go('slots'), '#224047', 22)
    this.btn(370, 596, 250, 58, '英雄帖', () => { this.campBack = 'home'; this.campPage = 'mail'; this.go('camp') }, '#224047', 22)
    this.btn(104, 672, 200, 52, '玩法说明', () => { this.back = 'home'; this.go('help') }, '#1b3d44', 21)
    this.btn(320, 672, 220, 52, '聚义厅 · 养成', () => { this.campBack = 'home'; this.campPage = 'overview'; this.go('camp') }, '#5b4f2b', 21)
    // 右侧英雄剪影与章回题签
    box(c, 746, 118, 610, 566, 'rgba(12,35,39,.62)', 'rgba(232,193,104,.28)', 28, 2)
    drawPortrait(c, 'lin', 1042, 310, 150, false)
    txt(c, '豹子头 · 林冲', 1042, 518, 27, gold, 'center', '700')
    txt(c, '原东京八十万禁军枪棒教头', 1042, 554, 19, muted, 'center')
    c.fillStyle = 'rgba(232,193,104,.35)'; c.fillRect(792, 578, 518, 1)
    txt(c, '操 作', 794, 608, 18, gold); txt(c, 'A / D 移动   ·   1–9 召兵   ·   J K L 军械   ·   ↑ ↓ 换路', 794, 640, 17, '#d8ddcc')
    txt(c, 'P / Esc 暂停   ·   Enter 确认', 794, 668, 17, '#d8ddcc')
    txt(c, `下一目标：${done < 36 ? nextUnlock(this.s) : '无尽守寨已开放'}`, 104, 760, 19, muted)
    txt(c, 'v4.0 · 三十六回完整版', 1400, 782, 15, '#738985', 'right')
  }

  private drawSlots() {
    const c = this.c; this.backdrop(.8); this.header('三档存档', () => this.go('home'), '三卷征途 · 互不覆盖')
    for (let i = 0; i < 3; i++) {
      const x = 90 + i * 430, activeSlot = (this.slotSaves?.[i] || this.s) === this.s; box(c, x, 150, 400, 480, panelBg, activeSlot ? gold : 'rgba(232,193,104,.3)', 22)
      txt(c, `第 ${i + 1} 档`, x + 28, 194, 31, gold)
      const slot = this.slotSaves?.[i] || this.s
      txt(c, `第 ${slot.cleared} 回 / 36`, x + 28, 252, 25, ink)
      txt(c, `铜钱 ${slot.coins}  ·  玉璧 ${slot.jade}`, x + 28, 296, 19, muted)
      txt(c, `部众 ${slot.unlockedUnits.length}/9  ·  将星令 ${slot.starTokens}`, x + 28, 330, 19, muted)
      txt(c, `法印 ${slot.seals.filter(Boolean).length}/3  ·  通关 ${slot.wins} 场`, x + 28, 364, 19, muted)
      if (activeSlot) txt(c, '当前档位', x + 370, 254, 16, gold, 'right')
      this.btn(x + 28, 430, 160, 56, '进入此档', () => {
        if (!this.switchSlot) { this.msg('此环境不支持切换存档'); return }
        if (this.mode === 'battle') { this.msg('战斗结束后方可切档'); return }
        const next = this.switchSlot(i); if (next) { this.s = next; this.index = Math.min(35, this.s.cleared); this.msg(`已切换至第 ${i + 1} 档`); this.save() }
      }, '#1d4a52', 22)
      txt(c, activeSlot ? '主档' : '独立槽位', x + 370, 670, 16, muted, 'right')
    }
    txt(c, '每次开始战斗、结算与购买后自动保存；旧版进度会迁移到第 1 档。', 720, 690, 19, muted, 'center')
  }

  private drawMap() {
    const c = this.c; this.backdrop(.84); this.header('梁山画卷 · 章回地图', () => this.go('home'), `已破 ${this.s.cleared}/36 回`)
    for (let ch = 0; ch < 3; ch++) {
      const locked = this.s.cleared < ch * 12; const x = 44 + ch * 332
      this.btn(x, 96, 314, 56, locked ? `🔒 ${chapters[ch].title}` : chapters[ch].title, () => { if (locked) this.msg(`通关第 ${ch * 12} 回后解锁`); else this.mapChapter = ch }, this.mapChapter === ch ? '#8a3e2d' : '#1b4249', 22)
    }
    this.btn(1080, 96, 152, 56, '无尽守寨', () => { this.start(-1) }, '#5a4527', 22)
    this.btn(1246, 96, 150, 56, '聚义厅', () => { this.campBack = 'map'; this.campPage = 'overview'; this.go('camp') }, '#2b5b52', 22)
    const ch = chapters[this.mapChapter]; txt(c, ch.summary, 48, 178, 19, muted)
    for (let k = 0; k < 12; k++) {
      const idx = this.mapChapter * 12 + k; const st = stages[idx]; const col = k % 4, row = Math.floor(k / 4)
      const x = 44 + col * 342, y = 212 + row * 174, locked = idx > this.s.cleared
      const modeColor = ({ raid: '#3a6b7c', trial: '#7d5a9a', escort: '#8a6b2f', defense: '#2f7564', boss: '#8e3b31', endless: '#5a4527' } as Record<Mode, string>)[st.mode]
      box(c, x, y, 326, 156, locked ? 'rgba(23,39,43,.8)' : panelBg, locked ? 'rgba(130,140,135,.25)' : 'rgba(232,193,104,.35)', 16)
      c.fillStyle = modeColor; rr(c, x + 1, y + 1, 86, 154, 14); c.fill(); c.fillRect(x + 70, y + 2, 16, 152)
      txt(c, st.id, x + 44, y + 40, 25, '#f5e7bd', 'center', '900'); txt(c, stageModeLabel(st.mode), x + 44, y + 78, 17, '#e6d9ba', 'center')
      if (locked) txt(c, '未解锁', x + 44, y + 118, 17, '#8b9a94', 'center')
      else if (this.s.best[idx]) txt(c, `${'★'.repeat(rating(idx, this.s.best[idx], false, 0))}${'☆'.repeat(3 - rating(idx, this.s.best[idx], false, 0))}`, x + 44, y + 118, 18, gold, 'center')
      txt(c, st.name, x + 100, y + 38, 23, locked ? '#88938d' : ink)
      txt(c, `敌阵 ${st.tier} 阶 · ${st.foes.split('；')[0].slice(0, 7)}…`, x + 100, y + 72, 15, muted)
      txt(c, locked ? '先破前阵' : `最佳 ${this.s.best[idx] ? fmtTime(this.s.best[idx]) : '—'}  ·  首通 ${st.coin} 铜钱`, x + 100, y + 100, 15, locked ? '#74827c' : '#cfc7a8')
      if (!locked) this.btns.push({ x, y, w: 326, h: 156, cb: () => { if (idx > this.s.cleared) return; this.index = idx; this.go('prep') } })
    }
    txt(c, `今日军务：${this.s.daily.progress.map((p, i) => Math.min(p, dailyTasks[i].goal)).reduce((a, b) => a + b, 0)}/${dailyTasks.reduce((a, b) => a + b.goal, 0)}  ·  ${dailyResetHint()}`, 48, 742, 19, muted)
    txt(c, `将星令 ${this.s.starTokens}  ·  镇卷印 ${this.s.chapterSeals}`, 1394, 742, 19, gold, 'right')
  }

  private drawPrep() {
    const c = this.c, idx = this.index === -1 ? 0 : Math.min(stages.length - 1, this.index), st = stages[idx], done = this.s.cleared
    this.backdrop(.82); this.header(`${st.id}  ${st.name}`, () => this.go('map'), chapters[st.chapter - 1].title)
    const x = 52, y = 106
    box(c, x, y, 620, 630, panelBg, 'rgba(232,193,104,.32)', 22)
    txt(c, stageModeLabel(st.mode), x + 32, y + 42, 23, gold); txt(c, st.name, x + 32, y + 95, 40, '#f4e7c2', 'left', '900')
    c.fillStyle = 'rgba(232,193,104,.3)'; c.fillRect(x + 32, y + 132, 552, 1)
    txt(c, '敌阵', x + 32, y + 164, 19, muted); wrap(c, st.foes, x + 90, y + 146, 488, 20, 30, ink, 3)
    txt(c, '目标', x + 32, y + 256, 19, muted); wrap(c, st.goal + '。' + st.tip, x + 90, y + 238, 488, 20, 30, '#e7dfc6', 4)
    txt(c, '敌情', x + 32, y + 392, 19, muted); txt(c, `基础敌势 ${Math.round(st.enemyScale * 100)}%  ·  赀力 ${st.baseHealth}  ·  部众上限 ${st.allyLimit}  ·  时限 ${st.seconds} 秒`, x + 90, y + 392, 19, ink)
    txt(c, '首通', x + 32, y + 438, 19, muted); txt(c, `${st.coin} 铜钱  ·  2 玉璧${st.mode === 'boss' ? '  ·  3 玉璧 + 镇卷印' : ''}${st.mode === 'endless' ? '' : '  ·  1 将星令'}`, x + 90, y + 438, 19, '#f0d68f')
    txt(c, '最佳', x + 32, y + 483, 19, muted); txt(c, `普通 ${this.s.best[idx] ? fmtTime(this.s.best[idx]) : '未通关'}   困难 ${this.s.hardBest[idx] ? fmtTime(this.s.hardBest[idx]) : '—'}   噩梦 ${this.s.nightmareBest[idx] ? fmtTime(this.s.nightmareBest[idx]) : '—'}`, x + 90, y + 483, 18, ink)
    txt(c, '出战阵容', x + 32, y + 534, 19, muted)
    for (let i = 0; i < 5; i++) {
      const id = this.s.loadout[i], nm = id < 0 ? '空' : items[id]?.name || '空'; const bx = x + 32 + i * 112
      box(c, bx, y + 558, 100, 44, id < 0 ? 'rgba(40,55,55,.7)' : '#204c50', 'rgba(232,193,104,.3)', 10)
      txt(c, `${i < 3 ? '械' : '符'}·${nm}`, bx + 50, y + 580, 16, id < 0 ? '#788581' : ink, 'center')
    }
    box(c, 704, 106, 684, 630, panelBg, 'rgba(232,193,104,.32)', 22)
    txt(c, '难度', 740, 150, 25, gold)
    for (let d = 0; d < 3; d++) {
      const label = ['普通', '困难', '噩梦'][d], unlocked = d === 0 || (d === 1 ? (idx < done || this.s.best[idx] > 0) : this.s.hardBest[idx] > 0)
      this.btn(740 + d * 202, 178, 188, 58, label + (unlocked ? '' : ' · 未解锁'), () => { if (!unlocked) this.msg(d === 1 ? '先通关普通难度' : '先通关困难难度'); else this.difficulty = d }, this.difficulty === d ? '#8a3e2d' : '#1d444b', 22, !unlocked)
    }
    txt(c, this.difficulty === 0 ? '标准敌势与奖励。首通才推进章回。' : this.difficulty === 1 ? '敌势 +45%，敌速略升；首通奖励不变，另记困难最佳。' : '敌势进一步提升；无首通奖励，只记为噩梦最佳。', 740, 268, 19, muted)
    c.fillStyle = 'rgba(232,193,104,.3)'; c.fillRect(740, 304, 602, 1)
    txt(c, '本战要诀', 740, 344, 25, gold)
    const lines = [tutorialFor(st).text, '· 令旗内才有战鼓、护阵与行军加成，别让部众离林冲太远。', '· 军械每局初始冷却为零；回春针能救林冲、部众与粮车。', '· 中途出现的三选一将星只在本局生效，可在结算永久保存。']
    let ly = 382
    for (const line of lines) { ly += wrap(c, line, 740, ly, 596, 19, 30, '#e2dbc0', 4) * 30 + 8 }
    this.btn(740, 634, 275, 68, '出 战', () => this.start(this.index), '#8a3e2d', 29)
    this.btn(1036, 634, 275, 68, '聚义厅养成', () => { this.campBack = 'prep'; this.campPage = 'overview'; this.go('camp') }, '#24555a', 25)
    txt(c, '键盘：Enter 出战 / Esc 返回', 740, 712, 17, muted)
  }

  private drawHelp() {
    const c = this.c; this.backdrop(.86); this.header('行军要诀', () => this.go(this.back), '水泊奇兵 · 操作与规则')
    const cards = [
      ['号令与阵型', '林冲所在处即令旗圈：圈内部众获得战鼓增伤、护阵减伤与行军加速。A/D 或 ←/→ 带林冲前后走；林冲不能越过敌阵。', '数字 1–9 招募九种部众，2–5 是核心；远程与盾兵需放在合适位置。'],
      ['军械三板斧', '右下三枚军械对应 J/K/L；右下角显示耗气与冷却。每局初始无冷却，气力随时间恢复。', '崩山枪贯穿整列与寨门；回春针救林冲/粮车；透骨镖冻缓。聚义厅可换装军械与护符。'],
      ['四种战阵', '破阵：清敌并破寨门。试炼：限时击退六十敌影。护粮：让粮车安全抵达终点。', '守寨：五门被突破会减战势，漏敌会加战势；按 ↑/↓ 或 W/S 换路，战势归零获胜。'],
      ['擒王与无尽', '擒王：先破寨，再击败首领；地面红色预警圈必须带林冲离开；半血变阵。', '无尽守寨：五十波，每五波精英并提升一档敌势；坚持到第五十波清场即可过关。'],
      ['将星与局外', '战斗中会弹出三选一将星签；结算后永久记下最高等级，上限五级。', '聚义厅可练兵、买军械护符、升级法印、抽将星、领每日任务/邮件/市集与成就。'],
    ]
    for (let i = 0; i < cards.length; i++) {
      const x = 52 + (i % 2) * 682, y = 108 + Math.floor(i / 2) * 206, [t, a, b] = cards[i]
      box(c, x, y, 654, 190, panelBg, 'rgba(232,193,104,.3)', 18); txt(c, t, x + 24, y + 32, 25, gold)
      wrap(c, a, x + 24, y + 58, 606, 18, 28, '#dfd8c0', 2); wrap(c, b, x + 24, y + 120, 606, 18, 28, '#c3cdc2', 2)
    }
    txt(c, '所有操作支持鼠标/触屏点击；横屏 1440×810 画布自动适配窗口。', 52, 752, 19, muted)
  }

  // ── 局外养成 ──
  private openCamp(page: CampPage) { this.campPage = page; this.boonPicks = [] }
  private drawCamp() {
    const c = this.c; this.backdrop(.86)
    c.fillStyle = 'rgba(8,23,29,.86)'; c.fillRect(0, 0, 1440, 80)
    c.fillStyle = gold; c.fillRect(44, 25, 6, 34); txt(c, '聚义厅', 66, 42, 34, gold, 'left', '700')
    this.statChip(860, '铜钱', this.s.coins, 150); this.statChip(1022, '玉璧', this.s.jade, 132); this.statChip(1166, '将星令', this.s.starTokens, 132)
    this.btn(1312, 18, 86, 44, '返回', () => { if (this.campPage !== 'overview') this.openCamp('overview'); else this.go(this.campBack) }, '#23424a', 20)
    box(c, 24, 100, 240, 672, 'rgba(13,37,43,.9)', 'rgba(232,193,104,.26)', 20)
    for (let i = 0; i < campTabs.length; i++) {
      const t = campTabs[i], y = 118 + i * 56, sel = this.campPage === t.id
      box(c, 42, y, 204, 46, sel ? '#7a3c2d' : 'rgba(30,60,65,.75)', sel ? gold : 'rgba(232,193,104,.14)', 12, 1.4)
      txt(c, t.label, 68, y + 24, 21, sel ? '#fff1cb' : ink); if (sel) { c.fillStyle = gold; c.fillRect(42, y + 10, 4, 26) }
      this.btns.push({ x: 42, y, w: 204, h: 46, cb: () => { if (this.campPage === 'stars' && this.boonPicks.length) { this.boonPicks = []; this.s.starTokens += 1; this.msg('已取消抽签，返还将星令') } this.openCamp(t.id); this.sound('tap') } })
    }
    box(c, 282, 100, 1134, 672, panelBg, 'rgba(232,193,104,.26)', 20)
    const content = { overview: () => this.pageOverview(), units: () => this.pageUnits(), tools: () => this.pageTools(false), talismans: () => this.pageTools(true), stars: () => this.pageStars(), seals: () => this.pageSeals(), daily: () => this.pageDaily(), mail: () => this.pageMail(), shop: () => this.pageShop(), codex: () => this.pageCodex(), achievements: () => this.pageAchievements() } as Record<CampPage, () => void>
    content[this.campPage]()
    txt(c, '提示：每次操作即时入档；切换页面不丢进度。', 46, 790, 16, '#7d938d')
  }
  private pageTitle(t: string, sub = '') { txt(this.c, t, 310, 132, 29, gold); if (sub) txt(this.c, sub, 1392, 132, 17, muted, 'right') }

  private pageOverview() {
    const c = this.c; this.pageTitle('聚义厅 · 总览', `第 ${this.s.cleared}/36 回  ·  ${this.s.battles} 战 ${this.s.wins} 胜`)
    const stats = [['部众', `${this.s.unlockedUnits.length}/9`, '满级 20'], ['军械', `${this.s.ownedTools.length}/10`, '三槽上阵'], ['护符', `${this.s.owned.filter(i => i >= talismanOffset).length}/10`, '双符相随'], ['将星', `${this.s.skills.filter(v => v > 0).length}/23`, '签等上限 5'], ['法印', `${this.s.seals.filter(Boolean).length}/3`, '镇卷印'], ['成就', `${this.s.achievements.length}/${achievementDefs.length}`, '可领取奖励']]
    for (let i = 0; i < stats.length; i++) {
      const x = 310 + (i % 3) * 358, y = 164 + Math.floor(i / 3) * 158
      box(c, x, y, 338, 140, 'rgba(25,55,59,.8)', 'rgba(232,193,104,.22)', 16, 1.5)
      txt(c, stats[i][0], x + 22, y + 30, 20, muted); txt(c, stats[i][1], x + 22, y + 78, 42, gold, 'left', '900'); txt(c, stats[i][2], x + 22, y + 114, 16, muted)
    }
    box(c, 310, 492, 1072, 120, 'rgba(30,68,61,.7)', 'rgba(120,181,143,.4)', 16)
    txt(c, '征途指引', 336, 520, 21, gold); txt(c, nextUnlock(this.s), 336, 558, 20, ink)
    txt(c, `试炼/首通累积将星令：现有 ${this.s.starTokens} 枚；每关首通至少 1 枚，首领 2 枚。`, 336, 590, 17, muted)
    const quick: [string, CampPage][] = [['去练兵', 'units'], ['整备军械', 'tools'], ['抽取将星', 'stars'], ['升级法印', 'seals']]
    quick.forEach((q, i) => this.btn(310 + i * 214, 634, 196, 56, q[0], () => this.openCamp(q[1]), '#24555a', 22))
    this.btn(310, 706, 220, 46, '看每日军务', () => this.openCamp('daily'), '#5a4527', 19)
    this.btn(548, 706, 220, 46, '看英雄帖', () => this.openCamp('mail'), '#5a4527', 19)
  }

  private pageUnits() {
    const c = this.c; this.pageTitle('部众 · 九种梁山水泊精锐', '等级上限 20 · 每级 +11% 生命与攻击')
    for (let i = 0; i < units.length; i++) {
      const u = units[i], col = i % 3, row = Math.floor(i / 3), x = 306 + col * 354, y = 158 + row * 196, unl = this.s.unlockedUnits.includes(i), max = this.s.levels[i] >= maxUnitLevel, cost = price(this.s, i)
      box(c, x, y, 336, 178, unl ? 'rgba(25,56,60,.86)' : 'rgba(27,38,40,.85)', unl ? 'rgba(232,193,104,.3)' : 'rgba(130,145,140,.2)', 16, 1.5)
      drawPortrait(c, i === 0 ? 'du' : i === 1 ? 'bow' : i === 2 ? 'du' : i === 3 ? 'horse' : i === 4 ? 'vine' : i === 5 ? 'horn' : i === 6 ? 'pike' : i === 7 ? 'bow' : 'horn', x + 52, y + 52, 36, false)
      txt(c, u.name, x + 100, y + 28, 22, unl ? '#f2e4bd' : '#85918a', 'left', '700'); txt(c, `Lv.${this.s.levels[i]}  ·  粮 ${u.cost}`, x + 100, y + 56, 17, gold)
      wrap(c, unl ? u.desc : `通关第 ${u.unlock} 关解锁`, x + 16, y + 86, 304, 16, 23, muted, 2)
      if (unl) this.btn(x + 14, y + 132, 188, 38, max ? '已满级' : `训练 · ${cost} 铜钱`, () => { if (train(this.s, i)) { recordProgress(this.s, 5); this.sound('star'); this.save() } else this.msg(max ? '已满二十级' : '铜钱不足') }, '#24555a', 17, max || this.s.coins < cost)
      else txt(c, `未解锁`, x + 312, y + 150, 16, '#7a8781', 'right')
    }
  }

  private pageTools(isTalisman: boolean) {
    const c = this.c; const list = isTalisman ? talismans : tools; const off = isTalisman ? talismanOffset : 0
    this.pageTitle(isTalisman ? '护符 · 十枚随身宝' : '军械 · 十般破敌器', isTalisman ? '最多同时佩两枚 · 不可重复' : '三槽上阵 · 点击装备/卸下')
    for (let i = 0; i < list.length; i++) {
      const id = i + off, it = list[i], col = i % 2, row = Math.floor(i / 2), x = 306 + col * 546, y = 158 + row * 116
      const have = this.s.owned.includes(id), slots = isTalisman ? [3, 4] : [0, 1, 2], slot = this.s.loadout.findIndex((v, si) => slots.includes(si) && v === id)
      box(c, x, y, 528, 102, have ? 'rgba(25,56,60,.86)' : 'rgba(28,42,44,.8)', have ? 'rgba(232,193,104,.25)' : 'rgba(130,145,140,.2)', 14, 1.4)
      txt(c, it.name, x + 16, y + 24, 21, have ? '#f0e1b9' : '#9aa6a0', 'left', '700')
      txt(c, isTalisman ? (i < 3 ? '增益' : '护身') : `耗气 ${(it as typeof tools[number]).cost} · 冷却 ${(it as typeof tools[number]).cd}s`, x + 16, y + 48, 14, muted)
      txt(c, `¥ ${it.price}`, x + 16, y + 73, 15, gold)
      wrap(c, it.desc, x + 146, y + 22, 246, 15, 21, have ? ink : '#aab4ac', 2)
      if (slot >= 0) this.btn(x + 398, y + 22, 112, 34, `卸下${slot + 1}`, () => { if (unequip(this.s, slot)) { this.sound('tap'); this.save() } else this.msg('至少保留一件军械') }, '#5f4a28', 16)
      else if (have) this.btn(x + 398, y + 22, 112, 34, '装 备', () => { const s = slots.find(sl => this.s.loadout[sl] < 0) ?? slots.find(sl => isTalisman ? true : true) ?? 0; if (equip(this.s, s, id)) { recordProgress(this.s, 5); this.sound('tap'); this.save() } }, '#24555a', 16)
      else this.btn(x + 398, y + 22, 112, 34, `购 ${it.price}`, () => { if (buy(this.s, id)) { recordProgress(this.s, 5); this.sound('star'); this.save() } else this.msg('铜钱不足或已达持有上限') }, '#6a3c2d', 16, this.s.coins < it.price)
      txt(c, have ? (slot >= 0 ? `已装备 · 槽 ${slot + 1}` : '已拥有') : '未拥有', x + 508, y + 80, 14, have ? gold : '#7f8d87', 'right')
    }
  }

  private pageStars() {
    const c = this.c; this.pageTitle('将星签 · 二十三种天罡变化', '抽签消耗 1 将星令；三选一，签等最高 5')
    if (this.boonPicks.length) {
      txt(c, '三签现世，择一而用', 850, 196, 28, gold, 'center', '700')
      this.boonPicks.forEach((id, i) => {
        const x = 340 + i * 350, st = stars[id]
        box(c, x, 236, 318, 380, 'rgba(25,58,61,.96)', gold, 20, 2.5); txt(c, st.cat, x + 159, 274, 18, muted, 'center')
        txt(c, st.name, x + 159, 334, 42, '#f5e4b5', 'center', '900'); wrap(c, st.desc, x + 34, 392, 250, 21, 34, ink, 3)
        txt(c, `当前 Lv.${this.s.skills[id]} → Lv.${this.s.skills[id] + 1}`, x + 159, 544, 19, gold, 'center')
        this.btn(x + 54, 580, 210, 52, '选此签', () => { if (pickBoon(this.s, this.boonPicks, id)) { this.boonPicks = []; this.sound('star'); this.save() } }, '#8a3e2d', 22)
      })
      this.btn(600, 704, 240, 44, '放弃并返还将星令', () => { if (this.boonPicks.length) { this.s.starTokens += 1; this.boonPicks = []; this.msg('已返还将星令') } }, '#34464a', 17)
      return
    }
    this.btn(312, 158, 250, 44, '消耗 1 令 · 抽三签', () => { const picks = drawBoon(this.s); if (!picks) this.msg('将星令不足，或二十三签均已满级'); else { this.boonPicks = picks; this.sound('star'); this.save() } }, '#8a3e2d', 19, this.s.starTokens < 1)
    txt(c, `现有将星令 ${this.s.starTokens}  ·  已满级 ${this.s.skills.filter(v => v >= 5).length}/23  ·  战绩掉落额外将星令`, 1394, 180, 16, muted, 'right')
    for (let i = 0; i < stars.length; i++) {
      const st = stars[i], col = i % 4, row = Math.floor(i / 4), x = 306 + col * 270, y = 218 + row * 82, lv = this.s.skills[i]
      box(c, x, y, 258, 72, lv ? 'rgba(35,73,67,.86)' : 'rgba(24,48,52,.8)', lv ? 'rgba(232,193,104,.42)' : 'rgba(232,193,104,.16)', 11, 1.3)
      txt(c, st.name, x + 12, y + 20, 18, lv ? gold : '#d4d6c4'); txt(c, `Lv.${lv}/5`, x + 246, y + 20, 14, muted, 'right')
      wrap(c, st.desc, x + 12, y + 36, 236, 12.5, 16, '#b8c6bc', 2)
    }
  }

  private pageSeals() {
    const c = this.c; this.pageTitle('梁山法印', `镇卷印 ${this.s.chapterSeals}  ·  将星令 ${this.s.starTokens}`)
    seals.forEach((seal, i) => {
      const x = 310 + i * 356, own = !!this.s.seals[i]
      box(c, x, 190, 334, 420, own ? 'rgba(64,72,36,.86)' : 'rgba(24,48,52,.84)', own ? gold : 'rgba(232,193,104,.26)', 20, 1.8)
      txt(c, ['天', '义', '巡'][i], x + 167, 268, 86, own ? gold : '#7a8b84', 'center', '900')
      txt(c, seal.name, x + 167, 360, 30, own ? '#fff0c6' : ink, 'center', '700'); wrap(c, seal.desc, x + 34, 400, 266, 19, 30, '#d7dcc9', 3)
      txt(c, seal.cost, x + 167, 488, 17, gold, 'center')
      this.btn(x + 56, 530, 222, 50, own ? '法印已激活' : '激活法印', () => { if (own) return; if (unlockSeal(this.s, i)) { this.sound('star'); this.save() } else this.msg('需要 1 枚镇卷印与 4 枚将星令') }, own ? '#3d5141' : '#8a3e2d', 21, own || this.s.chapterSeals < 1 || this.s.starTokens < 4)
    })
    txt(c, '镇卷印由每卷擒王首通获得；法印全局生效，重开一局也保留。', 310, 650, 19, muted)
    txt(c, '三印相合，替天行道。', 310, 690, 22, gold)
  }

  private pageDaily() {
    const c = this.c; this.pageTitle('每日军务', dailyResetHint())
    this.btn(1190, 150, 200, 44, '一键领取可领项', () => { const n = claimAllDaily(this.s); if (n) { this.sound('star'); this.msg(`领取了 ${n} 项军务奖励`); this.save() } else this.msg('暂无可领取奖励') }, '#5b4527', 18)
    for (let i = 0; i < dailyTasks.length; i++) {
      const t = dailyTasks[i], y = 160 + i * 84, cur = Math.min(this.s.daily.progress[i], t.goal)
      box(c, 310, y, 1078, 72, 'rgba(25,55,59,.82)', 'rgba(232,193,104,.2)', 14, 1.3)
      txt(c, t.name, 330, y + 22, 21, '#f0e1b9'); txt(c, t.desc, 330, y + 49, 17, muted)
      const bx = 588, bw = 310; box(c, bx, y + 27, bw, 16, 'rgba(8,24,28,.9)', 'rgba(232,193,104,.22)', 8, 1)
      if (cur > 0) box(c, bx, y + 27, Math.max(14, bw * cur / t.goal), 16, cur >= t.goal ? '#7eb18f' : '#b18342', '', 8)
      txt(c, `${cur}/${t.goal}`, bx + 10, y + 49, 16, '#c9d2c4')
      txt(c, [t.reward.coins ? `${t.reward.coins} 铜钱` : '', t.reward.jade ? `${t.reward.jade} 玉璧` : '', t.reward.tokens ? `${t.reward.tokens} 将星令` : ''].filter(Boolean).join(' + '), 960, y + 22, 18, gold)
      const claimed = this.s.daily.claimed[i], ready = cur >= t.goal
      this.btn(1178, y + 13, 190, 46, claimed ? '已领取' : ready ? '领 取' : '进行中', () => { if (claimDaily(this.s, i)) { this.sound('star'); this.save() } else if (ready) this.msg('奖励已领取') }, claimed ? '#35494a' : ready ? '#8a3e2d' : '#2e4145', 19, claimed || !ready)
    }
    txt(c, '签到、抽签、养成与通关都会计入任务进度；任务在每日 0 点刷新。', 310, 682, 19, muted)
  }

  private pageMail() {
    const c = this.c; this.pageTitle('英雄帖', '首领/主线里程碑奖励')
    mails.forEach((m, i) => {
      const y = 154 + i * 132, claimed = this.s.mailClaimed.includes(m.id), ready = this.s.cleared >= (m.need || 0)
      box(c, 310, y, 1080, 116, 'rgba(27,53,56,.86)', claimed ? 'rgba(130,145,140,.2)' : 'rgba(232,193,104,.28)', 15)
      txt(c, m.from, 334, y + 26, 18, gold); txt(c, m.title, 334, y + 58, 25, '#f0e1b9', 'left', '700')
      wrap(c, m.body, 720, y + 24, 420, 17, 25, '#ced7ca', 3)
      txt(c, [m.coins ? `${m.coins} 铜钱` : '', m.jade ? `${m.jade} 玉璧` : '', m.tokens ? `${m.tokens} 将星令` : ''].filter(Boolean).join(' + '), 1008, y + 42, 16, gold, 'center')
      this.btn(1136, y + 34, 226, 48, claimed ? '已领取' : ready ? '收下奖励' : `第 ${m.need} 回解锁`, () => { if (claimMail(this.s, m.id)) { this.sound('star'); this.save() } else this.msg('尚未满足领取条件') }, claimed ? '#35494a' : '#8a3e2d', 18, claimed || !ready)
    })
  }

  private pageShop() {
    const c = this.c; this.pageTitle('市集 · 每日限购', '每日 0 点刷新 · 立刻到账')
    packs.forEach((p, i) => {
      const x = 310 + (i % 2) * 546, y = 170 + Math.floor(i / 2) * 280, key = `daily-${this.s.daily.date}-${p.id}`, used = this.s.shopClaimed.filter(k => k.startsWith(key)).length, left = Math.max(0, p.limit - used)
      box(c, x, y, 528, 256, 'rgba(25,55,59,.86)', 'rgba(232,193,104,.26)', 18)
      txt(c, p.name, x + 24, y + 36, 28, gold); txt(c, left > 0 ? `今日剩余 ${left}/${p.limit}` : '今日已售罄', x + 504, y + 36, 17, muted, 'right')
      wrap(c, p.desc, x + 24, y + 78, 480, 19, 30, '#dbe0cd', 2)
      txt(c, `得到：${p.reward}`, x + 24, y + 150, 19, '#f0d68f')
      const cost = p.currency === 'free' ? '免费' : p.currency === 'coin' ? `${p.price} 铜钱` : `${p.price} 玉璧`
      this.btn(x + 24, y + 188, 300, 48, left > 0 ? `购 买 · ${cost}` : '售罄', () => { const got = buyPack(this.s, p.id); if (got) { this.sound('star'); this.msg(got); this.save() } else this.msg(left > 0 ? '货币不足' : '今日限购已满') }, '#7a3c2d', 20, left <= 0 || (p.currency === 'coin' && this.s.coins < p.price) || (p.currency === 'jade' && this.s.jade < p.price))
    })
  }

  private pageCodex() {
    const c = this.c; this.pageTitle('图鉴 · 敌将录', '首领残页可点亮星级，提升对该首领伤害')
    bossCodex.forEach((boss, i) => {
      const x = 306 + i * 354, have = this.s.fragments[i] || 0, lv = this.s.fragLevels[i] || 0, unlocked = this.s.codex.bosses.includes(i)
      box(c, x, 154, 336, 168, 'rgba(25,55,59,.86)', 'rgba(232,193,104,.26)', 14)
      txt(c, unlocked ? boss.name : '？？？', x + 16, 180, 23, unlocked ? '#f0e1b9' : '#7f8d87', 'left', '700')
      txt(c, boss.title, x + 16, 208, 15, gold); wrap(c, unlocked ? boss.tip : '击败该卷首领后解锁档案。', x + 16, 232, 304, 15, 22, '#ced9cd', 2)
      txt(c, `残页 ${have}  ·  克制 Lv.${lv}/5`, x + 16, 282, 15, muted)
      this.btn(x + 16, 292, 148, 24, lv >= 5 ? '已满级' : `升级 ${180 * (lv + 1)}钱+2页`, () => { if (upgradeFragment(this.s, i)) { this.sound('star'); this.msg(`${boss.name}克制升到 ${lv + 1} 级`); this.save() } else this.msg('需要 2 枚残页且铜钱足够，等级上限 5') }, '#5a4527', 12.5, lv >= 5 || have < 2 || this.s.coins < 180 * (lv + 1))
    })
    for (let i = 0; i < enemyCodex.length; i++) {
      const [name, desc] = enemyCodex[i], col = i % 5, row = Math.floor(i / 5), x = 306 + col * 218, y = 338 + row * 118, seen = this.s.codex.enemies.includes(i) || this.s.cleared >= 6
      box(c, x, y, 206, 106, 'rgba(24,48,52,.82)', 'rgba(232,193,104,.16)', 12)
      txt(c, name, x + 12, y + 24, 17, '#eee0b8'); wrap(c, seen ? desc : '遭遇后解锁条目', x + 12, y + 40, 182, 13.5, 19, '#bfc9bd', 3)
    }
    txt(c, '已见敌兵在战斗中自动记入图鉴；首领档案与残页来自擒王首通。', 310, 728, 17, muted)
  }

  private pageAchievements() {
    const c = this.c; this.pageTitle('成就 · 梁山英名', `${this.s.achievements.length}/${achievementDefs.length} 已领取`)
    achievementDefs.forEach((a, i) => {
      const x = 310 + (i % 2) * 546, y = 160 + Math.floor(i / 2) * 144, claimed = this.s.achievements.includes(a.id), done = a.test(this.s)
      box(c, x, y, 528, 128, 'rgba(25,55,59,.84)', done ? 'rgba(232,193,104,.32)' : 'rgba(232,193,104,.15)', 15)
      txt(c, a.name, x + 20, y + 32, 24, done ? gold : '#d6d6c2'); txt(c, a.desc, x + 20, y + 66, 17, muted); txt(c, `奖励：${a.reward}`, x + 20, y + 98, 16, '#b9c8bd')
      this.btn(x + 378, y + 42, 130, 44, claimed ? '已领取' : done ? '领 取' : '未达成', () => { const got = claimAchievement(this.s, a.id); if (got) { this.sound('star'); this.msg(`成就奖励：${got}`); this.save() } else this.msg('条件尚未达成') }, claimed ? '#35494a' : '#8a3e2d', 18, claimed || !done)
    })
  }
  // ── 战斗画面 ──
  private art(kind: string, enemy = false) {
    if (enemy) return ({ blade: 'blade', bow: 'bow', pike: 'pike', shield: 'shield', horse: 'horse', horn: 'horn' } as Record<string, string>)[kind] || kind
    return ({ blade: 'du', bow: 'bow', du: 'du', horse: 'horse', vine: 'vine', horn: 'horn', knight: 'horse', ballista: 'bow', thunder: 'horn', lin: 'lin', pike: 'pike', shield: 'shield', yang: 'yang' } as Record<string, string>)[kind] || 'du'
  }
  private drawBattle() {
    const c = this.c, b = this.b; if (!b) return
    const chapter = b.stage.chapter, h = b.hero, st = b.stage
    const palette = [['#163f4a', '#0d2832', '#89b6bf'], ['#493b2a', '#201f1c', '#d1ac6a'], ['#183f3e', '#0b2829', '#86b5a0']][chapter - 1] || ['#163f4a', '#0d2832', '#89b6bf']
    const g = c.createLinearGradient(0, 0, 0, 810); g.addColorStop(0, palette[0]); g.addColorStop(.5, palette[1]); g.addColorStop(1, '#081a20'); c.fillStyle = g; c.fillRect(0, 0, 1440, 810)
    // 远山与雾气
    c.globalAlpha = .35; c.fillStyle = palette[2]
    for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(-100 + i * 250, 250); c.quadraticCurveTo(20 + i * 250, 110 + (i % 3) * 30, 180 + i * 250, 250); c.closePath(); c.fill() }
    c.globalAlpha = 1
    const viewLeft = Math.max(0, Math.min(Math.max(0, (st.mode === 'endless' ? 2200 : b.baseX + 380) - 1440), h.x - 420))
    const sx = (x: number) => 120 + x - viewLeft
    for (let lane = 0; lane < 5; lane++) {
      const y = 192 + lane * 90
      c.fillStyle = lane % 2 ? 'rgba(8,25,30,.22)' : 'rgba(255,255,255,.025)'; c.fillRect(0, y - 30, 1440, 82)
      c.fillStyle = 'rgba(232,193,104,.13)'; c.fillRect(0, y + 42, 1440, 1)
      if (b.lane === lane) { c.fillStyle = 'rgba(232,193,104,.07)'; c.fillRect(0, y - 30, 1440, 82); txt(c, `第 ${lane + 1} 路`, 16, y, 16, 'rgba(232,193,104,.65)') }
    }
    // 寨门/终点
    if (st.mode === 'raid' || st.mode === 'boss' || st.mode === 'endless' || st.mode === 'defense') {
      const gx = sx(b.baseX); if (gx > -150 && gx < 1550) {
        c.fillStyle = st.mode === 'defense' ? '#3d6b61' : '#6e4937'; c.fillRect(gx - 26, 116, 52, 386); c.fillStyle = '#c8a35a'; c.fillRect(gx - 32, 108, 64, 14)
        for (let i = 0; i < 4; i++) { c.fillStyle = '#1c2d2e'; c.fillRect(gx - 12, 156 + i * 80, 24, 48) }
        txt(c, st.mode === 'defense' ? '水寨' : st.mode === 'endless' ? '守寨' : '敌寨', gx, 94, 22, '#f2dfb2', 'center', '700')
        const pct = b.maxBase ? Math.max(0, b.base / b.maxBase) : 0; box(c, gx - 54, 520, 108, 12, '#172d31', '', 6); box(c, gx - 54, 520, 108 * pct, 12, pct > .35 ? '#7eb18f' : '#c45b43', '', 6)
      }
    }
    if (st.mode === 'escort') {
      const cx = sx(b.cart.x); drawActor(c, 'boatman', cx, 560, .9, 1, this.time, b.cart.x < b.escortFinish, 0, false); txt(c, '粮车', cx, 506, 18, gold, 'center'); box(c, cx - 42, 580, 84, 10, '#1a2b2e', '', 5); box(c, cx - 42, 580, 84 * Math.max(0, b.cart.hp / b.cart.max), 10, '#d5b258', '', 5)
    }
    for (const post of b.posts) { const x = sx(post.x); if (x < -20 || x > 1460) continue; c.strokeStyle = gold; c.lineWidth = 3; c.beginPath(); c.moveTo(x, 545); c.lineTo(x, 430); c.stroke(); c.fillStyle = post.taken ? '#9b3d32' : '#40585a'; c.beginPath(); c.moveTo(x, 432); c.lineTo(x + 26, 442); c.lineTo(x, 452); c.closePath(); c.fill() }
    // 令旗圈
    if (h.hp > 0) {
      const hx = sx(h.x), hy = 192 + h.lane * 90
      c.strokeStyle = 'rgba(232,193,104,.3)'; c.lineWidth = 2; c.beginPath(); c.ellipse(hx, hy + 22, b.aura, 28, 0, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(232,193,104,.045)'; c.fill()
    }
    const drawF = (f: typeof b.hero, friend: boolean) => {
      const x = sx(f.x); if (x < -60 || x > 1500) return; const y = 192 + f.lane * 90 + 22
      drawActor(c, f.art, x, y, f.kind === 'hero' ? 1.08 : f.kind === 'boss' ? 1.35 : .86, f.facing, this.time, f.moving && friend, f.attack, !friend)
      box(c, x - 24, y + 12, 48, 5, 'rgba(8,18,23,.8)', '', 2); box(c, x - 24, y + 12, 48 * Math.max(0, f.hp / f.max), 5, friend ? '#7bc19e' : '#d3654c', '', 2)
      if (f.kind === 'boss') txt(c, b.stage.bossId === 1 ? '杨志' : b.stage.bossId === 2 ? '黄安' : '陆虞候', x, y - 78, 19, '#ffd998', 'center', '700')
    }
    for (const ally of b.allies) drawF(ally, true); for (const enemy of b.enemies) drawF(enemy, false)
    if (b.warning) { const x = sx(b.warning.x), y = 192 + b.warning.lane * 90; c.strokeStyle = `rgba(255,112,78,${.45 + .35 * Math.sin(this.time * 10)})`; c.lineWidth = 4; c.beginPath(); c.ellipse(x, y, b.warning.radius, 28, 0, 0, Math.PI * 2); c.stroke(); c.fillStyle = 'rgba(218,72,48,.16)'; c.fill() }
    for (const ef of b.effects) {
      const x = sx(ef.x), y = 192 + ef.lane * 90, al = Math.min(1, ef.life / ef.max * 2)
      if (ef.kind === 'pierce' || ef.kind === 'strike' || ef.kind === 'lob') { c.strokeStyle = `rgba(255,215,130,${al})`; c.lineWidth = 4; c.beginPath(); c.moveTo(x, y); c.lineTo(sx(ef.to), y); c.stroke() }
      else if (ef.kind === 'warning' || ef.kind === 'impact' || ef.kind === 'fire') { c.strokeStyle = `rgba(255,128,86,${al})`; c.lineWidth = 5; c.beginPath(); c.ellipse(x, y, ef.radius, 26, 0, 0, Math.PI * 2); c.stroke() }
      else if (ef.kind === 'heal' || ef.kind === 'recruit' || ef.kind === 'star') { c.strokeStyle = `rgba(138,224,170,${al})`; c.lineWidth = 4; c.beginPath(); c.arc(x, y, ef.radius, 0, Math.PI * 2); c.stroke() }
      if (ef.text) txt(c, ef.text, x, y - 48, 19, `rgba(255,231,176,${al})`, 'center', '700')
    }
    this.drawBattleHud()
  }
  private drawBattleHud() {
    const c = this.c, b = this.b!; const st = b.stage
    c.fillStyle = 'rgba(7,22,27,.86)'; c.fillRect(0, 0, 1440, 76)
    txt(c, `${st.id} ${st.name}`, 22, 26, 23, '#f3e3ba', 'left', '700')
    txt(c, stageModeLabel(st.mode) + (this.difficulty ? ` · ${['普通', '困难', '噩梦'][this.difficulty]}` : ''), 22, 54, 15, gold)
    const left = Math.max(0, st.seconds - b.time); txt(c, fmtTime(left), 570, 26, 26, left < 20 ? '#ff9b7a' : ink, 'center', '700'); txt(c, '剩余时限', 570, 54, 14, muted, 'center')
    const pct = b.maxBase ? b.base / b.maxBase : 0
    if (b.maxBase) { txt(c, st.mode === 'defense' ? '寨门战势' : '寨门', 760, 26, 17, muted); box(c, 760, 42, 196, 14, '#142e33', '', 7); box(c, 760, 42, 196 * Math.max(0, pct), 14, pct > .35 ? '#7db391' : '#c45f47', '', 7) }
    if (st.mode === 'escort') { txt(c, '粮车', 760, 26, 17, muted); box(c, 760, 42, 196, 14, '#142e33', '', 7); box(c, 760, 42, 196 * Math.max(0, b.cart.hp / b.cart.max), 14, '#d5b258', '', 7) }
    if (st.mode === 'trial' || st.mode === 'endless') { txt(c, st.mode === 'trial' ? '击退' : '波次', 760, 26, 17, muted); txt(c, st.mode === 'trial' ? `${b.kills}/60` : `${Math.min(50, b.waveReached)}/50`, 956, 42, 23, gold, 'right', '700') }
    txt(c, `林冲 ${Math.ceil(b.hero.hp)}/${Math.ceil(b.hero.max)}`, 1010, 26, 18, '#f3d8ac'); box(c, 1010, 43, 170, 12, '#152c31', '', 6); box(c, 1010, 43, 170 * Math.max(0, b.hero.hp / b.hero.max), 12, '#d9a55a', '', 6)
    this.btn(1270, 14, 144, 30, `倍速 ×${this.speed}`, () => { this.speed = this.speed === 1 ? 2 : 1 }, '#284a50', 15)
    this.btn(1270, 48, 72, 24, '暂停', () => this.pause(), '#284a50', 13); this.btn(1344, 48, 76, 24, '说明', () => { this.pause(); this.pauseHelp = true }, '#284a50', 13)
    // 底部资源与按钮
    box(c, 0, 668, 1440, 142, 'rgba(7,21,26,.9)', '', 0); c.fillStyle = 'rgba(232,193,104,.28)'; c.fillRect(0, 668, 1440, 1)
    txt(c, `粮 ${Math.floor(b.food)}/${Math.floor(b.maxFood)}`, 22, 686, 17, '#d6e1c9'); txt(c, `气 ${Math.floor(b.qi)}/${Math.floor(b.maxQi)}`, 22, 712, 17, '#b9dfe2')
    this.btns.push({ x: 18, y: 732, w: 50, h: 56, cb: (id) => { if (id !== undefined) { this.held.set(id, -1); this.sound('tap') } } }); box(c, 18, 732, 50, 56, '#27464c', 'rgba(232,193,104,.35)', 10); txt(c, '◀', 43, 760, 27, ink, 'center')
    this.btns.push({ x: 76, y: 732, w: 50, h: 56, cb: (id) => { if (id !== undefined) { this.held.set(id, 1); this.sound('tap') } } }); box(c, 76, 732, 50, 56, '#27464c', 'rgba(232,193,104,.35)', 10); txt(c, '▶', 101, 760, 27, ink, 'center')
    txt(c, '按住移', 72, 799, 12, muted, 'center')
    for (let i = 0; i < Math.min(this.s.unlockedUnits.length, 9); i++) {
      const u = units[i], x = 142 + i * 92, cd = b.cd[i], ok = b.food >= u.cost && cd <= 0 && b.allies.length < b.maxAllies && !b.choices.length
      box(c, x, 678, 86, 88, ok ? '#215159' : '#223e43', ok ? 'rgba(232,193,104,.6)' : 'rgba(232,193,104,.16)', 10, 1.4)
      drawPortrait(c, i === 0 ? 'du' : i === 1 ? 'bow' : i === 2 ? 'du' : i === 3 ? 'horse' : i === 4 ? 'vine' : i === 5 ? 'horn' : i === 6 ? 'pike' : i === 7 ? 'bow' : 'horn', x + 20, 708, 17, false)
      txt(c, u.name.slice(0, 4), x + 43, 728, 12.5, ok ? '#f2e3b9' : '#8b9993', 'center'); txt(c, `${i + 1} · 粮${u.cost}`, x + 43, 749, 12.5, gold, 'center')
      if (cd > 0) { c.fillStyle = 'rgba(4,14,18,.68)'; rr(c, x + 1, 678, 84, 88, 9); c.fill(); txt(c, cd.toFixed(1), x + 43, 722, 20, '#fff0ce', 'center', '700') }
      this.btns.push({ x, y: 678, w: 86, h: 88, cb: () => { if (b.summon(i)) this.sound('hire'); else if (!ok) this.msg(b.allies.length >= b.maxAllies ? '部众已达上限' : '粮草不足或冷却中') } })
    }
    for (let j = 0; j < 3; j++) {
      const id = b.loadout[j], tool = id >= 0 && id < tools.length ? tools[id] : null, x = 996 + j * 104, ok = !!tool && b.qi >= tool.cost && b.toolCd[j] <= 0 && !b.choices.length
      box(c, x, 678, 98, 88, tool ? (ok ? '#3f4e5d' : '#283b43') : '#20343a', tool ? 'rgba(232,193,104,.5)' : 'rgba(130,145,140,.2)', 10, 1.4)
      txt(c, ['J', 'K', 'L'][j], x + 10, 694, 13, gold); txt(c, tool ? tool.name : '空', x + 49, 708, 18, tool ? (ok ? '#f4e7c5' : '#8c9994') : '#788581', 'center')
      txt(c, tool ? `气 ${tool.cost} · ${b.toolCd[j] > 0 ? b.toolCd[j].toFixed(1) + 's' : '就绪'}` : '聚义厅装备', x + 49, 738, 12.5, gold, 'center')
      if (tool) this.btns.push({ x, y: 678, w: 98, h: 88, cb: () => { if (!this.cast(j)) this.msg(b.toolCd[j] > 0 ? '军械冷却中' : '气力不足或范围内无目标') } })
    }
    // 局外提示
    if (!b.choices.length && !this.tutorialDismissed && this.s.tutorial < tutorialSteps.length && (b.stage.mode === 'raid' || b.stage.mode === tutorialSteps[Math.min(this.s.tutorial, tutorialSteps.length - 1)].mode)) {
      const step = tutorialSteps[this.s.tutorial]; box(c, 360, 84, 720, 72, 'rgba(20,47,52,.96)', gold, 14, 1.8)
      txt(c, step.title, 380, 106, 19, gold); wrap(c, step.text, 380, 118, 560, 14.5, 20, '#e4e0c9', 2)
      this.btn(1006, 98, 60, 42, '知道了', () => { advanceTutorial(this.s); this.tutorialDismissed = true; this.save() }, '#5c4728', 14)
    }
  }
  private pauseHelp = false
  private drawChoices() {
    const c = this.c, b = this.b!; if (!b.choices.length) return
    c.fillStyle = 'rgba(4,14,18,.78)'; c.fillRect(0, 0, 1440, 810)
    txt(c, '天罡点将 · 三选一', 720, 148, 42, '#f5e4b6', 'center', '900'); txt(c, '本局立即生效，结算后永久保留最高等级', 720, 190, 20, muted, 'center')
    b.choices.forEach((id, i) => {
      const st = stars[id], x = 270 + i * 310
      box(c, x, 230, 290, 316, 'rgba(21,52,56,.97)', gold, 20, 2.5); txt(c, st.cat, x + 145, 264, 17, muted, 'center'); txt(c, st.name, x + 145, 320, 38, '#f5e4b5', 'center', '900')
      wrap(c, st.desc, x + 30, 372, 230, 20, 30, ink, 3); txt(c, `当前 Lv.${this.s.skills[id]} → Lv.${Math.min(5, this.s.skills[id] + 1)}`, x + 145, 478, 17, gold, 'center')
      this.btn(x + 38, 504, 214, 50, `选此签 · ${i + 1}`, () => this.choose(i), '#8a3e2d', 22)
    })
  }
  private drawPause() {
    const c = this.c; c.fillStyle = 'rgba(4,14,18,.8)'; c.fillRect(0, 0, 1440, 810)
    if (this.pauseHelp) {
      box(c, 220, 120, 1000, 580, 'rgba(18,44,48,.98)', gold, 22, 2)
      txt(c, '行军要诀（阵中速查）', 720, 170, 32, gold, 'center'); wrap(c, '林冲令旗圈是世界中心：部众在圈内才有攻防速加成。A/D 带队，1–9 召兵，J/K/L 军械，守寨用 ↑/↓ 换路。破阵先破门；试炼限时六十杀；护粮保粮车；守寨战势归零；擒王躲红圈；无尽守五十波。', 280, 222, 880, 23, 38, ink, 7)
      this.btn(590, 590, 260, 60, '回到暂停', () => { this.pauseHelp = false }, '#1d4a52', 24); return
    }
    box(c, 470, 210, 500, 380, 'rgba(18,44,48,.98)', gold, 22, 2); txt(c, '暂 停', 720, 274, 38, gold, 'center', '900')
    this.btn(540, 332, 360, 62, '继续行军', () => this.resumeGame(), '#8a3e2d', 25)
    this.btn(540, 414, 360, 56, '返回章回地图', () => { this.save(); this.go('map') }, '#1d4a52', 22)
    this.btn(540, 490, 360, 50, '放弃本战（不计奖励）', () => { this.save(); this.mode = 'battle'; this.finishLose('主动撤军'); }, '#3b3030', 19)
  }
  private finishLose(reason: string) { const b = this.b; if (!b) return; if (!b.result) { b.result = 'lose'; b.reason = reason } this.finishBattle() }
  private drawResult() {
    const c = this.c, b = this.b; if (!b) return
    c.fillStyle = 'rgba(4,14,18,.78)'; c.fillRect(0, 0, 1440, 810)
    const win = b.result === 'win', x = 330, y = 138
    box(c, x, y, 780, 540, 'rgba(19,46,50,.98)', gold, 24, 2)
    txt(c, win ? '大 捷' : '败 退', 720, 206, 60, win ? '#f5df9f' : '#e2917b', 'center', '900')
    txt(c, b.stage.name + ' · ' + stageModeLabel(b.stage.mode), 720, 258, 22, muted, 'center')
    if (win) {
      txt(c, ['☆☆☆', '★☆☆', '★★☆', '★★★'][Math.min(3, this.resultRating)] || '★★★', 720, 316, 44, gold, 'center')
      txt(c, `用时 ${fmtTime(b.time)}  ·  击退 ${b.kills}  ·  林冲残血 ${Math.max(0, Math.ceil(b.hero.hp))}`, 720, 366, 21, ink, 'center')
      const parts = [`${this.resultReward.coins} 铜钱`, this.resultReward.jade ? `${this.resultReward.jade} 玉璧` : '', this.resultReward.tokens ? `${this.resultReward.tokens} 将星令` : '', this.resultReward.seal ? `${this.resultReward.seal} 镇卷印` : ''].filter(Boolean)
      txt(c, parts.join('  +  '), 720, 420, 25, gold, 'center', '700')
      if (this.resultReward.loot.length) txt(c, `军械匣新得：${this.resultReward.loot.map(i => items[i]?.name).join('、')}`, 720, 456, 19, '#a8e0ba', 'center')
      if (b.reason) txt(c, b.reason, 720, 492, 18, muted, 'center')
    } else {
      txt(c, b.reason || '此战未竟', 720, 340, 26, '#e9b49f', 'center'); txt(c, `已击退 ${b.kills}  ·  用时 ${fmtTime(b.time)}  ·  保留已得局外资源，不扣铜钱`, 720, 394, 20, muted, 'center')
      txt(c, '调整阵容，吃一盏茶再战。', 720, 446, 21, '#d3d9c8', 'center')
    }
    this.btn(x + 50, 570, 200, 58, win ? '再 战' : '重整再战', () => this.start(this.index === -1 ? -1 : this.index), '#24555a', 23)
    if (win && this.index >= 0 && this.index < stages.length - 1) this.btn(x + 274, 570, 220, 58, this.index === 35 ? '看地图' : '下一关', () => this.next(), '#8a3e2d', 23); else if (win && this.index === -1) this.btn(x + 274, 570, 220, 58, '再来一局', () => this.start(-1), '#8a3e2d', 23)
    this.btn(x + 526, 570, 200, 58, '返回地图', () => this.go('map'), '#1d4a52', 23)
  }
}

function goMapOrHome() { /* 保留给 Esc 根模式分支 */ }
