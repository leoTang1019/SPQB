import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { mkdirSync } from 'node:fs'
const browser=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const p=await browser.newPage({viewport:{width:1440,height:810},hasTouch:true})
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push('console '+m.text())})
 await p.addInitScript(()=>{let t=100,cb;window.requestAnimationFrame=f=>{cb=f;return 1};window.framesFor=n=>{for(let j=0;j<n;j++)cb(t+=100)}})
 const draw=async(n=1)=>p.evaluate(n=>window.framesFor(n),n)
 const tap=async(x,y)=>{await p.touchscreen.tap(x,y);await draw()}
 await p.goto(pathToFileURL(process.cwd()+'/index.html').href)
 await p.waitForFunction(()=>window.__art&&document.querySelector('canvas')); await p.waitForTimeout(200); await draw(2); console.log('init errors',errors)
 await draw(); mkdirSync('reports/spqb',{recursive:true}); await p.screenshot({path:'reports/spqb/home.png'})
 await tap(200,544); console.log('after continue',await p.evaluate(()=>document.querySelector('canvas').dataset.screen))
 await tap(100,730); console.log('after help',await p.evaluate(()=>document.querySelector('canvas').dataset.screen))
 await tap(1320,41); console.log('back',await p.evaluate(()=>document.querySelector('canvas').dataset.screen))
 await tap(300,382); console.log('map',await p.evaluate(()=>document.querySelector('canvas').dataset.screen)); await draw(); await p.screenshot({path:'reports/spqb/map.png'})
 await tap(150,280); console.log('prep',await p.evaluate(()=>document.querySelector('canvas').dataset.screen)); await draw(); await p.screenshot({path:'reports/spqb/prep.png'})
 await tap(850,668); console.log('battle',await p.evaluate(()=>document.querySelector('canvas').dataset.screen)); await draw(); await p.screenshot({path:'reports/spqb/battle.png'})
 for(let i=0;i<40;i++){await p.keyboard.press('1');await p.keyboard.down('d');await draw(3);await p.keyboard.up('d');if(i%5===0)await p.keyboard.press('j')}
 await draw(20); await p.screenshot({path:'reports/spqb/battle2.png'})
 console.log('dataset',await p.evaluate(()=>({...document.querySelector('canvas').dataset})))
 console.log('errors',errors)
} finally {await browser.close()}

