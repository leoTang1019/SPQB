// 《水泊奇兵》数据合同：36 关、9 兵种、10 军械、10 护符、23 将星签。
export type Mode = 'raid' | 'trial' | 'escort' | 'defense' | 'boss' | 'endless'
export type Chapter = { id: number; title: string; stage: string; color: string; boss: string; summary: string }
export type Stage = {
  id: string; index: number; name: string; mode: Mode; chapter: number; tier: number
  goal: string; tip: string; star: number; coin: number; seconds: number
  foes: string; baseHealth: number; allyLimit: number; enemyScale: number
  bossId?: number; waves?: number; unlock?: string
}

export const cols = 3
export const chapters: Chapter[] = [
  { id: 1, title: '第一卷 · 风雪山神庙', stage: '雪夜草料场', color: '#7fb7c9', boss: '陆虞候', summary: '林冲刺配沧州，风雪夜火烧草料场，枪挑陆虞候，雪夜上梁山。' },
  { id: 2, title: '第二卷 · 智取生辰纲', stage: '黄泥冈官道', color: '#d3a44f', boss: '青面兽 · 杨志', summary: '七星聚义黄泥冈，智取不义生辰纲；杨志失纲，英雄相惜。' },
  { id: 3, title: '第三卷 · 水泊聚义', stage: '八百里水泊', color: '#78b58f', boss: '济州团练使 · 黄安', summary: '芦荡藏兵、水寨聚义，梁山好汉破济州围剿，活擒黄安。' },
]

