import test from 'node:test'
import assert from 'node:assert/strict'
import { Battle } from '../src/battle.ts'
import { fresh, stages, tools, units, stars, unitUnlockLevels, endlessStage } from '../src/data.ts'
import { recordBattle } from '../src/meta.ts'
import { run, playStep } from './playthrough.mjs'

function saveFor(index, { level = 1, skill = 0, cleared = Math.max(0, index) } = {}) {
  const s = fresh()
  s.cleared = cleared
  s.unlockedUnits = unitUnlockLevels
    .map((need, i) => ({ need, i }))
    .filter(x => x.need <= cleared)
    .map(x => x.i)
  s.levels = units.map(() => level)
  s.skills = stars.map(() => skill)
  return s
}

function outcomeText(r) {
  return `guard=${r.guard} result=${r.battle.result} reason=${r.battle.reason} time=${r.battle.time.toFixed(1)} wave=${r.battle.waveReached}`
}

test('战斗构造拒绝越界关卡，无尽模式使用独立关卡与时限', () => {
  for (const bad of [-2, stages.length, 1.5, NaN]) {
    assert.throws(() => new Battle(bad, fresh(), 1), RangeError, `index=${bad}`)
  }
  const b = new Battle(-1, saveFor(-1, { level: 1, cleared: 36 }), 1)
  assert.equal(b.index, -1)
  assert.equal(b.stage.mode, 'endless')
  assert.equal(b.stage.index, -1)
  assert.equal(b.deadline, endlessStage().seconds)
  assert.ok(b.deadline > 0)
  assert.equal(b.hero.lane, 0)
})

test('source 工具顺序与战斗实际效果对齐（0..9 全部实放，8 号催粮令 60 气换 36 粮）', () => {
  const cases = [
    { id: 0, check: (b, before) => assert.ok(b.enemies.some((e, i) => e.hp < before[i]), '崩山枪应造成伤害') },
    { id: 1, check: (b, _before, hpBefore) => assert.ok(b.hero.hp > hpBefore, '回春针应治疗林冲') },
    { id: 2, check: (b, _before, _hp, alliesBefore, enemiesBefore) => {
      assert.equal(b.allies.length, alliesBefore + 1, '聚义符应招降一名部众')
      assert.equal(b.enemies.length, enemiesBefore - 1, '聚义符应减少一名敌兵')
      assert.equal(b.allies.at(-1).lane, 0)
    } },
    { id: 3, check: (b, before) => {
      assert.ok(b.enemies.some((e, i) => e.slow > 0 && e.hp < before[i]), '透骨镖应减速并伤害')
    } },
    { id: 4, check: (b, before) => assert.ok(b.enemies.some((e, i) => e.hp < before[i] - 1), '五雷旗应造成范围伤害') },
    { id: 5, check: b => assert.ok(b.enemies.some(e => (e.burn || 0) > 0), '火攻令应点燃目标') },
    { id: 6, check: (b, before) => {
      assert.ok(b.enemies.length >= 2, '初始至少两名目标')
      assert.ok(b.enemies.filter((e, i) => e.hp < before[i] - 1).length >= 2, '霹雳雷应命中多个目标')
    } },
    { id: 7, check: (b, before, _hp, _a, _e, xBefore) => {
      assert.ok(b.enemies.some((e, i) => i < xBefore.length && e.x > xBefore[i]), '罡风旗应击退敌兵')
      assert.deepEqual(b.enemies.slice(0, 2).map(e => e.hp), before.slice(0, 2), '罡风旗不应造成伤害')
    } },
    { id: 8, check: (b, _before, _hp, _a, _e, _x, foodBefore) => {
      assert.equal(b.food, foodBefore + 36, '催粮令应补 36 粮')
    } },
    { id: 9, check: b => assert.ok(b.enemies.some(e => (e.poison || 0) > 0), '毒烟囊应附毒') },
  ]

  for (const tc of cases) {
    const b = new Battle(0, saveFor(0, { level: 1, skill: 0 }), 1)
    assert.equal(b.hero.lane, 0)
    assert.ok(b.enemies.some(e => e.lane === 0 && e.x > 560), '近处应有初始敌兵')
    b.hero.x = 560
    b.qi = 1000
    b.food = 10
    b.toolCd[0] = 0
    b.loadout[0] = tc.id
    if (tc.id === 1) b.hero.hp = b.hero.max * 0.4
    const hpBefore = b.hero.hp
    const before = b.enemies.map(e => e.hp)
    const alliesBefore = b.allies.length
    const enemiesBefore = b.enemies.length
    const xBefore = b.enemies.map(e => e.x)
    const foodBefore = b.food
    const cost = tools[tc.id].cost
    if (tc.id === 8) assert.equal(cost, 60, '催粮令成本应为 60')

    assert.equal(b.cast(0), true, `工具 ${tc.id} 应可施放`)
    assert.equal(b.qi, 1000 - cost, `工具 ${tc.id} 应扣 data.ts 成本`)
    assert.equal(b.toolCd[0], tools[tc.id].cd, `工具 ${tc.id} 应进入对应冷却`)
    tc.check(b, before, hpBefore, alliesBefore, enemiesBefore, xBefore, foodBefore, cost)
    // 冷却中不可连放，且不扣气
    const qiAfter = b.qi
    assert.equal(b.cast(0), false, `工具 ${tc.id} 冷却中应拒绝再放`)
    assert.equal(b.qi, qiAfter)
  }
})

