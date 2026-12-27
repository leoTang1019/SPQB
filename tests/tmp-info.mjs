import {stages,units,tools,talismans,stars} from '../src/data.ts';
console.log(Object.keys(stages[0])); console.log(stages[0]);
console.log(stages.map(s=>`${s.id} lanes=${s.lanes} mode=${s.mode} tier=${s.tier} base=${s.baseHealth} sec=${s.seconds}`).join('\n'));
console.log({stages:stages.length,units:units.length,tools:tools.length,talismans:talismans.length,stars:stars.length,names:units.map(u=>u.name)});
