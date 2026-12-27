import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh, freshDaily, freshProfile, restore, restoreProfile, todayKey, saveKey, legacyKeys,
  stages, units, unitUnlockLevels, tools, talismans, items, talismanOffset, stars,
  settle, stageReward, rating,
} from '../src/data.ts'
import { recordBattle } from '../src/meta.ts'

const clone = value => structuredClone(value)

function expectedSkills(changes = {}) {
  return fresh().skills.map((value, index) => changes[index] ?? value)
}

test('fresh 存档与 restore 无损往返，且每次返回独立对象', () => {
  const save = fresh()
  assert.equal(save.version, 3)
  assert.equal(save.routeVersion, 2)
  assert.equal(save.cleared, 0)
  assert.equal(save.coins, 0)
  assert.equal(save.jade, 0)
  assert.deepEqual(save.levels, units.map(() => 1))
  assert.deepEqual(save.unlockedUnits, [0])
  assert.equal(save.skills.length, 23)
  assert.ok(save.skills.every(value => value === 0))
  assert.deepEqual(save.loadout, [0, 3, 1, talismanOffset, -1])
  assert.ok(save.ownedTools.includes(0) && save.ownedTools.includes(1) && save.ownedTools.includes(3))
  assert.equal(save.ownedTools.length, 3)
  assert.ok(save.owned.includes(talismanOffset))
  for (const key of ['best', 'hardBest', 'nightmareBest']) {
    assert.equal(save[key].length, stages.length)
    assert.ok(save[key].every(value => value === 0))
  }
  assert.equal(save.music, true)
  assert.equal(save.sound, true)
  assert.equal(save.mild, false)
  assert.deepEqual(save.seals, [0, 0, 0])
  assert.deepEqual(save.fragments, [0, 0, 0])
  assert.deepEqual(save.fragLevels, [0, 0, 0])
  assert.equal(save.chapterSeals, 0)
  assert.equal(save.starTokens, 0)
  assert.equal(save.endlessBestWave, 0)
  assert.equal(save.endlessBest, 0)
  assert.equal(save.daily.date, todayKey())
  assert.deepEqual(save.daily.progress, [0, 0, 0, 0, 0, 0])
  assert.deepEqual(save.daily.claimed, [false, false, false, false, false, false])
  assert.deepEqual(save.mailClaimed, [])
  assert.deepEqual(save.shopClaimed, [])
  assert.deepEqual(save.achievements, [])
  assert.deepEqual(save.codex, { enemies: [], bosses: [] })

  const canonical = restore(save)
  assert.deepEqual(canonical.ownedTools, [...save.ownedTools].sort((a, b) => a - b))
  assert.deepEqual(restore(JSON.stringify(save)), canonical)
  const copy = restore(save)
  assert.deepEqual(copy, canonical)
  assert.notEqual(copy, save)
  copy.coins = 999
  copy.levels[0] = 9
  copy.skills[0] = 5
  copy.loadout[0] = -1
  copy.codex.enemies.push(0)
  assert.equal(save.coins, 0)
  assert.equal(save.levels[0], 1)
  assert.equal(save.skills[0], 0)
  assert.equal(save.loadout[0], 0)
  assert.deepEqual(save.codex.enemies, [])
})

test('损坏、未知版本或缺字段的存档安全回退，不抛异常', () => {
  const fallback = fresh()
  for (const raw of [
    null, undefined, '', 'not-json', '[]', '{}', [], {}, { version: 1 }, { version: 99 },
  ]) {
    assert.deepEqual(restore(raw), fallback, `应回退：${String(raw)}`)
  }
  const sparse = restore({ version: 3, cleared: -1 })
  assert.equal(sparse.version, 3)
  assert.equal(sparse.cleared, 0)
  assert.equal(sparse.loadout[0], 0, '缺字段的 v3 存档也必须保底装备一件军械')
  assert.ok(sparse.ownedTools.includes(0))
  assert.equal(saveKey, 'spqb-profile-3')
  assert.ok(legacyKeys.includes('spqb-snow-2'))
})