type Row = [id: string, name: string, mode: Mode, foes: string, seconds: number, coin: number, tier: number]
const rows: Row[] = [
  ['1-1', '雪夜野猪林', 'raid', '官军步卒、官军短弓手', 110, 250, 1],
  ['1-2', '柴进庄外', 'raid', '官军短弓手、官军步卒', 120, 250, 1],
  ['1-3', '天罡试炼·雪夜试枪', 'trial', '官军步卒、短弓手、红巾悍卒、弩手', 150, 250, 2],
  ['1-4', '草料场夜火', 'raid', '妖道、官军步卒、短弓手', 135, 250, 2],
  ['1-5', '山神庙风雪', 'raid', '红巾悍卒、妖道、短弓手', 145, 375, 3],
  ['1-6', '护粮·雪路断桥', 'escort', '官军步卒、短弓手、弩手', 160, 375, 4],
  ['1-7', '野店遇敌', 'raid', '弩手、重甲力士、红巾悍卒', 150, 375, 4],
  ['1-8', '雪岭截杀', 'raid', '滚木拒马、短弓手、重甲力士、红巾悍卒', 155, 375, 4],
  ['1-9', '守寨·三岔雪口', 'defense', '步卒、短弓手、弩手、红巾悍卒、妖道', 160, 500, 5],
  ['1-10', '火盆连环', 'raid', '火罐卒、重甲力士、官军步卒、妖道', 160, 500, 5],
  ['1-11', '山神旧庙', 'raid', '影哨、妖道、火罐卒、重甲力士', 170, 500, 5],
  ['1-12', '擒王·火烧草料场', 'boss', '守军：重甲力士/弩手/火罐卒；首领：陆虞候', 180, 500, 6],
  ['2-1', '黄泥冈赤日', 'raid', '官军短弓手、红巾悍卒', 130, 500, 1],
  ['2-2', '松林伏兵', 'raid', '妖道、弩手、红巾悍卒', 140, 500, 2],
  ['2-3', '天罡试炼·智取生辰纲', 'trial', '短弓手、火罐卒、弩手、掘子军', 160, 500, 2],
  ['2-4', '官道追兵', 'raid', '重甲力士、火罐卒、掘子军', 150, 500, 3],
  ['2-5', '断桥运纲', 'raid', '巨汉、短弓手、火雷卒', 155, 625, 3],
  ['2-6', '护粮·生辰纲车队', 'escort', '弩手、重甲力士、巨汉', 180, 625, 4],
  ['2-7', '黄泥岗寨', 'raid', '火罐卒、妖道、重甲力士、掘子军', 165, 625, 4],
  ['2-8', '松林火雨', 'raid', '火雷卒、弩手、火罐卒、巨汉', 170, 625, 5],
  ['2-9', '守寨·三关渡口', 'defense', '短弓手、弩手、重甲力士、火罐卒、巨汉', 175, 750, 5],
  ['2-10', '巨汉拦路', 'raid', '巨汉、红巾悍卒、重甲力士、妖道', 180, 750, 6],
  ['2-11', '生辰纲营', 'raid', '重斧手、火罐卒、妖道、影哨', 185, 750, 6],
  ['2-12', '擒王·青面兽', 'boss', '守军：弩手/妖道/重甲力士；首领：杨志', 200, 750, 7],
  ['3-1', '芦苇初秋', 'raid', '红巾悍卒、短弓手', 150, 750, 1],
  ['3-2', '朱贵水亭', 'raid', '影哨、火罐卒、弩手', 160, 750, 2],
  ['3-3', '天罡试炼·芦荡疑兵', 'trial', '影哨、火罐卒、弩手、重甲力士', 180, 750, 2],
  ['3-4', '金沙滩战阵', 'raid', '重甲力士、火雷卒、巨汉', 170, 750, 3],
  ['3-5', '水寨前哨', 'raid', '弩手、重斧手、妖道', 175, 875, 3],
  ['3-6', '护粮·断金亭粮道', 'escort', '重甲力士、巨汉、火雷卒、重斧手', 200, 875, 4],
  ['3-7', '石碣村夜战', 'raid', '影哨、妖道、火罐卒、掘子军', 180, 875, 4],
  ['3-8', '聚义厅前', 'raid', '重甲力士、重斧手、巨汉、火罐卒', 185, 875, 5],
  ['3-9', '守寨·五门水寨', 'defense', '短弓手、弩手、重甲力士、火罐卒、巨汉', 190, 1000, 5],
  ['3-10', '济州援军', 'raid', '长枪教头、铁甲门板兵、弩手、红巾悍卒', 190, 1000, 6],
  ['3-11', '寨门血战', 'raid', '影哨、长枪教头、火雷卒、重斧手', 200, 1000, 6],
  ['3-12', '擒王·聚义破黄安', 'boss', '守军：长枪教头/铁甲门板兵/火罐卒；首领：黄安', 220, 1000, 7],
]
const goals: Record<Mode, string> = {
  raid: '攻破敌寨，肃清追兵', trial: '限时击退六十名敌影', escort: '护送粮车抵达终点',
  defense: '五路调兵，把战势压到零', boss: '破寨并击倒本卷首领', endless: '守满五十波敌潮',
}
export const stages: Stage[] = rows.map(([id, name, mode, foes, seconds, coin, tier], index) => {
  const chapter = Number(id.split('-')[0]); const bossId = mode === 'boss' ? chapter - 1 : undefined
  return {
    id, index, name, mode, chapter, tier, foes, seconds, coin,
    goal: goals[mode], star: Math.round(seconds * (mode === 'trial' ? .68 : .72)),
    tip: mode === 'raid' ? '短刀兵顶前，林冲在令旗内督战；远程兵放后排放风筝。'
      : mode === 'trial' ? '六十敌影限时清完；敌群聚拢时用崩山枪或五雷旗。'
      : mode === 'escort' ? '粮车不能毁；清掉贴近粮车的追兵，残血时用回春针。'
      : mode === 'defense' ? '点击五条寨门换路，分路召兵；突破敌门减战势，漏敌则增。'
      : mode === 'boss' ? '先破敌寨逼出首领；看到预警圈立刻让林冲离圈，盾兵与铁骑顶前。'
      : '五十波敌潮逐波增强；每五波精英压境，守住林冲。',
    baseHealth: 1800 + chapter * 650 + tier * 420 + (mode === 'boss' ? 900 : 0),
    allyLimit: mode === 'defense' ? 28 : mode === 'trial' ? 24 : mode === 'boss' ? 16 : 22,
    enemyScale: .78 + chapter * .11 + tier * .065 + (mode === 'boss' ? .18 : 0),
    bossId, waves: mode === 'endless' ? 50 : undefined,
  }
})
export const endlessStage = (): Stage => ({
  id: '无尽-1', index: -1, name: '无尽守寨', mode: 'endless', chapter: 3, tier: 7,
  goal: goals.endless, tip: '每五波提升一档敌势，五十波后守寨成功。', star: 0, coin: 0, seconds: 1500,
  foes: '十五类官军轮番压境', baseHealth: 5200, allyLimit: 24, enemyScale: 1.38, waves: 50,
})

