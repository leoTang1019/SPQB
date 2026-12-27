import { stages, endlessStage, units, tools, talismans, stars, type Save, type Stage, talismanOffset, maxUnitLevel } from './data.ts'

export type Fighter = {
  id:number
  x:number
  lane:number
  hp:number
  max:number
  art:string
  attack:number
  moving:boolean
  facing:-1|1
  slow:number
  kind:'hero'|'unit'|'enemy'|'boss'
  type:number
  power:number
  reach:number
  speed:number
  interval:number
  wait:number
  station?:number
  burn?:number
  burnPower?:number
  poison?:number
  poisonPower?:number
}

export type BattleEffect = {
  kind:'pierce'|'frost'|'heal'|'recruit'|'fire'|'strike'|'warning'|'impact'|'spawn'|'star'|'lob'|'supply'
  x:number
  to:number
  lane:number
  radius:number
  life:number
  max:number
  text?:string
}

type Warning = { x:number, lane:number, radius:number, remaining:number, duration:number }
type Stats = { health:number, power:number, reach:number, speed:number, interval:number }
type Target = { x:number, hp:number }
type RoadWatch = { x:number, troops:number[] }

const stepTime=1/30
const lineCount=5
const postInterval=1000
const postCaptureTime=1.5
const commandReach=540
const trialGoal=60
const firepotType=5
const firepotRadius=76
const firepotFlightTicks=18
const clamp=(value:number,min:number,max:number)=>Math.min(max,Math.max(value,min))
const validIndex=(index:number,length:number)=>Number.isInteger(index)&&index>=0&&index<length
const distance=(a:Target,b:Target)=>Math.abs(a.x-b.x)
const enemies:Stats[]=[
  { health:73, power:17, reach:42, speed:92, interval:1.00 },
  { health:66, power:17, reach:209, speed:69, interval:1.17 },
  { health:109, power:26, reach:51, speed:68, interval:1.22 },
  { health:133, power:15, reach:47, speed:60, interval:1.12 },
  { health:87, power:18, reach:46, speed:127, interval:.88 },
  { health:71, power:19, reach:221, speed:67, interval:2.3 },
  { health:245, power:46, reach:58, speed:64, interval:1.35 }, // 6 重甲力士
  { health:48, power:28, reach:55, speed:137, interval:.67 }, // 7 影哨
  { health:520, power:0, reach:0, speed:0, interval:1 },      // 8 滚木拒马
  { health:72, power:39, reach:48, speed:110, interval:.82 }, // 9 掘子军
  { health:620, power:66, reach:78, speed:44, interval:1.85 }, // 10 巨汉
  { health:330, power:58, reach:68, speed:62, interval:1.22 }, // 11 重斧手
  { health:60, power:80, reach:42, speed:128, interval:1.7 }, // 12 火雷卒
  { health:700, power:24, reach:50, speed:38, interval:1.45 }, // 13 铁甲门板兵
  { health:190, power:43, reach:86, speed:94, interval:.95 }, // 14 长枪教头
]
const enemyArt=['blade','bow','pike','shield','bow','horn','shield','horse','shield','blade','shield','scimitar','horn','shield','pike']
const heroStats={ health:340, power:0, reach:0, speed:174, interval:0 }

export class Battle {
  readonly hard:boolean
  readonly index:number
  readonly stage:Stage
  readonly hero:Fighter
  readonly baseX:number
  readonly homeX=42
  readonly escortFinish:number
  readonly posts:{ x:number,taken:boolean }[]=[]
  reinforceX=this.homeX+53
  readonly defenseDuration=72
  readonly targetKills=trialGoal
  readonly maxBase:number
  readonly cart={ x:126, hp:420, max:420 }
  readonly cd=units.map(()=>0)
  readonly toolCd=[0,0,0]
  readonly skills:number[]
  readonly loadout:number[]
  readonly availableUnits:number
  allies:Fighter[]=[]
  enemies:Fighter[]=[]
  effects:BattleEffect[]=[]
  choices:number[]=[]
  food=0
  maxFood=0
  qi=0
  maxQi=0
  base:number
  tide=12
  time=0
  kills=0
  dir:-1|0|1=0
  result:'win'|'lose'|''=''
  reason=''
  aura=0
  bossPhase:0|1|2=0
  warning:Warning|null=null
  sound:(tag:string)=>void=()=>{}

  private selectedLane=0
  private rng:number
  private serial=0
  private ticks=0
  private accumulator=0
  private nextWave=0
  private wave=0
  private nextWatch=0
  private flagPressure=0
  private contestingPost=-1
  private gateRallied=false
  private totalEnemies=0
  private nextBossMove=0
  private nextBossPatrol=0
  private boss:Fighter|null=null
  private choicesMade=0
  private firstClear:boolean
  private unitLevels:number[]
  private talismans:number[]
  private readonly escortMarkers:number[]
  private passedEscortMarkers=0
  private firepots:{ x:number,lane:number,power:number,landTick:number }[]=[]
  private trialSupplies:{ x:number,lane:number }[]=[]
  private readonly difficulty:number
  private readonly road:ReadonlyArray<RoadWatch>
  private readonly bossName:string
  private readonly fragBonus:number
  private readonly sealAura:boolean