test('restore 对 v3 字段做范围收敛、去重校验与分类槽位修正', () => {
  const save = restore({
    version: 3,
    routeVersion: 1,
    cleared: 36,
    coins: -5,
    jade: 1e9,
    levels: [2, 200, 'x', 0, -3],
    unlockedUnits: [0, 1, 2, 3, 4, 5, 6, 7, 8, 99, 1.5],
    skills: [-1, 9, 2, 'bad', 3],
    seals: [2, -1, '1', 1],
    chapterSeals: 1000,
    starTokens: -5,
    fragments: [100, -2, 3],
    fragLevels: [6, -1, 2.5],
    tutorial: 99,
    xp: -1,
    battles: 1e10,
    wins: '3',
    totalKills: -9,
    bossKills: 10000,
    endlessBestWave: 70,
    endlessBest: -20,
    owned: [0, 1, 3, 99, talismanOffset, talismanOffset + 1, talismanOffset],
    ownedTools: [0, 1, 3, 5, 5, 99, 6],
    loadout: [5, 5, 0, 0, talismanOffset + 1, 13],
    music: false,
    sound: 'yes',
    mild: 1,
    daily: { date: todayKey(), progress: [99999, 100000, -2, 'x'], claimed: [1, 0, 'yes'] },
    mailClaimed: ['a', 'b', 1, 2, 'c'],
    shopClaimed: 'bad',
    achievements: ['x', 3],
    codex: { enemies: [0, 14, 15, -1, 2.5, '3', 7], bosses: [0, 2, 3, -1, 1.2, 1] },
  })
  assert.equal(save.version, 3)
  assert.equal(save.routeVersion, 2)
  assert.equal(save.cleared, 36)
  assert.equal(save.coins, 0)
  assert.equal(save.jade, 100000)
  assert.deepEqual(save.levels, [2, 20, 1, 1, 1, 1, 1, 1, 1])
  assert.deepEqual(save.unlockedUnits, units.map((_, index) => index))
  assert.deepEqual(save.skills, expectedSkills({ 1: 5, 2: 2, 4: 3 }))
  assert.deepEqual(save.seals, [1, 0, 0])
  assert.equal(save.chapterSeals, 99)
  assert.equal(save.starTokens, 0)
  assert.deepEqual(save.fragments, [99, 0, 3])
  assert.deepEqual(save.fragLevels, [5, 0, 2])
  assert.equal(save.tutorial, 8)
  assert.equal(save.xp, 0)
  assert.equal(save.battles, 9_999_999)
  assert.equal(save.wins, 0)
  assert.equal(save.totalKills, 0)
  assert.equal(save.bossKills, 999)
  assert.equal(save.endlessBestWave, 50)
  assert.equal(save.endlessBest, 0)
  assert.deepEqual(save.ownedTools, [0, 1, 3, 5, 6])
  assert.deepEqual(save.owned, [0, 1, 3, 5, 6, talismanOffset, talismanOffset + 1])
  assert.deepEqual(save.loadout, [5, -1, 0, -1, talismanOffset + 1])
  assert.equal(save.music, false)
  assert.equal(save.sound, true)
  assert.equal(save.mild, false)
  assert.deepEqual(save.daily.progress, [99999, 99999, 0, 0, 0, 0])
  assert.deepEqual(save.daily.claimed, [true, false, true, false, false, false])
  assert.deepEqual(save.mailClaimed, ['a', 'b', 'c'])
  assert.deepEqual(save.shopClaimed, [])
  assert.deepEqual(save.achievements, ['x'])
  assert.deepEqual(save.codex, { enemies: [0, 14, 7], bosses: [0, 2, 1] })

  const emptyTools = restore({ version: 3, loadout: [-1, -1, -1, -1, -1] })
  assert.deepEqual(emptyTools.loadout, [0, -1, -1, -1, -1], '三个军械槽全空时至少保底装备免费军械')

  const lowProgress = restore({ version: 3, cleared: 5, unlockedUnits: [0, 1, 2, 3, 4, 5, 6, 7, 8] })
  assert.deepEqual(lowProgress.unlockedUnits, [0, 1, 2, 3])
  const wrongCategory = restore({
    version: 3, unlockedUnits: [0, 1],
    loadout: [talismanOffset, 1, 2, 0, -1],
  })
  assert.deepEqual(wrongCategory.loadout, [-1, 1, -1, -1, -1], '只清掉类别不符/未拥有/重复的槽位')
  const allWrong = restore({
    version: 3,
    loadout: [talismanOffset, talismanOffset + 1, -1, 0, -1],
  })
  assert.deepEqual(allWrong.loadout, [0, -1, -1, -1, -1], '军械槽全空且不合法时保底装备 0 号')
})

