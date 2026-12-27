import { type Save, type Mode, chapters, stages, tools, talismans, talismanOffset, stars, maxUnitLevel, unitUnlockLevels, freshDaily, refreshDaily } from './data.ts'

export const seals = [
  { name: '替天行道', desc: '林冲生命、气力与令旗范围小幅提升', cost: '1镇卷印 + 4将星令' },
  { name: '劫富济贫', desc: '关卡与无尽铜钱收益 +20%', cost: '1镇卷印 + 4将星令' },
  { name: '替天巡检', desc: '每日任务奖励 +25%，宝箱掉落更勤', cost: '1镇卷印 + 4将星令' },
]
export function unlockSeal(s: Save, id: number) {
  if (!seals[id] || s.seals[id] || s.chapterSeals < 1 || s.starTokens < 4) return false
  s.chapterSeals--; s.starTokens -= 4; s.seals[id] = 1; return true
}

export const enemyCodex = [
  ['官军步卒', '便宜近战，靠数量拖住阵线'], ['官军短弓手', '远程基础兵，优先让探马贴脸'], ['妖道', '妖术控阵，需尽快打断'], ['红巾悍卒', '中程高攻的起义流寇'], ['弩手', '长程穿刺，别让盾兵单独顶'],
  ['重甲力士', '高血高攻前排，力士与铁骑对抗'], ['影哨', '飘忽无形，适合范围军械清理'], ['滚木拒马', '纯阻挡，绕不开就用穿透'], ['掘子军', '高爆发近战，别让其贴住林冲'], ['火罐卒', '范围爆破，预警圈内立刻散开'],
  ['巨汉', '重击型巨汉，血厚攻高'], ['重斧手', '高攻前排，盾兵可挡第一轮'], ['火雷卒', '快速冲阵自爆，不能放近'], ['铁甲门板兵', '不吃击退的盾墙'], ['长枪教头', '高速穿刺近战，压制后排'],
]
export const bossCodex = [
  { name: '陆虞候', title: '沧州牢营管营', desc: '阶段一躲在亲兵阵后放冷箭；半血召两队官军并进入短时爆发。', tip: '范围军械清亲兵，贴脸打断箭雨。' },
  { name: '青面兽 · 杨志', title: '押运生辰纲的殿司制使', desc: '无召唤，位移快、直线刀法多；半血后连续突进。', tip: '藤甲盾兵拖住第一段，铁骑与火油反打。' },
  { name: '济州团练使 · 黄安', title: '围剿梁山的济州主将', desc: '城寨弩炮与盾阵先耗粮草，半血后登阵横扫清兵。', tip: '分阶段投入粮草，林冲避开横扫后再压上。' },
]

export const dailyTasks = [
  { name: '旗开得胜', desc: '取得 1 场胜利', goal: 1, reward: { coins: 60, jade: 0, tokens: 0 } },
  { name: '斩将夺旗', desc: '累计击败 60 名敌兵', goal: 60, reward: { coins: 80, jade: 0, tokens: 0 } },
  { name: '久经战阵', desc: '完成 3 场战斗', goal: 3, reward: { coins: 0, jade: 2, tokens: 0 } },
  { name: '擒贼擒王', desc: '通关 1 次擒王关', goal: 1, reward: { coins: 100, jade: 0, tokens: 1 } },
  { name: '天罡点将', desc: '消耗将星令抽取将星签 1 次', goal: 1, reward: { coins: 80, jade: 0, tokens: 0 } },
  { name: '整军经武', desc: '强化兵种、军械或护符 1 次', goal: 1, reward: { coins: 60, jade: 1, tokens: 0 } },
]
export function claimDaily(s: Save, id: number) {
  refreshDaily(s)
  const task = dailyTasks[id]; if (!task || s.daily.claimed[id] || s.daily.progress[id] < task.goal) return false
  s.daily.claimed[id] = true
  const bonus = s.seals[2] ? 1.25 : 1
  s.coins += Math.round(task.reward.coins * bonus); s.jade += Math.round(task.reward.jade * bonus); s.starTokens += Math.round(task.reward.tokens * bonus)
  return true
}
export function claimAllDaily(s: Save) {
  refreshDaily(s)
  let n = 0; for (let i = 0; i < dailyTasks.length; i++) if (claimDaily(s, i)) n++
  return n
}

