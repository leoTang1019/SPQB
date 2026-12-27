import { fresh, stages, settle, train, price } from '../src/data.ts';
import { drawBoon, pickBoon, claimAchievement, achievementDefs } from '../src/meta.ts';
import { run } from './playthrough.mjs';
const s=fresh(); const order=[10,8,14,19,22,13,20,21,9,7,18,11,3,4,12,5,6,16,17,1,2,0,15];
for(let i=0;i<stages.length;i++){
 let win=null;
 for(let seed=1;seed<=6;seed++){
  const {battle:b}=run(s,i,seed); if(b.result==='win'){win=b;break}
 }
 if(!win){console.log('LOST',stages[i].id,stages[i].mode,'lvl',s.levels.join(','),'unlocked',s.unlockedUnits.length,'coins',s.coins,'skills',s.skills.join('')); break}
 settle(s,i,win.time,win.skills);
 let claimed='';
 for(const a of achievementDefs){const got=claimAchievement(s,a.id);if(got)claimed+=a.id+' '}
 while(s.starTokens>0){const picks=drawBoon(s,()=>Math.random()); if(!picks)break; const p=order.find(k=>picks.includes(k)); pickBoon(s,picks,p??picks[0])}
 for(let n=0;n<50;n++){
  const choices=s.unlockedUnits.filter(k=>s.levels[k]<20).sort((a,b)=>price(s,a)-price(s,b));
  if(!choices.length||s.coins<price(s,choices[0]))break;
  train(s,choices[0]);
 }
 console.log(stages[i].id, win.time.toFixed(1), 'kills',win.kills,'lvl',s.levels.slice(0,s.unlockedUnits.length).join(','),'coins',s.coins,'unlocked',s.unlockedUnits.length,'skills',s.skills.join(''),claimed);
}