  constructor(index:number,save:Save,seed=1,hard=false,difficulty=0) {
    this.hard=hard
    if(index!==-1&&!validIndex(index,stages.length))throw new RangeError('未知战场')
    const level=Number.isFinite(difficulty)?clamp(Math.floor(difficulty),0,2):0
    this.difficulty=index===-1?0:(hard?Math.max(1,level):level)
    this.index=index
    this.stage=index===-1?endlessStage():stages[index]
    const chapter=this.stage.chapter
    this.baseX=this.stage.mode==='defense'?1150:this.stage.mode==='endless'?1500:this.stage.mode==='escort'?3300
      :this.stage.mode==='trial'?0:this.stage.mode==='boss'?3000+(chapter-1)*520:2500+(chapter-1)*550+this.stage.tier*55
    this.escortFinish=this.baseX-30
    for(let x=postInterval;x<this.baseX-500;x+=postInterval)this.posts.push({ x,taken:false })
    this.escortMarkers=this.stage.mode==='escort'?this.posts.map(post=>post.x-180).concat(this.escortFinish-710,this.escortFinish-350):[]
    this.rng=(seed>>>0)||1
    this.firstClear=index>=0&&index===save.cleared&&!this.difficulty
    this.unitLevels=units.map((_,i)=>clamp(Math.floor(Number(save.levels?.[i])||1),1,maxUnitLevel))
    this.skills=stars.map((_,i)=>clamp(Math.floor(Number(save.skills?.[i])||0),0,5))
    const gearCount=tools.length+talismans.length
    this.loadout=(Array.isArray(save.loadout)?save.loadout:[]).map((value,slot)=>{
      const limit=slot<3?tools.length:gearCount
      return Number.isInteger(value)&&value>=-1&&value<limit?value:-1
    })
    this.talismans=this.loadout.slice(3,5)
    this.availableUnits=1
    while(this.availableUnits<units.length&&save.unlockedUnits?.includes(this.availableUnits))this.availableUnits++
    this.selectedLane=this.stage.mode==='defense'?2:0
    this.hero=this.fighter('hero',0,'lin',this.stage.mode==='escort'?240:214,this.lane,heroStats)
    const gate=this.stage.mode==='raid'||this.stage.mode==='boss'||this.stage.mode==='endless'?this.stage.baseHealth:0
    this.base=this.maxBase=gate
    this.bossName=['陆虞候','青面兽 · 杨志','济州团练使 · 黄安'][this.stage.bossId??0]
    this.fragBonus=this.stage.bossId===undefined?0:(save.fragLevels?.[this.stage.bossId]||0)
    this.sealAura=!!save.seals?.[0]
    const watches=this.stage.mode==='raid'||this.stage.mode==='boss'?Math.min(6,2+Math.ceil(this.stage.tier/2)):0
    this.road=Array.from({length:watches},(_,i)=>({x:1080+i*Math.max(520,(this.baseX-1250)/Math.max(1,watches)),troops:this.enemyPool().slice(0,3)}))
    this.applySkills()
    this.food=Math.min(this.maxFood,this.stage.mode==='defense'?88:index===0?36:53)
    this.qi=Math.min(this.maxQi,56)
    switch(this.stage.mode){
      case 'raid': {
        const pool=this.enemyPool()
        this.spawnEnemy(pool[0],636,0,true)
        this.spawnEnemy(pool[1],785,0,true)
        this.spawnEnemy(pool[2],912,0,true)
        this.nextWave=13
        break
      }
      case 'trial':
      case 'endless':
        this.nextWave=.9
        break
      case 'escort':
        this.spawnEnemy(3,661,0,true)
        this.spawnEnemy(1,765,0,true)
        this.nextWave=Infinity
        break
      case 'defense':
        this.nextWave=.75
        break
      case 'boss':
        this.spawnEnemy(this.enemyPool()[0],625,0,true)
        this.spawnEnemy(this.enemyPool()[1],817,0,true)
        this.spawnEnemy(this.enemyPool()[2],1002,0,true)
        this.nextWave=13
        break
    }
  }

  get lane(){return this.selectedLane}

  set lane(value:number){this.switchLane(value)}

  get deadline(){return this.stage.seconds}

  get maxAllies(){return this.stage.allyLimit}

  get waveReached(){return this.wave}

  private talis(id:number){return this.talismans.includes(talismanOffset+id)}
  private enemyPool(){
    const c=this.stage.chapter
    if(c===1)return [0,1,3,4,2,5,6,7,8,9,10]
    if(c===2)return [0,1,2,3,4,5,6,7,8,9,10,11,12]
    return [1,2,4,6,7,8,9,10,11,12,13,14,3,0]
  }

  get captureProgress(){return Math.min(1,this.flagPressure/postCaptureTime)}

  switchLane(value:number){
    if(this.result||this.choices.length||!validIndex(value,this.stage.mode==='defense'?lineCount:1))return false
    this.selectedLane=this.hero.lane=value
    return true
  }

  summon(index:number){
    if(this.result||this.choices.length||!validIndex(index,this.availableUnits))return false
    const unit=units[index]
    if(this.cd[index]>1e-8||this.food+1e-8<unit.cost||this.allies.length>=this.maxAllies)return false
    this.food=Math.max(0,this.food-unit.cost)
    this.cd[index]=unit.cd*(1-.07*this.skills[12])
    const ally=this.fighter('unit',index,unit.art,this.reinforceX,this.lane,this.allyStats(index))
    this.allies.push(ally)
    this.effect('spawn',ally.x,ally.lane,40,.42)
    this.sound('summon')
    return true
  }

