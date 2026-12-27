# 水泊奇兵 v4.0.0 设计说明（数值与数据驱动结构）

> 面向后续维护者：说明当前代码里"数据在哪、公式怎么算、改一个数值要动哪里"。所有数字均从当前 `src/`、`scripts/` 核对得出；标有 ⚠ 的条目是**代码与文案/旧文档口径不一致**之处，修改前请先看文末"口径差异与待办"。

---

## 1. 模块图与职责

```
main.ts  ──平台适配（WEB / 微信 wx）、输入事件、存档读写与回读校验、音频、rAF 主循环、横竖屏与安全区
  └─ ui.ts  ──全部界面（home/map/prep/battle/pause/result/camp/help/slots）+ 聚义厅 11 页 + 战斗 HUD 绘制
        ├─ battle.ts ──纯逻辑 Battle（不引用 Canvas/画图模块，可直接在 Node 中跑）
        ├─ data.ts   ──数据表 + Save/Profile + 读写清洗 + 奖励/结算/价格 + 关卡生成
        ├─ meta.ts   ──法印、每日、英雄帖、市集、成就、残页、抽签、recordBattle/Progress
        └─ actors.ts ──角色/兵种/林冲立绘绘制

未被引用的遗留模块（不在 bundle 中）：camp.ts、road.ts、scene.ts、scenery.ts、paint.ts、story.ts
```

- 构建：`scripts/build.mjs` 用 esbuild 打包 `src/main.ts`（IIFE、es2018、minify）。`WEB`（true/false）与 `LIB`（Web 为 `window.__art`，微信为 `{}`）由构建期 define 注入。
- 平台差异只在 `main.ts`：存储 `localStorage` ↔ `wx.getStorageSync/setStorageSync`；音频 `Audio` ↔ `wx.createInnerAudioContext`；窗口尺寸与安全区、前后台/音频中断事件。

---

## 2. 数据表结构（`src/data.ts`）

| 表 | 类型/规模 | 关键字段 |
| --- | --- | --- |
| `chapters` | 3 | `no, name, sub, desc, boss` |
| `stages` | 36（`rows` 映射） | `id,index,name,mode,chapter,tier,goal,tip,star,coin,seconds,foes,baseHealth,allyLimit,enemyScale,bossId?,waves?` |
| `units` | 9 | `name,art,cost(=粮耗),cd,desc,unlock,health,power,reach,speed,interval` |
| `tools` | 10 | `name,cost(=气耗),cd,desc,price,art` |
| `talismans` | 10 | `name,desc,price`；物品 id = `talismanOffset(10)+索引` |
| `stars` | 23 | `name,desc,cat:'成长'|'战阵'|'军械'` |
| `maxUnitLevel` | 20 | `unitUnlockLevels=[0,1,2,4,6,9,12,18,24]` |
| `endlessStage()` | 1 | id `无尽-1`、index -1、tier 7、seconds 1500、baseHealth 5200、allyLimit 24、enemyScale 1.38、waves 50、star 0、coin 0 |

模块级常量：`saveKey='spqb-profile-3'`、`legacyKeys=['spqb-snow-2']`（仅声明未用）、`talismanOffset=10`、`starterTools=[0,1,3]`。

### 2.1 关卡生成公式

- `bossId = mode==='boss' ? chapter-1 : undefined`；`waves = mode==='endless' ? 50 : undefined`。
- `baseHealth = 1800 + chapter×650 + tier×420 + (mode==='boss' ? 900 : 0)`。
- `allyLimit = defense?28 : trial?24 : boss?16 : 22`（无尽数据内单独为 24）。
- `enemyScale = 0.78 + chapter×0.11 + tier×0.065 + (boss?0.18:0)`。
- `star = round(seconds × (trial ? 0.68 : 0.72))`（三星时间阈值）；`coin`/`seconds`/`tier` 直接来自 `rows`。
- 每卷 12 回中的模式分布：`x-3` trial、`x-6` escort、`x-9` defense、`x-12` boss，其余 raid。

### 2.2 兵种

