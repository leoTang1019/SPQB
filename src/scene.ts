import {drawActor} from './actors.ts'
import type {Battle} from './battle.ts'
import {type C, ink, paper, gold, jade, red, bar, box, disc, line, spark, txt} from './paint.ts'
import {groundY, lantern, scenery, screenX} from './scenery.ts'

type Fighter=Battle['hero']
type Fx=Battle['effects'][number]
type Slot={unit:Fighter,x:number,y:number,size:number,rank:number}
type Offset={x:number,y:number,lane:number,time:number}
const formationOffsets=new WeakMap<Fighter,Offset>()
const full=Math.PI*2
const clamp=(n:number,lo:number,hi:number)=>Math.min(hi,Math.max(lo,n))
const visible=(x:number,r:number)=>x+r>0&&x-r<1440

function ellipse(c:C,x:number,y:number,w:number,h:number,fill:string,edge='',width=1){
 c.beginPath();c.ellipse(x,y,Math.max(.01,w),Math.max(.01,h),0,0,full)
 if(fill){c.fillStyle=fill;c.fill()}
 if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}

function flurries(c:C,b:Battle,front:boolean,camera:number){
 const n=front?30:34
 c.save()
 for(let i=1;i<=n;i++){
  const j=i+(front?51:0)
  const travel=j*171+Math.sin(j)*293+b.time*(14+j%9)-camera*(front?1.15:.54)
  const x=((travel%1500)+1500)%1500-30
  const y=140+(j*137+b.time*(12+j%25))%472
  c.globalAlpha=(front?.34:.21)+(j%5)*.055
  if(front&&j%4===0)line(c,[x-3,y-2,x,y],'#fffceb',1.65)
  else disc(c,x,y,(front?.83:.58)+j%4*.32,'#fffbed')
 }
 c.restore()
}

function heroAura(c:C,b:Battle,mild:boolean,camera:number){
 if(!(b.aura>0)||b.hero.hp<=0)return
 const x=screenX(b.hero.x,camera),y=groundY(b.index,b.hero.lane)
 const five=b.index===4,h=five?15:24,r=b.aura
 if(!visible(x,r+32))return
 const glow=c.createLinearGradient(0,y-h,0,y+h)
 glow.addColorStop(0,'#e5db9508');glow.addColorStop(.54,'#42ae8b27');glow.addColorStop(1,'#1c867e4c')
 c.beginPath();c.ellipse(x,y,r,h,0,0,full);c.fillStyle=glow;c.fill()
 c.strokeStyle='#257b70';c.lineWidth=five?1.3:2.2;c.stroke()
 c.beginPath();c.ellipse(x,y,r+3,h+3,0,.12,Math.PI-.12)
 c.strokeStyle='#f6e9ad95';c.lineWidth=1;c.stroke()
 for(let j=0;j<=8;j++){
  const a=Math.PI*j/8,dx=Math.cos(a),dy=Math.sin(a)
  line(c,[x+dx*(r-4),y+dy*(h-2),x+dx*(r+(j%2===0?6:3)),y+dy*(h+4)],'#25655f',j%2===0?1.9:1)
 }
 for(const d of [-1,1]){
  const px=x+r*d,len=five?25:43,w=five?15:23
  const sway=mild?0:Math.sin(b.time*7+d)*2
  line(c,[px,y+1,px,y-len],'#233b40',2.6)
  disc(c,px,y-len,2.7,gold,ink,1)
  line(c,[px,y-len+4,px-d*w,y-len+6+sway,px-d*(w-6),y-len+12+sway,px-d*w,y-len+17+sway,px,y-len+19],jade,1,true)
  line(c,[px,y-len+4,px-d*w,y-len+6+sway],'#efdaa0',1.05)
  spark(c,px-d*w*.38,y-len+11,3.3,paper)
 }
}

function warningZone(c:C,b:Battle,mild:boolean,camera:number){
 const w=b.warning
 if(!w)return
 const x=screenX(w.x,camera),y=groundY(b.index,w.lane)-4,r=Math.max(19,w.radius)
 if(!visible(x,r+3))return
 const progress=1-clamp(w.remaining/Math.max(.01,w.duration),0,1)
 const h=b.index===4?22:35
 ellipse(c,x,y,r,h,'#a8313449','#f8cf9c',4)
 ellipse(c,x,y,r,h,'','#b94a35',2)
 c.save();c.clip()
 for(let i=-r-h;i<r+h;i+=15){
  line(c,[x+i-h,y+h,x+i+h,y-h],'#bc453a55',4)
 }
 const sweep=c.createLinearGradient(x-r,0,x+r,0)
 sweep.addColorStop(0,'#e749332b');sweep.addColorStop(1,'#ee6d3a42')
 c.fillStyle=sweep;c.fillRect(x-r,y-h,2*r*progress,h*2)
 c.restore()
 if(!mild){
  c.beginPath();c.ellipse(x,y,r,h,0,0,full*progress)
  c.strokeStyle='#fff0b4';c.lineWidth=3;c.stroke()
 }
}