export type Mail = { id: string; from: string; title: string; body: string; coins?: number; jade?: number; tokens?: number; need?: number }
export const mails: Mail[] = [
  { id: 'welcome', from: '梁山泊聚义厅', title: '新头领入伙', body: '林教头风雪山神庙，雪夜上梁山。随信附上聚义钱粮，愿头领早破官军营寨。', coins: 120, jade: 3, tokens: 2 },
  { id: 'vol-1', from: '晁盖', title: '沧州捷报', body: '陆虞候伏诛，草料场之仇得报。山寨备下薄酒，犒赏头领。', coins: 150, jade: 2, tokens: 1, need: 12 },
  { id: 'vol-2', from: '吴用', title: '黄泥冈献计', body: '生辰纲已入山寨，杨志制使亦是一条好汉。军师特赠锦囊三枚。', coins: 220, jade: 3, tokens: 2, need: 24 },
  { id: 'vol-3', from: '宋江', title: '水泊聚义', body: '黄安被擒，济州兵马不敢正眼觑我水泊。大头领亲赠聚义钱粮，共襄大义。', coins: 300, jade: 5, tokens: 3, need: 36 },
]
export function claimMail(s: Save, id: string) {
  const mail = mails.find(m => m.id === id); if (!mail || s.mailClaimed.includes(id) || (mail.need && s.cleared < mail.need)) return false
  s.mailClaimed.push(id); s.coins += mail.coins || 0; s.jade += mail.jade || 0; s.starTokens += mail.tokens || 0
  return true
}

export type Pack = { id: string; name: string; desc: string; price: number; currency: 'coin' | 'jade' | 'free'; limit: number; reward: string }
export const packs: Pack[] = [
  { id: 'daily-wage', name: '每日军饷', desc: '免费领取 60 铜钱，每天一次', price: 0, currency: 'free', limit: 1, reward: '60 铜钱' },
  { id: 'token-pack', name: '将星锦囊', desc: '120 铜钱换 2 枚将星令，每日限三次', price: 120, currency: 'coin', limit: 3, reward: '2 将星令' },
  { id: 'gear-pack', name: '军械匣', desc: '80 玉璧换一件未拥有的军械或护符，每日一次', price: 80, currency: 'jade', limit: 1, reward: '未拥有装备 ×1' },
  { id: 'fragment-pack', name: '好汉残页', desc: '60 玉璧换当前首领残页 2 枚，每日两次', price: 60, currency: 'jade', limit: 2, reward: '首领残页 ×2' },
]
export function buyPack(s: Save, id: string, rng = Math.random) {
  const pack = packs.find(p => p.id === id); if (!pack) return ''
  refreshDaily(s)
  const key = `daily-${s.daily.date}-${id}`
  const used = s.shopClaimed.filter(x => x.startsWith(key)).length
  if (used >= pack.limit) return ''
  if (pack.currency === 'coin' && s.coins < pack.price) return ''
  if (pack.currency === 'jade' && s.jade < pack.price) return ''
  let got = ''
  if (pack.currency === 'coin') s.coins -= pack.price
  if (pack.currency === 'jade') s.jade -= pack.price
  if (id === 'daily-wage') { s.coins += Math.round(60 * (s.seals[2] ? 1.25 : 1)); got = '军饷 60 铜钱' }
  else if (id === 'token-pack') { s.starTokens += 2; got = '将星令 ×2' }
  else if (id === 'gear-pack') {
    const missing = tools.map((_, i) => i).filter(i => !s.ownedTools.includes(i))
      .concat(talismans.map((_, i) => i + talismanOffset).filter(i => !s.owned.includes(i)))
    if (!missing.length) { s.jade += 80; got = '装备已集齐，返还 80 玉璧' }
    else { const pick = missing[Math.floor(rng() * missing.length) % missing.length]; s.owned.push(pick); if (pick < talismanOffset) s.ownedTools.push(pick); got = `获得 ${tools[pick]?.name || talismans[pick - talismanOffset]?.name || '装备'}` }
  } else if (id === 'fragment-pack') {
    const unlocked = Math.max(0, Math.min(2, Math.floor(s.cleared / 12)))
    s.fragments[unlocked] = Math.min(99, (s.fragments[unlocked] || 0) + 2); got = `${bossCodex[unlocked].name}残页 ×2`
  }
  s.shopClaimed.push(key); return got
}