- 招募：消耗粮 `cost`；冷却 `cd`（受号令签 `×(1-0.07×skills[12])`）；需 `allies.length < allyLimit`。出兵位置 `reinforceX`（最近已占驿旗 `x-86`，否则 `homeX+53`）与当前选中路。
- 属性：`boost = 1 + 0.11 × (level-1)`，新招募部众 `health = unit.health×boost`、`power = unit.power×boost`；`reach/speed/interval` 不变，`maxHp` 同步。
- 训练价：`round(unit.cost × 5 × 1.38^(level-1))`。
- 溅射：友军攻击且 `attack > 0.99` 时，若 `type ∈ {2,5,8}`（朴刀力士、火油投手、霹雳战车），对目标同路 84 范围内其他敌人造成 `0.52 × power × damageBoost`。
- 攻寨：目标寨门可攻击时，`type∈{2,4}` 的部众攻寨伤害 ×1.36（type 4 藤甲盾兵 `power=0`，实际仅力士受益）。

### 2.3 军械（索引见 README 表）

- `Battle.cast(slot)` 读取 `loadout[slot]`（slot 0–2）。消耗 `tool.cost` 气力（⚠ 未应用通艺签的 -9%/级），成功后 `toolCd[slot] = tool.cd`，并调用 `grantTrialSupplies()`。
- 数值系数：`craft = (1 + 0.13×skills[21]百兵) × (1 + 0.18×skills[22]宝鉴)`；护符系数 `talisman = 1 + 0.18×skills[22]`。
- 索引 0 崩山枪：目标同路、按朝向范围内 `[-44, 440]`；敌人 `73×craft`（被面朝方向盾兵挡在 12–230 段内的敌人 ×0.53）；寨门在 440 内扣 `77×craft`。
- 索引 1 回春针：同路距林冲 ≤235 的受伤友军与林冲；林冲 `+102×craft`、部众 `+69×craft`、粮车 `+76×craft`（护粮且粮车受伤且在范围内）。
- 索引 2 聚义符：同路距林冲 ≤350 的最近非首领敌人；需部众未满；转为友军、`type=-1`、`hp=max(现有, 上限×0.65)`、计入击杀。
- 索引 3 透骨镖：同路距林冲 ≤485 的最近敌人；`43×craft`，减速强度 `slow = max(现 slower, (首领?1.6:3.7)×craft)`。
- 索引 4 五雷旗：同路 435 内最近敌人（或寨门）为目标点，半径 148；敌人 `111×craft`，范围内寨门 `119×craft`。
- ⚠ 索引 5–9 未实现（见文末）。

### 2.4 护符 / 将星签（每级效果）

护符（`talis(id)` 判断 `loadout[3..4]` 是否含 `10+id`；百分比系数再乘 `talisman`）：

| 护符 | 效果 | 使用处 |
| --- | --- | --- |
| 聚贤令 10 | 胜利阅历 ×1.15 | `recordBattle` |
| 聚财令 11 | 关卡铜钱 ×1.12 | `stageReward` |
| 寻宝令 12 | 掉落判定开关 | `stageReward`（与寻宝签同为开关） |
| 铁骨佩 13 | 林冲生命上限 ×(1+0.18×talisman) | `applySkills` |
| 回春佩 14 | 调息回血 ×(1+0.18×talisman) | 每步回血 |
| 疾风佩 15 | 移速 ×(1+0.15×talisman) | `applySkills` |
| 聚气佩 16 | 气力上限 +24×talisman | `applySkills` |
| 回气佩 17 | 回气 +1.22×talisman /秒 | 资源回复 |
| 屯田佩 18 | 回粮 +1.2×talisman /秒 | 资源回复 |
| 丰仓佩 19 | 粮草上限 +32×talisman | `applySkills` |

将星签（`skills[i]`，0–5 级；局内候选池只含 `<3` 的签）：

