import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
const browser=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const p=await browser.newPage({viewport:{width:1440,height:810},hasTouch:true})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{
  let t=100,cb
  window.requestAnimationFrame=f=>{cb=f;return 1}
  window.framesFor=n=>{for(let j=0;j<n;j++)cb(t+=100)}
  window.tracks=[]
  const Original=window.Audio
  window.Audio=class extends Original{constructor(){super();window.tracks.push(this)}}
  Math.random=()=>.317
 })
 const draw=async(n=1)=>p.evaluate(n=>window.framesFor(n),n)
 const tap=async(x,y)=>{await p.touchscreen.tap(x,y);await draw()}
 const key=async k=>{await p.keyboard.press(k);await draw()}
 const state=()=>p.locator('canvas').evaluate(c=>({...c.dataset}))
 const save=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('spqb-snow-2')))
 mkdirSync('reports/longroad',{recursive:true})
 const shot=async n=>p.screenshot({path:'reports/longroad/'+n+'.jpg',quality:91})
 const ready=async()=>{await p.waitForFunction(()=>window.__art&&document.querySelector('canvas'),null,{polling:50});await p.waitForTimeout(350);await draw()}
 await p.goto(pathToFileURL(process.cwd()+'/index.html').href)
 await ready()
 assert.equal((await state()).screen,'home')
 await shot('home')
 await tap(551,680);assert.equal((await state()).screen,'help')
 await tap(702,645);assert.equal((await save()).music,false)
 await tap(702,645);await tap(194,125)
 await tap(432,580);assert.equal((await state()).stage,'1-1')
 await p.waitForFunction(()=>window.tracks.some(a=>a.loop&&!a.paused&&a.currentTime>0),null,{polling:50,timeout:4000})
 await shot('start')
 const cdp=await p.context().newCDPSession(p)
 const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 const finger=(id,x,y)=>({id,x,y})
 await touch('touchStart',finger(1,225,710));await draw(4)
 const forward=Number((await state()).heroX)
 await touch('touchStart',finger(1,225,710),finger(2,390,729));await draw()
 assert.equal((await state()).allies,'1')
 await touch('touchMove',finger(1,82,710),finger(2,390,729));await draw(4)
 assert.ok(Number((await state()).heroX)<forward)
 await touch('touchCancel');await draw()
 const stopped=(await state()).heroX;await draw(4);assert.equal((await state()).heroX,stopped)
 await touch('touchStart',finger(3,1230,325))
 await touch('touchMove',finger(3,116,325));await draw(2)
 assert.ok(Number((await state()).camera)>1600)
 assert.equal((await state()).heroX,stopped);await shot('scout')
 await touch('touchCancel');await draw(15)
 assert.equal((await state()).camera,'0')
 await tap(1339,89);assert.equal((await state()).screen,'pause');await shot('pause')
 await tap(656,483)
 for(let stage=1;stage<=2;stage++){
  if(stage===2){await tap(975,574);assert.equal((await state()).screen,'prep');await shot('prep');await tap(1094,636)}
  let picks=0,pan=0,posts=0
  for(let i=0;i<370;i++){
   const st=await state()
   if(st.screen==='result')break
   pan=Math.max(pan,Number(st.camera));posts=Math.max(posts,Number(st.postCount))
   if(st.choice==='3'){
    if(!picks)await shot('choice-'+stage)
    await tap(366,479);picks++
   }
   const x=Number(st.heroX),front=Number(st.front),flag=Number(st.rally)
   const goal=flag&&front>flag-130?flag:Math.max(214,front-64)
   const dir=goal>x+38?'ArrowRight':goal<x-38?'ArrowLeft':null
   if(dir)await p.keyboard.down(dir)
   if(stage===2&&i%4===0)await p.keyboard.press('2')
   await p.keyboard.press('1')
   await p.keyboard.press('j')
   if(stage===2)await p.keyboard.press('k')
   await draw(5)
   if(dir)await p.keyboard.up(dir)
   if(i===37)await shot('battle-'+stage)
  }
  console.log({stage,pan,posts,picks,cleared:(await save()).cleared})
  assert.ok(pan>=(stage===1?2080:2900));assert.ok(posts>=1)
  await shot('result-'+stage)
  assert.deepEqual(errors,[])
  assert.equal((await state()).screen,'result')
  assert.equal((await save()).cleared,stage)
  assert.equal(picks,stage)
 }
 await tap(678,566);assert.equal((await state()).screen,'camp');await shot('camp')
 await tap(571,214);await tap(318,370);await tap(876,558);assert.ok((await save()).owned.includes(5))
 await tap(869,214);await tap(1150,310);await tap(876,558);assert.equal((await save()).levels[0],2)
 await tap(273,214);await tap(350,547);await tap(775,368);assert.equal((await save()).loadout[3],5)
 await p.reload();await ready();await tap(437,580);assert.equal((await state()).screen,'map');await shot('map')
 assert.equal((await save()).coins,245);assert.equal((await save()).cleared,2)
 await tap(305,267);await tap(804,642);await shot('hard-prep')
 await tap(1100,650);assert.equal((await state()).stage,'1-1')
 await tap(1350,80);await tap(440,482);assert.equal((await state()).screen,'map')
 await p.setViewportSize({width:844,height:390});await p.waitForTimeout(80);await draw()
 await tap(603,136);assert.equal((await state()).screen,'prep')
 await tap(604,312);assert.equal((await state()).stage,'1-3');await shot('phone')
 assert.deepEqual(errors,[])
 console.log('PASS · Chromium file:// · keyboard and multitouch, cancellation, music, first two stages, shop, training, equipment, reload and widescreen')
}finally{await browser.close()}