test('军械施放校验槽位、气与冷却', () => {
  const b = new Battle(0, fresh(), 1)
  b.qi = 1000
  b.toolCd.fill(0)
  for (const bad of [-1, 3, 99, 1.5]) assert.equal(b.cast(bad), false, `slot=${bad}`)
  b.qi = tools[0].cost - 1
  assert.equal(b.cast(0), false, '气不足应拒绝')
  assert.equal(b.qi, tools[0].cost - 1, '拒绝时不应扣气')
  b.qi = 1000
  assert.equal(b.cast(0), true)
  const after = b.qi
  assert.equal(b.cast(0), false)
  assert.equal(b.qi, after)
})

test('守寨五门换路生效、召兵进入所选门，非法门号被拒绝；其他模式只能守本路', () => {
  const di = stages.findIndex(s => s.mode === 'defense')
  assert.ok(di >= 0)
  for (let lane = 0; lane < 5; lane++) {
    const b = new Battle(di, saveFor(di, { level: 8, skill: 2 }), 1)
    assert.equal(b.hero.lane, 2)
    assert.equal(b.switchLane(lane), true, `应能换到第 ${lane + 1} 门`)
    assert.equal(b.hero.lane, lane)
    assert.equal(b.hero.lane, lane)
    assert.equal(b.summon(0), true, `第 ${lane} 门应能召兵`)
    assert.ok(b.allies.length >= 1)
    assert.equal(b.allies.at(-1).lane, lane, '新兵应落在林冲当前门')
  }
  const b = new Battle(di, saveFor(di, { level: 8, skill: 2 }), 1)
  for (const bad of [-1, 5, 1.5, NaN, 99]) {
    assert.equal(b.switchLane(bad), false, `非法门 ${bad}`)
    assert.equal(b.hero.lane, 2)
  }
  const raid = new Battle(0, saveFor(0, { level: 1, skill: 0, cleared: 1 }), 1)
  assert.equal(raid.switchLane(2), false)
  assert.equal(raid.hero.lane, 0)
})

test('主线与无尽六种模式均有可重复的确定性胜利战例，战斗不写回局外存档', () => {
  const wins = [
    { index: 0, level: 1, skill: 0, mode: 'raid', label: '破阵第1关' },
    { index: 2, level: 3, skill: 0, mode: 'trial', label: '天罡试炼第3关' },
    { index: 5, level: 6, skill: 1, mode: 'escort', label: '护粮第6关' },
    { index: 8, level: 8, skill: 2, mode: 'defense', label: '守寨第9关' },
    { index: 11, level: 10, skill: 2, mode: 'boss', label: '第三章首领第12关' },
    { index: 35, level: 14, skill: 3, mode: 'boss', label: '终章首领第36关' },
  ]
  for (const c of wins) {
    assert.equal(stages[c.index].mode, c.mode, c.label)
    const save = saveFor(c.index, { level: c.level, skill: c.skill })
    const before = structuredClone(save)
    const r = run(save, c.index, 1)
    assert.equal(r.battle.stage.mode, c.mode, c.label)
    assert.equal(r.battle.result, 'win', `${c.label} 应取胜：${outcomeText(r)}`)
    assert.ok(r.guard < 30000, `${c.label} 不应靠步数上限结束`)
    assert.ok(r.battle.time > 0 && r.battle.time <= stages[c.index].seconds + 1e-6, `${c.label} 用时应在时限内`)
    assert.ok(r.battle.kills > 0, `${c.label} 应有击杀`)
    assert.deepEqual(save, before, `${c.label} 战斗不应直接修改传入的局外存档`)
    if (c.mode === 'defense') assert.ok(r.metrics.lanes.size >= 2, '守寨 AI 应实际使用多路换防')
    if (c.mode === 'boss') {
      assert.ok(r.metrics.choiceCount >= 0 && r.metrics.choiceCount <= 2, '首领关首通三选一最多两次')
    }
  }
})