  cast(slot:number){
    if(this.result||this.choices.length||!validIndex(slot,3)||this.toolCd[slot]>1e-8)return false
    const toolIndex=this.loadout[slot]
    if(!validIndex(toolIndex,tools.length))return false
    const tool=tools[toolIndex]
    const qiCost=(toolIndex===8?60:tool.cost)*(1-.09*this.skills[9])
    if(this.qi+1e-8<qiCost)return false

    const hero=this.hero
    const talisman=1+.18*this.skills[22]
    const craft=(1+.13*this.skills[21])*(1+.18*this.skills[22])
    const seen=this.enemies.filter(enemy=>enemy.hp>0&&enemy.lane===this.lane)
      .sort((first,second)=>distance(first,hero)-distance(second,hero))
    const gateInReach=(reach:number)=>this.base>0&&distance(hero,{ x:this.baseX,hp:this.base })<=reach
    switch(toolIndex){
      case 0:{
        const reach=440
        const relative=(x:number)=>(x-hero.x)*hero.facing
        const targets=seen.filter(enemy=>relative(enemy.x)>=-44&&relative(enemy.x)<=reach)
        const hitsGate=gateInReach(reach)&&relative(this.baseX)>=-44
        if(!targets.length&&!hitsGate)return false
        const shield=targets.filter(enemy=>enemy.kind==='enemy'&&enemy.type===3&&relative(enemy.x)>=0&&enemy.facing!==hero.facing)
          .sort((first,second)=>relative(first.x)-relative(second.x))[0]
        for(const enemy of targets){
          const covered=shield&&enemy!==shield&&relative(enemy.x)>relative(shield.x)+12&&relative(enemy.x)<=relative(shield.x)+230
          this.damage(enemy,73*craft*(covered?.53:1))
        }
        if(hitsGate)this.base=Math.max(0,this.base-77*craft)
        this.effect('pierce',hero.x,this.lane,36,.44,clamp(hero.x+hero.facing*reach,this.homeX,this.rightEdge))
        break
      }
      case 1:{
        const group=[hero,...this.allies.filter(ally=>ally.lane===this.lane&&distance(ally,hero)<=235)]
          .filter(ally=>ally.hp>0&&ally.hp<ally.max)
        const treatsCart=this.stage.mode==='escort'&&this.cart.hp>0&&this.cart.hp<this.cart.max&&distance(this.cart,hero)<=235
        if(!group.length&&!treatsCart)return false
        for(const ally of group)ally.hp=Math.min(ally.max,ally.hp+(ally===hero?102:69)*craft)
        if(treatsCart)this.cart.hp=Math.min(this.cart.max,this.cart.hp+76*craft)
        this.effect('heal',hero.x,this.lane,235,.65)
        break
      }
      case 2:{
        if(this.allies.length>=this.maxAllies)return false
        const target=seen.find(enemy=>enemy.kind!=='boss'&&distance(hero,enemy)<=350)
        if(!target)return false
        this.enemies=this.enemies.filter(enemy=>enemy!==target)
        target.kind='unit'
        target.type=-1
        target.facing=1
        delete target.station
        target.hp=Math.min(target.max,Math.max(target.hp,target.max*.65))
        target.wait=0
        target.slow=0
        delete target.burn
        delete target.burnPower
        delete target.poison
        delete target.poisonPower
        this.allies.push(target)
        this.countDefeat(target)
        this.effect('recruit',target.x,this.lane,67,.78,hero.x)
        break
      }
      case 3:{
        const target=seen.find(enemy=>distance(hero,enemy)<=485)
        if(!target)return false
        this.damage(target,43*craft)
        target.slow=Math.max(target.slow,(target.kind==='boss'?1.6:3.7)*craft)
        this.effect('frost',target.x,this.lane,55,.73,hero.x)
        break
      }
      case 4:{
        const target=seen.find(enemy=>distance(hero,enemy)<=435)
        if(!target&&!gateInReach(435))return false
        const center=target?.x??this.baseX
        const radius=148
        for(const enemy of seen)if(Math.abs(enemy.x-center)<=radius)this.damage(enemy,111*craft)
        if(this.base>0&&Math.abs(this.baseX-center)<=radius)this.base=Math.max(0,this.base-119*craft)
        this.effect('fire',center,this.lane,radius,.77,hero.x)
        break
      }
      case 5:{
        const reach=315
        const relative=(x:number)=>(x-hero.x)*hero.facing
        const targets=seen.filter(enemy=>relative(enemy.x)>=-24&&relative(enemy.x)<=reach)
        if(!targets.length)return false
        for(const enemy of targets){
          this.damage(enemy,42*craft)
          if(enemy.hp<=0)continue
          enemy.burn=Math.max(enemy.burn??0,3)
          enemy.burnPower=Math.max(enemy.burnPower??0,15*craft)
        }
        this.effect('fire',clamp(hero.x+hero.facing*reach*.55,this.homeX,this.rightEdge),this.lane,reach*.62,.72,hero.x)
        break
      }
      case 6:{
        const target=seen.find(enemy=>distance(hero,enemy)<=470)
        if(!target&&!gateInReach(470))return false
        const center=target?.x??this.baseX
        const radius=176
        for(const enemy of seen)if(Math.abs(enemy.x-center)<=radius)this.damage(enemy,225*craft)
        if(this.base>0&&Math.abs(this.baseX-center)<=radius)this.base=Math.max(0,this.base-240*craft)
        this.effect('impact',center,this.lane,radius,.8,hero.x)
        break
      }
      case 7:{
        const radius=300
        const targets=seen.filter(enemy=>enemy.kind!=='boss'&&Math.abs(enemy.x-hero.x)<=radius)
        if(!targets.length)return false
        for(const enemy of targets){
          const direction=Math.sign(enemy.x-hero.x)||hero.facing
          enemy.x=clamp(enemy.x+direction*160,this.homeX,this.rightEdge)
        }
        this.effect('pierce',hero.x,this.lane,46,.36,clamp(hero.x+hero.facing*radius,this.homeX,this.rightEdge))
        break
      }
      case 8:{
        const amount=Math.min(36,this.maxFood-this.food)
        if(amount<1)return false
        this.food+=amount
        this.effect('supply',hero.x,this.lane,52,1.2,undefined,`粮草 +${Math.floor(amount)}`)
        break
      }
      case 9:{
        const reach=340
        const relative=(x:number)=>(x-hero.x)*hero.facing
        const targets=seen.filter(enemy=>relative(enemy.x)>=-20&&relative(enemy.x)<=reach)
        if(!targets.length)return false
        for(const enemy of targets){
          enemy.poison=Math.max(enemy.poison??0,4.2)
          enemy.poisonPower=Math.max(enemy.poisonPower??0,13*craft)
        }
        this.effect('pierce',hero.x,this.lane,28,.5,clamp(hero.x+hero.facing*reach,this.homeX,this.rightEdge))
        break
      }
      default:return false
    }
    this.hero.attack=1
    this.qi=Math.max(0,this.qi-qiCost)
    this.grantTrialSupplies()
    this.toolCd[slot]=tool.cd
    this.sound('skill')
    return true
  }