function warningLabel(c:C,b:Battle,camera:number){
 const w=b.warning
 if(!w)return
 const x=screenX(w.x,camera),y=groundY(b.index,w.lane)
 if(!visible(x,72))return
 const tagY=Math.max(150,y-(b.index===4?72:126))
 const title=b.index===5?'箭雨将至':'敌军预警'
 box(c,x-72,tagY,144,29,red,paper,6)
 disc(c,x-57,tagY+14.5,5,'#ffe29a')
 txt(c,title,x-2,tagY+15,15,'#fff3d3')
 txt(c,Math.max(0,w.remaining).toFixed(1),x+54,tagY+15,14,'#fff0b6')
}

function cargo(c:C,b:Battle,mild:boolean,camera:number){
 if(b.index!==3||b.cart.max<=0)return
 const x=screenX(b.cart.x,camera),y=groundY(b.index,0)+13
 if(!visible(x,78))return
 c.save();c.translate(x,y)
 ellipse(c,2,1,54,9,'#1a3a4148')
 line(c,[-46,-30,44,-30,39,-10,-39,-10],'#69463a',2,true)
 line(c,[-50,-32,48,-32],'#291f22',6)
 line(c,[-47,-34,46,-34],'#c69960',2)
 line(c,[33,-18,61,-15,72,-26],'#523930',4)
 for(let i=0;i<5;i++){
  const sx=(i%3)*22-26,sy=-38-Math.floor(i/3)*13
  c.beginPath();c.moveTo(sx-12,sy+7);c.quadraticCurveTo(sx-15,sy-2,sx-6,sy-9)
  c.lineTo(sx-3,sy-16);c.lineTo(sx+4,sy-16);c.lineTo(sx+5,sy-9)
  c.quadraticCurveTo(sx+14,sy-4,sx+12,sy+7);c.quadraticCurveTo(sx,sy+10,sx-12,sy+7)
  c.fillStyle=i%2===0?'#c5a069':'#a48653';c.fill()
  c.strokeStyle='#664d36';c.lineWidth=1.5;c.stroke()
  line(c,[sx-7,sy-9,sx+6,sy-9],'#785844',1.4)
  line(c,[sx-6,sy-4,sx-8,sy+1,sx-9,sy+5],'#e9c886',1)
 }
 for(const x of [-28,28]){
  disc(c,x,-10,14,'#48362d',ink,2)
  disc(c,x,-10,11,'#b28a57','#e6bb75',1.2)
  for(let i=0;i<6;i++){
   const a=i*Math.PI/3+(mild?0:b.cart.x*.07)
   line(c,[x,-10,x+Math.cos(a)*10,-10+Math.sin(a)*10],'#503726',1.7)
  }
  disc(c,x,-10,3,'#ebc57e','#6e4d38',1)
 }
 line(c,[-41,-30,-41,-72],ink,2)
 line(c,[-40,-70,-18,-66,-22,-58,-40,-59],'#2d6d62',1,true)
 lantern(c,40,-63,mild?0:b.time,.45)
 c.restore()
 box(c,x-27,y-92,54,19,ink,gold,4)
 txt(c,'粮车',x,y-82,13,paper,'center',true)
 bar(c,x-29,y-69,58,4,b.cart.hp/b.cart.max,'#e4b666')
}