export type Unit = { name: string; art: string; cost: number; cd: number; desc: string; unlock: number; hp: number; power: number; reach: number; speed: number; interval: number }
export const units: Unit[] = [
  { name: '短刀步卒', art: 'blade', cost: 10, cd: 1.0, desc: '最便宜的填线肉盾，量大管饱', unlock: 0, hp: 110, power: 20, reach: 44, speed: 112, interval: .73 },
  { name: '蹶张弩手', art: 'bow', cost: 20, cd: 2.0, desc: '后排持续射击，怕被近身', unlock: 1, hp: 70, power: 38, reach: 250, speed: 92, interval: 1.1 },
  { name: '朴刀力士', art: 'du', cost: 30, cd: 4.0, desc: '前排中坚，挥刀可扫多目标', unlock: 2, hp: 360, power: 42, reach: 58, speed: 88, interval: 1.05 },
  { name: '神行探马', art: 'horse', cost: 40, cd: 7.0, desc: '高速轻骑，抢阵眼与截杀远程', unlock: 4, hp: 560, power: 24, reach: 66, speed: 136, interval: .72 },
  { name: '藤甲盾兵', art: 'vine', cost: 50, cd: 10.0, desc: '纯盾墙，不攻击，极难击倒', unlock: 6, hp: 1600, power: 0, reach: 40, speed: 78, interval: 1.2 },
  { name: '火油投手', art: 'horn', cost: 70, cd: 15.0, desc: '中距投火，范围清群', unlock: 9, hp: 120, power: 62, reach: 182, speed: 92, interval: 1.4 },
  { name: '陷阵铁骑', art: 'knight', cost: 100, cd: 20.0, desc: '重装核心，高血重击', unlock: 12, hp: 2200, power: 125, reach: 72, speed: 96, interval: 1.15 },
  { name: '神臂弩车', art: 'ballista', cost: 150, cd: 30.0, desc: '超远重弩，贯穿整列敌军', unlock: 18, hp: 420, power: 150, reach: 310, speed: 82, interval: 1.65 },
  { name: '霹雳战车', art: 'thunder', cost: 200, cd: 45.0, desc: '压轴重器，落雷炸裂一片', unlock: 24, hp: 2100, power: 200, reach: 128, speed: 86, interval: 1.4 },
]
export const maxUnitLevel = 20