| # | 签 | 效果（每级） | 状态 |
| --- | --- | --- | --- |
| 0 | 识人 | 胜利阅历 ×(1+0.15/级) | 生效 |
| 1 | 经营 | 胜利追加 `round(kills/8×等级)` 铜钱 | 生效 |
| 2 | 寻宝 | 掉落判定开关 | 生效（仅开关） |
| 3 | 体魄 | 林冲生命上限 +30 | 生效 |
| 4 | 调息 | 每秒回血 +1.85 | 生效 |
| 5 | 铁骨 | 林冲受伤 ×0.90^等级 | 生效 |
| 6 | 轻身 | 林冲移速 +9% | 生效 |
| 7 | 豪气 | 气力上限 +14 | 生效 |
| 8 | 聚气 | 回气 +0.85/秒 | 生效 |
| 9 | 通艺 | 军械耗气 -9% | ⚠ 未接入 |
| 10 | 劝农 | 回粮 +0.83/秒 | 生效 |
| 11 | 丰仓 | 粮草上限 +17 | 生效 |
| 12 | 号令 | 招兵冷却 -7% | 生效 |
| 13 | 行军令 | 令旗内部众移速 +4.5% | 生效 |
| 14 | 战鼓 | 令旗内部众伤害倍率 1.24 + 0.12/级 | 生效 |
| 15 | 护阵 | 令旗内部众受伤 -6% | 生效 |
| 16 | 疾令 | 令旗内出手更快 | ⚠ 未接入 |
| 17 | 奇兵 | 令旗内更常触发范围技 | ⚠ 未接入 |
| 18 | 将旗 | 令旗范围 +18 | 生效 |
| 19 | 回春阵 | 令旗内受伤部众每秒回血 1.2×等级 | 生效 |
| 20 | 破军 | 令旗内 hp<35% 的部众伤害 +9% | 生效 |
| 21 | 百兵 | 军械威力 +13%（进 `craft`） | 生效 |
| 22 | 宝鉴 | 护符效果 +18%（进 `talisman/craft`） | 生效 |

### 2.5 关卡奖励与结算

```
difficulty ∈ {0,1,2}（无尽强制 0）；hard 由 difficulty>=1 推导
stageReward(index):
    coins  = round(stage.coin × (1 + 0.55×difficulty) + (hard && !difficulty ? stage.coin×0.5 : 0))
    coins  = round(coins × (seals[1] ? 1.2 : 1))
    coins  = round(coins × (loadout[3..4] 含 聚财令 ? 1.12 : 1))
    jade   = first ? 2 + (boss ? 3 : 0) : 0
    tokens = first ? 1 + (boss ? 1 : 0) : 0
    seal   = first && boss ? 1 : 0
    loot   = 若 (寻宝签>0 或 寻宝令在装) 且 (index+cleared)%3===0
             → 从未拥有的军械中按 (index+wins)%缺失数 取 1 件（只掉军械）
first = index===cleared && 普通难度（difficulty===0 且非 hard）
rating: gold = stage.star × (1-0.12×difficulty) × (hard ? 0.92 : 1)
        t<=gold → 3 星；t<=gold+45 → 2 星；否则 1 星（无尽结算恒 3 星）
settle(s, index, seconds, skills, hard, difficulty):
    无尽(-1)：seconds>0 时 endlessBest=min(…)，coins += 20 + 2×Σskills；结束
    普通关：需 0<=index<=cleared 且 seconds>0
    发奖（coins/jade/starTokens/chapterSeals/loot 入库并补空军械槽）
    签等逐项 s.skills[i] = max(旧, min(5, 本局值))（只有胜利结算才会调用）
    写最佳：diff==2→nightmareBest；否则 hard||diff==1→hardBest；否则 best（取更小）
    first 时：cleared=max(cleared,index+1)；解锁 unitUnlockLevels[i]<=index+1 的兵种；
             boss：bossKills++、fragments[bossId]+1（≤99）、codex.bosses 记录
```

> 注意：界面 `finishBattle()`（`src/ui.ts:153`）无论胜负都会先 `recordBattle()` 记录战绩；但**只有胜利分支**才计算奖励、写最佳成绩并调用 `settle()`（无尽胜利还会先刷新 `endlessBestWave`）；失败或主动放弃时奖励清零、不调用 `settle()`、不更新 `best/hardBest/nightmareBest/endlessBest/endlessBestWave`。因此 `settle(-1)` 的铜钱入账只发生在守满 50 波胜利时；普通关重打（已通关的旧关）胜利时 `first=false`，只发难度铜钱并尝试刷新最佳成绩/获取掉落。

---

## 3. 战斗模型（`src/battle.ts`）

### 3.1 基础常量