export const achievementDefs = [
  { id: 'first-win', name: '初上梁山', desc: '赢得第一场战斗', reward: '2 将星令', test: (s: Save) => s.wins >= 1 },
  { id: 'clear-12', name: '雪夜复仇', desc: '通关第一卷', reward: '4 将星令', test: (s: Save) => s.cleared >= 12 },
  { id: 'clear-24', name: '智取生辰纲', desc: '通关第二卷', reward: '6 将星令', test: (s: Save) => s.cleared >= 24 },
  { id: 'clear-36', name: '水泊聚义', desc: '通关全部三卷', reward: '8 将星令 + 3 玉璧', test: (s: Save) => s.cleared >= 36 },
  { id: 'collector', name: '兵多将广', desc: '解锁全部九种部众', reward: '3 将星令', test: (s: Save) => s.unlockedUnits.length >= 9 },
  { id: 'armory', name: '军械齐备', desc: '集齐十种军械与十枚护符', reward: '2 将星令', test: (s: Save) => s.ownedTools.length >= 10 && s.owned.filter(i => i >= talismanOffset).length >= 10 },
  { id: 'endless-20', name: '固若金汤', desc: '无尽守寨坚持到第 20 波', reward: '3 将星令', test: (s: Save) => s.endlessBestWave >= 20 },
  { id: 'endless-50', name: '五十波不动如山', desc: '完成全部五十波无尽守寨', reward: '5 将星令 + 3 玉璧', test: (s: Save) => s.endlessBestWave >= 50 },
]
export function claimAchievement(s: Save, id: string): string {
  const a = achievementDefs.find(x => x.id === id); if (!a || s.achievements.includes(id) || !a.test(s)) return ''
  s.achievements.push(id)
  if (id === 'clear-36' || id === 'endless-50') { s.starTokens += id === 'clear-36' ? 8 : 5; s.jade += 3 }
  else s.starTokens += { 'clear-12': 4, 'clear-24': 6, collector: 3, armory: 2, 'endless-20': 3, 'first-win': 2 }[id] || 0
  return a.reward
}

export function upgradeFragment(s: Save, bossId: number) {
  if (bossId < 0 || bossId > 2 || s.fragments[bossId] < 2 || s.fragLevels[bossId] >= 5) return false
  const cost = 180 * (s.fragLevels[bossId] + 1)
  if (s.coins < cost) return false
  s.coins -= cost; s.fragments[bossId] -= 2; s.fragLevels[bossId]++; return true
}

export function drawBoon(s: Save, rng = Math.random): number[] | null {
  if (s.starTokens < 1) return null
  const pool = stars.map((_, i) => i).filter(i => s.skills[i] < 5)
  if (!pool.length) return null
  s.starTokens--
  const picks: number[] = []
  while (picks.length < Math.min(3, pool.length)) {
    const at = Math.floor(rng() * pool.length) % pool.length
    picks.push(pool.splice(at, 1)[0])
  }
  recordProgress(s, 4)
  return picks
}
export function pickBoon(s: Save, picks: number[], id: number) {
  if (!picks.includes(id) || !stars[id]) return false
  picks.length = 0
  s.skills[id] = Math.min(5, s.skills[id] + 1)
  recordProgress(s, 5); return true
}