  choose(index:number){
    if(this.result||!this.choices.includes(index))return false
    this.choices=[]
    this.choicesMade++
    this.skills[index]=Math.min(5,this.skills[index]+1)
    this.applySkills()
    if(index===3)this.qi=Math.min(this.maxQi,this.qi+14)
    if(index===6)this.food=Math.min(this.maxFood,this.food+12)
    this.effect('star',this.hero.x,this.lane,72,1.1,undefined,stars[index].name)
    this.sound('star')
    return true
  }

  advance(dt:number){
    if(!Number.isFinite(dt)||dt<=0||this.result||this.choices.length)return
    this.accumulator+=dt
    while(this.accumulator>=stepTime-1e-9&&!this.result&&!this.choices.length){
      this.accumulator=Math.max(0,this.accumulator-stepTime)
      this.step()
    }
    if(this.result||this.choices.length)this.accumulator=0
  }

  private roll(){
    this.rng=(Math.imul(this.rng,1664525)+1013904223)>>>0
    return this.rng/4294967296
  }

  private effect(kind:BattleEffect['kind'],x:number,lane:number,radius:number,life:number,to=x,text?:string){
    this.effects.push({ kind,x,to,lane,radius,life,max:life,text })
  }

  private get rightEdge(){return this.baseX+65}

  private fighter(kind:Fighter['kind'],type:number,art:string,x:number,lane:number,stats:Stats):Fighter{
    return {
      id:++this.serial,kind,type,art,x:clamp(x,this.homeX,this.rightEdge),lane,
      hp:stats.health,max:stats.health,power:stats.power,reach:stats.reach,speed:stats.speed,interval:stats.interval,
      attack:0,moving:false,facing:kind==='enemy'||kind==='boss'?-1:1,wait:0,slow:0
    }
  }

  private applySkills(){
    const previous=this.hero.max
    const talisman=1+.18*this.skills[22]
    this.hero.max=(heroStats.health+30*this.skills[3]+(this.stage.chapter-1)*28)*(this.sealAura?1.1:1)*(1+(this.talis(3)?.18*talisman:0))
    this.hero.hp=Math.min(this.hero.max,this.hero.hp+this.hero.max-previous)
    this.maxQi=100+14*this.skills[7]+(this.talis(6)?24*talisman:0)
    this.maxFood=100+17*this.skills[11]+(this.talis(9)?32*talisman:0)
    this.hero.speed=heroStats.speed*(1+(this.talis(5)?.15*talisman:0))
    this.aura=196+18*this.skills[18]+(this.sealAura?20:0)
  }

  private allyStats(index:number):Stats{
    const u=units[index], boost=1+.11*(this.unitLevels[index]-1)
    return { health:u.hp*boost, power:u.power*boost, reach:u.reach, speed:u.speed, interval:u.interval }
  }

  private spawnEnemy(type:number,x:number,lane=0,stationed=false,elite=false){
    const source=enemies[clamp(type,0,enemies.length-1)]
    const endless=this.stage.mode==='endless'?1+Math.floor(Math.max(0,this.wave-1)/5)*.075:1
    const scale=this.stage.enemyScale*(1+.45*this.difficulty)*(elite?1.16:1)*endless
    const stats={...source,health:source.health*scale*(.95+.1*this.roll())*(elite?1.15:1),power:source.power*scale*(elite?1.18:1)}
    const enemy=this.fighter('enemy',type,enemyArt[type],x,lane,stats)
    if(this.hard||this.difficulty)enemy.speed*=1+.08*this.difficulty
    if(stationed)enemy.station=enemy.x
    this.enemies.push(enemy)
    this.totalEnemies++
    return enemy
  }

  private step(){
    this.time=++this.ticks/30
    const talisman=1+.18*this.skills[22]
    this.food=Math.min(this.maxFood,this.food+stepTime*(5.95+.83*this.skills[10]+(this.talis(8)?1.2*talisman:0)))
    this.qi=Math.min(this.maxQi,this.qi+stepTime*(4.45+.85*this.skills[8]+(this.talis(7)?1.22*talisman:0)))
    for(let i=0;i<this.cd.length;i++)this.cd[i]=Math.max(0,this.cd[i]-stepTime)
    for(let i=0;i<this.toolCd.length;i++)this.toolCd[i]=Math.max(0,this.toolCd[i]-stepTime)
    this.effects=this.effects.filter(effect=>(effect.life-=stepTime)>0)
    if(this.hero.hp>0)this.hero.hp=Math.min(this.hero.max,this.hero.hp+stepTime*1.85*this.skills[4]*(this.talis(4)?1+.18*talisman:1))
    this.updateRoadWatches()
    this.updateWaves()
    this.updateHero()
    for(const ally of this.allies)this.updateAlly(ally)
    this.landFirepots()
    this.tickAilments()
    this.updateBoss()
    for(const enemy of this.enemies)this.updateEnemy(enemy)
    this.allies=this.allies.filter(ally=>ally.hp>0)
    this.enemies=this.enemies.filter(enemy=>enemy.hp>0)
    this.updatePosts()
    if(this.stage.mode==='escort')this.updateCart()

    this.grantTrialSupplies()
    this.resolveResult()
    if(!this.result)this.offerChoice()
  }