| 常量 | 值 |
| --- | --- |
| 模拟步长 | 1/30 秒（`stepTime`），`advance(dt)` 累积；`update` 中 dt 上限 0.1，主循环 dt 上限 0.15 |
| 道路数 | 5（只有守寨可用全部；其余 `validIndex(value,1)` 恒为 0） |
| 驿旗间距 | 1000（位于 `1000,2000,…` 且 `< baseX-500`） |
| 占旗条件 | 林冲 ≤135、至少一名部众 ≤220、无敌人 ≤175；连续 1.5 秒；粮草 +min(18,缺口) |
| 指挥半径 | `commandReach=540`（部众推进上限 `hero.x+540`） |
| 试炼目标 | `trialGoal=60`，每 15 杀补给一次 |
| 火罐 | type 5；落点半径 76；飞行 18 tick；落点出手时锁定 |
| 初始资源 | 粮：守寨 88、第 1 回 36、其余 53（再与 maxFood 取小）；气：56 |
| 粮/气恢复 | 粮 `5.95 + 0.83×劝农 + 屯田`；气 `4.45 + 0.85×聚气 + 回气`（/秒） |

### 3.2 各关基础参数

| 模式 | baseX（敌寨/出兵终点） | 初始潮位/粮车/波次 | 备注 |
| --- | --- | --- | --- |
| trial | 0 | enemies 以 `nextWave=0.9` 开始 | 无寨门/驿旗；`trialGoal=60` |
| defense | 1150 | `tide=12`；`nextWave=0.75` | 初始路 2；`homeX=42`；右边界 `rightEdge=baseX+65` |
| escort | 3300 | `cart.x≈240`、hp 420；`nextWave=∞` | 终点 `escortFinish=3270`；起点伏兵 x=661/765 |
| raid | `2500+(chapter-1)×550+tier×55` | `nextWave=13` | 起点伏兵 x=636/785/912；第 1 关须清完追兵 |
| boss | `3000+(chapter-1)×520` | `nextWave=13` | 破寨后首领出现，`nextWave=∞` |
| endless | 1500 | `nextWave=0.9`；`wave` 从 1 起 | 无驿旗（baseX-500=1000，posts 条件 `<1000` 为空） |

### 3.3 英雄与光环

```
applySkills():
  hero.max = (340 + 30×体魄 + (chapter-1)×28) × (seals[0]?1.1:1) × (1 + 铁骨佩?0.18×talisman:0)
  maxQi    = 100 + 14×豪气 + (聚气佩?24×talisman:0)
  maxFood  = 100 + 17×丰仓 + (丰仓佩?32×talisman:0)
  hero.speed = 174 × (1 + 疾风佩?0.15×talisman:0)
  aura     = 196 + 18×将旗 + (seals[0]?20:0)
```

- 林冲移动速度 = `hero.speed × (1 + 0.09×轻身)`；初始 x=214（护粮 240）；夹在 `[homeX, base>0 ? baseX-34 : rightEdge]`；同路敌人在 39 内阻挡。林冲不普攻。
- 令旗（仅同路，`|ally.x-hero.x| ≤ aura` 且林冲存活）：部众每秒回血 `1.2×回春阵`；伤害倍率 `aura ? 1.24+0.12×战鼓 : 1`，若 `hp<35%` 再 ×`(1+0.09×破军)`；移速基数：护粮 ×0.81、有驿旗关 ×0.765、其他 ×1，光环内再 ×`(1+0.045×行军令)`；受伤 ×`(1-0.06×护阵)`（在 `damage()` 中）。
- 林冲受伤 ×`0.90^铁骨`；破阵模式中林冲光环内击杀敌兵回 5 血。

### 3.4 敌方成长与波次

```
spawnEnemy(type, x, lane, stationed, elite):
  endlessFactor = (mode==='endless') ? 1 + floor(max(0, wave-1)/5) × 0.075 : 1
  scale  = enemyScale × (1 + 0.45×difficulty) × (elite?1.16:1) × endlessFactor
  health = type.health × scale × (0.95 + 0.10×rand) × (elite?1.15:1)
  power  = type.power  × scale × (elite?1.18:1)
  speed  = type.speed × (hard || difficulty>0 ? 1 + 0.08×difficulty : 1)
```