test('无尽模式：波次逐波推进，强化存档可打满 50 波结算', () => {
  // 前几波推进：低强度存档开局自动观察，不要求整局胜利数值。
  const low = new Battle(-1, saveFor(-1, { level: 1, skill: 0, cleared: 0 }), 1)
  const observed = [low.waveReached ?? 0]
  for (let i = 0; i < 320 && !low.result; i++) {
    low.advance(0.1)
    const w = low.waveReached ?? 0
    if (w !== observed.at(-1)) observed.push(w)
  }
  assert.ok(low.time > 0, '无尽应推进时间')
  assert.ok(observed.length >= 3, `无尽前 32 秒应推进多波：${observed.join('→')}`)
  for (let i = 1; i < observed.length; i++) assert.ok(observed[i] > observed[i - 1], '波次不得倒退')
  if (!low.result) assert.ok(low.enemies.length + low.allies.length > 0, '场上应有单位')

  // 打满 50 波：使用满兵种、高等级存档，验证新实现能正常结算。
  const strong = saveFor(-1, { level: 10, skill: 2, cleared: 36 })
  const r = run(strong, -1, 1)
  assert.equal(r.battle.result, 'win', `强化存档无尽应通关：${outcomeText(r)}`)
  assert.ok(r.guard < 30000)
  assert.ok(r.battle.time > 0 && r.battle.time <= endlessStage().seconds + 1e-6)
  assert.ok(r.battle.waveReached >= 50, '通关时波次应达到 50')
  assert.ok(r.battle.kills > 0)
})

test('林冲阵亡与超时分别触发失败原因，均不写回存档', () => {
  const deathSave = saveFor(0, { level: 1, skill: 0, cleared: 1 })
  const beforeDeath = structuredClone(deathSave)
  const dead = new Battle(0, deathSave, 1)
  dead.dir = 1
  let guard = 0
  while (!dead.result && guard++ < 2000) dead.advance(0.1)
  assert.equal(dead.result, 'lose')
  assert.equal(dead.reason, '林冲力竭')
  assert.ok(dead.hero.hp <= 0)
  assert.ok(dead.time > 0 && dead.time < stages[0].seconds, '应在时限前阵亡')
  assert.deepEqual(deathSave, beforeDeath)

  const timeoutSave = saveFor(0, { level: 1, skill: 0, cleared: 1 })
  const beforeTimeout = structuredClone(timeoutSave)
  const late = new Battle(0, timeoutSave, 1)
  late.hero.hp = late.hero.max = 1e9
  guard = 0
  while (!late.result && guard++ < 2000) late.advance(0.1)
  assert.equal(late.result, 'lose')
  assert.equal(late.reason, '时限已到')
  assert.ok(late.time >= late.deadline - 1e-6, '应到达关卡时限')
  assert.deepEqual(timeoutSave, beforeTimeout)
})

test('战败仅累计场次与击杀进度，不扣铜钱/玉璧/将星令/印记/养成或首通记录', () => {
  const save = fresh()
  save.coins = 177
  save.jade = 3
  save.starTokens = 5
  save.chapterSeals = [1, 0, 0]
  save.talismanSeals = 2
  save.cleared = 4
  const before = structuredClone(save)
  const b = new Battle(0, save, 1)
  b.dir = 1
  let guard = 0
  while (!b.result && guard++ < 2000) b.advance(0.1)
  assert.equal(b.result, 'lose')
  assert.ok(b.kills >= 0)
  assert.deepEqual(save, before, '战斗本身不得改动局外资源')

  recordBattle(save, b.stage, 'lose', b.kills)
  assert.equal(save.coins, before.coins)
  assert.equal(save.jade, before.jade)
  assert.equal(save.starTokens, before.starTokens)
  assert.deepEqual(save.chapterSeals, before.chapterSeals)
  assert.equal(save.talismanSeals, before.talismanSeals)
  assert.equal(save.cleared, before.cleared)
  assert.equal(save.wins, before.wins)
  assert.equal(save.xp, before.xp)
  assert.deepEqual(save.levels, before.levels)
  assert.deepEqual(save.skills, before.skills)
  assert.equal(save.battles, before.battles + 1)
  assert.equal(save.totalKills, before.totalKills + b.kills)
})