test('旧 v2 存档迁移：保留进度、货币、前五兵种与前十二将星，旧装备编号顺延', () => {
  const legacy = {
    version: 2,
    talismanOffset: 4,
    cleared: 26,
    coins: 500,
    jade: 7,
    levels: [5, 5, 5, 5, 5],
    skills: Array.from({ length: 12 }, () => 3),
    loadout: [3, 1, 0, 5, 7],
    owned: [0, 1, 2, 3, 5, 7],
    best: Array.from({ length: 36 }, (_, index) => index < 26 ? 20 + index : 9),
    hardBest: Array.from({ length: 36 }, (_, index) => index === 1 ? 15 : 0),
    nightmareBest: Array.from({ length: 36 }, (_, index) => index === 0 ? 12 : 0),
    music: false,
  }
  const migrated = restore(legacy)
  assert.equal(migrated.version, 3)
  assert.equal(migrated.routeVersion, 2)
  assert.equal(migrated.cleared, 26)
  assert.equal(migrated.coins, 500 + 300 * Math.min(2, Math.floor(26 / 12)))
  assert.equal(migrated.jade, 7 + Math.floor(26 / 6))
  assert.ok(migrated.coins > 500 && migrated.jade > 7, '迁移应保留并补发旧进度奖励')
  assert.deepEqual(migrated.best, stages.map((_, index) => index < 26 ? 20 + index : 0))
  assert.equal(migrated.hardBest[1], 15)
  assert.equal(migrated.nightmareBest[0], 12)
  assert.equal(migrated.music, false)
  assert.equal(migrated.sound, true)
  assert.deepEqual(migrated.levels, [5, 5, 5, 5, 5, 1, 1, 1, 1])
  assert.deepEqual(migrated.unlockedUnits, units.map((_, index) => index))
  assert.equal(migrated.skills.length, 23)
  assert.deepEqual(migrated.skills, stars.map((_, index) => index < 12 ? 3 : 0))
  assert.deepEqual(migrated.ownedTools, [0, 1, 2, 3])
  assert.deepEqual(migrated.owned, [0, 1, 2, 3, talismanOffset + 1, talismanOffset + 3])
  assert.deepEqual(migrated.loadout, [3, 1, 0, talismanOffset + 1, talismanOffset + 3])
  assert.equal(migrated.daily.date, todayKey())
  assert.deepEqual(restore(JSON.stringify(migrated)), migrated)

  const bare = restore({ version: 2, cleared: 0, owned: [0, 1, 3, 4], loadout: [0, 1, 3, 4, -1] })
  assert.deepEqual(bare.ownedTools, [0, 1, 3], '缺省旧表偏移应为 4：0..3 是军械')
  assert.deepEqual(bare.owned, [0, 1, 3, talismanOffset])
  assert.deepEqual(bare.loadout, [0, 1, 3, talismanOffset, -1])

  const capped = restore({ version: 2, cleared: 999, coins: 50, jade: 0, best: [] })
  assert.equal(capped.cleared, 36)
  assert.equal(capped.coins, 50 + 600)
  assert.equal(capped.jade, 6)
})

