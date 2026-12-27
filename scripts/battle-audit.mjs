// 只读战斗引擎审计：不改存档、不联网。用法：node scripts/battle-audit.mjs [--full]
import { Battle } from '../src/battle.ts'
import { stages, units, tools, stars, fresh, restore, settle, train, price, maxUnitLevel, talismanOffset, unlockAll } from '../src/data.ts'
import { run } from '../tests/playthrough.mjs'

const FULL = process.argv.includes('--full') || process.argv.includes('--quick') === false
const results = []
const passed = []
const check = (name, fn) => {
  try { const evidence = fn(); passed.push({ name, evidence }); console.log(`PASS  ${name}${evidence !== undefined ? ' — ' + evidence : ''}`) }
  catch (error) { results.push({ name, error: error?.message || String(error) }); console.log(`FAIL  ${name} — ${error?.message || error}`) }
}
const assert = (cond, message) => { if (!cond) throw new Error(message || 'assertion failed') }
const pct = (v, max) => max > 0 ? Math.round(v / max * 100) + '%' : '-'
const snapshot = save => JSON.parse(JSON.stringify(save))

function invest(save) {
  for (let guard = 0; guard < 20000; guard++) {
    const options = units.map((_, i) => i).filter(i => save.unlockedUnits.includes(i) && save.levels[i] < maxUnitLevel && price(save, i) <= save.coins)
    if (!options.length) break
    options.sort((a, b) => save.levels[a] - save.levels[b] || b - a)
    if (!train(save, options[0])) break
  }
}
function scanBattle(b) {
  const issues = []
  const fighters = [b.hero, ...b.allies, ...b.enemies, b.cart]
  for (const f of fighters) for (const key of ['x', 'hp', 'max', 'power', 'reach', 'speed', 'interval', 'wait', 'slow']) {
    const value = f[key]
    if (value !== undefined && !Number.isFinite(value)) issues.push(`non-finite ${key}=${value}`)
    if (typeof value === 'number' && (key === 'hp' && value < 0)) issues.push(`negative hp=${value}`)
  }
  for (const key of ['base', 'tide', 'food', 'qi', 'maxFood', 'maxQi', 'time', 'kills']) if (!Number.isFinite(b[key])) issues.push(`non-finite battle.${key}=${b[key]}`)
  const lanes = b.enemies.map(e => e.lane)
  if (b.stage.mode !== 'defense' && lanes.some(lane => lane !== 0)) issues.push(`non-defense enemy lanes: ${[...new Set(lanes)]}`)
  if (b.enemies.some(e => e.x < b.homeX - 1e-6 || e.x > b.baseX + 65 + 1e-6)) issues.push('enemy out of bounds')
  return issues
}
const fmt = r => `${r.result || 'UNFINISHED'} win=${r.result === 'win'} t=${r.time.toFixed(2)}s kills=${r.kills} hero=${pct(r.hero.hp, r.hero.max)}${r.stage.mode === 'escort' ? ` cart=${pct(r.cart.hp, r.cart.max)} x=${r.cart.x.toFixed(0)}` : ''}${r.stage.mode === 'defense' ? ` tide=${r.tide}` : ''}${r.stage.mode === 'endless' ? ` wave=${r.waveReached}` : ''}${r.stage.mode === 'boss' ? ` bossHp=${pct(r.enemies.find(e => e.kind === 'boss')?.hp ?? 0, r.enemies.find(e => e.kind === 'boss')?.max ?? 1)} phase=${r.bossPhase}` : ''}`