function formation(b:Battle,mild:boolean,camera:number){
 const five=b.index===4
 const units=[b.hero,...b.allies,...b.enemies].filter(a=>a.hp>0&&visible(screenX(a.x,camera),250))
 const rank=(a:Fighter)=>a===b.hero?3:a.kind==='boss'?2:0
 units.sort((a,d)=>rank(d)-rank(a)||a.id-d.id)
 const slots:Slot[]=[]
 for(const unit of units){
  const priority=rank(unit),r=priority>0?28:20
  const origin=screenX(unit.x,camera)
  const ground=groundY(b.index,unit.lane)
  const depth=unit===b.hero?4:unit.id%3===0?-(five?5:12):unit.id%3===1?0:(five?5:12)
  const direction=unit.kind==='enemy'||unit.kind==='boss'?1:-1
  const officer=priority>0||unit.art==='du'
  const mounted=unit.art==='horse'
  const size=five?(officer?.62:mounted?.64:.7):(officer||mounted?1.02:1.04)
  let x=origin,y=ground+depth,best=Infinity
  const band=five?23:28
  if(priority===0){
   const previous=formationOffsets.get(unit)
   const old=previous?.lane===unit.lane?previous:undefined
   for(const dx of [0,band,-band,band*2,-band*2,band*3,-band*3]){
    const px=clamp(origin+dx*direction,screenX(6,camera),screenX(b.baseX+105,camera))
    for(const row of [depth,-depth,0]){
     let score=Math.abs(px-origin)*.72+Math.abs(row-depth)*1.05
     if(old)score+=Math.abs(px-origin-old.x)*.18+Math.abs(row-old.y)*.32
     for(const slot of slots){
      if(five&&slot.unit.lane!==unit.lane)continue
      const dy=slot.y-ground-row
      const gap=Math.hypot(slot.x-px,dy*(five?1.6:1.8))
      score+=Math.max(0,r+(slot.rank>0?30:16)-gap)*(slot.rank>0?4.4:2)
     }
     if(score<best){best=score;x=px;y=ground+row}
    }
    if(best<1)break
   }
   if(old&&!mild){
    const step=1-Math.exp(-19*Math.max(0,b.time-old.time))
    x=origin+old.x+(x-origin-old.x)*step
    y=ground+old.y+(y-ground-old.y)*step
   }
   formationOffsets.set(unit,{x:x-origin,y:y-ground,lane:unit.lane,time:b.time})
  }
  slots.push({unit,x,y,size,rank:priority})
 }
 return slots.filter(s=>visible(s.x,123)).sort((a,d)=>a.y-d.y||a.rank-d.rank||a.x-d.x)
}

function fighter(c:C,b:Battle,s:Slot,mild:boolean){
 const {unit:a,x,y,size}=s
 const hero=a===b.hero,boss=a.kind==='boss',enemy=boss||a.kind==='enemy'
 const linked=!hero&&!enemy&&a.lane===b.hero.lane&&Math.abs(a.x-b.hero.x)<=b.aura
 ellipse(c,x,y+1,(hero?41:boss?43:28)*size,7*size,'#24383d46')
 if(hero){
  ellipse(c,x,y+2,34*size,6*size,'#e8ac4f7a','#fff0b398',1.4)
  line(c,[x-30*size,y+6*size,x,y+10*size,x+30*size,y+6*size],'#5f4d38',2.8)
  line(c,[x-30*size,y+6*size,x,y+10*size,x+30*size,y+6*size],gold,1.5)
 }else if(boss&&b.bossPhase===2){
  ellipse(c,x,y,40*size,8*size,'#b43a3656','#c16f49bc',1.5)
 }else if(linked){
  line(c,[x-19*size,y+4,x,y+7,x+19*size,y+4],'#247165',2.4)
 }
 if(!mild&&a.moving)for(let i=0;i<3;i++){
  const p=(b.time*3+i/3+a.id*.31)%1
  ellipse(c,x-a.facing*(10+26*p)*size,y-(3+7*p)*size,(1-p)*6*size,2.5*size,'#fffbed99')
 }
 if(a.slow>0){
  ellipse(c,x,y,31*size,8*size,'#61cbe449','#defff8ad',1.15)
  spark(c,x-19*size,y-9,5*size,'#dcfff8')
 }
 const w=b.warning
 const charge=boss&&w?clamp(1-w.remaining/Math.max(w.duration,.01),0,1):0
 const attack=a.attack>0?1-clamp(a.attack,0,1)*.91:0
 if(enemy&&a.art==='horn')firepot(c,x-a.facing*22*size,y-35*size,.68*size,a.facing*.21)
 drawActor(c,a.art,x,y,size,a.facing,mild?0:b.time+a.id*.17,!mild&&a.moving,attack,enemy,charge)
}