export type Tool = { name: string; cost: number; cd: number; desc: string; price: number; art: string }
export const tools: Tool[] = [
  { name: '崩山枪', cost: 10, cd: 3, desc: '直线贯穿整列并伤寨门', price: 0, art: 'spear' },
  { name: '回春针', cost: 30, cd: 9, desc: '回复林冲与附近友军、粮车', price: 0, art: 'needle' },
  { name: '聚义符', cost: 50, cd: 12, desc: '令前方一名普通敌人倒戈', price: 260, art: 'talisman' },
  { name: '透骨镖', cost: 10, cd: 5, desc: '直线伤害并冻缓目标', price: 0, art: 'dart' },
  { name: '五雷旗', cost: 30, cd: 8, desc: '前方落雷覆盖数名敌人', price: 310, art: 'thunder' },
  { name: '火攻令', cost: 15, cd: 6, desc: '前方扇面火攻，范围灼烧', price: 240, art: 'fire' },
  { name: '霹雳雷', cost: 55, cd: 14, desc: '目标点大范围重击，破寨利器', price: 520, art: 'bomb' },
  { name: '罡风旗', cost: 20, cd: 7, desc: '吹退靠近的敌人，不造成伤害', price: 220, art: 'wind' },
  { name: '催粮令', cost: 60, cd: 10, desc: '将六十点气力换成三十六粮草', price: 200, art: 'grain' },
  { name: '毒烟囊', cost: 5, cd: 7, desc: '前方直线持续毒伤一小段时间', price: 260, art: 'poison' },
]
export type Talisman = { name: string; desc: string; price: number }
export const talismans: Talisman[] = [
  { name: '聚贤令', desc: '胜利阅历 +15%（影响奖章进度）', price: 120 },
  { name: '聚财令', desc: '战斗铜钱 +12%', price: 150 },
  { name: '寻宝令', desc: '胜利额外掉落概率 +10%', price: 170 },
  { name: '铁骨佩', desc: '林冲生命上限 +18%', price: 140 },
  { name: '回春佩', desc: '调息回血效果 +18%', price: 160 },
  { name: '疾风佩', desc: '林冲移速 +15%', price: 140 },
  { name: '聚气佩', desc: '气力上限 +24', price: 160 },
  { name: '回气佩', desc: '气力恢复 +1.2/秒', price: 190 },
  { name: '屯田佩', desc: '粮草恢复 +20%', price: 160 },
  { name: '丰仓佩', desc: '粮草上限 +32', price: 180 },
]
export const talismanOffset = 10
export const items = [...tools, ...talismans]

export type Star = { name: string; desc: string; cat: '成长' | '战阵' | '军械' }
export const stars: Star[] = [
  ['识人', '击杀得更多阅历（提升奖章进度）', '成长'], ['经营', '击杀获得更多铜钱', '成长'], ['寻宝', '更易掉军械与护符', '成长'],
  ['体魄', '林冲生命上限 +30/级', '成长'], ['调息', '林冲定时回血', '成长'], ['铁骨', '林冲减伤 10%/级', '成长'],
  ['轻身', '林冲移速提高', '成长'], ['豪气', '气力上限 +14/级', '成长'], ['聚气', '回气速度 +0.85/秒/级', '成长'],
  ['通艺', '军械耗气 -9%/级', '军械'], ['劝农', '回粮 +0.83/秒/级', '成长'], ['丰仓', '粮草上限 +17/级', '成长'],
  ['号令', '召兵冷却 -7%/级', '战阵'], ['行军令', '令旗内兵种移速 +4.5%/级', '战阵'], ['战鼓', '令旗内兵种伤害 +12%/级', '战阵'],
  ['护阵', '令旗内兵种减伤 6%/级', '战阵'], ['疾令', '令旗内兵种出手更快', '战阵'], ['奇兵', '令旗内兵种更常触发范围技', '战阵'],
  ['将旗', '令旗范围 +18/级', '战阵'], ['回春阵', '令旗内兵种持续回血', '战阵'], ['破军', '令旗内残血兵种增伤', '战阵'],
  ['百兵', '军械威力 +13%/级', '军械'], ['宝鉴', '护符效果 +18%/级', '军械'],
].map(([name, desc, cat]) => ({ name, desc, cat: cat as Star['cat'] }))

