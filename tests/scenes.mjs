// Exercise all six battles with the actual UI and a separate in-memory save.
import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import {mkdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe'})
try{
 const p=await browser.newPage({viewport:{width:1440,height:810}})
 await p.setContent('<body style="margin:0"><canvas width="1440" height="810"></canvas></body>')
 const bundle=await build({stdin:{contents:"export {UI} from './src/ui.ts';export {fresh} from './src/data.ts';export {playStep} from './tests/playthrough.mjs'",resolveDir:process.cwd()},bundle:true,format:'iife',globalName:'Game',write:false})
 await p.addScriptTag({content:bundle.outputFiles[0].text})
 const plates=['plate0.jpg','plate1.jpg','title.png'].map(n=>'data:image/'+(n.endsWith('jpg')?'jpeg':'png')+';base64,'+readFileSync('art/'+n).toString('base64'))
 await p.evaluate(async plates=>{
  const imgs=await Promise.all(plates.map(async src=>{const img=new Image();img.src=src;await img.decode();return img}))
  Math.random=()=>.168
  window.ui=new Game.UI(document.querySelector('canvas').getContext('2d'),imgs,Game.fresh(),()=>true,()=>{})
  window.tick=()=>{
   const b=ui.b
   if(b.choices.length)ui.choose(0)
   Game.playStep(b)
   ui.held.set(7,b.dir)
   ui.update(.1)
  }
 },plates)
 mkdirSync('reports/longroad',{recursive:true})
 for(let index=0;index<6;index++){
  await p.evaluate(i=>{
   ui.index=i;ui.start()
   for(let k=0;k<2050&&!ui.b.result;k++){
    window.tick()
    if(i===5?ui.b.warning:i===2?ui.b.effects.some(f=>f.kind==='lob'):ui.b.time>=[22,52,22,37,16][i])break
   }
   if(ui.b.choices.length)ui.choose(0)
   ui.draw()
  },index)
  await p.screenshot({path:'reports/longroad/scene-'+(index+1)+'.jpg',quality:92})
  const state=await p.evaluate(()=>{
   for(let k=0;k<2200&&!ui.b.result;k++)window.tick()
   ui.draw()
   return [ui.mode,ui.b.result,ui.s.cleared,ui.b.reason]
  })
  assert.deepEqual(state.slice(0,3),['result','win',index+1],JSON.stringify(state))
 }
 console.log('PASS · Six consecutive UI victories and combat renders in Chromium with an independent save')
}finally{await browser.close()}