- 波次间隔与数量（`updateWaves`）：raid/boss 在场非驻扎敌人 <7 才补员，首关在第 1 道波开始；trial 按剩余名额补至 60；defense 每波从敌寨与右边界各来 1、后续加邻道；endless 波数 1–4 每波 2、5 的倍数 4、其余 3，`wave%5===0` 为精英。
- 敌方池：章 1 `[0,1,3,4,2,5,6,7,8,9,10]`；章 2 `0..12`；章 3 `[1,2,4,6,7,8,9,10,11,12,13,14,3,0]`。
- 后路/前路伏兵（road）：`watches = min(6, 2+ceil(tier/2))`，`x = 1080 + i×max(520,(baseX-1250)/watches)`；`armyFront ≥ watch.x-440` 触发，驻扎 3 敌；困难加一个精英火罐/敌 4；raid 且不是最后一个 watch 时在林冲身后生成 2 个追兵。
- 寨门 ≤52%：一次性生成 5 个精英（池前 5，间隔 x=baseX-82+i×35）。
- Boss（`updateBoss`）：`health=2200+chapter×850+tier×180`、`power=38+chapter×8`、`speed=58+chapter×3`、`reach=78`、`interval=1.04`，在 `baseX` 第 0 路出现；每 `11s`（二阶段 8.6s，hard ×0.78）召唤精英（若敌 <7）；`hp≤50%` 进入二阶段：速度 +18，从敌寨与右边界各召一个精英，受击 ×0.91；预警：一阶段半径 113、蓄力 1.7s、伤害 80；二阶段半径 148、蓄力 1.34s、伤害 106；部众受 65%；落点 = 蓄力开始瞬间的 `hero.x/lane`；`nextBossMove` 间隔 5.7s（一阶段）/3.85s（二阶段）。
- 粮车（护粮）：仅当 `[cart.x-105, cart.x+117]` 无敌人且 `|hero.x-cart.x| ≤ 267` 时以 37.5/s 前进；经过 `escortMarkers = posts.map(x-180) ∪ [finish-710, finish-350]` 触发伏兵。

### 3.5 胜负（`resolveResult`）

`林冲 hp≤0` → 负（林冲力竭）；否则：raid `base<=0 且 (index!==0 或 无敌人)` 胜；trial `kills>=60`；escort 车毁负 / 到终点胜；defense `tide>=20` 负、"五门失守" / `tide<=0` 胜；boss 存在且 `hp<=0` 胜；endless `wave>=50 且场上无敌人` 胜；最后 `time>=stage.seconds` → 负（时限已到）。

### 3.6 局内三选一（首通）

- 仅在 `firstClear`（`index>=0 && index===cleared && difficulty===0`）出现；`choicesMade < (index===0 ? 1 : 2)`。
- 候选池 `stars.filter(i => skills[i] < 3)`，随机取 3（`offerChoice`）；`choose()` 后 `skills[i]=min(5,+1)`、`applySkills()`、体魄 → 气 +14、轻身 → 粮 +12、`choicesMade++`。
- 触发阈值：raid 击杀 ≥4 或寨门 ≤73%（第一次），击杀 ≥12 或寨门 ≤34%（第二次）；trial 击杀 ≥14 / ≥37；escort 车程 ≥29% / ≥68%；defense 时间 ≥12 或潮位 ≤7 / 时间 ≥21 或潮位 ≤4；boss 寨门 ≤62% / 首领 hp ≤81%。
- 弹签期间 `advance()` 不推进、输入仅响应 1–3 与卡牌点击；结算时与旧签取较高值（`settle`）。

---

## 4. 元养成体系（`src/meta.ts` + `src/ui.ts` 页签）

### 4.1 每日任务（`dailyTasks`，6 项，按本地日期）

| id | 名称 | 目标 | 奖励 | 进度写入点 |
| --- | --- | --- | --- | --- |
| 0 | 旗开得胜 | 胜 1 场 | 60 铜钱 | `recordBattle` 胜利 |
| 1 | 斩将夺旗 | 击退 60 | 80 铜钱 | `recordBattle`（按击杀累加） |
| 2 | 久经战阵 | 3 场战斗 | 2 玉璧 | `recordBattle` |
| 3 | 擒贼擒王 | 擒王关胜 1 次 | 100 铜钱 + 1 将星令 | `recordBattle` 胜利且 `mode==='boss'` |
| 4 | 天罡点将 | 将星令抽签 1 次 | 80 铜钱 | `drawBoon` |
| 5 | 整军经武 | 养成 1 次 | 60 铜钱 + 1 玉璧 | `ui.ts`：训练部众、军械/护符页购买、装备/卸下、选签（`recordAndSave`）、升级残页；`meta.ts` 的 `pickBoon` 也调用 `recordProgress(s,5)`。领邮件/领日常/成就、市集购买、激活法印不计入 |

