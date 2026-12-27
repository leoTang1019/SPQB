import type {Battle} from './battle.ts'
import {type C,ink,gold,paper,red,jade,line,disc,box,rect,txt,bar} from './paint.ts'

const limit=(n:number,hi:number)=>Math.max(0,Math.min(hi,n))
export class RoadCamera{
 x=0
 private grip?:{id:number,origin:number,left:number}
 private edge=0
 get looking(){return !!this.grip}
 reset(baseX:number){
  this.x=0;this.edge=Math.max(0,baseX-1110);this.grip=undefined
 }
 begin(id:number,x:number,y:number){
  if(this.grip||!this.edge||x<0||x>1440||y<144||y>604)return false
  this.grip={id,origin:x,left:this.x};return true
 }
 move(id:number,x:number){
  if(!this.grip||this.grip.id!==id)return false
  this.x=limit(this.grip.left+(this.grip.origin-x)*Math.max(1.65,this.edge/1280),this.edge)
  return true
 }
 end(id?:number){
  if(id===undefined||id===this.grip?.id)this.grip=undefined
 }
 follow(heroX:number,dt:number,mild:boolean){
  if(this.grip||!this.edge)return
  const target=limit(heroX-414,this.edge)
  this.x+= (target-this.x)*(mild?1:1-Math.exp(-8*dt))
  if(Math.abs(target-this.x)<.25)this.x=target
 }
}

// World positions map onto one fixed strip, even when the player is scouting away from Lin.
export function route(c:C,b:Battle,cam:RoadCamera){
 const left=450,w=516,y=109,edge=b.baseX+65
 const pos=(x:number)=>left+w*limit(x,edge)/edge
 const a=pos(cam.x-120),z=pos(cam.x+1320)
 rect(c,a,y-8,z-a,16,'#ffffff21')
 line(c,[a,y-7,a,y+7,z,y+7,z,y-7], '#96b6aa',1)
 line(c,[left,y,left+w,y],'#8d9987',2)
 for(const post of b.posts){
  const x=pos(post.x)
  line(c,[x,y-11,x,y+7],post.taken?'#82f3c9':gold,2)
  line(c,[x,y-11,x+13,y-7,x,y-2],post.taken?'#82f3c9':gold,1,true)
 }
 for(const e of b.enemies)disc(c,pos(e.x),y,e.kind==='boss'?6:3.4,'#ff7966',ink,1)
 for(const u of b.allies)disc(c,pos(u.x),y,3,'#72e4bd',ink,1)
 if(b.index===3)rect(c,pos(b.cart.x)-6,y-5,12,10,gold)
 disc(c,pos(b.hero.x),y,6,paper,ink,2)
 if(cam.looking){
  const x=b.hero.x+120-cam.x
  const label=x<35?'‹  林冲在左侧':x>1405?'林冲在右侧  ›':'松手回到林冲'
  box(c,568,154,304,49,ink,gold);txt(c,label,720,179,23,paper)
  return
 }
 if(b.result||b.choices.length||b.warning)return
 const flag=b.posts.find(p=>!p.taken&&Math.abs(p.x-b.hero.x)<=135)
 const helpers=b.allies.some(u=>u.x>=b.hero.x+532)
 const escort=b.index===3&&Math.abs(b.cart.x-b.hero.x)>267
 if(!flag&&!helpers&&!escort)return
 const status=escort?(b.cart.x<b.hero.x?'‹  返回粮车附近':'靠近粮车  ›'):
  flag?(b.captureProgress?'夺取驿旗  '+Math.ceil((1-b.captureProgress)*15)/10+' 秒':
   b.enemies.some(e=>Math.abs(e.x-flag.x)<=175)?'先击退旗边守军':'调兵到旗边，共同驻守'):'前队在等候，向右跟进  ›'
 box(c,532,153,376,55,escort?red:jade,gold)
 txt(c,status,720,177,24,paper)
 if(b.captureProgress&&flag&&!escort)bar(c,558,196,324,5,b.captureProgress,gold)
}