function plaques(c:C,b:Battle,slots:Slot[]){
 for(const {unit:a,x,y,size,rank} of slots){
  if(!rank&&a.hp>=a.max)continue
  const hero=a===b.hero,boss=a.kind==='boss'
  const bodySize=size*(rank>0||a.art==='du'?1:.75)
  const head=y-(a.art==='horse'?145:117)*bodySize
  const tint=hero?'#f3ca72':boss||a.kind==='enemy'?'#c85336':'#67bfa7'
  if(b.index===4&&hero){
   const d=x>1190?-1:1
   const px=x+d*44,py=y-48
   box(c,px-23,py-8,46,17,ink,gold,4)
   txt(c,'林冲',px,py+1,12,paper,'center',true)
   bar(c,px-16,py+13,32,3,a.hp/a.max,tint)
  }else if(rank){
   const w=boss?90:64
   box(c,x-w/2,head-30,w,23,boss?'#81392f':ink,gold,4)
   txt(c,boss?'陆虞候':'林冲',x,head-18,boss?17:15,paper,'center',true)
   bar(c,x-w*.41,head-4,w*.82,4,a.hp/a.max,tint)
  }else{
   const top=Math.max(145,head-4)
   bar(c,x-18*size,top,36*size,3,a.hp/a.max,tint)
  }
 }
}

function streak(c:C,x:number,y:number,angle:number,long:number,color:string,width:number){
 const dx=Math.cos(angle),dy=Math.sin(angle)
 line(c,[x-dx*long,y-dy*long,x,y],color,width)
}
function wave(c:C,x:number,y:number,r:number,h:number,col:string,width:number){
 ellipse(c,x,y,r,h,'',col,width)
}
function arrow(c:C,x:number,y:number,angle:number,size:number){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size)
 line(c,[-29,0,1,0],'#283237',2.7)
 line(c,[-28,-.5,-2,-.5],'#dfbd87',1.2)
 line(c,[-7,-3,3,0,-7,3,-5,0],'#f8e8bb',1,true)
 line(c,[-29,-4,-21,-1,-25,1,-29,3,-28,0],'#a9543a',1,true)
 c.restore()
}
function firepot(c:C,x:number,y:number,size:number,angle:number){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size)
 c.beginPath();c.moveTo(-6,-9);c.quadraticCurveTo(-14,-3,-11,7)
 c.quadraticCurveTo(0,14,11,7);c.quadraticCurveTo(14,-3,6,-9);c.closePath()
 c.fillStyle='#9a5439';c.fill();c.strokeStyle='#392b2f';c.lineWidth=1.9;c.stroke()
 line(c,[-8,-5,-8,2,-5,6],'#de9360',1.6)
 line(c,[-6,-9,6,-9,7,-13,-7,-13],'#d6b188',1,true)
 line(c,[-7,-8,7,-8],'#6c352a',2)
 line(c,[2,-13,6,-19,8,-17],'#3a2c2b',1.5)
 spark(c,8,-18,4,'#ffca72')
 c.restore()
}
function supply(c:C,x:number,y:number,p:number,qi:boolean){
 c.save();c.translate(x,y-10-Math.sin(Math.PI*p)*21)
 const edge=qi?'#55867b':'#af794c'
 const light=qi?'#b7e6cc':'#ffda88'
 ellipse(c,0,13,22,5,'#52674d33')
 line(c,[-16,5,-16,-10,8,-10,16,-4,16,11,-8,11],edge,1,true)
 line(c,[-16,-10,-8,-4,16,-4,8,-10],light,1,true)
 line(c,[-16,-10,-8,-4,-8,11,-16,5,-16,-10],'#39413a',1)
 line(c,[-8,-4,16,-4,16,11,-8,11],'#39413a',1)
 line(c,[1,-10,9,-4,9,11],'#e4c57d',2.4)
 spark(c,-27,-14-p*11,5,light);spark(c,25,-20+p*5,6,light)
 c.restore()
}
function slash(c:C,x:number,y:number,d:number,r:number,p:number,edge:string,highlight:string){
 c.save();c.translate(x,y);c.scale(d,1)
 c.beginPath();c.moveTo(-r*.45,-r*.36)
 c.quadraticCurveTo(r*.91,-r*.95,r*.96,-r*.1)
 c.quadraticCurveTo(r*.83,r*.42,r*.21,r*.57)
 c.quadraticCurveTo(r*.8,-r*.22,-r*.45,-r*.36)
 c.fillStyle=edge;c.fill()
 c.beginPath();c.moveTo(-r*.4,-r*.36)
 c.quadraticCurveTo(r*.91,-r*.95,r*.96,-r*.1)
 c.quadraticCurveTo(r*.83,r*.42,r*.21,r*.57)
 c.strokeStyle=highlight;c.lineWidth=Math.max(1,4*(1-p));c.stroke()
 c.restore()
}