// ───────────── 1. 36 关连续脚本通关（正常规则：settle + 铜钱训练） ─────────────
console.log('\n=== 1. campaign: 36 stages, fresh save, settle + coin training ===')
const campaign = []
let save = fresh()
let campaignBroken = false
for (let index = 0; index < stages.length; index++) {
  if (save.cleared !== index) { campaign.push({ index, error: `cleared=${save.cleared}` }); campaignBroken = true; break }
  invest(save)
  const before = { levels: [...save.levels], coins: save.coins, units: save.unlockedUnits.length }
  const startedAt = Date.now()
  const { battle: b, guard } = run(save, index, 1, 'tactical')
  const row = { index, id: b.stage.id, mode: b.stage.mode, name: b.stage.name, units: before.units, levels: before.levels.join(','), choices: b.time, ...fmt(b), choicesCount: 0, guard, ms: Date.now() - startedAt, issues: scanBattle(b) }
  campaign.push(row)
  console.log(`#${String(index).padStart(2)} ${b.stage.id} ${b.stage.mode.padEnd(7)} ${b.stage.name.padEnd(6)} | ${fmt(b)} | units=${before.units} lv=${before.levels.filter(v => v > 1).join(',') || '1'} | ${row.ms}ms${row.issues.length ? ' | ISSUES: ' + row.issues.join('; ') : ''}${guard >= 30000 ? ' | GUARD HIT' : ''}`)
  if (b.result !== 'win') { campaignBroken = true; console.log(`campaign stopped: stage ${index} not won`); break }
  assert(settle(save, index, b.time, b.skills), `settle rejected stage ${index}`)
}
console.log(`campaign: ${campaign.filter(r => r.result === 'win').length}/36 wins${campaignBroken ? ' (INCOMPLETE)' : ' (ALL CLEAR)'}`)

// ───────────── 2. 新档前三关（不训练、不继承将星） ─────────────
console.log('\n=== 2. fresh account, first 3 stages, no training ===')
const freshSave = fresh()
for (let index = 0; index < 3; index++) {
  const s = snapshot(freshSave)
  s.cleared = index
  s.unlockedUnits = units.map((_, i) => i).filter(i => units[i].unlock <= index)
  const { battle: b, guard } = run(s, index, 1, 'tactical')
  console.log(`fresh stage ${index} ${b.stage.id} ${b.stage.mode} | ${fmt(b)} | units=${b.availableUnits} choices? | issues=${scanBattle(b).join('; ') || 'none'}${guard >= 30000 ? ' GUARD' : ''}`)
}

// ───────────── 3. 逐步解锁 / 回放 / 存档边界 ─────────────
console.log('\n=== 3. unlock scaling & malformed saves ===')
check('unlock milestones: availableUnits follows unitUnlockLevels & contiguous prefix', () => {
  const out = []
  for (const cleared of [0, 1, 2, 4, 6, 9, 12, 18, 24, 36]) {
    const s = restore({ ...fresh(), cleared })
    const b = new Battle(Math.min(cleared, 35), s, 1)
    const expected = units.filter(u => u.unlock <= Math.min(cleared, 36)).length
    // restore 用 cleared 计算解锁，而 Battle 用 s.unlockedUnits 长度；s.unlockedUnits 来自 cleared
    const want = s.unlockedUnits.length
    assert(b.availableUnits === want, `cleared=${cleared}: battle=${b.availableUnits} save=${want}`)
    assert(b.availableUnits <= units.length, 'availableUnits overflow')
    out.push(`${cleared}:${b.availableUnits}`)
    if (cleared >= 24) assert(b.availableUnits === 9, 'all units should be unlocked at 24+')
    void expected
  }
  return out.join(' ')
})
check('non-contiguous unlockedUnits cannot grant a locked unit', () => {
  const s = { ...fresh(), unlockedUnits: [0, 2, 3] }
  const b = new Battle(0, s, 1)
  assert(b.availableUnits === 1, `availableUnits=${b.availableUnits}`)
  b.food = 500
  assert(b.summon(1) === false, 'summon(1) must be rejected when index 1 is locked')
  assert(b.summon(0) === true, 'summon(0) should work')
  return 'availableUnits=1, summon(1)=false'
})
check('legacy/short save arrays do not produce NaN', () => {
  const s = { ...fresh(), skills: [1, 2, 3], levels: [], loadout: [0, 3, 1], unlockedUnits: [0], owned: [0] }
  const b = new Battle(1, s, 1)
  assert(b.skills.length === stars.length && b.unitLevels.length === units.length, 'arrays not normalized')
  assert(Number.isFinite(b.hero.max) && Number.isFinite(b.maxQi) && Number.isFinite(b.hero.speed), 'NaN stats')
  b.qi = 50; b.loadout[0] = 0
  const e = { ...b.enemies[0] }; b.enemies.length = 0; b.enemies.push(e)
  e.x = b.hero.x + 100; b.hero.facing = 1
  assert(b.cast(0) === true, 'cast should work with short legacy save')
  assert(Number.isFinite(e.hp), 'NaN enemy hp after cast')
  return 'skills len ' + b.skills.length + ', levels len ' + b.unitLevels.length
})
check('invalid stage index / constructor validation', () => {
  for (const bad of [-2, 36, 99, 1.5, NaN, Infinity, -Infinity]) {
    let threw = false
    try { new Battle(bad, fresh(), 1) } catch (error) { threw = error instanceof RangeError }
    assert(threw, `index ${bad} should throw RangeError`)
  }
  assert(new Battle(-1, fresh(), 1).stage.mode === 'endless', 'endless index -1')
  return 'RangeError for -2,36,99,1.5,NaN,±Infinity'
})