export type Progress = { version: 3 }
export interface Save {
  version: 3; routeVersion: 2; cleared: number; coins: number; jade: number
  levels: number[]; unlockedUnits: number[]; skills: number[]; loadout: number[]; owned: number[]
  ownedTools: number[]; best: number[]; hardBest: number[]; nightmareBest: number[]
  music: boolean; sound: boolean; mild: boolean
  // 局外成长与活动
  seals: number[]; chapterSeals: number; starTokens: number; fragments: number[]; fragLevels: number[]
  tutorial: number; xp: number; battles: number; wins: number; totalKills: number; bossKills: number
  endlessBestWave: number; endlessBest: number
  daily: { date: string; progress: number[]; claimed: boolean[] }
  mailClaimed: string[]; shopClaimed: string[]; achievements: string[]
  codex: { enemies: number[]; bosses: number[] }; settings?: never
}
export const saveKey = 'spqb-profile-3'
export const legacyKeys = ['spqb-snow-2']
export const starterTools = [0, 1, 3]
export const unitUnlockLevels = [0, 1, 2, 4, 6, 9, 12, 18, 24]
export function todayKey(now = new Date()) {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
}
export function freshDaily(date = todayKey()) { return { date, progress: [0, 0, 0, 0, 0, 0], claimed: [false, false, false, false, false, false] } }
export function fresh(): Save {
  return {
    version: 3, routeVersion: 2, cleared: 0, coins: 0, jade: 0,
    levels: units.map(() => 1), unlockedUnits: [0], skills: stars.map(() => 0),
    loadout: [0, 3, 1, talismanOffset, -1], owned: [0, 1, 3, talismanOffset],
    ownedTools: [0, 3, 1], best: stages.map(() => 0), hardBest: stages.map(() => 0), nightmareBest: stages.map(() => 0),
    music: true, sound: true, mild: false,
    seals: [0, 0, 0], chapterSeals: 0, starTokens: 0, fragments: [0, 0, 0], fragLevels: [0, 0, 0],
    tutorial: 0, xp: 0, battles: 0, wins: 0, totalKills: 0, bossKills: 0,
    endlessBestWave: 0, endlessBest: 0,
    daily: freshDaily(), mailClaimed: [], shopClaimed: [], achievements: [],
    codex: { enemies: [], bosses: [] },
  }
}
const int = (v: unknown, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.floor(v))) : lo
export function restore(raw: unknown): Save {
  const s = fresh()
  try {
    const o = typeof raw === 'string' ? JSON.parse(raw) : raw as any
    if (!o || typeof o !== 'object' || (o.version !== 2 && o.version !== 3)) return s
    s.cleared = int(o.cleared, 0, stages.length); s.coins = int(o.coins, 0, 10_000_000); s.jade = int(o.jade, 0, 100_000)
    for (const key of ['music', 'sound', 'mild'] as const) if (typeof o[key] === 'boolean') s[key] = o[key]
    s.best = stages.map((_, i) => i < s.cleared && Number.isFinite(o.best?.[i]) && o.best[i] > 0 ? o.best[i] : 0)
    s.hardBest = stages.map((_, i) => Number.isFinite(o.hardBest?.[i]) && o.hardBest[i] > 0 ? o.hardBest[i] : 0)
    s.nightmareBest = stages.map((_, i) => Number.isFinite(o.nightmareBest?.[i]) && o.nightmareBest[i] > 0 ? o.nightmareBest[i] : 0)
    const legacy = o.version === 2
    // v2 旧装备表：0..3 为军械，4 起为护符（可用旧档里的 talismanOffset 覆盖）。
    // 现行表扩为 0..9 军械、10..19 护符；迁移时把旧护符顺延到新偏移，不把旧编号误读成新军械。
    const oldOffset = legacy ? (Number.isInteger(o.talismanOffset) ? int(o.talismanOffset, 1, 20) : 4) : talismanOffset
    const mapLegacyItem = (id: unknown): number => {
      if (!Number.isInteger(id)) return -1
      const n = id as number
      if (!legacy) return n
      if (n < oldOffset) return n >= 0 && n < tools.length ? n : -1
      const moved = talismanOffset + (n - oldOffset)
      return moved >= talismanOffset && moved < talismanOffset + talismans.length ? moved : -1
    }
    if (legacy) { s.coins += 300 * Math.min(2, Math.floor(s.cleared / 12)); s.jade += Math.floor(s.cleared / 6) }
    s.levels = units.map((_, i) => int(o.levels?.[i], 1, maxUnitLevel))
    // 兵种按关卡里程碑连续解锁；以通关进度为准，修复缺号/跳号旧档，保证战斗内可用数量与图鉴一致。
    s.unlockedUnits = unitUnlockLevels.map((need, i) => ({ need, i })).filter(({ need }) => need <= s.cleared).map(({ i }) => i)
    s.skills = stars.map((_, i) => int(o.skills?.[i], 0, 5))
    s.seals = [0, 1, 2].map(i => int(o.seals?.[i], 0, 1)); s.chapterSeals = int(o.chapterSeals, 0, 99); s.starTokens = int(o.starTokens, 0, 999)
    s.fragments = [0, 1, 2].map(i => int(o.fragments?.[i], 0, 99)); s.fragLevels = [0, 1, 2].map(i => int(o.fragLevels?.[i], 0, 5))
    s.tutorial = int(o.tutorial, 0, 8); s.xp = int(o.xp, 0, 9_999_999); s.battles = int(o.battles, 0, 9_999_999)
    s.wins = int(o.wins, 0, 9_999_999); s.totalKills = int(o.totalKills, 0, 99_999_999); s.bossKills = int(o.bossKills, 0, 999)
    s.endlessBestWave = int(o.endlessBestWave, 0, 50); s.endlessBest = o.endlessBest > 0 && Number.isFinite(o.endlessBest) ? o.endlessBest : 0
    s.daily = o.daily && Array.isArray(o.daily.progress) && Array.isArray(o.daily.claimed) && typeof o.daily.date === 'string'
      ? { date: o.daily.date, progress: Array.from({ length: 6 }, (_, i) => int(o.daily.progress[i], 0, 99999)), claimed: Array.from({ length: 6 }, (_, i) => !!o.daily.claimed[i]) }
      : freshDaily()
    if (s.daily.date !== todayKey()) s.daily = freshDaily()
    const strArr = (v: unknown, max = 100) => Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, max) : []
    s.mailClaimed = strArr(o.mailClaimed); s.shopClaimed = strArr(o.shopClaimed); s.achievements = strArr(o.achievements)
    // 初始军械只在新建档/缺字段时补发；不能把已出售的初始军械在每次读档时重新补回。
    const rawTools: unknown = Array.isArray(o.ownedTools) ? o.ownedTools : starterTools
    const rawItems: unknown[] = Array.isArray(o.owned) ? o.owned : [...starterTools, talismanOffset]
    const toolSource: unknown[] = legacy ? rawItems : Array.isArray(rawTools) ? rawTools : []
    const storedTools = toolSource.map(mapLegacyItem).filter(id => id >= 0 && id < talismanOffset)
    const storedTalismans = rawItems.map(mapLegacyItem).filter(id => id >= talismanOffset)
    s.ownedTools = tools.map((_, i) => i).filter(i => i === 0 || storedTools.includes(i))
    s.owned = [...s.ownedTools.map(i => i), ...talismans.map((_, i) => i + talismanOffset).filter(i => storedTalismans.includes(i))]
    const used = new Set<number>()
    s.loadout = [0, 1, 2, 3, 4].map(slot => {
      const id = mapLegacyItem(o.loadout?.[slot])
      if (id < 0 || used.has(id) || !s.owned.includes(id) || (slot < 3) !== (id < talismanOffset)) return -1
      used.add(id); return id
    })
    if (s.loadout.slice(0, 3).every(id => id < 0)) s.loadout[0] = 0
    s.codex = { enemies: Array.isArray(o.codex?.enemies) ? o.codex.enemies.filter((n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 15) : [], bosses: Array.isArray(o.codex?.bosses) ? o.codex.bosses.filter((n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 3) : [] }
  } catch { return fresh() }
  return s
}
export function refreshDaily(s: Save, now = new Date()) { const d = todayKey(now); if (s.daily.date !== d) s.daily = freshDaily(d) }

// —— 存档槽：三槽档案的纯数据编解码 ——
export type Profile = { version: 1; active: number; slots: Save[] }
export function freshProfile(): Profile { return { version: 1, active: 0, slots: [fresh(), fresh(), fresh()] } }
export function restoreProfile(raw: unknown): Profile {
  const p = freshProfile()
  try {
    const o = typeof raw === 'string' ? (raw ? JSON.parse(raw) : null) : raw as any
    if (!o || typeof o !== 'object') return p
    if (Array.isArray(o.slots)) { p.active = int(o.active, 0, 2); p.slots = [0, 1, 2].map(i => restore(o.slots[i])) }
    else if (o.version === 2 || o.version === 3) p.slots[0] = restore(o)
  } catch { return freshProfile() }
  return p
}
export function activeSlotLabel(s: Save) {
  return `第${s.cleared}回 · ${s.coins}铜钱`
}

export function rating(index: number, t: number, hard = false, difficulty = 0) {
  const stage = index === -1 ? endlessStage() : stages[index]
  if (!t || !stage) return 0
  const factor = (1 - difficulty * .12) * (hard ? .92 : 1)
  const gold = stage.star * factor
  return t <= gold ? 3 : t <= gold + 45 ? 2 : 1
}
export function stageReward(s: Save, index: number, options: { hard?: boolean; difficulty?: number; first?: boolean; loot?: boolean } = {}) {
  const stage = index === -1 ? endlessStage() : stages[index]
  if (!stage || stage.index < 0) return { coins: 0, jade: 0, tokens: 0, seal: 0, loot: [] as number[] }
  const first = options.first ?? (index === s.cleared)
  const diff = options.difficulty ?? (options.hard ? 1 : 0)
  let coins = Math.round(stage.coin * (1 + diff * .55) + (options.hard && !diff ? stage.coin * .5 : 0))
  if (s.seals[1]) coins = Math.round(coins * 1.2)
  if (s.loadout.slice(3).includes(talismanOffset + 1)) coins = Math.round(coins * 1.12)
  const jade = first ? 2 + (stage.mode === 'boss' ? 3 : 0) : 0
  const tokens = first ? 1 + (stage.mode === 'boss' ? 1 : 0) : 0
  const seal = first && stage.mode === 'boss' ? 1 : 0
  const loot: number[] = []
  if ((options.loot ?? true) && (s.skills[2] || s.loadout.slice(3).includes(talismanOffset + 2)) && (index + s.cleared) % 3 === 0) {
    const missing = tools.map((_, i) => i).filter(i => !s.ownedTools.includes(i))
    if (missing.length) loot.push(missing[(index + s.wins) % missing.length])
  }
  return { coins, jade, tokens, seal, loot }
}
export function settle(s: Save, index: number, seconds: number, skills: number[], hard = false, difficulty = 0) {
  if (index < -1 || index >= stages.length) return false
  if (index === -1) {
    if (!Number.isFinite(seconds) || seconds <= 0) return false
    s.endlessBest = !s.endlessBest || seconds < s.endlessBest ? seconds : s.endlessBest
    s.coins += 20 + Math.round(skills.reduce((a, b) => a + b, 0) * 2)
    return true
  }
  if (!stages[index] || index > s.cleared || !Number.isFinite(seconds) || seconds <= 0) return false
  const stage = stages[index]; const first = index === s.cleared && !hard && difficulty === 0
  const diff = Math.max(0, Math.min(2, Math.floor(difficulty)))
  const info = stageReward(s, index, { hard, difficulty: diff, first })
  s.coins += info.coins; s.jade += info.jade; s.starTokens += info.tokens; s.chapterSeals += info.seal
  for (const id of info.loot) if (!s.ownedTools.includes(id)) { s.ownedTools.push(id); s.owned.push(id); if (s.loadout.slice(0, 3).includes(-1)) s.loadout[s.loadout.slice(0, 3).indexOf(-1)] = id }
  s.skills = s.skills.map((v, i) => Number.isInteger(skills[i]) ? Math.max(v, Math.min(5, skills[i])) : v)
  if (diff === 2) s.nightmareBest[index] = s.nightmareBest[index] ? Math.min(s.nightmareBest[index], seconds) : seconds
  else if (hard || diff === 1) s.hardBest[index] = s.hardBest[index] ? Math.min(s.hardBest[index], seconds) : seconds
  else s.best[index] = s.best[index] ? Math.min(s.best[index], seconds) : seconds
  if (first) {
    s.cleared = Math.max(s.cleared, index + 1)
    for (let i = 0; i < units.length; i++) if (unitUnlockLevels[i] <= index + 1 && !s.unlockedUnits.includes(i)) s.unlockedUnits.push(i)
    if (stage.mode === 'boss') { s.bossKills++; s.fragments[stage.bossId ?? 0] = Math.min(99, (s.fragments[stage.bossId ?? 0] || 0) + 1); if (!s.codex.bosses.includes(stage.bossId ?? 0)) s.codex.bosses.push(stage.bossId ?? 0) }
    if (!s.mailClaimed.includes('clear-' + stage.id) && stage.mode === 'boss') { /* Boss 邮件由 UI 领取 */ }
  }
  return true
}
export function clearReward(info: ReturnType<typeof stageReward>, claimedCoins: boolean, claimedJade: boolean) {
  // 结算面板上的双倍/看广告加成占位：首版无广告，直接全额领取。
  return info
}

export const price = (s: Save, i: number) => !units[i] ? 0 : Math.round(units[i].cost * 5 * Math.pow(1.38, s.levels[i] - 1))
export function train(s: Save, i: number) {
  if (!units[i] || !s.unlockedUnits.includes(i) || s.levels[i] >= maxUnitLevel || s.coins < price(s, i)) return false
  s.coins -= price(s, i); s.levels[i]++; return true
}
export function buy(s: Save, id: number) {
  if (!items[id] || s.owned.includes(id) || items[id].price > s.coins) return false
  if (id >= talismanOffset && s.owned.filter(n => n >= talismanOffset).length >= 20) return false
  s.coins -= items[id].price; s.owned.push(id); if (id < talismanOffset) s.ownedTools.push(id); return true
}
export function equip(s: Save, slot: number, id: number) {
  if (!Number.isInteger(slot) || slot < 0 || slot >= 5 || !s.owned.includes(id) || (slot < 3) !== (id < talismanOffset)) return false
  const prev = s.loadout.indexOf(id)
  if (prev >= 0) s.loadout[prev] = s.loadout[slot]
  s.loadout[slot] = id; return true
}
export function unequip(s: Save, slot: number) {
  if (slot < 0 || slot >= 5) return false
  if (slot < 3 && s.loadout.filter(i => i >= 0 && i < talismanOffset).length <= 1) return false
  s.loadout[slot] = -1; return true
}
export function sell(s: Save, id: number) {
  if (id < 3 || id >= talismanOffset + talismans.length || !s.owned.includes(id) || s.loadout.includes(id)) return false
  s.owned = s.owned.filter(n => n !== id); if (id < talismanOffset) s.ownedTools = s.ownedTools.filter(n => n !== id)
  s.coins += Math.floor(items[id].price / 2); return true
}
// 兼容旧调参脚本：重玩时解锁全兵种（不影响正式存档）。
export function unlockAll(s: Save) { s.unlockedUnits = units.map((_, i) => i); return s }
