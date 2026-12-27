import test from 'node:test'
import assert from 'node:assert/strict'
import { Camp } from '../src/camp.ts'
import { fresh, items, restore, settle, stars } from '../src/data.ts'

function firstClear(){
 const save=fresh()
 settle(save,0,24,[1,...save.skills.slice(1)])
 return save
}

function harness(save=firstClear()){
 const camp=new Camp()
 let regions=[]
 let text=[]
 let writes=0
 const messages=[]
 const c=new Proxy({
  fillText(label,x,y){text.push({label,x,y})}
 },{ get(target,key){return target[key]??(()=>{})} })
 const redraw=()=>{
  regions=[]
  text=[]
  camp.draw(c,save,(x,y,w,h,press)=>regions.push({x,y,w,h,press}),()=>writes++,message=>messages.push(message))
 }
 function find(x,y){
  return regions.toReversed().find(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)
 }
 function tap(x,y){
  const region=find(x,y)
  if(region)region.press()
  redraw()
  return !!region
 }
 function tapLabel(label){
  const entry=text.find(t=>t.label===label)
  assert.ok(entry,'找不到文本 '+label)
  assert.ok(tap(entry.x,entry.y),'该文本不可点击 '+label)
 }
 redraw()
 return {camp,save,messages,redraw,tap,tapLabel,find,get writes(){return writes},
  get text(){return text.map(t=>t.label)},get regions(){return regions.slice()}}
}

test('首通免费军械可以互换并移到空槽，加载存档后保留换槽结果',()=>{
 const h=harness()
 assert.deepEqual(h.save.loadout,[0,1,-1,-1,-1])
 h.tap(360,444)
 h.tap(770,368)
 assert.deepEqual(h.save.loadout,[-1,1,0,-1,-1])
 assert.deepEqual(restore(JSON.stringify(h.save)).loadout,h.save.loadout)
 h.tap(360,385)
 h.tap(770,368)
 assert.deepEqual(h.save.loadout,[-1,0,1,-1,-1])
 assert.equal(h.writes,2)
 h.tapLabel('卸下当前装备')
 assert.deepEqual(h.save.loadout,[-1,-1,1,-1,-1])
 assert.equal(h.writes,3)
})

test('首通可购入第一枚护符，再装备、换槽、卸下或卖出',()=>{
 const h=harness()
 h.tapLabel('仓库')
 h.tapLabel('购入  120 铜钱')
 assert.ok(h.text.includes('购入铁骨佩'))
 assert.ok(h.text.includes('支付 120 铜钱  ·  余 60 铜钱'))
 assert.equal(h.save.coins,180)
 assert.equal(h.writes,0)
 h.tapLabel('取消')
 assert.equal(h.save.coins,180)
 h.tapLabel('购入  120 铜钱')
 h.tapLabel('确认购入')
 assert.equal(h.save.coins,60)
 assert.ok(h.save.owned.includes(5))
 assert.equal(h.writes,1)
 h.tapLabel('编配')
 h.tap(342,548)
 assert.ok(h.tap(775,368))
 assert.equal(h.save.loadout[3],5)
 h.tap(341,605)
 assert.ok(h.tap(775,368))
 assert.deepEqual(h.save.loadout.slice(3),[-1,5])
 h.tapLabel('卸下当前装备')
 assert.deepEqual(h.save.loadout.slice(3),[-1,-1])
 assert.ok(h.tap(775,368))
 assert.equal(h.save.loadout[4],5)
 h.tapLabel('仓库')
 h.tapLabel('卖出  ＋60 铜钱')
 assert.ok(h.text.includes('将从护符二卸下并出售'))
 h.tapLabel('确认卖出')
 assert.equal(h.save.coins,120)
 assert.ok(!h.save.owned.includes(5))
 assert.deepEqual(h.save.loadout.slice(3),[-1,-1])
 assert.equal(h.writes,6)
})