  private prepare(fighter:Fighter){
    fighter.wait=Math.max(0,fighter.wait-stepTime)
    fighter.attack=Math.max(0,fighter.attack-stepTime/.27)
    fighter.slow=Math.max(0,fighter.slow-stepTime)
    fighter.moving=false
  }

  private move(fighter:Fighter,to:number){
    fighter.moving=Math.abs(to-fighter.x)>1e-8
    if(fighter.moving)fighter.facing=to>fighter.x?1:-1
    fighter.x=to
  }

  private closest(fighter:Fighter,group:Fighter[]){
    let closest:Fighter|undefined
    for(const other of group){
      if(other.hp<=0||other.lane!==fighter.lane)continue
      if(!closest||distance(fighter,other)<distance(fighter,closest))closest=other
    }
    return closest
  }

  private updateHero(){
    const hero=this.hero
    this.prepare(hero)
    if(hero.hp<=0)return
    if(this.dir){
      const proposed=hero.x+this.dir*hero.speed*(1+.09*this.skills[6])*stepTime
      let end=clamp(proposed,this.homeX,this.base>0?this.baseX-34:this.rightEdge)
      for(const enemy of this.enemies){
        if(enemy.hp<=0||enemy.lane!==hero.lane)continue
        const gap=(enemy.x-hero.x)*this.dir
        if(gap>=0&&gap<=39)end=hero.x
        else if(gap>39&&this.dir*(enemy.x-this.dir*39-end)<0)end=enemy.x-this.dir*39
      }
      this.move(hero,end)
      hero.facing=this.dir
    }
  }

  private inAura(ally:Fighter){
    return this.hero.hp>0&&ally.lane===this.hero.lane&&distance(ally,this.hero)<=this.aura
  }

  private walkToward(actor:Fighter,x:number,space:number,boost=1){
    const gap=x-actor.x
    if(Math.abs(gap)<=space)return
    const speed=actor.speed*(actor.slow>0?.45:1)*boost
    const shift=Math.min(speed*stepTime,Math.abs(gap)-space)*Math.sign(gap)
    const cap=actor.kind==='unit'&&this.posts.length&&shift>0
      ?Math.min(this.rightEdge,Math.max(actor.x,this.hero.x+commandReach))
      :this.rightEdge
    this.move(actor,clamp(actor.x+shift,this.homeX,cap))
  }

  private updateAlly(ally:Fighter){
    this.prepare(ally)
    if(ally.hp<=0)return
    if(this.stage.mode==='defense'&&ally.x>=this.rightEdge-7){
      ally.hp=0
      this.tide=Math.max(0,this.tide-1)
      this.effect('impact',this.rightEdge-7,ally.lane,54,.48,undefined,'突破敌门')
      return
    }
    const target=this.closest(ally,this.enemies)
    const aura=this.inAura(ally)
    if(aura&&ally.hp<ally.max)ally.hp=Math.min(ally.max,ally.hp+stepTime*(1.2*this.skills[19]))
    let damageBoost=aura?1.24+.12*this.skills[14]:1
    if(aura&&ally.hp<ally.max*.35)damageBoost*=1+.09*this.skills[20]
    const marchingSpeed=this.stage.mode==='escort'?.81:this.posts.length?.765:1
    const moveBoost=marchingSpeed*(aura?1+.045*this.skills[13]:1)
    const gateInRange=this.base>0&&Math.abs(this.baseX-ally.x)<=ally.reach
    if(target&&distance(ally,target)<=ally.reach&&ally.power>0){
      this.strike(ally,target,ally.power*damageBoost)
      if(ally.attack>.99){
        const sweep=ally.type===2||ally.type===5||ally.type===8||(aura&&this.skills[17]>0&&this.roll()<.09*this.skills[17])
        if(sweep)for(const enemy of this.enemies){
          if(enemy!==target&&enemy.lane===ally.lane&&enemy.hp>0&&distance(target,enemy)<84)this.damage(enemy,ally.power*damageBoost*.52)
        }
      }
    }else if(gateInRange){
      this.strikeGate(ally,damageBoost*(ally.type===2||ally.type===4?1.36:1))
    }else if(target){
      this.walkToward(ally,target.x,ally.reach,moveBoost)
    }else{
      const rally=this.base>0?this.baseX:this.stage.mode==='defense'?this.rightEdge:this.stage.mode==='escort'?Math.min(this.escortFinish-30,this.cart.x+257):this.baseX-70
      const spacing=this.stage.mode==='defense'?0:ally.reach
      if(ally.x<rally-spacing)this.walkToward(ally,rally,spacing,moveBoost)
    }
  }