test('旧 v3 部分字段存档：缺失的新系统字段取默认，越界旧字段被收敛', () => {
  const legacy = {
    version: 3,
    cleared: 8,
    coins: 123,
    jade: 4,
    levels: [4, 3, 2, 'bad'],
    unlockedUnits: [0, 1, 2, 3, 4, 5, 6, 7, 8],
    skills: [1, 2, 3],
    loadout: [0, -1, -1, talismanOffset, -1],
    owned: [0, 1, 3, talismanOffset],
    best: [40, 41, 42, 43, 44, 45, 46, 47],
  }
  const save = restore(legacy)
  assert.equal(save.version, 3)
  assert.equal(save.cleared, 8)
  assert.equal(save.coins, 123)
  assert.equal(save.jade, 4)
  assert.deepEqual(save.levels, [4, 3, 2, 1, 1, 1, 1, 1, 1])
  assert.deepEqual(save.unlockedUnits, [0, 1, 2, 3, 4])
  assert.deepEqual(save.skills, expectedSkills({ 0: 1, 1: 2, 2: 3 }))
  assert.deepEqual(save.loadout, [0, -1, -1, talismanOffset, -1])
  assert.deepEqual(save.seals, [0, 0, 0])
  assert.deepEqual(save.fragments, [0, 0, 0])
  assert.deepEqual(save.fragLevels, [0, 0, 0])
  assert.equal(save.chapterSeals, 0)
  assert.equal(save.starTokens, 0)
  assert.equal(save.endlessBestWave, 0)
  assert.equal(save.endlessBest, 0)
  assert.equal(save.achievements.length, 0)
  assert.equal(save.daily.date, todayKey())
  assert.deepEqual(save.hardBest, stages.map(() => 0))
})

test('三档 Profile：槽位互相隔离、轮转往返、活动档位收敛', () => {
  const profile = freshProfile()
  assert.equal(profile.version, 1)
  assert.equal(profile.active, 0)
  assert.equal(profile.slots.length, 3)
  assert.notEqual(profile.slots[0], profile.slots[1])
  assert.notEqual(profile.slots[1], profile.slots[2])
  assert.deepEqual(profile.slots.map(slot => slot.cleared), [0, 0, 0])

  profile.slots[0].cleared = 3
  profile.slots[0].coins = 111
  profile.slots[1].cleared = 12
  profile.slots[1].coins = 222
  profile.slots[2].cleared = 36
  profile.slots[2].coins = 333
  profile.slots = profile.slots.map(slot => restore(slot))
  profile.active = 2
  const raw = JSON.stringify(profile)
  const decoded = restoreProfile(raw)
  assert.deepEqual(decoded, profile)
  assert.equal(decoded.active, 2)
  assert.deepEqual(decoded.slots.map(slot => slot.coins), [111, 222, 333])
  decoded.slots[1].coins = 999
  assert.equal(decoded.slots[0].coins, 111)
  assert.equal(decoded.slots[2].coins, 333)

  const clamped = restoreProfile({ version: 1, active: 9, slots: [profile.slots[0], null, profile.slots[2]] })
  assert.equal(clamped.active, 2)
  assert.deepEqual(clamped.slots[0], restore(profile.slots[0]))
  assert.deepEqual(clamped.slots[1], fresh())
  assert.deepEqual(clamped.slots[2], restore(profile.slots[2]))
})

test('Profile 损坏回退：单槽损坏不拖累其他槽，整体损坏回退三空档', () => {
  const a = fresh()
  a.cleared = 4
  a.coins = 444
  const c = fresh()
  c.cleared = 15
  c.coins = 555

  const recovered = restoreProfile({
    version: 1, active: 1, slots: [a, '{broken json', c],
  })
  assert.equal(recovered.active, 1)
  assert.deepEqual(recovered.slots[0], restore(a))
  assert.deepEqual(recovered.slots[1], fresh())
  assert.deepEqual(recovered.slots[2], restore(c))

  for (const raw of [null, undefined, '', 'not-json', '[]', {}, { version: 1, slots: 'nope' }]) {
    assert.deepEqual(restoreProfile(raw), freshProfile(), `应整体回退：${String(raw)}`)
  }
  const short = restoreProfile({ version: 1, active: -3, slots: [a] })
  assert.equal(short.active, 0)
  assert.deepEqual(short.slots[0], restore(a))
  assert.deepEqual(short.slots[1], fresh())
  assert.deepEqual(short.slots[2], fresh())
})