function effect(c:C,b:Battle,f:Fx,mild:boolean,camera:number){
 const p=1-clamp(f.life/Math.max(.01,f.max),0,1)
 const x=screenX(f.x,camera),to=screenX(f.to,camera),d=to<x?-1:1
 const feet=groundY(b.index,f.lane),small=b.index===4
 const y=feet-(small?29:51)
 const r=Math.max(13,f.radius),fade=clamp((1-p)*(mild?2:2.8),0,1)
 const travels=f.kind==='lob'||f.kind==='pierce'||f.kind==='strike'
 const bound=Math.max(112,r+12)
 if(travels?Math.min(x,to)-bound>=1440||Math.max(x,to)+bound<=0:!visible(x,bound))return
 c.save();c.globalAlpha=f.kind==='lob'?.96:fade
 if(f.kind==='pierce'){
  const head=x+(to-x)*Math.min(1,p*2.1)
  line(c,[x,y,head,y], '#b7eee78b',small?5:9)
  line(c,[x,y,head,y], '#fffbed',small?1.7:2.7)
  line(c,[head-d*16,y-7,head+d*8,y,head-d*16,y+7,head-d*9,y],'#fff3c4',1,true)
  if(!mild)for(let i=0;i<5;i++){
   const dx=d*(i*17+p*29),off=(i%2===0?1:-1)*(6+i*3)
   line(c,[head-dx-d*24,y+off,head-dx,y+off*.77],i%2===0?'#f6deaa':'#a8e5dd',1.4)
  }
 }else if(f.kind==='lob'){
  ellipse(c,to,feet,r,small?13:18,'#b1403229','#ffd1a1',3.5)
  ellipse(c,to,feet,r,small?13:18,'','#b84f3c',1.65)
  c.beginPath();c.ellipse(to,feet,r,small?13:18,0,0,full*p)
  c.strokeStyle='#da683f';c.lineWidth=2.6;c.stroke()
  const head=x+(to-x)*p,rise=small?38:63,cy=y+13-Math.sin(Math.PI*p)*rise+Math.pow(p,5)*(feet-y-14)
  if(!mild)for(let i=1;i<=4;i++){
   const progress=Math.max(0,p-i*.043),px=x+(to-x)*progress
   disc(c,px,y+13-Math.sin(Math.PI*progress)*rise+Math.pow(progress,5)*(feet-y-14),3-i*.48,i%2===0?'#ffe4a2':'#de8051')
  }
  firepot(c,head,cy,small?.66:.84,mild?0:d*p*full)
 }else if(f.kind==='frost'){
  const size=r*(.28+p*.72)
  ellipse(c,x,feet,size,13+6*p,'#4fb9d13b','#d4fffa',2.1)
  for(let i=0;i<(mild?4:10);i++){
   const dx=Math.cos(i*2.39)*size*.9,dy=Math.sin(i*2.39)*size*.18
   const px=x+dx,py=y+dy-(p*23+i%4*7)
   line(c,[px,py-8,px+4,py,px,py+8,px-4,py],'#c4fbfb',1,true)
   if(i%2===0)line(c,[px,py-8,px,py+8],'#f8fff1',1)
  }
 }else if(f.kind==='fire'){
  ellipse(c,x,feet,r*(.4+p*.6),15+6*p,'#ac412e49','#e68045',2.3)
  for(let i=0;i<(mild?4:9);i++){
   const px=x+Math.cos(7+i*2.4)*r*.9,py=feet-Math.sin(i*2.4)*15
   c.beginPath();c.moveTo(px-8,py);c.quadraticCurveTo(px-13,py-16,px+3,py-21-i%3*7)
   c.quadraticCurveTo(px,py-12,px+11,py-17);c.quadraticCurveTo(px+18,py-12,px+9,py)
   c.fillStyle=i%2===0?'#e66a39':'#ffac58';c.fill()
   spark(c,px+Math.sin(i)*9,py-27-p*23,3+i%3,'#ffdc88')
  }
 }else if(f.kind==='heal'||f.kind==='recruit'||f.kind==='spawn'){
  const tone=f.kind==='heal'?'#aee3a3':f.kind==='recruit'?'#f6d179':'#91cbb2'
  wave(c,x,feet,29+p*22,5+p*7,tone,2.1)
  for(let i=0;i<(mild?3:7);i++){
   const a=i*2.399+(mild?0:p*2),px=x+Math.cos(a)*(18+i%3*10),py=feet-p*(26+i*8)-5
   if(f.kind==='heal'){
    line(c,[px-4,py,px+4,py],tone,2.15);line(c,[px,py-4,px,py+4],tone,2.15)
   }else spark(c,px,py,3+i%3,tone)
  }
 }else if(f.kind==='supply'){
  supply(c,x,y,p,f.text?.startsWith('气力')??false)
 }else if(f.kind==='star'){
  const cy=y-(small?17:30)-18*p
  wave(c,x,cy,14+p*17,14+p*17,'#e9be6c9c',1.25)
  spark(c,x,cy,13+Math.sin(Math.PI*p)*13,'#f6cc6f')
  spark(c,x,cy,8+Math.sin(Math.PI*p)*10,'#fff3c0')
 }else if(f.kind==='warning'){
  wave(c,x,feet,r*(.5+p*.5),17+p*8,'#bf6848',2)
 }else if(f.kind==='strike'&&Math.abs(to-x)>24){
  const head=x+(to-x)*p,py=y-Math.sin(Math.PI*p)*(small?13:23)
  arrow(c,head,py,(d<0?Math.PI:0)+d*(p-.5)*.65,small?.7:1)
  if(!mild)line(c,[head-d*41,py-(p-.5)*10,head-d*20,py],'#fff0bfab',1.4)
 }else if(f.kind==='strike'){
  slash(c,x+d*(13+p*15),y,d,(small?29:48)+p*13,p,'#e9a64ea6','#fff0bb')
 }else{
  if(f.radius>=100){
   ellipse(c,x,feet,r*(.6+p*.4),19+11*p,'#a53d3842','#f7c78c',2.2)
   for(let i=0;i<(mild?4:13);i++){
    const px=x+Math.cos(i*2.4)*r*.91,py=feet-(1-p)*(65+i%5*13)+Math.sin(i*2.4)*17
    arrow(c,px,py,1.06,.87)
   }
  }
  for(let i=0;i<(mild?3:7);i++){
   const a=i*2.399,rt=(small?6:10)+p*(15+i*3)
   streak(c,x+Math.cos(a)*rt,y+Math.sin(a)*rt,a,(small?5:10)*(1-p),i%2===0?'#fff4bd':'#eeaa59',2)
  }
  spark(c,x,y,(small?10:16)*(1-p), '#fff2b0')
 }
 c.restore()
}

