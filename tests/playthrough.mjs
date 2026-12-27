import { Battle } from '../src/battle.ts'
import { stages, tools } from '../src/data.ts'

const heroPriority=[10,8,14,19,22,13,20,21,9,7,18,11,3,4,12,5,6,16,17,1,2,0,15]
const direction=(from,to)=>Math.abs(from-to)<=11?0:from<to?1:-1
const closest=(fighters,x)=>fighters.reduce((nearest,a)=>!nearest||Math.abs(a.x-x)<Math.abs(nearest.x-x)?a:nearest,undefined)

function armory(b){
 const hero=b.hero
 const nearby=b.enemies.filter(e=>e.lane===b.lane&&e.hp>0)
 const offensiveTargets=nearby.filter(e=>(e.x-hero.x)*hero.facing>=-44&&Math.abs(e.x-hero.x)<=440)
 const close=closest(nearby,hero.x)
 const gap=close?Math.abs(close.x-hero.x):Infinity
 const toolsReady=b.loadout.slice(0,3)
 // Tool ids follow src/data.ts: 0 spear, 1 heal, 2 recruit, 3 dart, 4 thunder,
 // 5 fire, 6 bomb, 7 wind, 8 grain, 9 poison.
 const heal=toolsReady.indexOf(1)
 const cartDmg=b.stage.mode==='escort'&&b.cart.hp<b.cart.max*.81
 const hurt=hero.hp<hero.max*.76||cartDmg
 if(heal!==-1&&hurt&&b.qi>=tools[1].cost)b.cast(heal)
 const reserve=heal!==-1&&hurt&&b.toolCd[heal]<=.01?tools[1].cost:0
 for(let slot=0;slot<3;slot++){
  const tool=toolsReady[slot]
  if(tool<0||tool===1)continue
  const affordable=b.qi>=tools[tool].cost+reserve
  if(tool===0&&(offensiveTargets.length>=2||gap<240||b.base>0&&b.baseX-hero.x<410))b.cast(slot)
  else if(tool===2&&gap<=350&&affordable)b.cast(slot)
  else if([3,4,5,6,9].includes(tool)&&gap<=330&&affordable)b.cast(slot)
  else if(tool===7&&gap<=135&&affordable)b.cast(slot)
  else if(tool===8&&b.food<b.maxFood*.5&&affordable)b.cast(slot)
 }
}

function defend(b){
 const edge=b.baseX+65
 const laneStats=Array.from({length:5},(_,lane)=>{
  const enemies=b.enemies.filter(e=>e.lane===lane)
  const allies=b.allies.filter(a=>a.lane===lane)
  const front=enemies.reduce((x,e)=>Math.min(x,e.x),edge)
  const score=enemies.length*1.8+(edge-front)/176-allies.length*2.55
  return { lane,enemies,allies,front,score }
 })
 const opening=laneStats.filter(row=>row.enemies.length||b.time<12).sort((a,b)=>b.score-a.score)
 for(const row of opening){
  if(row.allies.length>=3)continue
  b.switchLane(row.lane)
  const choices=Array.from({length:b.availableUnits},(_,i)=>b.availableUnits-1-i)
  if(choices.some(type=>b.summon(type)))break
 }
 const danger=laneStats.filter(row=>row.enemies.length).sort((a,b)=>{
  const pressure=row=>row.score+(row.front<435?3:0)
  return pressure(b)-pressure(a)
 })[0]
 if(danger)b.switchLane(danger.lane)
 b.dir=direction(b.hero.x,Math.max(175,Math.min(580,(danger?.front??520)-135)))
 if(b.hero.hp<b.hero.max*.47&&danger?.allies.length)b.dir=-1
}

function attack(b){
 const hero=b.hero
 const vanguard=Math.max(b.reinforceX+55,...b.allies.map(a=>a.x))
 const frontlineTypes=b.allies.filter(a=>[0,2,3].includes(a.type))
 const archers=b.allies.filter(a=>a.type===1).length
 const types=Array.from({length:b.availableUnits},(_,i)=>b.availableUnits-1-i)
 if(!types.some(type=>b.summon(type)))b.summon(0)
 if(b.warning){
  const left=b.warning.x-b.warning.radius-22
  const right=b.warning.x+b.warning.radius+22
  if(hero.x<left||hero.x>right)b.dir=0
  else{
   const leftRoom=left>b.homeX
   const blocked=b.enemies.some(enemy=>enemy.x<hero.x&&enemy.x>left)
   b.dir=leftRoom&&!blocked||right>b.baseX+65?-1:1
  }
  return
 }
 let target=Math.min(b.baseX-56,Math.max(214,vanguard-48))
 if(b.stage.mode==='escort'){
  const rear=b.enemies.find(e=>e.x<b.cart.x-12&&Math.abs(e.x-b.cart.x)<238)
  target=rear&&b.cart.x-hero.x<205?rear.x+72:Math.min(b.escortFinish,b.cart.x+150,vanguard+68)
 }else if(b.stage.mode==='trial'){
  const enemy=closest(b.enemies,hero.x)
  if(enemy)target=Math.min(target,enemy.x-57)
 }else if(b.bossPhase){
  const boss=b.enemies.find(enemy=>enemy.kind==='boss')
  if(boss)target=Math.min(target,boss.x-132)
 }
 const flag=b.posts.find(flag=>!flag.taken&&Math.abs(hero.x-flag.x)<175)
 if(flag&&Math.abs(target-flag.x)<295&&b.enemies.every(enemy=>Math.abs(enemy.x-flag.x)>175))target=flag.x
 if(hero.hp<hero.max*.41&&b.allies.length>=2){
  const guard=frontlineTypes.filter(a=>a.x<=hero.x+30).reduce((x,a)=>Math.max(x,a.x),b.homeX+48)
  target=Math.min(target,Math.max(b.stage.mode==='escort'?b.cart.x-48:b.homeX+48,guard-67))
 }
 b.dir=direction(hero.x,target)
}

export function playStep(b,useTools=true){
 if(b.stage.mode==='defense'||b.stage.mode==='endless')defend(b)
 else attack(b)
 if(useTools)armory(b)
}

export function run(save,index,seed=1,strategy='tactical',hard=false,difficulty=0){
 if(!Number.isInteger(index)||index<-1||index>=stages.length)throw new RangeError('未知关卡')
 const b=new Battle(index,save,seed,hard,difficulty)
 const metrics={ choiceCount:0,summons:0,bossSweeps:0,castCount:0,lanes:new Set(),minHero:1 }
 b.sound=tag=>{
  if(tag==='summon'){metrics.summons++;metrics.lanes.add(b.lane)}
  if(tag==='skill')metrics.castCount++
 }
 let warned=false
 let guard=0
 while(!b.result&&++guard<=30000){
  if(b.choices.length){
   const choice=heroPriority.find(i=>b.choices.includes(i))
   if(b.choose(choice))metrics.choiceCount++
  }
  if(strategy==='tactical'||strategy==='unarmed'){
   playStep(b,strategy==='tactical')
  }else if(strategy==='forward')b.dir=1
  else if(strategy==='army'||strategy==='army-tools'){
   b.dir=1
   b.summon(0)
   if(strategy==='army-tools')armory(b)
  }else if(strategy==='army-idle'){
   b.summon(0)
  }
  b.advance(.1)
  if(b.warning&&!warned)metrics.bossSweeps++
  warned=!!b.warning
  metrics.minHero=Math.min(metrics.minHero,b.hero.hp/b.hero.max)
 }
 return { battle:b,metrics,guard }
}