- 领取：`claimDaily(s,id)`（受 `seals[2]` ×1.25）；`claimAllDaily(s)` 逐项领取；`daily.date` 非今日则重置（`restore` 与 `recordBattle` 检查，`main.ts` 载入时也会 `refreshDaily`）。
- 记录函数 `recordProgress(s,id,amount=1)` 会把进度加到上限（每项上限 `target`）。

### 4.2 英雄帖（`mails`）

| id | 解锁 `need`（已首通数） | 奖励 |
| --- | --- | --- |
| welcome | 0 | 120 铜钱 + 3 玉璧 + 2 将星令 |
| vol-1 | 12 | 150 铜钱 + 2 玉璧 + 1 将星令 |
| vol-2 | 24 | 220 铜钱 + 3 玉璧 + 2 将星令 |
| vol-3 | 36 | 300 铜钱 + 5 玉璧 + 3 将星令 |

`claimMail(s,id)`：`need<=cleared` 且未领 → 发奖、记 `mailClaimed`，并推进任务 5。

### 4.3 市集（`packs`）

| id | 名称 | 价格 | 内容 | 每日限购 | 备注 |
| --- | --- | --- | --- | --- | --- |
| daily-wage | 每日军饷 | 免费 | `round(60 × (seals[2]?1.25:1))` 铜钱 | 1 | `buyPack` 只发钱与记限购，不推进任务 5；界面购买后 `save()` |
| token-pack | 将星锦囊 | 120 铜钱 | 2 将星令 | 3 | |
| gear-pack | 军械匣 | 80 玉璧 | 随机一件未拥有的军械或护符；全齐则退 80 玉璧 | 1 | 记录任务 5 |
| fragment-pack | 好汉残页 | 60 玉璧 | 当前卷首领残页 ×2 | 2 | 当前首领 `clamp(floor(cleared/12),0,2)` |

- 限购键：`shopClaimed` 存 `daily-${date}-${pack.id}`，次数按当天计数；跨日自动作废（旧键仍留在数组中，直到清洗上限）。
- `buyPack(s,id)` 负责校验与扣费；`gear-pack`/`fragment-pack` 成功会 `recordProgress(s,5)`。

### 4.4 成就（`achievementDefs`）

| id | 条件（运行时判定） | 奖励 |
| --- | --- | --- |
| first-win | `wins>=1` | 2 将星令 |
| clear-12 | `cleared>=12` | 4 将星令 |
| clear-24 | `cleared>=24` | 6 将星令 |
| clear-36 | `cleared>=36` | 8 将星令 + 3 玉璧 |
| collector | `unlockedUnits.length>=9` | 3 将星令 |
| armory | `ownedTools>=10 且 owned 中护符>=10` | 2 将星令 |
| endless-20 | `endlessBestWave>=20` ⚠ 实际只在守满 50 波胜利时达成 | 3 将星令 |
| endless-50 | `endlessBestWave>=50` | 5 将星令 + 3 玉璧 |

`claimAchievement(s,id)` 手动领取，不在 `recordBattle` 自动发放。

### 4.5 法印与残页

- `unlockSeal(s,index)`：要求 `chapterSeals>=1 && starTokens>=4`，扣 1 印 + 4 令，`seals[index]=1`。
- 效果：`seals[0]` → `applySkills` 生命上限 ×1.1、`aura +20`，另在 `Battle` 中作为 `sealAura`；`seals[1]` → 仅 `stageReward` 金币 ×1.2；`seals[2]` → 每日任务/每日军饷 ×1.25。
- 残页：`upgradeFragment(s,bossId)` 需 `fragments[bossId]>=2`、`fragLevels[bossId]<5`、`coins >= 180×(lv+1)`；扣 2 页与铜钱，等级 +1。战斗伤害乘区 `(1 + 0.1×fragLevels[bossId])`（仅对首领）。

### 4.6 将星抽签

- `drawBoon(s,rng)`：`starTokens>=1` 且存在 `skills[i]<5`；扣 1 令；从池中随机取 `min(3, pool.length)` 张（不重复）；推进任务 4；返回索引数组供 UI 展示。UI 放弃时返还 1 令（不撤销任务 4 进度）。
- `pickBoon(s,picks,id)`：需 `id ∈ picks`；`skills[id]=min(5,+1)`；推进任务 5。

---

## 5. 存档结构（`Save` / `Profile`）