test('旧单档存档迁入 Profile 第 1 档，其余两档保持空白', () => {
  const legacyV2 = restoreProfile({ version: 2, cleared: 12, coins: 50, jade: 1, best: Array(36).fill(0) })
  assert.equal(legacyV2.active, 0)
  assert.equal(legacyV2.slots[0].version, 3)
  assert.equal(legacyV2.slots[0].cleared, 12)
  assert.equal(legacyV2.slots[0].coins, 50 + 300)
  assert.equal(legacyV2.slots[0].jade, 1 + 2)
  assert.deepEqual(legacyV2.slots[1], fresh())
  assert.deepEqual(legacyV2.slots[2], fresh())

  const single = fresh()
  single.cleared = 9
  single.coins = 333
  single.levels[0] = 4
  single.loadout[0] = 3
  single.loadout[1] = 0
  const migrated = restoreProfile(JSON.stringify(single))
  assert.equal(migrated.active, 0)
  assert.deepEqual(migrated.slots[0], restore(single))
  assert.deepEqual(migrated.slots[1], fresh())
  assert.deepEqual(migrated.slots[2], fresh())
  assert.notEqual(migrated.slots[1], migrated.slots[2])
})

test('settle 拒绝越界、跳关、非法用时，且失败不修改存档', () => {
  const save = fresh()
  const snapshot = clone(save)
  for (const [index, seconds] of [
    [-2, 10], [36, 10], [1, 10], [0, 0], [0, -2], [0, NaN], [0, Infinity], [0, '12'],
  ]) {
    assert.equal(settle(save, index, seconds, []), false, `应拒绝 ${index}/${String(seconds)}`)
    assert.deepEqual(save, snapshot)
  }
  const afterOne = fresh()
  assert.equal(settle(afterOne, 0, stages[0].star, []), true)
  const clearedOnce = clone(afterOne)
  assert.equal(settle(afterOne, 2, stages[2].star, []), false, '不可越过下一关')
  assert.deepEqual(afterOne, clearedOnce)
  assert.equal(settle(afterOne, 36, 20, []), false)
  assert.deepEqual(afterOne, clearedOnce)
})

test('首通奖励只发一次：首通推进章回与解锁，复刷只结算常规奖励并刷新最佳', () => {
  const save = fresh()
  const index = 0
  const stage = stages[index]
  const expectedFirst = stageReward(clone(save), index, { first: true })
  assert.ok(expectedFirst.coins > 0 && expectedFirst.jade > 0 && expectedFirst.tokens > 0)
  assert.equal(expectedFirst.seal, 0)

  const firstSkills = expectedSkills({ 0: 2, 4: 9, 5: -1, 22: 1 })
  const time = stage.star
  assert.equal(settle(save, index, time, firstSkills), true)
  assert.equal(save.cleared, 1)
  assert.equal(save.best[index], time)
  assert.equal(save.hardBest[index], 0)
  assert.equal(save.nightmareBest[index], 0)
  assert.equal(save.coins, expectedFirst.coins)
  assert.equal(save.jade, expectedFirst.jade)
  assert.equal(save.starTokens, expectedFirst.tokens)
  assert.equal(save.chapterSeals, 0)
  assert.deepEqual(save.skills, expectedSkills({ 0: 2, 4: 5, 22: 1 }))
  assert.deepEqual(save.unlockedUnits, [0, 1])
  assert.equal(save.bossKills, 0)
  assert.deepEqual(save.codex, { enemies: [], bosses: [] })

  const beforeReplay = clone(save)
  const replayExpected = stageReward(clone(beforeReplay), index, { first: false })
  const faster = Math.max(1, time - 8)
  assert.equal(settle(save, index, faster, []), true)
  assert.equal(save.cleared, 1)
  assert.equal(save.coins - beforeReplay.coins, replayExpected.coins)
  assert.equal(save.jade, beforeReplay.jade)
  assert.equal(save.starTokens, beforeReplay.starTokens)
  assert.equal(save.chapterSeals, beforeReplay.chapterSeals)
  assert.equal(save.best[index], faster)
  assert.deepEqual(save.skills, beforeReplay.skills)
  assert.deepEqual(save.unlockedUnits, beforeReplay.unlockedUnits)

  const slower = faster + 12
  assert.equal(settle(save, index, slower, []), true)
  assert.equal(save.best[index], faster, '较慢复刷不应覆盖最佳用时')
})