test('首次通关的三选一：选项合法、待选时冻结时间/操作、选后加技能且只生效一次；重打不再弹出', () => {
  const first = new Battle(2, saveFor(2, { level: 3, skill: 0, cleared: 2 }), 1)
  let guard = 0
  while (!first.choices.length && !first.result && guard++ < 3000) {
    playStep(first)
    first.advance(0.1)
  }
  assert.ok(first.choices.length > 0, '首次通关试炼应出现将星三选一')
  assert.equal(first.choices.length, 3)
  assert.equal(new Set(first.choices).size, 3)
  for (const id of first.choices) assert.ok(Number.isInteger(id) && id >= 0 && id < stars.length)
  assert.ok(first.skills.every(v => v === 0), '选签前不应偷偷加技能')
  const chosen = first.choices[0]
  const frozen = { time: first.time, x: first.hero.x, qi: first.qi, food: first.food, skills: [...first.skills] }
  first.dir = 1
  first.advance(1)
  assert.equal(first.time, frozen.time, '待选时应暂停计时')
  assert.equal(first.hero.x, frozen.x)
  assert.equal(first.summon(0), false, '待选时不能召兵')
  assert.equal(first.cast(0), false, '待选时不能施放军械')
  assert.equal(first.qi, frozen.qi)
  assert.equal(first.food, frozen.food)
  assert.equal(first.switchLane(2), false)
  assert.equal(first.advance(0.5), undefined)
  assert.equal(first.time, frozen.time)
  assert.equal(first.choose((chosen + 1) % stars.length), false, '不在候选内的签不可选')
  assert.deepEqual(first.skills, frozen.skills)
  assert.equal(first.choices.length, 3)
  assert.equal(first.choose(chosen), true)
  assert.deepEqual(first.skills.map((v, i) => i === chosen ? v - 1 : v), frozen.skills, '只应增加所选一项')
  assert.equal(first.skills[chosen], 1)
  assert.equal(first.choices.length, 0)
  const t = first.time
  first.advance(0.1)
  assert.ok(first.time > t, '选完应恢复计时')
  first.advance(0.02)
  assert.equal(first.choose(chosen), false, '已选后不能重复领取')

  // 整局首次通关最多两次，且每次都必须真实加技能。
  const tracked = new Battle(2, saveFor(2, { level: 3, skill: 0, cleared: 2 }), 1)
  let offers = 0
  guard = 0
  while (!tracked.result && guard++ < 30000) {
    if (tracked.choices.length) {
      offers++
      const pick = tracked.choices[0]
      const before = tracked.skills[pick]
      assert.equal(tracked.choose(pick), true)
      assert.equal(tracked.skills[pick], Math.min(5, before + 1))
    }
    playStep(tracked)
    tracked.advance(0.1)
  }
  assert.equal(tracked.result, 'win', outcomeText({ battle: tracked, guard }))
  assert.ok(offers >= 1 && offers <= 2, `单局三选一次数应在 1..2，实际 ${offers}`)
  assert.ok(tracked.skills.some(v => v > 0), '选择应写回本局技能')

  // 已经通关过的关卡重打：无首通三选一，技能不变。
  const replay = new Battle(2, saveFor(2, { level: 3, skill: 0, cleared: 3 }), 1)
  guard = 0
  let replayOffers = 0
  while (!replay.result && guard++ < 30000) {
    if (replay.choices.length) { replayOffers++; replay.choose(replay.choices[0]) }
    playStep(replay)
    replay.advance(0.1)
  }
  assert.equal(replay.result, 'win', outcomeText({ battle: replay, guard }))
  assert.equal(replayOffers, 0, '非首通不应弹出将星三选一')
})

test('结算后时间、位置与操作全部冻结（暂停/结算保护）', () => {
  const r = run(saveFor(0, { level: 1, skill: 0, cleared: 1 }), 0, 1)
  assert.equal(r.battle.result, 'win', outcomeText(r))
  const b = r.battle
  const snap = { time: b.time, x: b.hero.x, hp: b.hero.hp, qi: b.qi, kills: b.kills }
  b.dir = 1
  b.toolCd.fill(0)
  b.choices = [0]
  b.advance(1)
  assert.equal(b.time, snap.time)
  assert.equal(b.hero.x, snap.x)
  assert.equal(b.hero.hp, snap.hp)
  assert.equal(b.kills, snap.kills)
  assert.equal(b.advance(0.5), undefined)
  assert.equal(b.summon(0), false)
  assert.equal(b.cast(0), false)
  assert.equal(b.switchLane(0), false)
  assert.equal(b.choose(0), false)
  assert.equal(b.time, snap.time)
})
