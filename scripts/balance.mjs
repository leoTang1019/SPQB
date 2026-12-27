import assert from 'node:assert/strict'
import { fresh, settle, stages, units, buy, equip, train } from '../src/data.ts'
import { run } from '../tests/playthrough.mjs'

const seeds=Array.from({length:20},(_,index)=>index+1)
const campaigns=seeds.map(seed=>({ seed,save:fresh() }))
const failures=[]
const comparisons=[['army-tools','刀兵＋前进＋军械'],['army','刀兵＋前进'],['unarmed','主动无军械'],['army-idle','只招刀兵'],['forward','只前进'],['idle','挂机']]
const timingTargets=[[55,90],[75,120],null,[90,125],null,[85,125]]
const fraction=count=>`${count}/${seeds.length}`
const span=(values,format)=>values.length?`${format(Math.min(...values))}–${format(Math.max(...values))}`:'—'
const median=values=>{
 const ordered=[...values].sort((a,b)=>a-b)
 return (ordered[Math.floor((ordered.length-1)/2)]+ordered[Math.floor(ordered.length/2)])/2
}
console.log(['关卡','主动首战','主动含重试',...comparisons.map(([,label])=>label),'用时范围（中位）','林冲剩余生命','目标'].join(' | '))
for(const [index,stage] of stages.entries()){
 const results=[]
 const otherWins=comparisons.map(()=>0)
 let firstWins=0
 for(const { seed,save } of campaigns){
  if(save.cleared!==index)continue
  for(const [i,[strategy]] of comparisons.entries()){
   if(run(save,index,seed,strategy).battle.result==='win')otherWins[i]++
  }
  let attempt=run(save,index,seed)
  if(attempt.battle.result==='win')firstWins++
  for(let retry=1;retry<=2&&attempt.battle.result!=='win';retry++){
   attempt=run(save,index,seed+retry*seeds.length)
  }
  const { battle }=attempt
  results.push(attempt)
  if(battle.result==='win'){
   if(!settle(save,index,battle.time,battle.skills))failures.push(`种子 ${seed} · ${stage.name} 首通未入档`)
  }else failures.push(`种子 ${seed} · ${stage.name} ${battle.reason}（${battle.time.toFixed(1)}秒、粮车 ${battle.cart.hp.toFixed(0)}、潮位 ${battle.tide.toFixed(1)}、击退 ${battle.kills}）`)
 }
 const wins=results.filter(({battle})=>battle.result==='win')
 const winTimes=wins.map(({battle})=>battle.time)
 const midpoint=median(winTimes)
 const timeRange=winTimes.length?`${span(winTimes,time=>time.toFixed(1)+'秒')}（${midpoint.toFixed(1)}秒）`:'—'
 const heroRange=span(wins.map(({battle})=>battle.hero.hp/battle.hero.max),ratio=>Math.round(100*ratio)+'%')
 const goal=stage.mode==='escort'?span(wins.map(({battle})=>battle.cart.hp/battle.cart.max),ratio=>Math.round(100*ratio)+'%粮车'):
  stage.mode==='boss'?span(wins.map(({metrics})=>metrics.bossSweeps),count=>count+'次预警'):
  stage.mode==='defense'?span(wins.map(({metrics})=>metrics.lanes.size),count=>count+'道用兵'):
  stage.mode==='trial'?span(wins.map(({battle})=>battle.kills),kills=>kills+'击退'):'营门攻破'
 console.log([stage.name,...[firstWins,wins.length,...otherWins].map(fraction),timeRange,heroRange,goal].join(' | '))
 if(firstWins<18)failures.push(`${stage.name} 主动首战低于 18/20`)
 if(otherWins.slice(-3).some(Boolean))failures.push(`${stage.name} 消极策略胜出`)
 const target=timingTargets[index]
 if(target&&(midpoint<target[0]||midpoint>target[1]))failures.push(`${stage.name} 主动中位用时偏离目标 ${target.join('–')} 秒`)
}
console.log('\n通关后以五阶兵重玩 | 原地只招短刀步卒')
for(const [index,stage] of stages.entries()){
 const wins=campaigns.filter(({seed,save})=>save.cleared===stages.length&&
  run({...save,levels:units.map(()=>5)},index,seed,'army-idle').battle.result==='win').length
 console.log(`${stage.name} | ${fraction(wins)}`)
 if(wins)failures.push(`${stage.name} 通关后原地只招满级短刀步卒胜出`)
}
// Repeat challenges using only the 1,920 copper awarded by the six real clears.
const geared=campaigns.map(({seed,save:source})=>{
 const save=structuredClone(source)
 for(const unit of [0,1])while(save.levels[unit]<5)assert.ok(train(save,unit))
 for(const id of [5,7]){assert.ok(buy(save,id));assert.ok(equip(save,id===5?3:4,id))}
 assert.equal(save.coins,440)
 return {seed,save}
})
console.log('\n险战 | 未练兵主动 | 训练刀弩并装两护符 | 同配装持续前进＋短刀＋军械 | 同配装主动无军械')
for(const [i,stage] of stages.entries()){
 const count=(sets,strategy)=>sets.filter(({seed,save})=>run(save,i,seed,strategy,true).battle.result==='win').length
 const normal=count(campaigns,'tactical'),trained=count(geared,'tactical'),rush=count(geared,'army-tools'),noTools=count(geared,'unarmed')
 console.log([stage.name,...[normal,trained,rush,noTools].map(fraction)].join(' | '))
 if(!trained)failures.push(stage.name+' 训练后仍无险战通关样本')
 if([0,1,3,5].includes(i)&&rush>10)failures.push(stage.name+' 盲目冲锋在长图险战胜率过高')
}
if(failures.length)console.error(failures.join('\n'))
assert.equal(failures.length,0,'平衡验证存在失败')
assert.ok(campaigns.every(({save})=>save.cleared===stages.length))