test('三位首领首通各给 1 镇卷印与对应残页/图鉴，复刷不重复给首通奖励', () => {
  assert.deepEqual(stages.filter(stage => stage.mode === 'boss').map(stage => stage.bossId), [0, 1, 2])
  for (const bossId of [0, 1, 2]) {
    const index = stages.findIndex(stage => stage.mode === 'boss' && stage.bossId === bossId)
    const stage = stages[index]
    const save = fresh()
    save.cleared = index
    save.coins = 1000
    save.jade = 1
    save.starTokens = 2
    const before = clone(save)
    const expected = stageReward(clone(save), index, { first: true })
    assert.equal(expected.seal, 1)
    assert.ok(expected.tokens >= 2 && expected.jade > 0)
    const time = Math.max(1, stage.star - 6)
    assert.equal(settle(save, index, time, []), true)
    assert.equal(save.cleared, index + 1)
    assert.equal(save.chapterSeals, before.chapterSeals + 1)
    assert.equal(save.fragments[bossId], before.fragments[bossId] + 1)
    assert.deepEqual(save.fragments.filter((_, id) => id !== bossId), [0, 0].slice(0, 2))
    assert.equal(save.bossKills, before.bossKills + 1)
    assert.deepEqual(save.codex.bosses, [bossId])
    assert.equal(save.coins - before.coins, expected.coins)
    assert.equal(save.jade - before.jade, expected.jade)
    assert.equal(save.starTokens - before.starTokens, expected.tokens)
    assert.equal(save.best[index], time)

    const beforeReplay = clone(save)
    const replayExpected = stageReward(clone(beforeReplay), index, { first: false })
    assert.equal(settle(save, index, Math.max(1, time - 2), []), true)
    assert.equal(save.cleared, beforeReplay.cleared)
    assert.equal(save.chapterSeals, beforeReplay.chapterSeals)
    assert.deepEqual(save.fragments, beforeReplay.fragments)
    assert.equal(save.bossKills, beforeReplay.bossKills)
    assert.deepEqual(save.codex.bosses, beforeReplay.codex.bosses)
    assert.equal(save.coins - beforeReplay.coins, replayExpected.coins)
    assert.equal(save.jade, beforeReplay.jade)
    assert.equal(save.starTokens, beforeReplay.starTokens)
    assert.equal(save.best[index], Math.max(1, time - 2))
  }
})

test('难度最佳分开记录：困难/噩梦不算首通；普通、困难、噩梦分别维护最短用时', () => {
  const index = 0
  const save = fresh()
  const hardFirst = stageReward(clone(save), index, { hard: true, difficulty: 0, first: false })
  assert.equal(settle(save, index, 50, [], true, 0), true)
  assert.equal(save.cleared, 0, '未通关普通不得用困难结算推进首通')
  assert.equal(save.best[index], 0)
  assert.equal(save.hardBest[index], 50)
  assert.equal(save.nightmareBest[index], 0)
  assert.equal(save.coins, hardFirst.coins)
  assert.equal(save.jade, 0)
  assert.equal(save.starTokens, 0)

  const beforeHardOne = clone(save)
  const expectedHardOne = stageReward(clone(beforeHardOne), index, { hard: false, difficulty: 1, first: false })
  assert.equal(settle(save, index, 45, [], false, 1), true)
  assert.equal(save.hardBest[index], 45)
  assert.equal(save.best[index], 0)
  assert.equal(save.cleared, 0)
  assert.equal(save.coins - beforeHardOne.coins, expectedHardOne.coins)

  assert.equal(settle(save, index, 70, [], false, 2), true)
  assert.equal(save.nightmareBest[index], 70)
  assert.equal(save.hardBest[index], 45)
  assert.equal(save.cleared, 0)

  const beforeNormal = clone(save)
  const expectedNormal = stageReward(clone(beforeNormal), index, { first: true, hard: false, difficulty: 0 })
  assert.equal(settle(save, index, 60, [], false, 0), true)
  assert.equal(save.cleared, 1)
  assert.equal(save.best[index], 60)
  assert.equal(save.hardBest[index], 45)
  assert.equal(save.nightmareBest[index], 70)
  assert.equal(save.jade - beforeNormal.jade, expectedNormal.jade)
  assert.equal(save.starTokens - beforeNormal.starTokens, expectedNormal.tokens)

  assert.equal(settle(save, index, 55, [], false, 2), true)
  assert.equal(save.nightmareBest[index], 55)
  assert.equal(save.hardBest[index], 45)
  assert.equal(save.best[index], 60)
  assert.equal(settle(save, index, 40, [], true, 0), true)
  assert.equal(save.hardBest[index], 40)
  assert.equal(save.nightmareBest[index], 55)
  assert.equal(settle(save, index, 30, [], false, 0), true)
  assert.equal(save.best[index], 30)
  assert.equal(save.hardBest[index], 40)
  assert.equal(save.nightmareBest[index], 55)
})