  private updateEnemy(enemy:Fighter){
    this.prepare(enemy)
    if(enemy.hp<=0||enemy===this.boss&&this.warning)return
    if(this.stage.mode==='defense'&&enemy.x<=this.homeX+3){
      enemy.hp=0
      this.tide=Math.min(20,this.tide+1)
      this.effect('impact',this.homeX,enemy.lane,54,.48,undefined,'寨门告急')
      return
    }
    const ally=this.closest(enemy,this.allies)
    const hero=this.hero
    const heroGap=distance(hero,enemy)
    let target=ally
    if(hero.hp>0&&hero.lane===enemy.lane&&(!ally||heroGap+(hero.x<enemy.x?40:0)<distance(ally,enemy)))target=hero
    const canEngage=(x:number)=>enemy.station===undefined||Math.abs(x-enemy.station)<=310
    if(this.stage.mode==='escort'&&this.cart.hp>0&&canEngage(this.cart.x)&&(!target||!canEngage(target.x)||distance(enemy,this.cart)+18<distance(enemy,target))){
      if(distance(enemy,this.cart)<=enemy.reach){
        if(this.beginAttack(enemy,this.cart.x))this.cart.hp=Math.max(0,this.cart.hp-enemy.power*.91)
      }else this.walkToward(enemy,this.cart.x,enemy.reach)
      return
    }
    if(target&&canEngage(target.x)&&(this.stage.mode!=='defense'||distance(enemy,target)<295)){
      if(distance(enemy,target)<=enemy.reach){
        if(enemy.type===firepotType)this.throwFirepot(enemy,target)
        else this.strike(enemy,target,enemy.power*(enemy.kind==='boss'&&this.bossPhase===2?1.27:1))
      }
      else this.walkToward(enemy,target.x,enemy.reach)
    }else this.walkToward(enemy,enemy.station??this.homeX,0)
  }

  private throwFirepot(enemy:Fighter,target:Fighter){
    if(!this.beginAttack(enemy,target.x))return
    const x=target.x,lane=target.lane
    this.firepots.push({x,lane,power:enemy.power,landTick:this.ticks+firepotFlightTicks})
    this.effect('lob',enemy.x,lane,firepotRadius,firepotFlightTicks*stepTime,x)
  }

  private landFirepots(){
    while(this.firepots.length&&this.firepots[0].landTick<=this.ticks){
      const {x,lane,power}=this.firepots.shift()!
      for(const ally of [this.hero,...this.allies]){
        if(ally.lane===lane&&Math.abs(ally.x-x)<=firepotRadius)this.damage(ally,power)
      }
      this.effect('fire',x,lane,firepotRadius,.54)
    }
  }

  private tickAilments(){
    for(const enemy of this.enemies){
      if(enemy.hp<=0)continue
      if(enemy.burn&&enemy.burn>0){
        const dt=Math.min(stepTime,enemy.burn)
        enemy.burn=Math.max(0,enemy.burn-stepTime)
        this.damage(enemy,Math.max(0,enemy.burnPower??0)*dt)
        if(enemy.burn<=0)enemy.burnPower=0
      }
      if(enemy.hp>0&&enemy.poison&&enemy.poison>0){
        const dt=Math.min(stepTime,enemy.poison)
        enemy.poison=Math.max(0,enemy.poison-stepTime)
        this.damage(enemy,Math.max(0,enemy.poisonPower??0)*dt)
        if(enemy.poison<=0)enemy.poisonPower=0
      }
    }
  }

  private beginAttack(fighter:Fighter,targetX:number){
    if(Math.abs(targetX-fighter.x)>1e-8)fighter.facing=targetX>fighter.x?1:-1
    if(fighter.wait>1e-8)return false
    const haste=fighter.kind==='unit'&&this.inAura(fighter)?Math.max(.55,1-.08*this.skills[16]):1
    fighter.wait=fighter.interval*(fighter.slow>0?1.6:1)*haste
    fighter.attack=1
    return true
  }

  private strike(from:Fighter,to:Fighter,power:number){
    if(!this.beginAttack(from,to.x))return
    this.damage(to,power)
    if(from.reach>=160)this.effect('strike',from.x,from.lane,12,.16,to.x)
  }

  private strikeGate(from:Fighter,multiplier:number){
    if(this.beginAttack(from,this.baseX))this.base=Math.max(0,this.base-from.power*multiplier)
  }

  private damage(target:Fighter,power:number){
    if(target.hp<=0)return
    if(target===this.hero)power*=Math.pow(.90,this.skills[5])
    if(target.kind==='unit'&&this.inAura(target))power*=1-.06*this.skills[15]
    if(target.kind==='boss')power*=1+.1*this.fragBonus
    if(target.kind==='boss'&&this.bossPhase===2)power*=.91
    target.hp=Math.max(0,target.hp-power)
    if(target.hp>0||target.kind!=='enemy'&&target.kind!=='boss')return
    this.countDefeat(target)
    if(target.kind==='enemy'&&this.stage.mode==='raid'&&this.hero.hp>0&&distance(target,this.hero)<=this.aura+85)
      this.hero.hp=Math.min(this.hero.max,this.hero.hp+5)
  }

  private countDefeat(target:Fighter){
    this.kills++
    if(this.stage.mode==='trial'&&this.kills%15===0)this.trialSupplies.push({x:target.x,lane:target.lane})
  }

  private grantTrialSupplies(){
    for(const {x,lane} of this.trialSupplies){
      const useFood=this.food/this.maxFood<=this.qi/this.maxQi
      const amount=useFood?Math.min(30,this.maxFood-this.food):Math.min(26,this.maxQi-this.qi)
      if(useFood)this.food+=amount
      else this.qi+=amount
      const label=amount===0?'军需已满':`${useFood?'粮草':'气力'} +${Math.ceil(amount)}`
      this.effect('supply',x,lane,34,1.35,undefined,label)
    }
    this.trialSupplies.length=0
  }

  private get armyFront(){
    return this.allies.reduce((front,ally)=>Math.max(front,ally.x),this.hero.x)
  }