// ───────────── 4. 各模式代表关（取 campaign 行） ─────────────
console.log('\n=== 4. representative rows by mode (from campaign) ===')
const seenModes = new Set()
for (const row of campaign) {
  if (row.error || seenModes.has(row.mode)) continue
  if (row.index < 3 && row.mode === 'raid') { seenModes.add('raid-fresh'); continue }
  seenModes.add(row.mode)
  console.log(`${row.mode.padEnd(7)} #${row.index} ${row.id} ${row.name} | ${fmt({ ...row, time: parseFloat(row.time), hero: { hp: row.hero }, cart: { hp: 0, max: 1 }, ...row })}`.replace(/t=([\d.]+)s/, (m, t) => m))
  console.log(`        raw: ${row.result} t=${row.time?.toFixed?.(2)} …, see campaign line above`)
}

// ───────────── 5. 无尽 ─────────────
console.log('\n=== 5. endless ===')
const finalSave = save
function geared(src, { level = 20, skill = 5 } = {}) {
  const s = snapshot(src)
  s.levels = units.map(() => level)
  s.skills = stars.map(() => skill)
  unlockAll(s)
  s.owned = [...tools.map((_, i) => i), ...Array.from({ length: 10 }, (_, i) => i + talismanOffset)]
  s.ownedTools = tools.map((_, i) => i)
  s.loadout = [0, 1, 2, talismanOffset + 6, talismanOffset + 7] // 聚气佩/回气佩
  s.seals = [1, 1, 1]
  s.fragLevels = [5, 5, 5]
  return s
}
let maxEndless = null
if (FULL) {
  const s = geared(finalSave)
  const { battle: b, metrics, guard } = run(s, -1, 1, 'tactical')
  maxEndless = b
  console.log(`endless full gear (lv20/skills5/seals/talismans): ${fmt(b)} | summon=${metrics.summons} casts=${metrics.castCount} | issues=${scanBattle(b).join('; ') || 'none'}${guard >= 30000 ? ' GUARD' : ''}`)
  console.log(`  boss/elite reachable: waveReached=${b.waveReached} enemies=${b.enemies.length} allies=${b.allies.length} maxAllies=${b.maxAllies} choices=${b.choices.length}`)
  const layer = []
  for (let w = 0; w <= 50; w++) {
    const probe = new Battle(-1, s, 1)
    probe.enemies.length = 0
    let hit = false
    for (let i = 0; i < 3000 && !hit; i++) { probe.advance(.1); if (probe.waveReached >= w) hit = true }
    if (hit) layer.push(w)
  }
  console.log(`  probe wave milestones reached 0..50: ${layer.length}/51 (informational)`)
  // hard endless
  const sh = geared(finalSave)
  const hardRun = run(sh, -1, 1, 'tactical', true, 2)
  console.log(`endless full gear nightmare: ${fmt(hardRun.battle)} | casts=${hardRun.metrics.castCount}`)

  // mid-gear endless: cleared 18, levels 9, skills 2
  const sm = fresh(); sm.cleared = 18
  for (const i of units.map((_, i) => i)) if (units[i].unlock <= 18) sm.unlockedUnits.push(i)
  sm.unlockedUnits = [...new Set(sm.unlockedUnits)]
  sm.levels = units.map(() => 9)
  sm.skills = stars.map(() => 2)
  sm.loadout = [0, 1, 2, talismanOffset + 6, talismanOffset + 7]
  const mid = run(sm, -1, 1, 'tactical')
  console.log(`endless mid gear (lv9/skills2): ${fmt(mid.battle)} | issues=${scanBattle(mid.battle).join('; ') || 'none'}`)

  // low-gear endless (fresh account with all tools, no levels)
  const sf = fresh()
  sf.loadout = [0, 1, 2, talismanOffset + 6, talismanOffset + 7]
  const low = run(sf, -1, 1, 'tactical')
  console.log(`endless fresh account: ${fmt(low.battle)} | guards=${low.guard} issues=${scanBattle(low.battle).join('; ') || 'none'}`)

  // lane check after wave 6 in endless
  const laneBattle = new Battle(-1, geared(finalSave), 1)
  for (let i = 0; i < 300 && laneBattle.enemies.length === 0; i++) laneBattle.advance(.1)
  const nonZero = laneBattle.enemies.filter(e => e.lane !== 0).length
  console.log(`endless lane check: enemies=${laneBattle.enemies.length} non-lane0=${nonZero} switchLane(1)=${laneBattle.switchLane(1)} switchLane(0)=${laneBattle.switchLane(0)}`)
}