export function recordProgress(s: Save, id: number, amount = 1) {
  if (id < 0 || id >= s.daily.progress.length) return
  s.daily.progress[id] = Math.min(99999, s.daily.progress[id] + amount)
}
export function recordBattle(s: Save, stage: { mode: Mode; bossId?: number }, result: 'win' | 'lose', kills: number) {
  refreshDaily(s)
  s.battles++
  recordProgress(s, 2)
  s.totalKills += Math.max(0, kills)
  recordProgress(s, 1, Math.max(0, kills))
  if (result === 'win') {
    s.wins++; recordProgress(s, 0); s.xp += Math.max(1, Math.round((kills + 15) * (1 + s.skills[0] * .15) * (s.loadout.slice(3).includes(talismanOffset) ? 1.15 : 1)))
    if (stage.mode === 'boss') recordProgress(s, 3)
    if (s.skills[1]) s.coins += Math.round(kills / 8 * s.skills[1])
  }
}

export const tutorialSteps = [
  { title: '第一课 · 认出令旗', text: '林冲脚下是令旗。部众站在令旗圈内会得到行军、战鼓与护阵加成，先让他们贴近林冲再推进。', mode: 'raid' as Mode },
  { title: '第二课 · 刀兵顶前', text: '短刀步卒最便宜，按 1 或点击兵牌召到阵前；弩手按 2 放后排输出，别让弩手顶在第一线。', mode: 'raid' as Mode },
  { title: '第三课 · 三件军械', text: '右下三枚军械对应 J/K/L，也可是点击。崩山枪穿透整列，透骨镖冻缓，回春针救林冲与粮车。', mode: 'raid' as Mode },
  { title: '第四课 · 将星三选一', text: '局内击败敌兵、破寨过半会弹出三张将星签，三选一立刻生效；一局最多两次。', mode: 'raid' as Mode },
  { title: '第五课 · 护送与守寨', text: '护送关跟紧粮车，清掉贴车追兵；守寨关点五门或按上下键换路，突破敌门减战势，漏敌加战势。', mode: 'defense' as Mode },
  { title: '第六课 · 擒王预警', text: '擒王关首领登场后地面有红色预警圈，立刻移动林冲离开；首领半血会变阵，留好回春针。', mode: 'boss' as Mode },
]
export function tutorialFor(stage: { mode: Mode }) {
  if (!tutorialSteps.some(t => t.mode === stage.mode)) return tutorialSteps[0]
  return tutorialSteps.find(t => t.mode === stage.mode) || tutorialSteps[0]
}
export function advanceTutorial(s: Save) { s.tutorial = Math.min(tutorialSteps.length, s.tutorial + 1) }
export function unitUnlocked(s: Save, i: number) { return s.unlockedUnits.includes(i) }
export function nextUnit(s: Save) { return unitsNext(s) }
function unitsNext(s: Save) {
  const i = unitUnlockLevels.findIndex((_, idx) => !s.unlockedUnits.includes(idx)); return i < 0 ? null : { index: i, need: unitUnlockLevels[i] }
}
export function nextUnlock(s: Save) { const n = nextUnit(s); return n ? `通关第 ${n.need} 关解锁 ${['短刀步卒','蹶张弩手','朴刀力士','神行探马','藤甲盾兵','火油投手','陷阵铁骑','神臂弩车','霹雳战车'][n.index]}` : '九种部众已全部入队' }
export function stageModeLabel(mode: Mode) { return ({ raid: '破阵', trial: '天罡试炼', escort: '护粮', defense: '守寨', boss: '擒王', endless: '无尽守寨' } as Record<Mode, string>)[mode] }
export function chapterOf(stageIndex: number) { return chapters[Math.min(2, Math.floor(stageIndex / 12))] }
export function dailyResetHint() { return `每日 0 点刷新 · ${freshDaily().date}` }