test('无尽记录：只更新最短用时并给少量铜钱，不推进主线或首通计数', () => {
  const save = fresh()
  const before = clone(save)
  const skills = expectedSkills({ 0: 1, 1: 2 })
  assert.equal(settle(save, -1, 123.5, skills), true)
  assert.equal(save.endlessBest, 123.5)
  assert.equal(save.cleared, 0)
  assert.equal(save.bossKills, 0)
  assert.equal(save.chapterSeals, 0)
  assert.deepEqual(save.best, before.best)
  assert.ok(save.coins > before.coins)

  const afterFirst = clone(save)
  assert.equal(settle(save, -1, 200, []), true)
  assert.equal(save.endlessBest, 123.5)
  assert.equal(save.coins > afterFirst.coins, true)
  const afterSlow = clone(save)
  assert.equal(settle(save, -1, 80.25, []), true)
  assert.equal(save.endlessBest, 80.25)
  assert.equal(save.cleared, 0)
  assert.ok(save.coins > afterSlow.coins)

  const snapshot = clone(save)
  for (const seconds of [0, -1, NaN, Infinity]) {
    assert.equal(settle(save, -1, seconds, []), false)
    assert.deepEqual(save, snapshot)
  }
})

test('stageReward：镇卷印/聚财令提高铜钱，首通玉璧/将星令与掉落只按时机触发', () => {
  const save = fresh()
  const index = 0
  const stage = stages[index]
  const raw = stage.coin
  assert.equal(stageReward(save, index, { first: false, loot: false }).coins, raw)

  const withSeal = clone(save)
  withSeal.seals[1] = 1
  assert.equal(stageReward(withSeal, index, { first: false, loot: false }).coins, Math.round(raw * 1.2))
  assert.ok(stageReward(withSeal, index, { first: false }).coins > raw)

  const withTalisman = clone(save)
  withTalisman.owned.push(talismanOffset + 1)
  withTalisman.loadout[3] = talismanOffset + 1
  assert.equal(stageReward(withTalisman, index, { first: false, loot: false }).coins, Math.round(raw * 1.12))
  assert.ok(stageReward(withTalisman, index, { first: false }).coins > raw)

  const lootSave = clone(save)
  lootSave.cleared = 3
  lootSave.skills[2] = 1
  const missing = tools.map((_, id) => id).filter(id => !lootSave.ownedTools.includes(id))
  const dropped = stageReward(lootSave, 3, { first: true, loot: true })
  assert.equal(dropped.loot.length, 1)
  assert.ok(missing.includes(dropped.loot[0]))
  assert.equal(stageReward(lootSave, 3, { first: true, loot: false }).loot.length, 0)
  assert.equal(stageReward(lootSave, 4, { first: true, loot: true }).loot.length, 0, '不满足掉落时机的关卡不掉落')

  const settleLoot = clone(lootSave)
  settleLoot.loadout = [0, -1, -1, talismanOffset, -1]
  const lootInfo = stageReward(clone(settleLoot), 3, { first: true, loot: true })
  assert.equal(lootInfo.loot.length, 1)
  assert.equal(settle(settleLoot, 3, stages[3].star, []), true)
  assert.ok(settleLoot.ownedTools.includes(lootInfo.loot[0]))
  assert.ok(settleLoot.owned.includes(lootInfo.loot[0]))
  assert.equal(settleLoot.loadout[1], lootInfo.loot[0], '掉落的军械应补进空军械槽')
  assert.equal(settleLoot.cleared, 4)
})