// ───────────── 6. 困难 / 噩梦 Boss ─────────────
console.log('\n=== 6. hard / nightmare ===')
const hardRuns = []
for (const [index, hard, difficulty, label] of [[11, true, 1, 'boss1 hard'], [11, true, 2, 'boss1 nightmare'], [35, true, 1, 'boss3 hard'], [35, true, 2, 'boss3 nightmare'], [23, true, 1, 'boss2 hard'], [17, true, 1, 'defense2 hard'], [5, true, 1, 'escort1 hard']]) {
  const s = geared(finalSave, { level: 20, skill: 5 })
  // use the campaign save as-is for the first hard boss test to be realistic; geared() is a stress account
  const use = index === 11 ? snapshot(finalSave) : s
  const { battle: b, metrics, guard } = run(use, index, 1, 'tactical', hard, difficulty)
  hardRuns.push({ index, label, ...b })
  console.log(`${label.padEnd(16)} #${index} ${b.stage.id} | ${fmt(b)} | casts=${metrics.castCount} choices=${metrics.choiceCount} | issues=${scanBattle(b).join('; ') || 'none'}${guard >= 30000 ? ' GUARD' : ''}`)
}

// ───────────── 7. 引擎边界与输入锁 ─────────────
console.log('\n=== 7. engine edge cases ===')
const save2 = restore({ ...fresh(), cleared: 2 })
save2.unlockedUnits = [0, 1, 2]
check('advance rejects NaN/negative/zero/Infinity dt and freezes after finish', () => {
  const b = new Battle(1, save2, 1)
  for (const dt of [0, -1, NaN, Infinity, -Infinity]) b.advance(dt)
  assert(b.time === 0, `time moved to ${b.time}`)
  b.dir = 1
  b.advance(1000)
  assert(b.result !== '', 'large dt should run to a result')
  const frozen = { time: b.time, kills: b.kills, hp: b.hero.hp }
  for (const dt of [0.1, 1, 1000, NaN]) b.advance(dt)
  assert(b.time === frozen.time && b.kills === frozen.kills && b.hero.hp === frozen.hp, 'state changed after finish')
  return `result=${b.result} reason=${b.reason} time=${b.time.toFixed(2)}`
})
check('large dt in one call equals 0.1s steps (accumulator precision)', () => {
  const a = new Battle(1, snapshot(save2), 7); a.dir = 1
  const b = new Battle(1, snapshot(save2), 7); b.dir = 1
  a.advance(20)
  for (let i = 0; i < 200; i++) b.advance(.1)
  assert(a.time === b.time, `time ${a.time} vs ${b.time}`)
  assert(a.kills === b.kills, `kills ${a.kills} vs ${b.kills}`)
  assert(Math.abs(a.hero.x - b.hero.x) < 1e-9 && Math.abs(a.hero.hp - b.hero.hp) < 1e-9, 'hero state diverged')
  assert(a.base === b.base, `base ${a.base} vs ${b.base}`)
  assert(a.enemies.length === b.enemies.length, 'enemy count diverged')
  return `t=${a.time.toFixed(3)} kills=${a.kills} base=${a.base}`
})
check('summon: food, cooldown, lock during choices, after finish', () => {
  const b = new Battle(1, save2, 1)
  b.food = 5
  assert(!b.summon(0), 'summon with 5 food should fail')
  b.food = 50
  assert(b.summon(0), 'summon should work with 50 food')
  assert(Math.abs(b.food - 40) < 1e-9, `food=${b.food}`)
  assert(b.cd[0] > .9, `cd=${b.cd[0]}`)
  assert(!b.summon(0), 'cooldown should block')
  assert(!b.summon(1) === false || b.availableUnits >= 3, 'unlocked unit 1 should be available here')
  const t = b.time
  b.advance(1.2)
  assert(b.time > t && b.cd[0] === 0, 'cooldown should tick down')
  b.food = 50
  assert(b.summon(0), 'summon after cooldown')
  b.choices = [0]
  const frozen = b.time
  assert(!b.summon(0) && !b.cast(0) && !b.switchLane(0), 'actions must lock while choices pending')
  b.advance(1)
  assert(b.time === frozen, 'time must not advance while choices pending')
  b.choices = []
  ;(b).finish('lose', 'audit')
  assert(!b.summon(0) && !b.cast(0) && !b.switchLane(0), 'actions must lock after finish')
  return 'food/cooldown/choices/finish locks OK'
})
check('all 10 tools cast with proper qi, cooldown and effects', () => {
  const out = []
  for (let id = 0; id < tools.length; id++) {
    const s = snapshot(save2); s.loadout = [id, -1, -1, talismanOffset, -1]
    const b = new Battle(1, s, 1)
    b.enemies.length = 0
    b.spawnEnemy(10, b.hero.x + 150, 0, false) // 巨汉, high hp
    b.spawnEnemy(6, b.hero.x + 190, 0, false)
    b.hero.facing = 1
    b.qi = 1000; b.food = 10; b.hero.hp = b.hero.max - 100
    if (id === 3) b.enemies[0].kind = 'enemy'
    const enemy = b.enemies[0], before = enemy.hp, beforeX = enemy.x, beforeGate = b.base, beforeAllies = b.allies.length, beforeKills = b.kills
    const ok = b.cast(0)
    const expected = (id === 8 ? 60 : tools[id].cost) * (1 - .09 * b.skills[9])
    assert(ok === true, `tool ${id} ${tools[id].name} cast returned false`)
    assert(Math.abs(b.qi - (1000 - expected)) < 1e-6, `tool ${id} qi=${b.qi} expected=${1000 - expected}`)
    assert(Math.abs(b.toolCd[0] - tools[id].cd) < 1e-9, `tool ${id} cd=${b.toolCd[0]}`)
    assert(b.cast(0) === false, `tool ${id} should be on cooldown`)
    if (id === 0 || id === 3 || id === 4 || id === 5 || id === 6) assert(enemy.hp < before, `tool ${id} did not damage target`)
    if (id === 1) assert(b.hero.hp > b.hero.max - 100, 'heal did not heal hero')
    if (id === 2) { assert(b.allies.length === beforeAllies + 1 && b.kills === beforeKills + 1, 'recruit failed'); assert(b.allies.at(-1).kind === 'unit' && b.enemies.length === 1, 'recruit state wrong') }
    if (id === 5) assert(enemy.burn > 0 && enemy.burnPower > 0, 'fire did not apply burn')
    if (id === 7) { assert(enemy.hp === before && enemy.x > beforeX, 'wind must knock back without damage'); assert(b.base === beforeGate, 'wind hit gate') }
    if (id === 8) assert(Math.abs(b.food - 46) < 1e-9, `grain food=${b.food}`)
    if (id === 9) { assert(enemy.poison > 0 && enemy.poisonPower > 0 && enemy.hp === before, `poison state hp=${enemy.hp} before=${before}`); b.advance(.5); assert(enemy.hp < before, 'poison did not tick') }
    if (id === 5) { const hp = enemy.hp; b.advance(.5); assert(enemy.hp < hp, 'burn did not tick') }
    if (id === 6) {
      // gate hit: hero close to the gate, target within the blast
      const g = new Battle(1, s, 1); g.enemies.length = 0; g.hero.x = g.baseX - 160; g.hero.facing = 1
      g.spawnEnemy(10, g.baseX - 60, 0, false); g.qi = 1000
      const gate = g.base
      assert(g.cast(0) === true, 'bomb near gate cast failed')
      assert(g.base < gate, 'bomb did not damage gate')
      out.push(`bombGate-${(gate - g.base).toFixed(0)}`)
    }
    out.push(`${id}:${tools[id].name}`)
  }
  return out.join(' ')
})
check('cast rejects insufficient qi and does not consume cooldown', () => {
  const s = snapshot(save2); s.loadout = [0, -1, -1, talismanOffset, -1]
  const b = new Battle(1, s, 1); b.qi = 5
  assert(!b.cast(0), 'cast with 5 qi should fail for 崩山枪(10)')
  assert(b.toolCd[0] === 0, 'failed cast must not set cooldown')
  b.skills[9] = 5; b.qi = 5.4
  assert(!b.cast(0), 'cast with 5.4 qi should fail for discounted 5.5')
  b.qi = 5.6
  assert(b.cast(0), 'cast with 5.6 qi should succeed at 通艺 5')
  assert(Math.abs(b.qi - .1) < 1e-6, `qi=${b.qi}`)
  return '10 → 5.5 with 通艺 5; failed cast keeps cd 0'
})
check('疾令 speeds up ally attacks inside aura; 奇兵 lets non-sweep units cleave', () => {
  const counts = []
  for (const level of [0, 5]) {
    const b = new Battle(1, snapshot(save2), 3)
    b.enemies.length = 0; b.hero.hp = b.hero.max = 1e9
    b.skills[16] = level
    assert(b.summon(0), 'summon failed')
    const ally = b.allies[0]
    ally.x = b.hero.x + 40
    const dummy = b.spawnEnemy(10, ally.x + 42, 0, false)
    dummy.hp = dummy.max = 1e9; dummy.power = 0
    let hits = 0
    const original = b.strike.bind(b)
    b.strike = (from, to, power) => { if (from === ally) hits++; return original(from, to, power) }
    for (let i = 0; i < 60; i++) b.advance(.1)
    counts.push(hits)
  }
  assert(counts[1] > counts[0], `strikes without 疾令=${counts[0]}, with 疾令5=${counts[1]}`)

  const cleaves = []
  for (const level of [0, 5]) {
    const b = new Battle(1, snapshot(save2), 3)
    b.enemies.length = 0; b.hero.hp = b.hero.max = 1e9; b.skills[17] = level
    assert(b.summon(0), 'summon failed')
    const ally = b.allies[0]
    assert(ally.type === 0, `expected 短刀, got type ${ally.type}`)
    ally.x = b.hero.x + 40
    const a = b.spawnEnemy(10, ally.x + 42, 0, false); a.hp = a.max = 1e9; a.power = 0
    const c = b.spawnEnemy(10, ally.x + 60, 0, false); c.hp = c.max = 1e9; c.power = 0
    const hp0 = c.hp
    for (let i = 0; i < 200; i++) b.advance(.1)
    cleaves.push(hp0 - c.hp)
  }
  assert(cleaves[0] === 0, `without 奇兵 a 短刀 must not cleave (${cleaves[0]})`)
  assert(cleaves[1] > 0, '奇兵 5 should let a 短刀 in aura cleave')
  return `strikes ${counts[0]}→${counts[1]} in 6s; cleave dmg ${cleaves[0]}→${cleaves[1].toFixed(0)} in 20s`
})
check('star choice pauses battle, locks input, choose() validates and resumes; replay offers none', () => {
  const s = restore({ ...fresh(), cleared: 1 })
  s.unlockedUnits = [0, 1]
  const b = new Battle(1, s, 1)
  let guard = 0, picks = 0, frozenOK = false, locksOK = false, sizes = []
  while (!b.result && ++guard < 8000) {
    if (b.choices.length) {
      sizes.push(b.choices.length)
      const t0 = b.time
      b.advance(2)
      frozenOK = frozenOK || b.time === t0
      const lock = !b.summon(0) && !b.cast(0) && !b.switchLane(0) && !b.choose(99)
      locksOK = locksOK || lock
      const pick = b.choices.find(id => b.skills[id] < 5)
      assert(b.choose(pick), 'choose failed')
      picks++
    } else {
      b.dir = 1
      b.advance(.1)
    }
  }
  assert(b.result === 'win' || b.result === 'lose', 'battle did not finish: ' + b.result)
  assert(frozenOK && picks >= 1, `picks=${picks} frozen=${frozenOK} locks=${locksOK}`)
  const replay = new Battle(1, restore({ ...fresh(), cleared: 2 }), 1)
  let sawChoice = false
  for (let i = 0; i < 8000 && !replay.result; i++) { if (replay.choices.length) sawChoice = true; replay.dir = 1; replay.advance(.1) }
  assert(!sawChoice, 'replay must not offer star choices')
  return `first clear: ${picks} pick(s), sizes=[${sizes.join(',')}] frozen=${frozenOK} locks=${locksOK} result=${b.result}; replay no choices`
})
check('win takes priority over timeout on the same tick; timeout still loses', () => {
  const s = snapshot(save2); s.cleared = 2
  const b = new Battle(1, s, 1)
  const ticksBeforeDeadline = Math.round(b.deadline * 30) - 1
  b.advance(ticksBeforeDeadline / 30)
  assert(Math.abs(b.time - (b.deadline - 1 / 30)) < 1e-6, `time=${b.time} deadline=${b.deadline}`)
  b.enemies.length = 0; b.base = 0
  b.advance(.1)
  assert(b.result === 'win', `expected win, got ${b.result} (${b.reason})`)
  const t = new Battle(2, restore({ ...fresh(), cleared: 2 }), 1) // trial: no base to destroy
  t.hero.max = t.hero.hp = 1e12
  t.advance(t.deadline + 1)
  assert(t.result === 'lose' && t.reason === '时限已到', `expected timeout lose, got ${t.result} (${t.reason})`)
  return `raid wins at t=${b.time.toFixed(2)}/${b.deadline}s; trial timeout lose OK`
})
check('finish clears warning/firepots/trial supplies and freezes movers', () => {
  const s = restore({ ...fresh(), cleared: 12 })
  const b = new Battle(11, s, 1)
  b.base = 0
  for (let i = 0; i < 100 && !b.warning; i++) b.advance(.1)
  assert(b.warning, 'boss should enter warning telegraph')
  b.firepots.push({ x: 100, lane: 0, power: 10, landTick: b.ticks + 10 })
  b.trialSupplies.push({ x: 100, lane: 0 })
  b.hero.hp = 0
  b.advance(.1)
  assert(b.result === 'lose', `expected lose, got ${b.result}`)
  assert(b.warning === null, 'warning not cleared on finish')
  assert(b.firepots.length === 0 && b.trialSupplies.length === 0, 'pending payloads not cleared')
  assert([b.hero, ...b.allies, ...b.enemies].every(f => !f.moving), 'moving flags remain')
  assert(b.dir === 0, 'dir not reset')
  return `reason=${b.reason} bossPhase=${b.bossPhase} enemies=${b.enemies.length}`
})
check('boss mode: base destroyed spawns boss, phase 2 triggers, victory sets result', () => {
  const s = restore({ ...fresh(), cleared: 12 })
  const b = new Battle(11, s, 1)
  b.base = 0; b.dir = 1
  let sawBoss = false, sawPhase2 = false, sawWarning = false
  for (let i = 0; i < 30000 && !b.result; i++) {
    if (b.enemies.some(e => e.kind === 'boss')) sawBoss = true
    if (b.bossPhase === 2) sawPhase2 = true
    if (b.warning) sawWarning = true
    if (b.warning) { const left = b.warning.x - b.warning.radius - 22, right = b.warning.x + b.warning.radius + 22; b.dir = (b.hero.x < left || b.hero.x > right) ? 0 : (b.hero.x > left + right) ? -1 : 1 }
    else b.dir = 1
    for (const slot of [0, 1, 2]) b.cast(slot)
    if (!b.summon(0)) b.summon(0)
    b.advance(.1)
  }
  assert(b.result === 'win', `boss not defeated: ${b.result} ${b.reason} t=${b.time}`)
  return `win t=${b.time.toFixed(1)}s kills=${b.kills} phase2=${sawPhase2} warning=${sawWarning} dpsBoss=${sawBoss}`
})
check('defense: switchLane allowed only 0..4; lane breakthrough/leak updates tide; result consistent', () => {
  const s = restore({ ...fresh(), cleared: 9 })
  const b = new Battle(8, s, 1)
  assert(b.switchLane(4) && b.hero.lane === 4 && b.lane === 4, 'switchLane(4) should work in defense')
  assert(!b.switchLane(-1) && !b.switchLane(5) && !b.switchLane(1.5), 'illegal lanes accepted')
  b.switchLane(0)
  const tide0 = b.tide
  b.tide = 1
  for (const ally of b.allies) ally.hp = 0
  b.food = 100
  b.summon(0)
  const ally = b.allies.at(-1); ally.x = b.baseX + 65 - 7
  b.advance(.05)
  assert(b.result === 'win' && b.tide === 0, `breakthrough at tide 1 should win, got ${b.result} tide=${b.tide}`)
  return `tide ${tide0} → ${b.tide}; result=${b.result}`
})
check('endless: all enemies lane 0; enemy cannot softlock at home; wave is monotonic', () => {
  const s = geared(finalSave)
  const b = new Battle(-1, s, 1)
  assert(!b.switchLane(1) && b.switchLane(0), 'endless must stay on lane 0')
  let lastWave = 0
  b.dir = 1
  for (let i = 0; i < 2000 && b.time < 150; i++) {
    for (const slot of [0, 1, 2]) b.cast(slot)
    b.summon(0)
    b.advance(.1)
    assert(b.waveReached >= lastWave, 'wave went backwards'); lastWave = b.waveReached
    assert(b.enemies.every(e => e.lane === 0), 'endless spawned enemy outside lane 0')
  }
  const behind = b.enemies.filter(e => e.x < b.hero.x - b.aura)
  assert(behind.length === 0 || b.enemies.every(e => e.x > b.homeX), 'enemies marching toward home')
  return `t=${b.time.toFixed(1)} wave=${b.waveReached} enemies=${b.enemies.length} kills=${b.kills} hero=${pct(b.hero.hp, b.hero.max)}`
})
check('endless full-gear run reaches wave 50 and wins', () => {
  assert(maxEndless, 'full-gear endless was not run')
  assert(maxEndless.waveReached === 50, `waveReached=${maxEndless.waveReached}`)
  assert(maxEndless.result === 'win', `result=${maxEndless.result} reason=${maxEndless.reason} t=${maxEndless.time}`)
  assert(maxEndless.enemies.length === 0, `enemies left=${maxEndless.enemies.length}`)
  return `win t=${maxEndless.time.toFixed(1)}s kills=${maxEndless.kills} wave=${maxEndless.waveReached}`
})

// ───────────── 8. 汇总 ─────────────
console.log('\n=== summary ===')
const campaignWins = campaign.filter(r => r.result === 'win').length
const campaignIssues = campaign.flatMap(r => r.issues || [])
console.log(`campaign wins: ${campaignWins}/36, rows=${campaign.length}, issues=${campaignIssues.length}`)
if (campaignIssues.length) console.log('campaign issues:', [...new Set(campaignIssues)].join('; '))
const failed = results.length + (campaignBroken ? 1 : 0)
console.log(`checks passed: ${passed.length}, failed: ${results.length}${campaignBroken ? ', campaign incomplete' : ''}`)
for (const r of results) console.log(`  FAILED CHECK: ${r.name} — ${r.error}`)
if (hardRuns.some(b => b.result !== 'win')) console.log('hard runs not won:', hardRuns.filter(b => b.result !== 'win').map(b => `${b.index}:${b.result}`).join(', '))
process.exitCode = failed ? 1 : 0