```
Profile { version:1, active:0..2, slots: Save[3] }
Save {
  version:3, routeVersion:2, cleared:0..36,
  coins, jade, levels[9](1..20), unlockedUnits:number[], skills[23](0..5),
  loadout[5]（0–2 军械 id<10，3–4 护符 id≥10；空槽 -1；不得重复）,
  owned:number[]（军械 id + 护符 id）, ownedTools:number[],
  best[36], hardBest[36], nightmareBest[36]（秒）,
  music, sound, mild: boolean,
  seals[3](0/1), chapterSeals, starTokens, fragments[3], fragLevels[3](0..5),
  tutorial(0..8), xp, battles, wins, totalKills, bossKills,
  endlessBestWave(0..50), endlessBest(秒),
  daily { date:'YYYY-MM-DD', progress[6], claimed[6] },
  mailClaimed:string[], shopClaimed:string[], achievements:string[],
  codex { enemies:number[](<15), bosses:number[](<3) }
}
```

- 新档默认：`coins=0, jade=0, levels=[1×9], unlockedUnits=[0], skills=[0×23], loadout=[0,3,1,10,-1], owned=[0,1,3,10], ownedTools=[0,3,1], best/hardBest/nightmareBest=[0×36], seals=[0,0,0], chapterSeals=0, starTokens=0, fragments=[0,0,0], fragLevels=[0,0,0], tutorial=0, xp=0, battles=0, wins=0, totalKills=0, bossKills=0, endlessBestWave=0, endlessBest=0, daily=freshDaily(), 其余空`。
- 清洗：`restore()` 对所有数值做 `int(v,lo,hi)`（非有限数取 `lo`）；v3 的 `ownedTools` 始终并入初始三件；`owned` 只保留工具/护符中合法 id；`loadout` 校验类型、拥有、不重复，非法置 -1，全空则槽 0 补 0；`codex` 过滤越界；字符串数组只保留字符串，最多 100 项；`daily` 结构非法或跨日 → `freshDaily()`。
- `restoreProfile()`：有 `slots` 数组 → 逐档 `restore`、`active` clamp 到 0..2；否则若 `version` 为 2/3 的单档 Save → 放进 `slots[0]`；其余/异常 → 三档全新默认。
- 主程序（`main.ts`）：读 buffer 失败置 `readFailed`，本次会话不覆盖旧值；写后回读比对字符串，失败置 `pending`。
- v2 补偿：`coins += 300 × min(2, floor(cleared/12))`、`jade += floor(cleared/6)`；其余成长内容丢弃。

---

## 6. 扩展与维护指引

1. **改数值**：兵种/军械/护符/将星签/每日/邮件/市集/成就均在 `data.ts` / `meta.ts` 顶部数组；改完运行 `npm run check`、`npm test`、`npm run balance`（使用自动对局机器人，平衡断言在 `scripts/balance.mjs` 顶部）。
2. **加关卡**：在 `rows` 追加 `[id, name, mode, foes, seconds, coin, tier]` 并保证 36 回里 `chapter = floor(index/12)+1`、`tier = index%12+1`（`stages.map` 的生成口径）；若新增模式需同步 `Mode` 类型、`goals/goalText`、`resolveResult`、`Battle` 构造（baseX/初始资源/初始敌人）、UI `drawBattle`；当前文档/测试中的 36 回、三章定位按索引计算，扩关时要注意 `chapters` 与 `cleared` 截断、成就阈值。
3. **加兵种**：在 `units` 末尾追加，保持 `unitUnlockLevels` 同长；若要范围/特殊行为，需在 `Battle` 的 `ally`/`strike`/`spawn` 分支添加 `type` 判断；UI 兵种牌最多显示 9 个（`availableUnits`、数字键 1–9），加第 10 种需同步 HUD 布局。
4. **加军械/护符**：数组追加，护符 id 由 `talismanOffset+index` 得出；军械要生效必须在 `Battle.cast` 的 `switch` 增加分支并设置 `craft` 伤害、目标与冷却；护符读取在 `Battle` 的 `talis()` 与 `applySkills()`、`stageReward`、`recordBattle` 中。`items` 自动合并。
5. **加将星签**：`stars` 追加并选好 `cat`；在 `battle.ts/meta.ts` 对应公式加读取点；注意 `offerChoice` 候选池 `<3` 与 `drawBoon` 池 `<5` 的差异，以及 `Save.skills` 会按新长度 `map`（旧档读入时 `skills[i]` 缺失按 `lo=0`）。
6. **加每日/邮件/市集/成就**：`dailyTasks/mails/packs/achievementDefs` 各自追加后，要检查 `daily.progress` 的固定长度 6、`formatProgress` 的索引、`claimAllDaily` 循环、`recordProgress` 的调用点、`restore()` 的 `Array.from({length:6})`、UI 页的渲染上限（当前按固定 6 条任务与固定高度布局，扩展时需调卡片排布）。市集的 `limit` 与 `packReward` 文案在 `buyPack` 中对应处理。
7. **改 UI 布局/输入**：`ui.ts` 的 `drawXxx` + `press()` 坐标按钮一一对应（btns 数组按绘制顺序添加，命中逆序）；`update()` 负责键盘/按住移动/换路一次性键；`main.ts` 只负责把 pointer/keyboard 事件转给 UI 并处理平台生命周期。修改按钮后要检查 `tests/ui.test.mjs` 的坐标断言与 `tests/web.mjs` 的点击坐标。
8. **发布**：改动源码/素材后依次 `npm run build` →（可选冒烟）→ `npm run release`；`release.mjs` 的允许名单在文件顶部，新增小游戏素材需同时改 `build.mjs` 与 `release.mjs` 的正则。
9. **验证**：`npm run verify` 为完整链路；`scripts/balance.mjs` 里 `timingTargets` 只对前几关给出时间目标（其余为 `null`），`comparisons` 的 6 种策略标签是报告表头。

