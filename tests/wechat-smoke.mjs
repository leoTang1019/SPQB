import {readFileSync,existsSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'

const bundle=readFileSync('wechat/game.js','utf8')
const asset=path=>{
 assert.ok(existsSync('wechat/'+path),`Missing WeChat asset: ${path}`)
 return path
}

function memoryStorage(initial=''){
 const data=new Map()
 const store={
  initial,data,gets:0,sets:0,failRead:false,failWrite:false,
  get(key){
   store.gets++
   if(store.failRead)throw new Error('mock storage read failed')
   return data.has(key)?data.get(key):store.initial
  },
  set(key,value){
   store.sets++
   if(store.failWrite)throw new Error('mock storage write failed')
   data.set(key,value)
  }
 }
 return store
}

async function boot({store=memoryStorage()}={}){
 const labels=[],ops=[],audio=[],played=[],hooks={}
 let next,clock=100
 const plain=value=>{
  if(value===null||value===undefined)return value
  const type=typeof value
  if(type==='number'||type==='string'||type==='boolean')return value
  if(Array.isArray(value))return value.map(plain)
  return `[${type}]`
 }
 const record=(name,args)=>ops.push([name,...args.map(plain)])
 const gradient=()=>({addColorStop(){}})
 const canvas={width:0,height:0,getContext:()=>ctx}
 const ctx=new Proxy({canvas},{
  get(target,key){
   if(key==='fillText')return (text,...args)=>{
    labels.push(text)
    record('fillText',[text,...args])
   }
   if(key==='createLinearGradient'||key==='createRadialGradient')return gradient
   if(key==='measureText')return text=>({width:String(text).length*12})
   if(typeof key==='symbol')return target[key]
   if(key in target)return target[key]
   return (...args)=>{record(key,args)}
  },
  set(target,key,value){
   target[key]=value
   ops.push(['set:'+String(key),plain(value)])
   return true
  }
 })
 const wx={
  getWindowInfo:()=>({windowWidth:1440,windowHeight:810,pixelRatio:1}),
  getSystemInfoSync:()=>({windowWidth:1440,windowHeight:810,pixelRatio:1}),
  getStorageSync:key=>store.get(key),
  setStorageSync:(key,value)=>store.set(key,value),
  createCanvas:()=>canvas,
  createImage:()=>({
   onload:null,onerror:null,
   set src(path){
    asset(path)
    this.onload?.()
   }
  }),
  createInnerAudioContext:()=>{
   const a={
    src:'',loop:false,volume:1,paused:true,
    stop(){this.paused=true},
    pause(){this.paused=true},
    play(){
     this.paused=false
     played.push(this.src)
     return Promise.resolve()
    }
   }
   audio.push(a)
   return a
  }
 }
 for(const name of ['TouchStart','TouchMove','TouchEnd','TouchCancel','Hide','Show','WindowResize','AudioInterruptionBegin','AudioInterruptionEnd']){
  wx['on'+name]=callback=>{hooks[name]=callback}
 }
 const math=Object.create(Math)
 let seed=0x1234abcd
 math.random=()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed/4294967296
 }
 runInNewContext(bundle,{wx,console,requestAnimationFrame:callback=>{next=callback},Math:math})
 await new Promise(resolve=>setImmediate(resolve))
 assert.equal(typeof next,'function','bundle did not schedule its first frame')
 const touch=(name,x,y,identifier=1)=>{
  hooks[name]({changedTouches:[{identifier,pageX:x,pageY:y}]})
 }
 const tap=(x,y,identifier=1)=>{
  touch('TouchStart',x,y,identifier)
  touch('TouchEnd',x,y,identifier)
 }
 const frame=(dt=50)=>{
  assert.equal(typeof next,'function','animation frame callback was lost')
  labels.length=0
  ops.length=0
  next(clock+=dt)
  return JSON.stringify(ops)
 }
 const music=()=>audio.filter(a=>a.loop&&!a.paused).map(a=>a.src)
 return {labels,hooks,audio,played,store,touch,tap,frame,music}
}

const app=await boot()
app.frame()
assert.ok(app.labels.includes('踏雪上山'),'startup should draw the new home call to action')

app.tap(552,683)
app.frame()
assert.ok(app.labels.includes('行军要诀'),'should open the new help screen')
assert.ok(app.labels.includes('音乐   开'),'help should show the music toggle as on')
assert.deepEqual(app.music(),['art/harbor.mp3'])

app.hooks.AudioInterruptionBegin()
assert.deepEqual(app.music(),[],'audio interruption should pause music')
app.frame()
assert.deepEqual(app.music(),[],'music should stay paused during interruption')
app.hooks.AudioInterruptionEnd()
assert.deepEqual(app.music(),['art/harbor.mp3'],'music should resume after interruption')
app.frame()

app.tap(709,642)
app.frame()
assert.ok(app.labels.includes('音乐   关'),'help music toggle should show off')
assert.deepEqual(app.music(),[],'muting should pause music')
app.tap(709,642)
app.frame()
assert.ok(app.labels.includes('音乐   开'),'help music toggle should show on again')
assert.deepEqual(app.music(),['art/harbor.mp3'],'unmuting should resume music')

app.tap(203,123)
app.frame()
assert.ok(app.labels.includes('踏雪上山'))
app.tap(451,575)
assert.deepEqual(app.music(),['art/march.mp3'],'starting battle should switch to march music')
app.frame()
assert.ok(app.labels.includes('林冲'))