  private updateRoadWatches(){
    const watches=this.road
    const watch=watches[this.nextWatch]
    if(watch&&this.armyFront>=watch.x-440){
      this.nextWatch++
      for(const [i,type] of watch.troops.entries())this.spawnEnemy(type,watch.x+54*i,0,true)
      if(this.hard){
        this.spawnEnemy(this.nextWatch%2?firepotType:4,watch.x+220,0,true,true)
        if(this.stage.mode==='raid'&&this.nextWatch>1){
          const flank=Math.max(this.homeX,this.hero.x-300)
          this.spawnEnemy(4,flank,0,false,true)
          this.spawnEnemy(1,flank-35,0,false,true)
          this.effect('warning',flank,0,95,1.5,undefined,'后路伏兵')
        }
      }
      this.effect('warning',watch.x,0,82,.9,undefined,'前路驻军')
    }
    if(this.base>0&&!this.gateRallied&&this.base<=this.maxBase*.52){
      this.gateRallied=true
      const reserve=this.enemyPool().slice(0,5)
      for(const [i,type] of reserve.entries())this.spawnEnemy(type,this.baseX-82+i*35,0,false,true)
      this.effect('warning',this.baseX-76,0,108,1.2,undefined,'寨前精锐反扑')
    }
  }

  private updatePosts(){
    const hero=this.hero
    const post=this.posts.find(post=>!post.taken&&Math.abs(hero.x-post.x)<=135)
    const supports=post&&this.allies.some(ally=>Math.abs(ally.x-post.x)<=220)
    const contested=post&&this.enemies.some(enemy=>Math.abs(enemy.x-post.x)<=175)
    if(!post||!supports||contested||hero.hp<=0){
      this.flagPressure=0
      this.contestingPost=-1
    }else{
      if(this.contestingPost!==post.x){this.contestingPost=post.x;this.flagPressure=0}
      this.flagPressure+=stepTime
      if(this.flagPressure>=postCaptureTime-1e-8){
        post.taken=true
        const amount=Math.min(18,this.maxFood-this.food)
        this.food+=amount
        this.effect('supply',post.x,this.lane,68,1.6,undefined,amount>=1?`驿旗已夺 · 粮草 +${Math.floor(amount)}`:'驿旗已夺')
      }
    }
    const nearest=this.posts.reduce<{ x:number,taken:boolean }|undefined>((best,flag)=>
      flag.taken&&(!best||Math.abs(hero.x-flag.x)<Math.abs(hero.x-best.x))?flag:best,undefined)
    this.reinforceX=nearest?nearest.x-86:this.homeX+53
  }

  private updateWaves(){
    if(this.time+1e-8<this.nextWave)return
    if((this.stage.mode==='raid'||this.stage.mode==='boss')&&(this.bossPhase||this.base<=0)){this.nextWave=Infinity;return}
    if(this.stage.mode==='trial'&&this.totalEnemies>=trialGoal){this.nextWave=Infinity;return}
    const wave=++this.wave
    const pool=this.enemyPool()
    switch(this.stage.mode){
      case 'raid':
      case 'boss':{
        if(this.enemies.filter(enemy=>enemy.station===undefined).length<7){
          const start=Math.min(this.baseX+10,Math.max(this.homeX+545,this.armyFront+465))
          this.spawnEnemy(pool[wave%Math.min(3,pool.length)],start)
          this.spawnEnemy(pool[(wave+1)%Math.min(4,pool.length)],start+32)
          if(this.stage.tier>=3&&wave%2===0)this.spawnEnemy(pool[(wave+2)%pool.length],start+53,0,false,wave%4===0)
        }
        this.nextWave=this.time+Math.max(6.6,11.2-this.stage.chapter*.7-this.stage.tier*.25)*(this.hard?.8:1)+this.roll()*.7
        break
      }
      case 'trial':{
        const remaining=trialGoal-this.totalEnemies
        const types=pool.slice(0,Math.min(6,pool.length))
        for(let i=0;i<Math.min(6,remaining);i++){
          const behind=this.hard&&wave%2===0&&i<2
          this.spawnEnemy(types[(wave*2+i)%types.length],behind?this.homeX+55*i:Math.max(this.hero.x+380,this.baseX-75+i*25),0,false,behind)
        }
        if(this.hard&&wave%2===0)this.effect('warning',this.homeX+50,0,100,1.5,undefined,'左侧敌影')
        this.nextWave=this.time+(this.hard?3.45:4.15)+this.roll()*.7
        break
      }
      case 'defense':{
        const lane=(wave*2+2)%lineCount
        this.spawnEnemy(pool[wave%Math.min(5,pool.length)],this.baseX+32,lane)
        this.spawnEnemy(pool[(wave+2)%pool.length],this.rightEdge-2,lane)
        if(wave>=3)this.spawnEnemy(pool[(wave+1)%pool.length],this.baseX+46,(lane+1)%lineCount)
        if(wave>=(this.hard?5:7))this.spawnEnemy(pool[(wave+3)%pool.length],this.baseX+42,(lane+3)%lineCount)
        this.nextWave=this.time+Math.max(1.5,(this.hard?3.1:3.5)-this.stage.chapter*.12)+this.roll()*.55
        break
      }
      case 'endless':{
        if(wave>50){this.nextWave=Infinity;break}
        const count=wave<5?2:wave%5===0?4:3
        const elite=wave%5===0||this.hard&&wave%4===0
        for(let i=0;i<count;i++){
          const type=pool[(wave+i+Math.floor(wave/5))%pool.length]
          this.spawnEnemy(type,this.rightEdge-i*28,0,false,elite&&i===0)
        }
        if(wave%5===0)this.effect('warning',this.rightEdge-80,0,120,1.2,undefined,`第 ${wave} 波 · 精英压境`)
        this.nextWave=wave>=50?Infinity:this.time+(this.hard?2.9:3.6)+this.roll()*.45
        break
      }
    }
  }