test('交易确认期间仅确认层可点击，陈旧确认无法重复扣款',()=>{
 const h=harness()
 h.tapLabel('仓库')
 const first=h.find(290,370)
 const other=h.find(690,370)
 first.press()
 other.press()
 h.redraw()
 assert.ok(h.text.includes('购入铁骨佩'))
 assert.equal(h.find(860,215),undefined)
 const confirm=h.find(880,550)
 confirm.press()
 confirm.press()
 h.redraw()
 assert.equal(h.save.coins,60)
 assert.equal(h.writes,1)
 assert.ok(h.messages.includes('已购入铁骨佩'))
})

test('铜钱不足和最后一件在装军械的出售只显示返回',()=>{
 const h=harness(fresh())
 h.tapLabel('仓库')
 h.tapLabel('购入  120 铜钱')
 assert.ok(h.text.includes('还差 120 铜钱'))
 assert.equal(h.find(880,555),undefined)
 h.tapLabel('返回')
 assert.equal(h.writes,0)
 h.save.owned.push(3)
 h.save.loadout=[3,-1,-1,-1,-1]
 h.redraw()
 h.tapLabel('卖出  ＋130 铜钱')
 assert.ok(h.text.includes('请先换上另一件军械'))
 assert.equal(h.find(880,555),undefined)
 assert.ok(h.camp.dismiss())
 h.redraw()
 assert.equal(h.save.loadout[0],3)
 assert.ok(h.save.owned.includes(3))
 assert.equal(h.writes,0)
})

test('练兵先展示花费与双属性增幅，达到五阶或未解锁无法训练',()=>{
 const h=harness()
 h.tapLabel('练兵')
 h.tapLabel('训练 55 铜钱')
 assert.ok(h.text.includes('第 1 阶 → 第 2 阶   ·   生命、伤害 ＋0% → ＋11%'))
 h.tapLabel('确认训练')
 assert.equal(h.save.levels[0],2)
 assert.equal(h.save.coins,125)
 assert.equal(h.writes,1)
 assert.equal(h.find(1160,489),undefined)
 h.save.levels[0]=5
 h.redraw()
 assert.ok(h.text.includes('已达最高阶'))
 assert.equal(h.find(1160,310),undefined)
 assert.ok(h.text.includes('生命、伤害  ＋44%'))
})

test('将星页显示全部签与已点亮阶位，切页不会改动存档',()=>{
 const h=harness()
 const before=structuredClone(h.save)
 h.tapLabel('将星')
 assert.ok(stars.every(star=>h.text.includes(star.name)&&h.text.includes(star.desc)))
 assert.ok(h.text.includes('第 1 阶'))
 assert.equal(h.text.filter(text=>text==='未点亮').length,11)
 assert.equal(h.regions.length,4)
 assert.equal(h.writes,0)
 assert.deepEqual(h.save,before)
})

test('库存有铜钱变动时，已打开的确认层重新验证交易',()=>{
 const h=harness()
 h.tapLabel('仓库')
 h.tapLabel('购入  120 铜钱')
 const confirm=h.find(880,550)
 h.save.coins=0
 confirm.press()
 h.redraw()
 assert.equal(h.save.coins,0)
 assert.ok(!h.save.owned.includes(5))
 assert.equal(h.writes,0)
 assert.ok(h.messages.includes('购入失败，请检查仓库与铜钱'))
})

test('已拥有的九件物品与五个槽位在内容范围内均有触控区域',()=>{
 const save=firstClear()
 save.owned=items.map((_,index)=>index)
 const h=harness(save)
 for(const original of ['编配','仓库','练兵','将星']){
  if(original!=='编配')h.tapLabel(original)
  for(const hit of h.regions){
   assert.ok(hit.x>=130&&hit.x+hit.w<=1310)
   assert.ok(hit.y>=180&&hit.y+hit.h<=716)
   assert.ok(hit.w>=240&&hit.h>=53)
  }
 }
})