test('rating：首通门槛以内三星，超过门槛逐档降星，难度会提高门槛', () => {
  for (const index of [0, 2, 5, 8, 11, 35]) {
    const star = stages[index].star
    assert.equal(rating(index, 0), 0)
    assert.equal(rating(index, star), 3)
    assert.equal(rating(index, star + 1), 2)
    assert.equal(rating(index, star + 45), 2)
    assert.equal(rating(index, star + 46), 1)
    const mid = Math.ceil(star * 0.8)
    assert.ok(rating(index, mid, false, 2) <= rating(index, mid, false, 0))
  }
  assert.equal(rating(999, 10), 0)
})

test('recordBattle：胜负有别、日切重置任务、经验与聚财/识人加成方向正确', () => {
  const lose = fresh()
  const beforeLose = clone(lose)
  recordBattle(lose, { mode: 'raid' }, 'lose', 12)
  assert.equal(lose.battles, beforeLose.battles + 1)
  assert.equal(lose.wins, beforeLose.wins)
  assert.equal(lose.totalKills, beforeLose.totalKills + 12)
  assert.equal(lose.xp, beforeLose.xp)
  assert.equal(lose.coins, beforeLose.coins)
  assert.deepEqual(lose.daily.progress, [0, 12, 1, 0, 0, 0])
  recordBattle(lose, { mode: 'raid' }, 'lose', -5)
  assert.equal(lose.totalKills, beforeLose.totalKills + 12)
  assert.equal(lose.daily.progress[1], 12)

  const base = fresh()
  recordBattle(base, { mode: 'boss' }, 'win', 24)
  assert.equal(base.battles, 1)
  assert.equal(base.wins, 1)
  assert.equal(base.totalKills, 24)
  assert.equal(base.bossKills, 0, '击败数由 settle 首通记入，不由 recordBattle 重复记入')
  assert.ok(base.xp > 0)
  assert.deepEqual(base.daily.progress, [1, 24, 1, 1, 0, 0])
  const baseXp = base.xp

  const trained = clone(base)
  trained.daily = freshDaily()
  trained.xp = 0
  trained.coins = 0
  trained.skills[0] = 2
  trained.skills[1] = 2
  recordBattle(trained, { mode: 'raid' }, 'win', 24)
  assert.ok(trained.xp > baseXp, '识人应提高胜利经验')
  assert.ok(trained.coins > 0, '经营应把击杀转成铜钱')
  assert.equal(trained.daily.progress[3], 0, '非擒王胜利不计入每日擒王任务')

  const noTalisman = fresh()
  noTalisman.loadout[3] = -1
  recordBattle(noTalisman, { mode: 'raid' }, 'win', 24)
  assert.ok(base.xp > noTalisman.xp, '聚贤令应提高经验')

  const rolled = fresh()
  rolled.daily = { date: '2000-01-01', progress: [9, 9, 9, 9, 9, 9], claimed: [true, true, true, true, true, true] }
  recordBattle(rolled, { mode: 'raid' }, 'win', 7)
  assert.equal(rolled.daily.date, todayKey())
  assert.deepEqual(rolled.daily.progress, [1, 7, 1, 0, 0, 0])
  assert.deepEqual(rolled.daily.claimed, [false, false, false, false, false, false])
  assert.deepEqual(rolled.daily, { ...freshDaily(), progress: [1, 7, 1, 0, 0, 0] })
})