  private updateCart(){
    const contested=this.enemies.some(enemy=>enemy.x>=this.cart.x-105&&enemy.x<=this.cart.x+117)
    if(!contested&&distance(this.hero,this.cart)<=267)this.cart.x=Math.min(this.escortFinish,this.cart.x+37.5*stepTime)
    if(this.cart.x>=this.escortMarkers[this.passedEscortMarkers]){
      this.passedEscortMarkers++
      this.spawnEnemy(4,this.cart.x-205)
      this.spawnEnemy(this.passedEscortMarkers%2===0?1:0,this.cart.x-171)
      if(this.hard)this.spawnEnemy(2,this.cart.x+355,0,false,true)
      this.effect('warning',this.cart.x-185,0,110,.85,undefined,'后路伏兵')
    }
  }

  private updateBoss(){
    if(this.stage.mode!=='boss')return
    if(this.base<=0&&!this.boss){
      this.bossPhase=1
      const bossStats={ health:2200+this.stage.chapter*850+this.stage.tier*180, power:38+this.stage.chapter*8, reach:78, speed:58+this.stage.chapter*3, interval:1.04 }
      this.boss=this.fighter('boss',-1,'yang',this.baseX,0,bossStats)
      this.enemies.push(this.boss)
      this.nextWave=Infinity
      this.nextBossMove=this.time+3.7
      this.nextBossPatrol=this.time+8.5
      this.effect('warning',this.baseX,0,80,1.1,undefined,`${this.bossName}出阵`)
    }
    if(!this.boss||this.boss.hp<=0){this.warning=null;return}
    if(this.time>=this.nextBossPatrol){
      if(this.enemies.length<7){
      this.spawnEnemy(4,Math.max(this.homeX,this.boss.x-275),0,false,true)
        this.spawnEnemy(this.bossPhase===2?this.enemyPool()[2]:this.enemyPool()[1],this.rightEdge,0,false,true)
      }
      this.nextBossPatrol=this.time+(this.bossPhase===2?8.6:11)*(this.hard?.78:1)
    }
    if(this.bossPhase===1&&this.boss.hp<=this.boss.max*.5){
      this.bossPhase=2
      this.boss.speed+=18
      this.spawnEnemy(2,this.baseX+54,0,false,true)
      this.spawnEnemy(4,this.rightEdge-2,0,false,true)
      this.effect('warning',this.boss.x,0,130,1.05,undefined,`${this.bossName}变阵`)
      this.nextBossMove=Math.min(this.nextBossMove,this.time+1.2)
    }
    if(this.warning){
      this.warning.remaining=Math.max(0,this.warning.remaining-stepTime)
      if(this.warning.remaining<=1e-8){
        const { x,lane,radius }=this.warning
        for(const ally of [this.hero,...this.allies])if(ally.lane===lane&&Math.abs(ally.x-x)<=radius)
          this.damage(ally,(this.bossPhase===2?106:80)*(ally===this.hero?1:.65))
        this.boss.attack=1
        this.effect('impact',x,lane,radius,.56)
        this.warning=null
        this.nextBossMove=this.time+(this.bossPhase===2?3.85:5.7)
      }
    }else if(this.time+1e-8>=this.nextBossMove){
      const duration=this.bossPhase===2?1.34:1.7
      this.warning={ x:this.hero.x,lane:this.hero.lane,radius:this.bossPhase===2?148:113,remaining:duration,duration }
    }
  }

  private resolveResult(){
    if(this.hero.hp<=0){this.finish('lose','林冲力竭');return}
    switch(this.stage.mode){
      case 'raid':
        if(this.base<=0&&(this.index!==0||!this.enemies.length))this.finish('win',this.index===0?'寨门已破，追兵尽退':'攻破敌营')
        break
      case 'trial':
        if(this.kills>=trialGoal)this.finish('win','六十名试炼敌兵尽退')
        break
      case 'escort':
        if(this.cart.hp<=0)this.finish('lose','粮车被敌军截毁')
        else if(this.cart.x>=this.escortFinish)this.finish('win','粮车安全抵达')
        break
      case 'defense':
        if(this.tide>=20)this.finish('lose','五门失守')
        else if(this.tide<=0)this.finish('win','寨门守住，攻势已平')
        break
      case 'boss':
        if(this.boss&&this.boss.hp<=0)this.finish('win',`击退${this.bossName}`)
        break
      case 'endless':
        if(this.wave>=50&&this.enemies.length===0)this.finish('win','五十波尽退，水泊安然')
        break
    }
    if(!this.result&&this.time>=this.deadline)this.finish('lose','时限已到')
  }

  private finish(result:'win'|'lose',reason:string){
    this.result=result
    this.reason=reason
    this.dir=0
    this.warning=null
    this.firepots.length=0
    this.trialSupplies.length=0
    for(const ally of [this.hero,...this.allies,...this.enemies])ally.moving=false
    this.sound(result)
  }

  private offerChoice(){
    if(!this.firstClear||this.choicesMade>=(this.index===0?1:2))return
    const second=this.choicesMade===1
    let ready=false
    switch(this.stage.mode){
      case 'raid': ready=this.kills>=(second?12:4)||this.base<=this.maxBase*(second?.34:.73);break
      case 'trial': ready=this.kills>=(second?37:14);break
      case 'escort': ready=this.cart.x>=126+(this.escortFinish-126)*(second?.68:.29);break
      case 'defense': ready=second?this.time>=21||this.tide<=4:this.time>=12||this.tide<=7;break
      case 'boss':
        ready=second?!!this.boss&&this.boss.hp<=this.boss.max*.81:this.base<=this.maxBase*.62
        break
    }
    if(!ready)return
    const pool=stars.map((_,index)=>index).filter(index=>this.skills[index]<3)
    while(pool.length&&this.choices.length<3){
      const index=Math.floor(this.roll()*pool.length)
      this.choices.push(pool.splice(index,1)[0])
    }
  }
}
