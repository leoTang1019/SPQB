import {restoreProfile,saveKey,legacyKeys,refreshDaily} from './data.ts'
import {UI} from './ui.ts'
declare const wx:any
declare const WEB:boolean
declare const LIB:Record<string,string>
const canvas:HTMLCanvasElement=WEB?document.querySelector('canvas')!:wx.createCanvas()
const c=canvas.getContext('2d')!
const key=saveKey
let readFailed=false
const read=()=>{try{return WEB?localStorage.getItem(key)||'':wx.getStorageSync(key)}catch{readFailed=true;return ''}}
const rawPrimary=read()
let rawLegacy:string|object=''
if(!rawPrimary){for(const k of legacyKeys){try{const v=WEB?localStorage.getItem(k):wx.getStorageSync(k);if(v){rawLegacy=v;break}}catch{}}}
const profile=restoreProfile(rawPrimary||rawLegacy)
let s=profile.slots[profile.active]
refreshDaily(s)
if(rawLegacy&&!rawPrimary){
 try{const v=JSON.stringify(profile);if(WEB)localStorage.setItem(saveKey,v);else wx.setStorageSync(saveKey,v)}catch{}
}
let switching=false
const switchSlot=(slot:number)=>{
 if(switching||slot<0||slot>2)return s
 // 三个槽位互不覆盖；切槽前先写回当前槽，避免把未完成战斗带进另一档。
 if(app&&app.mode==='battle')return s
 switching=true;try{profile.slots[profile.active]=app?.s||s;profile.active=slot;s=profile.slots[slot];persistQuiet()}finally{switching=false}
 return s
}
function persistQuiet(){
 try{const v=JSON.stringify(profile);if(WEB)localStorage.setItem(saveKey,v);else wx.setStorageSync(saveKey,v)}catch{}
}
function write(){
 try{
  if(readFailed){
   readFailed=false
   const old=read()
   if(readFailed||old){readFailed=true;app?.msg('旧进度读取异常，请重新打开游戏');return false}
  }
  if(app)profile.slots[profile.active]=app.s
  const v=JSON.stringify(profile)
  if(WEB)localStorage.setItem(key,v);else wx.setStorageSync(key,v)
  return read()===v
 }catch{return false}
}
let scale=1,ox=0,oy=0,dpr=1,wide=true,app:UI|undefined
function resize(){
 const info=WEB?{windowWidth:innerWidth,windowHeight:innerHeight,pixelRatio:devicePixelRatio}:(wx.getWindowInfo?wx.getWindowInfo():wx.getSystemInfoSync())
 const w=info.windowWidth,h=info.windowHeight
 wide=w>=h;dpr=Math.min(info.pixelRatio||1,Math.max(1,2200/w),2.5)
 canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
 const area=WEB?null:info.safeArea
 const left=area?.left??0,top=area?.top??0,right=area?.right??w,bottom=area?.bottom??h
 scale=Math.min((right-left)/1440,(bottom-top)/810)
 ox=left+(right-left-1440*scale)/2;oy=top+(bottom-top-810*scale)/2
 if(!WEB&&wx.getMenuButtonBoundingClientRect){
  const menu=wx.getMenuButtonBoundingClientRect()
  if(menu?.bottom>oy+scale*20&&menu.left<ox+scale*1405){
   scale=Math.min(scale,(bottom-menu.bottom-3)/810)
   ox=left+(right-left-1440*scale)/2;oy=bottom-810*scale
  }
 }
 if(!wide)app?.pause()
 if(app)music()
}
resize()
const snd:Record<string,any>={}
let unlocked=false
function sound(k:string){
 if(!s.sound||!unlocked)return
 try{
  if(!snd[k]){
   snd[k]=WEB?new Audio():wx.createInnerAudioContext()
   snd[k].src=WEB?LIB[k+'.wav']:'art/'+k+'.wav'
   snd[k].volume=.42
  }
  const a=snd[k]
  if(WEB){a.currentTime=0;a.play().catch(()=>{})}
  else {a.stop();a.play()}
 }catch{}
}
// Start playback inside the gesture that unlocks audio, including on file://.
const tracks:Record<string,any>={}
let playing='',hidden=false,interrupted=false
function music(gesture=false){
 const mode=app?.mode
 const next=!unlocked||hidden||interrupted||!wide||!s.music||!mode||mode==='pause'||mode==='result'||
  mode==='help'&&app?.back==='pause'?'':mode==='battle'?'march':'harbor'
 if(playing===next&&(!gesture||!next||!tracks[next]?.paused))return
 try{
  if(playing&&playing!==next)tracks[playing]?.pause()
  playing=next
  if(!next)return
  if(!tracks[next]){
   const a=WEB?new Audio():wx.createInnerAudioContext()
   a.loop=true;a.volume=next==='march'?.51:.42
   a.src=WEB?LIB[next+'.mp3']:'art/'+next+'.mp3'
   tracks[next]=a
  }
  tracks[next].play()?.catch(()=>{})
 }catch{ /* Audio may be unavailable. Keep battle input responsive. */ }
}
function press(id:number,x:number,y:number){
 unlocked=true;if(wide)app?.press(id,(x-ox)/scale,(y-oy)/scale);music(true)
}
function drag(id:number,x:number,y:number){
 if(wide)app?.drag(id,(x-ox)/scale,(y-oy)/scale)
}
const pause=()=>{app?.pause();app?.held.clear();for(const a of Object.values(snd)){try{a.pause?.()}catch{}}}
if(WEB){
 window.addEventListener('resize',resize)
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);press(e.pointerId,e.clientX,e.clientY)})
 canvas.addEventListener('pointermove',e=>drag(e.pointerId,e.clientX,e.clientY))
 for(const k of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(k,e=>app?.release((e as PointerEvent).pointerId))
 canvas.oncontextmenu=e=>e.preventDefault()
 window.addEventListener('keydown',e=>{unlocked=true;if(['Space','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();if(!e.repeat)app?.key(e.code,true);music(true)})
 window.addEventListener('keyup',e=>app?.key(e.code,false))
 window.addEventListener('blur',()=>{pause();hidden=true;music()})
 window.addEventListener('focus',()=>{hidden=document.hidden;music()})
 document.addEventListener('visibilitychange',()=>{hidden=document.hidden;if(hidden)pause();music()})
}else{
 wx.onTouchStart((e:any)=>{for(const a of e.changedTouches)press(a.identifier,a.clientX??a.pageX,a.clientY??a.pageY)})
 wx.onTouchMove((e:any)=>{for(const a of e.changedTouches)drag(a.identifier,a.clientX??a.pageX,a.clientY??a.pageY)})
 const up=(e:any)=>{for(const a of e.changedTouches)app?.release(a.identifier)}
 wx.onTouchEnd(up);wx.onTouchCancel(up);wx.onHide(()=>{hidden=true;pause();music()});wx.onShow(()=>{hidden=false;resize();music()})
 wx.onAudioInterruptionBegin?.(()=>{interrupted=true;pause();music()})
 wx.onAudioInterruptionEnd?.(()=>{interrupted=false;music()})
 wx.onWindowResize?.(resize)
}
function load(n:string):Promise<CanvasImageSource>{return new Promise((yes,no)=>{
 const a=WEB?new Image():wx.createImage()
 a.onload=()=>yes(a);a.onerror=()=>no(new Error(n));a.src=WEB?LIB[n]:'art/'+n
})}
let last=0
function frame(now:number){
 if(!app)return
 now=now||Date.now()
 const dt=last?Math.max(0,Math.min(.15,(now-last)/1000)):0;last=now
 c.setTransform(1,0,0,1,0,0);c.fillStyle='#10282e';c.fillRect(0,0,canvas.width,canvas.height)
 if(wide){
  app.update(dt);music()
  if(WEB){
   if(canvas.dataset.screen!==app.mode){
    canvas.dataset.screen=app.mode
    canvas.setAttribute('aria-label','水泊奇兵 · '+({home:'首页',map:'章回',battle:'战斗',prep:'战前详情',pause:'暂停',result:'结算',help:'说明',camp:'聚义厅',slots:'存档'}[app.mode]))
   }
   if(app.mode==='battle'&&app.b){
    canvas.dataset.choice=String(app.b.choices.length)
    canvas.dataset.stage=app.b.stage.id
    canvas.dataset.camera=String(Math.round(app.camera.x))
    canvas.dataset.postCount=String(app.b.posts.filter(p=>p.taken).length)
    canvas.dataset.front=String(Math.round(Math.max(app.b.reinforceX,...app.b.allies.map(u=>u.x))))
    canvas.dataset.rally=String(app.b.posts.find(p=>!p.taken&&Math.abs(p.x-app!.b!.hero.x)<175)?.x??0)
    canvas.dataset.hired=String(app.b.availableUnits)
    const heavy=String(!!app.b.warning)
    if(canvas.dataset.heavy!==heavy)canvas.dataset.heavy=heavy
    const x=String(Math.round(app.b.hero.x))
    if(canvas.dataset.heroX!==x)canvas.dataset.heroX=x
   }
   const count=String(app.b?.allies.length||0)
   if(canvas.dataset.allies!==count)canvas.dataset.allies=count
  }
  c.setTransform(dpr*scale,0,0,dpr*scale,ox*dpr,oy*dpr)
  c.save();c.beginPath();c.rect(0,0,1440,810);c.clip();app.draw();c.restore()
 }else{
  c.fillStyle='#f4e1b4';c.font='bold '+Math.floor(23*dpr)+'px sans-serif';c.textAlign='center';c.fillText('请横屏，展开梁山画卷',canvas.width/2,canvas.height/2)
 }
 requestAnimationFrame(frame)
}
Promise.all(['plate0.jpg','plate1.jpg','title.png'].map(load)).then(images=>{
 app=new UI(c,images,s,write,sound,switchSlot,profile.slots);app.pending=readFailed
 requestAnimationFrame(frame)
}).catch(e=>{console.error(e);c.fillStyle='#eee';c.font='22px sans-serif';c.fillText('画卷载入失败，请重新打开',40,100)})