app.hooks.Hide()
assert.deepEqual(app.music(),[],'hiding should pause battle music')
app.frame()
assert.ok(app.labels.includes('暂歇片刻'),'hiding during battle should open the pause overlay')
app.hooks.Show()
assert.deepEqual(app.music(),[],'showing should not bypass the pause overlay')
app.frame()
assert.ok(app.labels.includes('暂歇片刻'))
app.tap(965,480)
assert.deepEqual(app.music(),['art/march.mp3'],'continuing should resume march music')
app.frame()
assert.ok(app.labels.includes('3'),'continuing should show the new pause countdown')
assert.ok(!app.labels.includes('暂歇片刻'))

assert.equal(app.audio.filter(a=>a.loop).length,2,'music should reuse harbor and march contexts')
for(const path of app.played)asset(path)

const advance=(run,count)=>{
 let snapshot=''
 for(let i=0;i<count;i++)snapshot=run.frame()
 return snapshot
}

async function battleProbe(control){
 const run=await boot()
 run.frame()
 run.tap(451,575)
 run.frame()
 return control(run)
}

const idle=await battleProbe(run=>advance(run,12))
const rightward=await battleProbe(run=>{
 run.touch('TouchStart',227,709)
 return advance(run,12)
})
const leftward=await battleProbe(run=>{
 run.touch('TouchStart',86,709)
 return advance(run,12)
})
assert.notEqual(rightward,idle,'right arrow should change the battlefield drawing')
assert.notEqual(leftward,idle,'left arrow should change the battlefield drawing')
assert.notEqual(rightward,leftward,'left and right movement should draw differently')

const heldRight=await battleProbe(run=>{
 run.touch('TouchStart',227,709)
 return advance(run,24)
})
const reversed=await battleProbe(run=>{
 run.touch('TouchStart',227,709)
 advance(run,12)
 run.touch('TouchMove',113,715)
 return advance(run,12)
})
assert.notEqual(reversed,heldRight,'dragging to the left half should reverse the held direction')

const cancelled=await battleProbe(run=>{
 run.touch('TouchStart',227,709)
 advance(run,12)
 run.touch('TouchCancel',113,715)
 return advance(run,12)
})
const released=await battleProbe(run=>{
 run.touch('TouchStart',227,709)
 advance(run,12)
 run.touch('TouchEnd',113,715)
 return advance(run,12)
})
assert.notEqual(cancelled,heldRight,'touch cancellation should stop held movement')
assert.equal(cancelled,released,'touch cancellation should clear held input like touch end')

const writeStore=memoryStorage()
writeStore.failWrite=true
const writeApp=await boot({store:writeStore})
writeApp.frame()
writeApp.tap(984,88)
writeApp.frame()
assert.ok(writeApp.labels.some(v=>String(v).includes('存档写入失败')),'a failed write should show the retry banner')
assert.equal(writeStore.sets,1)
assert.equal(writeStore.data.size,0)
writeStore.failWrite=false
writeApp.tap(720,35)
writeApp.frame()
assert.ok(writeApp.labels.includes('进度已保存'),'retry should save after writes recover')
assert.ok(!writeApp.labels.some(v=>String(v).includes('存档写入失败')),'retry banner should disappear')
assert.equal(writeStore.sets,2)
assert.ok(writeStore.gets>=2,'successful persistence should read back the written value')
const savedJSON=[...writeStore.data.values()][0]
assert.ok(savedJSON)
assert.equal(JSON.parse(savedJSON).music,false)

const readStore=memoryStorage()
readStore.failRead=true
const readApp=await boot({store:readStore})
readApp.frame()
assert.ok(readApp.labels.some(v=>String(v).includes('存档写入失败')),'a startup read failure should show the retry banner')
assert.equal(readStore.sets,0)
readStore.failRead=false
readApp.tap(720,35)
readApp.frame()
assert.ok(readApp.labels.includes('进度已保存'),'retry should recover from a startup read failure')
assert.ok(!readApp.labels.some(v=>String(v).includes('存档写入失败')))
assert.equal(readStore.sets,1)
assert.ok(readStore.gets>=3,'read-failure recovery should read the old value and verify the new one')
assert.equal(readStore.data.size,1)

const oldStore=memoryStorage(savedJSON)
oldStore.failRead=true
const oldApp=await boot({store:oldStore})
oldApp.frame()
assert.ok(oldApp.labels.some(v=>String(v).includes('存档写入失败')),'an unreadable old save should require retry confirmation')
oldStore.failRead=false
oldApp.tap(720,35)
oldApp.frame()
assert.ok(oldApp.labels.includes('旧进度读取异常，请重新打开游戏'),'an existing old save should block overwriting after a read failure')
assert.ok(oldApp.labels.some(v=>String(v).includes('存档写入失败')),'the retry banner should remain when the old save is protected')
assert.equal(oldStore.sets,0,'the old save must not be overwritten')
assert.equal(oldStore.data.size,0,'no replacement write should occur')
assert.equal(oldStore.get('probe'),savedJSON,'the old save should remain intact')
assert.ok(oldStore.gets>=2)

console.log('PASS · WeChat bundle startup, new UI audio mute/interruption, directional drawing and drag reversal, touch cancellation, hide/show pause, storage retries and old-save protection')