---

## 7. 口径差异与待办（⚠）

以下均在 README"已知限制"与 CHANGELOG"遗留问题"中有更完整说明；本文件只列与数值/数据维护相关的点：

1. **军械 5–9 不可施放**：`Battle.cast` 未实现；数据表/商店/配装仍把它们当作可用物品，购买前请留意。修复方式：在 `cast()` 增加分支（注意冷却、气耗、目标、`grantTrialSupplies`），或暂时从初始可购列表隐藏。
2. **通艺（9）、疾令（16）、奇兵（17）** 三签无读取点：修复需分别在气力扣除、攻击间隔、范围技触发判定中加入；否则应从抽签池剔除或修改描述。
3. **法印**：替天行道描述含气力但代码不加；劫富济贫不作用于无尽；替天巡检的"宝箱"系统不存在（代码只加每日奖励与军饷）。修改文案或补实现（`Battle.applySkills`、`settle(-1)` / `finishBattle` 的无尽奖励显示）。
4. **敌兵图鉴**：`codex.enemies` 无写入点，`seen` 用 `cleared>=6` 兜底；可在 `Battle` 首次生成某敌种时写回存档（需要把 codex 的更新从 Battle 暴露给 UI 持久化），或如实改文案。
5. **无尽**：`endlessBestWave` 只在胜利时更新；成就 `endless-20` 的条件实际需 50 波胜利才满足。可考虑在 `finishBattle` 失败分支也更新 `endlessBestWave`，并同步清理 `endlessBest` 的口径。`settle(-1)` 入账 `20+2×Σsign` 与结算面板显示 0 不一致；护符/法印加成也不作用于无尽，请确认是否设计意图。
6. **`mild` 设置字段**：存档中仍保留并参与 v2 迁移，但当前 `ui.ts`/`battle.ts` 不读取；`legacyKeys` 中 `spqb-snow-2` 未被主程序读取。若不需要可在后续版本清理或接入设置页。
7. **版本号**：`package.json`、`package-lock.json` 仍为 `0.3.0`；发布前需与文档/界面版本（v4.0.0 / v4.0）统一。
8. **测试口径**：`campaign.test.mjs`（六关/十二星/五阶）、`ui.test.mjs`（拖拽/暂停倒计时/失败重试按钮）、`camp.test.mjs`（旧确认层）、`road-*.test.mjs`（遗留 road 模块）、`battle.test.mjs` 部分用例与 v4 实现的口径关系需要测试代理确认；本文件所列数值以 `src/` 为准。
9. **`release.mjs` 不自动构建**、依赖 Windows `tar.exe`；`SPQB-playtest.zip` 与 `reports/longroad/manifest.csv` 需在最终构建后重跑。
10. **历史文档**：`docs/superpowers/` 下 v1.0 策划稿与 playable 计划属于早期设想，与当前 36 回三卷、九兵种、23 签的实现不同；已保留未改。
