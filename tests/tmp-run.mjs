import { fresh, unlockAll, stages } from '../src/data.ts';
import { run } from './playthrough.mjs';
for (const index of [0,1,2,3,5,8,11]) {
 const s=fresh(); s.cleared=index; const res=run(s,index,1);
 console.log(index+1, res.battle.result, res.battle.reason, 't',res.battle.time.toFixed(1),'hero',Math.round(res.battle.hero.hp),'allies',res.battle.allies.length,'kills',res.battle.kills,'base',res.battle.base,'tide',res.battle.tide);
}