function combatText(c:C,b:Battle,camera:number){
 const placed:{x:number,y:number,w:number}[]=[]
 for(const f of b.effects){
  if(!f.text)continue
  const width=Math.min(192,Math.max(56,f.text.length*17+22))
  const x=screenX(f.x,camera)
  if(!visible(x,width/2))continue
  const p=1-clamp(f.life/Math.max(.01,f.max),0,1)
  let y=Math.max(158,groundY(b.index,f.lane)-(b.index===4?56:102)-p*24)
  while(y>182&&placed.some(a=>Math.abs(a.x-x)<(a.w+width)/2+4&&Math.abs(a.y-y)<25))y-=25
  if(placed.some(a=>Math.abs(a.x-x)<(a.w+width)/2+4&&Math.abs(a.y-y)<25))continue
  placed.push({x,y,w:width})
  c.save();c.globalAlpha=clamp((1-p)*3,0,1)
  box(c,x-width/2,y-12,width,24,'#1d383be8',f.kind==='warning'?'#f3ab79':gold,4)
  txt(c,f.text,x,y,15,f.kind==='heal'?'#cbf4ba':paper,'center',false,width-12)
  c.restore()
 }
}

export function drawScene(c:C,b:Battle,mild:boolean,camera=0){
 c.save()
 c.beginPath();c.rect(0,143,1440,467);c.clip()
 c.lineJoin='round';c.lineCap='round'
 scenery(c,b,mild,camera)
 if(!mild)flurries(c,b,false,camera)
 heroAura(c,b,mild,camera)
 warningZone(c,b,mild,camera)
 cargo(c,b,mild,camera)
 const slots=formation(b,mild,camera)
 for(const slot of slots)fighter(c,b,slot,mild)
 for(const f of b.effects)effect(c,b,f,mild,camera)
 plaques(c,b,slots)
 if(!mild)flurries(c,b,true,camera)
 combatText(c,b,camera)
 warningLabel(c,b,camera)
 c.restore()
}
