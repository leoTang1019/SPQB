import test from 'node:test'
import assert from 'node:assert/strict'
import {
  chapters, stages, endlessStage, units, unitUnlockLevels, maxUnitLevel,
  tools, talismans, items, talismanOffset, starterTools, stars,
  fresh, todayKey, refreshDaily, price, train, buy, equip, unequip, sell, unlockAll,
} from '../src/data.ts'
import {
  seals, unlockSeal, enemyCodex, bossCodex, dailyTasks, claimDaily, claimAllDaily,
  mails, claimMail, packs, buyPack, achievementDefs, claimAchievement,
  upgradeFragment, drawBoon, pickBoon, recordProgress,
} from '../src/meta.ts'

const clone = value => structuredClone(value)
const seededRng = seed => () => {
  seed = (Math.imul(seed >>> 0, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}

test('36 关数据完整：三章十二回、五种主线模式与每卷擒王', () => {
  assert.equal(chapters.length, 3)
  assert.equal(stages.length, 36)
  assert.equal(new Set(stages.map(stage => stage.id)).size, 36)
  const expectedIds = chapters.flatMap(ch => Array.from({ length: 12 }, (_, i) => `${ch.id}-${i + 1}`))
  assert.deepEqual(stages.map(stage => stage.id), expectedIds)
  stages.forEach((stage, index) => {
    assert.equal(stage.index, index)
    assert.equal(stage.chapter, Math.floor(index / 12) + 1)
    assert.ok(stage.name && stage.goal && stage.tip && stage.foes)
    assert.ok(stage.star > 0 && stage.coin > 0 && stage.seconds > 0)
    assert.ok(stage.baseHealth > 0 && stage.allyLimit > 0 && stage.enemyScale > 0)
    assert.ok(stage.tier >= 1)
    assert.ok(['raid', 'trial', 'escort', 'defense', 'boss'].includes(stage.mode))
  })
  const modes = stages.reduce((counts, stage) => {
    counts[stage.mode] = (counts[stage.mode] || 0) + 1
    return counts
  }, {})
  assert.deepEqual(modes, { raid: 24, trial: 3, escort: 3, defense: 3, boss: 3 })

  const bosses = stages.filter(stage => stage.mode === 'boss')
  assert.deepEqual(bosses.map(stage => stage.id), ['1-12', '2-12', '3-12'])
  assert.deepEqual(bosses.map(stage => stage.bossId), [0, 1, 2])
  assert.deepEqual(bosses.map(stage => stage.chapter), [1, 2, 3])
  assert.equal(stages.at(-1).id, '3-12')
  assert.equal(stages.at(-1).mode, 'boss')

  const endless = endlessStage()
  assert.equal(endless.mode, 'endless')
  assert.equal(endless.index, -1)
  assert.equal(endless.waves, 50)
  assert.ok(endless.seconds > 0 && endless.baseHealth > 0)
})

test('9 兵种：解锁门槛、训练涨价、等级上限与资源不足保护', () => {
  assert.equal(units.length, 9)
  assert.equal(unitUnlockLevels.length, 9)
  assert.deepEqual(unitUnlockLevels, [0, 1, 2, 4, 6, 9, 12, 18, 24])
  assert.deepEqual(units.map(unit => unit.unlock), unitUnlockLevels)
  assert.equal(new Set(units.map(unit => unit.name)).size, 9)
  assert.equal(maxUnitLevel, 20)
  assert.ok(units.at(-1).cost > units[0].cost)

  const freshSave = fresh()
  assert.deepEqual(freshSave.unlockedUnits, [0])
  assert.equal(train(freshSave, 1), false, '未解锁兵种不可训练')
  assert.equal(freshSave.levels[1], 1)

  const save = fresh()
  unlockAll(save)
  save.cleared = 24
  save.coins = 10_000_000
  for (let index = 0; index < units.length; index += 1) {
    save.levels[index] = 1
    let previous = 0
    for (let level = 1; level < maxUnitLevel; level += 1) {
      const cost = price(save, index)
      assert.ok(cost > previous, `${units[index].name} 升级应递增`)
      const before = save.coins
      assert.equal(train(save, index), true)
      assert.equal(save.levels[index], level + 1)
      assert.equal(save.coins, before - cost)
      previous = cost
    }
    const capped = save.coins
    assert.equal(price(save, index) > previous, true)
    assert.equal(train(save, index), false)
    assert.equal(save.coins, capped)
    assert.equal(save.levels[index], maxUnitLevel)
  }

  assert.equal(price(freshSave, -1), 0)
  assert.equal(train(freshSave, -1), false)
  assert.equal(train(freshSave, units.length), false)
  const poor = fresh()
  poor.coins = price(poor, 0) - 1
  assert.equal(train(poor, 0), false)
  assert.equal(poor.coins, price(poor, 0) - 1)
  assert.equal(poor.levels[0], 1)
  const exact = fresh()
  exact.coins = price(exact, 0)
  assert.equal(train(exact, 0), true)
  assert.equal(exact.coins, 0)
})

test('10 军械＋10 护符：购买、装换、卸下、出售与非法输入', () => {
  assert.equal(tools.length, 10)
  assert.equal(talismans.length, 10)
  assert.equal(items.length, 20)
  assert.equal(talismanOffset, tools.length)
  assert.deepEqual(starterTools, [0, 1, 3])
  assert.equal(new Set(items.map(item => item.name)).size, 20)

  const starter = fresh()
  assert.deepEqual([...starter.ownedTools].sort((a, b) => a - b), starterTools)
  assert.deepEqual(starter.loadout, [0, 3, 1, talismanOffset, -1])
  for (const id of starter.owned) assert.equal(buy(starter, id), false, '已拥有物品不可重复购买')
  assert.equal(buy(starter, -1), false)
  assert.equal(buy(starter, items.length), false)
  assert.equal(buy(starter, 1.5), false)

  const rich = fresh()
  rich.coins = items.reduce((sum, item) => sum + item.price, 0) + 5000
  for (let id = 0; id < items.length; id += 1) {
    if (rich.owned.includes(id)) continue
    const before = rich.coins
    assert.equal(buy(rich, id), true, `应可购买 ${items[id].name}`)
    assert.equal(rich.coins, before - items[id].price)
    assert.ok(rich.owned.includes(id))
  }
  assert.equal(rich.ownedTools.length, tools.length)
  assert.equal(new Set(rich.owned).size, rich.owned.length)
  assert.deepEqual([...rich.owned].sort((a, b) => a - b), items.map((_, i) => i))
  const afterBoughtAll = clone(rich)
  assert.equal(buy(rich, 2), false)
  assert.deepEqual(rich, afterBoughtAll)

  const gear = clone(rich)
  gear.loadout = [0, 1, 3, talismanOffset, talismanOffset + 1]
  assert.equal(equip(gear, 0, 3), true)
  assert.deepEqual(gear.loadout, [3, 1, 0, talismanOffset, talismanOffset + 1])
  assert.equal(equip(gear, 3, talismanOffset + 1), true)
  assert.deepEqual(gear.loadout, [3, 1, 0, talismanOffset + 1, talismanOffset])
  assert.equal(equip(gear, 0, 3), true)
  assert.deepEqual(gear.loadout, [3, 1, 0, talismanOffset + 1, talismanOffset])
  assert.equal(new Set(gear.loadout).size, 5)
  const equipped = clone(gear)
  for (const [slot, id] of [[-1, 0], [5, 0], [1.5, 0], [0, talismanOffset], [3, 0], [0, 999]]) {
    assert.equal(equip(gear, slot, id), false)
  }
  assert.deepEqual(gear, equipped)

  gear.loadout = [0, 1, -1, talismanOffset, -1]
  assert.equal(unequip(gear, 0), true)
  assert.deepEqual(gear.loadout.slice(0, 2), [-1, 1])
  assert.equal(unequip(gear, 1), false, '最后一件军械不可卸下')
  assert.equal(unequip(gear, 3), true)
  assert.equal(gear.loadout[3], -1)
  assert.equal(unequip(gear, -1), false)
  assert.equal(unequip(gear, 5), false)

  gear.loadout = [0, 4, -1, talismanOffset, -1]
  const beforeToolSale = gear.coins
  assert.equal(sell(gear, 4), false, '已装备军械不可出售')
  assert.equal(unequip(gear, 1), true)
  assert.equal(sell(gear, 4), true)
  assert.equal(gear.coins, beforeToolSale + Math.floor(items[4].price / 2))
  assert.equal(gear.ownedTools.includes(4), false)
  assert.equal(gear.owned.includes(4), false)
  assert.equal(sell(gear, 4), false)

  const beforeTalismanSale = gear.coins
  assert.equal(sell(gear, talismanOffset), false, '已装备护符不可出售')
  assert.equal(unequip(gear, 3), true)
  assert.equal(sell(gear, talismanOffset), true)
  assert.equal(gear.coins, beforeTalismanSale + Math.floor(items[talismanOffset].price / 2))
  assert.equal(gear.owned.includes(talismanOffset), false)

  for (const id of [0, 1, 2, -1, items.length]) assert.equal(sell(gear, id), false)

  const poor = fresh()
  const wanted = items.findIndex(item => !poor.owned.includes(items.indexOf(item)) && item.price > 0)
  const firstMissing = items.findIndex((_, id) => !poor.owned.includes(id))
  assert.ok(wanted >= 0 && firstMissing >= 0)
  poor.coins = items[firstMissing].price - 1
  assert.equal(buy(poor, firstMissing), false)
  assert.equal(poor.coins, items[firstMissing].price - 1)
  poor.coins = items[firstMissing].price
  assert.equal(buy(poor, firstMissing), true)
  assert.equal(poor.coins, 0)
})

test('23 将星签：抽签扣令、三选一去重、无效选择与满级池不扣令', () => {
  assert.equal(stars.length, 23)
  assert.equal(new Set(stars.map(star => star.name)).size, 23)
  assert.ok(stars.every(star => star.desc && ['成长', '战阵', '军械'].includes(star.cat)))

  const save = fresh()
  assert.equal(save.skills.length, 23)
  assert.equal(drawBoon(save, seededRng(1)), null, '无将星令不可抽签')
  save.starTokens = 3
  const picks = drawBoon(save, seededRng(7))
  assert.ok(Array.isArray(picks) && picks.length > 0 && picks.length <= 3)
  assert.equal(new Set(picks).size, picks.length)
  assert.ok(picks.every(id => Number.isInteger(id) && id >= 0 && id < stars.length))
  assert.equal(save.starTokens, 2)

  const before = clone(save.skills)
  const remainingPicks = [...picks]
  assert.equal(pickBoon(save, picks, -1), false)
  assert.equal(pickBoon(save, picks, stars.length), false)
  assert.deepEqual(picks, remainingPicks)
  assert.deepEqual(save.skills, before)

  const chosen = picks[0]
  assert.equal(pickBoon(save, picks, chosen), true)
  assert.equal(picks.length, 0)
  assert.equal(save.skills[chosen], before[chosen] + 1)
  assert.equal(pickBoon(save, picks, chosen), false)
  assert.equal(save.skills[chosen], before[chosen] + 1)

  const lastSlot = fresh()
  lastSlot.starTokens = 2
  lastSlot.skills = lastSlot.skills.map(() => 5)
  lastSlot.skills[11] = 4
  const only = drawBoon(lastSlot, seededRng(2))
  assert.deepEqual(only, [11])
  assert.equal(lastSlot.starTokens, 1)
  assert.equal(pickBoon(lastSlot, only, 11), true)
  assert.equal(lastSlot.skills[11], 5)
  assert.equal(drawBoon(lastSlot, seededRng(2)), null, '全部满级时失败抽签不返令也不扣令')
  assert.equal(lastSlot.starTokens, 1)
})

test('三枚梁山法印各消耗 1 镇卷印＋4 将星令，重复或资源不足不生效', () => {
  assert.equal(seals.length, 3)
  const save = fresh()
  save.chapterSeals = 3
  save.starTokens = 12
  for (let id = 0; id < seals.length; id += 1) {
    assert.equal(unlockSeal(save, id), true)
    assert.equal(save.seals[id], 1)
    assert.equal(save.chapterSeals, 2 - id)
    assert.equal(save.starTokens, 12 - 4 * (id + 1))
    const snapshot = clone(save)
    assert.equal(unlockSeal(save, id), false)
    assert.deepEqual(save, snapshot)
  }
  assert.equal(unlockSeal(save, -1), false)
  assert.equal(unlockSeal(save, seals.length), false)

  const noSeal = fresh()
  noSeal.starTokens = 20
  const noSealBefore = clone(noSeal)
  assert.equal(unlockSeal(noSeal, 0), false)
  assert.deepEqual(noSeal, noSealBefore)

  const noToken = fresh()
  noToken.chapterSeals = 2
  noToken.starTokens = 3
  const noTokenBefore = clone(noToken)
  assert.equal(unlockSeal(noToken, 0), false)
  assert.deepEqual(noToken, noTokenBefore)
})

test('每日任务：进度门槛、单领与一键领取、法印加成和跨日重置', () => {
  assert.equal(dailyTasks.length, 6)
  assert.ok(dailyTasks.every(task => task.goal > 0 && task.name && task.desc))
  const save = fresh()
  dailyTasks.forEach((task, id) => {
    save.daily.progress[id] = task.goal - 1
    assert.equal(claimDaily(save, id), false)
  })
  todayFirstClaim: {
    const task = dailyTasks[0]
    save.daily.progress[0] = task.goal
    const before = clone(save)
    assert.equal(claimDaily(save, 0), true)
    assert.equal(save.daily.claimed[0], true)
    assert.equal(save.coins - before.coins, task.reward.coins)
    assert.equal(save.jade - before.jade, task.reward.jade)
    assert.equal(save.starTokens - before.starTokens, task.reward.tokens)
    const snapshot = clone(save)
    assert.equal(claimDaily(save, 0), false)
    assert.deepEqual(save, snapshot)
  }
  assert.equal(claimDaily(save, -1), false)
  assert.equal(claimDaily(save, dailyTasks.length), false)

  const all = fresh()
  all.daily.progress = dailyTasks.map(task => task.goal)
  assert.equal(claimAllDaily(all), dailyTasks.length)
  assert.ok(all.daily.claimed.every(Boolean))
  const snapshot = clone(all)
  assert.equal(claimAllDaily(all), 0)
  assert.equal(all.coins, snapshot.coins)
  assert.equal(all.jade, snapshot.jade)
  assert.equal(all.starTokens, snapshot.starTokens)

  const bonus = fresh()
  bonus.seals[2] = 1
  const coinTask = dailyTasks.findIndex(task => task.reward.coins > 0)
  const task = dailyTasks[coinTask]
  bonus.daily.progress[coinTask] = task.goal
  const coinBefore = bonus.coins
  assert.equal(claimDaily(bonus, coinTask), true)
  assert.equal(bonus.coins - coinBefore, Math.round(task.reward.coins * 1.25))

  const dated = fresh()
  dated.daily = { date: '1999-12-31', progress: [1, 2, 3, 4, 5, 6], claimed: [true, true, true, true, true, true] }
  const now = new Date(2026, 4, 6, 12)
  refreshDaily(dated, now)
  assert.equal(dated.daily.date, todayKey(now))
  assert.deepEqual(dated.daily.progress, [0, 0, 0, 0, 0, 0])
  assert.deepEqual(dated.daily.claimed, [false, false, false, false, false, false])
  dated.daily.progress[2] = 3
  refreshDaily(dated, now)
  assert.equal(dated.daily.progress[2], 3, '同日刷新不应清空任务进度')
})

test('英雄帖：里程碑条件、奖励入账、重复领取与未知邮件', () => {
  assert.ok(mails.length >= 4)
  assert.equal(new Set(mails.map(mail => mail.id)).size, mails.length)
  for (const mail of mails) {
    const save = fresh()
    if ((mail.need || 0) > 0) {
      save.cleared = mail.need - 1
      assert.equal(claimMail(save, mail.id), false)
    }
    save.cleared = Math.max(mail.need || 0, 0)
    const before = clone(save)
    assert.equal(claimMail(save, mail.id), true)
    assert.ok(save.mailClaimed.includes(mail.id))
    assert.equal(save.coins - before.coins, mail.coins || 0)
    assert.equal(save.jade - before.jade, mail.jade || 0)
    assert.equal(save.starTokens - before.starTokens, mail.tokens || 0)
    const snapshot = clone(save)
    assert.equal(claimMail(save, mail.id), false)
    assert.deepEqual(save, snapshot)
  }
  assert.equal(claimMail(fresh(), 'not-a-mail'), false)
})

test('市集：免费军饷、将星锦囊限购、军械匣与残页匣、货币不足与日键隔离', () => {
  assert.ok(packs.length >= 4)
  const pack = id => packs.find(item => item.id === id)
  assert.ok(pack('daily-wage') && pack('token-pack') && pack('gear-pack') && pack('fragment-pack'))

  const wage = fresh()
  const wageBefore = wage.coins
  assert.ok(buyPack(wage, 'daily-wage'))
  assert.equal(wage.coins - wageBefore, Number(pack('daily-wage').reward.match(/\d+/)[0]))
  const wageSnapshot = clone(wage)
  assert.equal(buyPack(wage, 'daily-wage'), '')
  assert.deepEqual(wage, wageSnapshot)

  const tokenPack = pack('token-pack')
  const tokenCount = Number(tokenPack.reward.match(/\d+/)[0])
  const tokenSave = fresh()
  tokenSave.coins = tokenPack.price * tokenPack.limit
  for (let n = 0; n < tokenPack.limit; n += 1) {
    const beforeCoins = tokenSave.coins
    const beforeTokens = tokenSave.starTokens
    assert.ok(buyPack(tokenSave, 'token-pack'))
    assert.equal(tokenSave.coins, beforeCoins - tokenPack.price)
    assert.equal(tokenSave.starTokens, beforeTokens + tokenCount)
  }
  const tokenSoldOut = clone(tokenSave)
  assert.equal(buyPack(tokenSave, 'token-pack'), '')
  assert.deepEqual(tokenSave, tokenSoldOut)
  const broke = fresh()
  broke.coins = tokenPack.price - 1
  const brokeSnapshot = clone(broke)
  assert.equal(buyPack(broke, 'token-pack'), '')
  assert.deepEqual(broke, brokeSnapshot)

  const gearPack = pack('gear-pack')
  const gear = fresh()
  gear.jade = gearPack.price
  const ownedBefore = gear.owned.length
  const gotGear = buyPack(gear, 'gear-pack', () => 0)
  assert.ok(gotGear)
  assert.equal(gear.owned.length, ownedBefore + 1)
  assert.equal(gear.jade, 0)
  assert.equal(buyPack(gear, 'gear-pack', () => 0), '', '军械匣每日限购一次')
  const fullGear = fresh()
  fullGear.owned = items.map((_, id) => id)
  fullGear.ownedTools = tools.map((_, id) => id)
  fullGear.jade = gearPack.price
  assert.ok(buyPack(fullGear, 'gear-pack', () => 0).includes('返还'))
  assert.equal(fullGear.jade, gearPack.price, '装备集齐时返还玉璧')

  const fragmentPack = pack('fragment-pack')
  const fragmentCount = Number(fragmentPack.reward.match(/\d+/)[0])
  const fragments = fresh()
  fragments.cleared = 13
  fragments.jade = fragmentPack.price * fragmentPack.limit
  for (let n = 0; n < fragmentPack.limit; n += 1) {
    const beforeFragments = fragments.fragments[1]
    const beforeJade = fragments.jade
    const got = buyPack(fragments, 'fragment-pack')
    assert.ok(got)
    assert.equal(fragments.fragments[1], beforeFragments + fragmentCount)
    assert.equal(fragments.jade, beforeJade - fragmentPack.price)
  }
  const fragmentsSnapshot = clone(fragments)
  assert.equal(buyPack(fragments, 'fragment-pack'), '')
  assert.deepEqual(fragments, fragmentsSnapshot)
  assert.equal(buyPack(fresh(), 'unknown-pack'), '')
  assert.ok(fragments.shopClaimed.every(key => key.startsWith(`daily-${fragments.daily.date}-`)))
  const claimedBefore = fragments.shopClaimed.length
  assert.equal(claimedBefore, fragmentPack.limit, '残页匣应记录当日已购次数')
  assert.equal(buyPack(fragments, 'fragment-pack'), '')
  assert.equal(fragments.shopClaimed.length, claimedBefore, '限购用尽后不应新增购买记录')
})

test('成就：全部定义可领取一次，重复不返利，条件不足不可领', () => {
  assert.ok(achievementDefs.length >= 8)
  assert.equal(new Set(achievementDefs.map(item => item.id)).size, achievementDefs.length)
  const setup = {
    'first-win': save => { save.wins = 1 },
    'clear-12': save => { save.cleared = 12 },
    'clear-24': save => { save.cleared = 24 },
    'clear-36': save => { save.cleared = 36 },
    collector: save => { save.unlockedUnits = units.map((_, id) => id) },
    armory: save => {
      save.ownedTools = tools.map((_, id) => id)
      save.owned = [...save.ownedTools, ...talismans.map((_, id) => id + talismanOffset)]
    },
    'endless-20': save => { save.endlessBestWave = 20 },
    'endless-50': save => { save.endlessBestWave = 50 },
  }
  for (const achievement of achievementDefs) {
    const unmet = fresh()
    const unmetSnapshot = clone(unmet)
    assert.equal(claimAchievement(unmet, achievement.id), '', `${achievement.id} 条件不足不应可领`)
    assert.deepEqual(unmet, unmetSnapshot)

    const save = fresh()
    assert.ok(setup[achievement.id], `测试需覆盖成就 ${achievement.id}`)
    setup[achievement.id](save)
    const before = clone(save)
    const reward = claimAchievement(save, achievement.id)
    assert.ok(reward)
    assert.ok(save.achievements.includes(achievement.id))
    assert.ok(save.starTokens - before.starTokens > 0)
    if (achievement.id === 'clear-36' || achievement.id === 'endless-50') {
      assert.ok(save.jade - before.jade > 0)
    }
    const snapshot = clone(save)
    assert.equal(claimAchievement(save, achievement.id), '')
    assert.deepEqual(save, snapshot)
  }
  assert.equal(claimAchievement(fresh(), 'missing-achievement'), '')
})

test('首领残页与图鉴：残页升级、金币与数量校验、5 级封顶', () => {
  assert.equal(bossCodex.length, 3)
  assert.equal(enemyCodex.length, 15)
  const save = fresh()
  save.coins = 100_000
  save.fragments = [2, 0, 0]
  const beforeCoins = save.coins
  assert.equal(upgradeFragment(save, 0), true)
  assert.equal(save.fragLevels[0], 1)
  assert.equal(save.fragments[0], 0)
  assert.ok(save.coins < beforeCoins)

  save.fragments[0] = 1
  const oneFragment = clone(save)
  assert.equal(upgradeFragment(save, 0), false)
  assert.deepEqual(save, oneFragment)
  save.fragments[0] = 2
  save.coins = 0
  const noCoins = clone(save)
  assert.equal(upgradeFragment(save, 0), false)
  assert.deepEqual(save, noCoins)

  assert.equal(upgradeFragment(save, -1), false)
  assert.equal(upgradeFragment(save, 3), false)
  for (const id of [-1, 3]) assert.equal(upgradeFragment(save, id), false)

  const capped = fresh()
  capped.coins = 1_000_000
  capped.fragments = [50, 50, 50]
  for (let level = 0; level < 5; level += 1) assert.equal(upgradeFragment(capped, 2), true)
  assert.equal(capped.fragLevels[2], 5)
  capped.fragments[2] = 20
  const maxed = clone(capped)
  assert.equal(upgradeFragment(capped, 2), false)
  assert.deepEqual(capped, maxed)
})

test('任务进度只接受有效编号并封顶，未知输入不破坏存档', () => {
  const save = fresh()
  recordProgress(save, 2, 7)
  assert.equal(save.daily.progress[2], 7)
  recordProgress(save, -1, 5)
  recordProgress(save, 6, 5)
  recordProgress(save, 0, 100_000)
  assert.equal(save.daily.progress[0], 99999)
  assert.equal(save.daily.progress.length, 6)
})
