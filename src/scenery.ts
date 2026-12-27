import type {Battle} from './battle.ts'
import {type C, ink, paper, gold, jade, box, bar, line, disc, rect, txt} from './paint.ts'

export const screenX=(x:number,camera=0)=>120+x-camera
export const laneY=(lane:number)=>192+90*lane
export const groundY=(index:number,lane:number)=>index===4?laneY(lane)+22:550

const wood='#47372e', bark='#263941', straw='#9b755a', frost='#e4e9db'
const snowShade='#a7b7b1', edge='#2b424b'
const fract=(n:number)=>n-Math.floor(n)
const noise=(i:number)=>fract(Math.sin(i*419.321+123.87)*29147.131)

function softEllipse(c:C,x:number,y:number,w:number,h:number,color:string){
 c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill()
}
function paperTexture(c:C,x0:number,y0:number,w:number,h:number,density:number,dark:string,light:string){
 for(let i=0;i<density;i++){
  const x=x0+noise(i+111)*w,y=y0+noise(i+43)*h
  const l=2+noise(i+71)*30
  line(c,[x,y,x+l*.62,y-.6,x+l,y+.3],i%3===0?dark:light,i%5===0?1.4:.7)
 }
}

function pine(c:C,x:number,y:number,scale:number,deep=false){
 c.save();c.translate(x,y);c.scale(scale,scale)
 softEllipse(c,-2,2,48,6,'#223f483d')
 line(c,[-6,5,-2,-121,4,-131,7,5,2,7],deep?'#1c303b':bark,1,true)
 line(c,[1,2,2,-32,3,-65],'#77624d',2)
 for(let i=0;i<7;i++){
  const h=-141+i*17,d=10+i*5.7
  for(const s of [-1,1]){
   const u=s*d*(.84+noise(i+s)*.2),j=s===1?3:0
   line(c,[2,h+j,4+u*.5,h+11,4+u*.84,h+16,u,h+22,u*.68,h+21,u*.79,h+27,u*.23,h+24,2,h+30],
    i%2===0?(deep?'#142b35':'#24414b'):(deep?'#1c3741':'#2c4c54'),1,true)
   line(c,[2,h+j,3+u*.46,h+10,u*.84,h+16,u*.7,h+17,u,h+22,u*.64,h+19,u*.69,h+24,u*.38,h+19,u*.2,h+20,2,h+14],
    i%2===0?frost:snowShade,1,true)
  }
 }
 c.restore()
}

function rock(c:C,x:number,y:number,s:number,seed:number){
 c.save();c.translate(x,y);c.scale(s,s)
 const w=16+noise(seed+5)*17,h=10+noise(seed)*13
 softEllipse(c,0,1,w+4,4,'#27434a30')
 line(c,[-w,1,-w*.79,-h*.63,-w*.2,-h,w*.52,-h*.83,w,-h*.25,w*.94,1,w*.33,2],edge,1,true)
 line(c,[-w,1,-w*.66,-h*.48,w*.12,-h*.24,w*.94,1,w*.33,2],'#516365',1,true)
 line(c,[-w*.84,-h*.44,-w*.65,-h*.82,-w*.2,-h,w*.52,-h*.83,w*.88,-h*.38,w*.34,-h*.45,w*.05,-h*.29,-w*.42,-h*.45],
  frost,1,true)
 line(c,[-w*.63,-h*.19,-w*.26,-h*.23,w*.04,1],'#899893',1)
 c.restore()
}

function reed(c:C,x:number,y:number,s:number,seed:number){
 for(let i=0;i<7;i++){
  const lean=(noise(seed+i)*2-1)*s
  const reach=(.32+noise(seed+i+11)*.82)*s
  line(c,[x+(i-3)*s*.13,y,x+lean*.56,y-reach*.64,x+lean,y-reach],i%3===0?'#878774':'#40565a',i%3===0?1.5:.8)
 }
}

export function lantern(c:C,x:number,y:number,t:number,s=1){
 c.save();c.translate(x,y);c.scale(s,s);c.rotate(.08*Math.sin(t*2+x*.13))
 const glow=c.createRadialGradient(0,24,3,0,23,54)
 glow.addColorStop(0,'#ffc7739e');glow.addColorStop(1,'#f6b15b00')
 c.fillStyle=glow;c.fillRect(-55,-32,110,110)
 line(c,[0,-3,0,51],wood,2)
 disc(c,0,24,15,'#a53c26',ink,2)
 for(const w of [11,5]){
  c.beginPath();c.ellipse(0,24,w,14,0,0,Math.PI*2)
  c.fillStyle=w===11?'#e05e29':'#ffac4d';c.fill();c.strokeStyle=gold;c.lineWidth=.9;c.stroke()
 }
 rect(c,-8,8,16,4,wood);rect(c,-7,36,14,4,wood)
 line(c,[-3,41,-3,52],gold,1);line(c,[0,40,1,53],'#ed6736',1.4)
 disc(c,-4,20,2,'#fff3b3')
 c.restore()
}

function banner(c:C,x:number,y:number,h:number,facing:number,t:number,color:string,label?:string){
 c.save();c.translate(x,y)
 const d=facing,w=h*.4,wave=Math.sin(t*3+x*.15)*h*.035
 softEllipse(c,0,0,10,3,'#253a434b')
 line(c,[0,1,0,-h],ink,h*.045)
 line(c,[-1,-1,-1,-h],'#b09264',h*.016)
 disc(c,0,-h,Math.max(2,h*.03),gold,ink,1)
 line(c,[0,-h*.93,w*d,-h*.87+wave,w*.69*d,-h*.69+wave,w*d,-h*.55+wave,0,-h*.55],color,1,true)
 line(c,[0,-h*.93,w*d,-h*.87+wave,w*.69*d,-h*.69+wave,w*d,-h*.55+wave,0,-h*.55],'#e6bf828a',1)
 if(label)txt(c,label,w*d*.36,-h*.73,h*.19,paper,'center',true)
 c.restore()
}

function roof(c:C,w:number,y:number,cap:number,deep:boolean){
 const side=w/2, ridge=w*.255
 c.beginPath();c.moveTo(-side-14,y-2)
 c.quadraticCurveTo(-side*.72,y+9,-ridge,y-cap)
 c.lineTo(ridge,y-cap)
 c.quadraticCurveTo(side*.72,y+9,side+14,y-2)
 c.quadraticCurveTo(side*.9,y+13,side*.7,y+12)
 c.lineTo(-side*.7,y+12);c.quadraticCurveTo(-side*.9,y+13,-side-14,y-2)
 c.fillStyle=deep?'#203640':'#344a4e';c.fill()
 c.strokeStyle='#1f2f38';c.lineWidth=2;c.stroke()
 for(let i=-6;i<=6;i++){
  const n=i/6
  c.beginPath();c.moveTo(ridge*n,y-cap+3)
  c.quadraticCurveTo(n*side*.63,y-cap*.30,n*side*.88,y+7-Math.abs(n)*4)
  c.strokeStyle=i%2===0?'#90a29b5e':'#171f294f';c.lineWidth=1.3;c.stroke()
 }
 c.beginPath();c.moveTo(-side-14,y-3)
 c.quadraticCurveTo(-side*.72,y+5,-ridge,y-cap-2)
 c.quadraticCurveTo(0,y-cap-6,ridge,y-cap-2)
 c.quadraticCurveTo(side*.72,y+5,side+14,y-3)
 c.quadraticCurveTo(side*.83,y+9,side*.63,y+2)
 c.quadraticCurveTo(side*.43,y-cap*.39,ridge*.98,y-cap+2)
 c.lineTo(-ridge*.9,y-cap+3)
 c.quadraticCurveTo(-side*.45,y-cap*.33,-side*.62,y+2)
 c.quadraticCurveTo(-side*.83,y+8,-side-14,y-3)
 c.fillStyle=frost;c.fill()
 line(c,[-ridge,y-cap-2,-ridge+6,y-cap-7,-ridge+1,y-cap-10],ink,2)
 line(c,[ridge,y-cap-2,ridge-6,y-cap-7,ridge-1,y-cap-10],ink,2)
}

function window(c:C,x:number,y:number,w:number,h:number){
 rect(c,x-2,y-2,w+4,h+4,'#492c25')
 rect(c,x,y,w,h,'#d18b50')
 rect(c,x,y,w,h*.65,'#ffc681')
 for(let i=1;i<4;i++)rect(c,x+i*w/4-1,y,2,h,'#674134')
 for(let i=1;i<3;i++)rect(c,x,y+i*h/3,w,1.5,'#7b4a35')
}

function gatehouse(c:C,x:number,y:number,s:number,t:number,style:'stockade'|'manor'|'citadel'|'pass',label:string,bright=true){
 c.save();c.translate(x,y);c.scale(s,s)
 const manor=style==='manor',citadel=style==='citadel',pass=style==='pass'
 const wide=manor?228:citadel?183:pass?176:146
 const tall=manor?102:citadel?114:pass?81:86
 const h=wide/2
 softEllipse(c,0,1,h+23,10,'#23383f52')
 line(c,[-h-14,0,-h-8,-12,h+8,-12,h+16,0,h+7,6,-h-9,6],'#8b9691',1,true)
 line(c,[-h-12,0,-h-8,-12,h+8,-12,h+14,0,h+4,-2,-h+8,-2],frost,1,true)
 rect(c,-h,-tall,wide,tall-10,manor?'#857369':pass?'#526265':'#5e4438')
 if(!manor)for(let k=0;k<3;k++)for(let j=0;j<9;j++){
  const u=-h+6+j*(wide-12)/9+(k%2)*5,v=-13-(k+1)*12
  line(c,[u,v,u+15,v,u+17,v-2],pass?'#78908b':'#957352',1.1)
 }
 const door=manor?27:citadel?30:pass?25:23
 c.beginPath();c.moveTo(-door,-8);c.lineTo(-door,-tall*.67)
 c.quadraticCurveTo(0,-tall*.92,door,-tall*.67);c.lineTo(door,-8);c.closePath()
 c.fillStyle='#262c30';c.fill();c.strokeStyle='#382b25';c.lineWidth=3;c.stroke()
 if(bright){
  for(const d of [-1,1]){
   line(c,[d*5,-11,d*5,-tall*.76,d*(door-4),-tall*.68,d*(door-4),-11],'#794b38',1,true)
   for(let i=0;i<3;i++)line(c,[d*(8+i*6),-13,d*(8+i*6),-tall*.69],'#3c2a26',1)
   for(const v of [20,42])disc(c,d*12,-v,2.5,gold,wood,1)
  }
 }else{
  line(c,[-door+4,-10,-door+6,-tall*.44,-door+18,-tall*.59,-door+12,-tall*.40,-7,-11],wood,1,true)
  line(c,[door-4,-10,door*.68,-tall*.49,door*.29,-tall*.52,door*.57,-tall*.34,9,-10],wood,1,true)
 }
 for(const d of [-1,1]){
  const col=d*(h-6),doorCol=d*(door+5),win=d*(door+16+Math.max(0,h-door-44)*.53)-9
  rect(c,col-4,-tall+2,8,tall-10,wood);rect(c,col-2,-tall,2,tall-12,straw)
  rect(c,doorCol-4,-tall+3,8,tall-9,wood);rect(c,doorCol-1,-tall,2,tall-13,straw)
  if(bright)window(c,win,-tall*.61,18,24)
  line(c,[col-7,-10,col+7,-10,col+8,-3,col-8,-3],'#727e77',1,true)
  if(!pass)lantern(c,col-d*7,-tall+8,t,.71)
 }
 line(c,[-h-3,-tall+8,h+3,-tall+8],wood,8)
 line(c,[-h-3,-tall+5,h+3,-tall+5],straw,2)
 roof(c,wide,-tall,manor?35:pass?24:30,true)
 if(citadel){
  rect(c,-34,-tall-54,68,24,'#67463a')
  for(let i=-1;i<=1;i++)window(c,i*20-6,-tall-51,12,17)
  roof(c,82,-tall-56,22,true)
 }
 box(c,-34,-tall+5,68,23,'#233b40',gold,4)
 txt(c,label,0,-tall+16,manor?15:14,paper,'center',true,58)
 c.restore()
}

function palisade(c:C,x:number,y:number,count:number,s:number,tint='#795743'){
 c.save();c.translate(x,y);c.scale(s,s)
 const left=-count*7
 softEllipse(c,0,0,count*7+8,6,'#2d484638')
 for(let i=0;i<count;i++){
  const z=left+i*14,h=35+noise(i)*9
  line(c,[z,0,z,-h,z+5,-h-10,z+11,-h,z+11,0],wood,1,true)
  line(c,[z+2,-2,z+2,-h,z+5,-h-8,z+8,-h,z+8,-3],tint,1,true)
  line(c,[z+1,-h+2,z+5,-h-9,z+10,-h],frost,1.2)
 }
 rect(c,left-4,-20,count*14+1,5,wood);rect(c,left-2,-20,count*14-3,1.2,straw)
 c.restore()
}

function drum(c:C,x:number,y:number,s:number){
 c.save();c.translate(x,y);c.scale(s,s)
 softEllipse(c,0,0,30,5,'#2d48474f')
 line(c,[-23,0,-9,-30,9,-30,23,0],'#493529',6)
 line(c,[-17,-12,17,-12],'#9d754d',3)
 line(c,[-20,-27,-22,-55,-12,-65,12,-65,22,-54,20,-27],wood,1,true)
 softEllipse(c,-2,-46,19,23,'#ac4630');softEllipse(c,5,-47,17,22,'#e9c789')
 c.strokeStyle='#6f4436';c.lineWidth=2;c.stroke()
 for(let j=0;j<10;j++){
  const a=j*Math.PI/5
  disc(c,5+Math.cos(a)*13,-47+Math.sin(a)*18,1.4,'#8b4d32')
 }
 c.beginPath();c.arc(5,-47,7,0,Math.PI*2);c.strokeStyle='#8c4d365c';c.lineWidth=2;c.stroke()
 c.restore()
}

function strawRack(c:C,x:number,y:number,s:number,burning:boolean,t:number){
 c.save();c.translate(x,y);c.scale(s,s)
 softEllipse(c,0,0,42,6,'#25343c50')
 line(c,[-41,-7,-31,-36,26,-41,39,-9],burning?'#674334':'#967343',1,true)
 for(let i=0;i<35;i++){
  const x=(noise(i+421)-.5)*68,h=3+noise(i+367)*26
  line(c,[x,-9,x-5,-h,x-2,-h-9],burning?'#bc764a':i%4===0?'#dfbd7c':'#bb9d61',1.15)
 }
 line(c,[-40,-6,-43,-42],wood,5);line(c,[39,-9,42,-43],wood,5)
 line(c,[-42,-21,41,-23],wood,4)
 line(c,[-42,-41,-38,-42],frost,2);line(c,[38,-43,45,-43],frost,2)
 if(burning)for(let i=0;i<5;i++){
  const x=i*14-26,h=17+noise(i+121)*18,d=Math.sin(t*5+i)*5
  c.beginPath();c.moveTo(x-8,-11);c.quadraticCurveTo(x-12,-25,x+d,-18-h)
  c.quadraticCurveTo(x+d-5,-25,x+9,-28);c.quadraticCurveTo(x+14,-18,x+4,-11)
  c.fillStyle=i%2===0?'#d56a3d':'#ed9d50';c.fill()
  disc(c,x+d*.78,-24-h-3*Math.cos(t*3+i),1.35,'#f7ba74')
 }
 c.restore()
}

function bridge(c:C,x:number,t:number){
 c.save();c.translate(x-730,0)
 const shoreline=[601,457,672,461,729,482,780,466,861,458,884,477,864,502,884,527,869,561,916,611,557,611,594,569,605,530,592,509,610,486]
 line(c,shoreline,'#819d9f9c',1,true)
 line(c,[623,472,679,473,724,498,783,479,858,467,851,500,871,528,854,565,893,611,574,611,609,572,622,530,607,510,628,488],'#395e6c',1,true)
 line(c,[617,477,625,488,609,512,618,535,609,565,575,607,594,574,600,538,593,511,609,487,603,478],frost,1,true)
 line(c,[866,482,849,503,871,529,855,564,893,611,915,611,868,559,883,529,867,501,878,477],frost,1,true)
 for(let i=0;i<34;i++){
  const y=477+noise(i+31)*132,f=(y-477)/133
  const near=624+Math.sin(f*8)*12-25*f,far=848+34*f
  const x=near+noise(i+69)*(far-near-51)+Math.sin(t*2+i)*4
  line(c,[x,y,x+12,y-.7,x+32+noise(i+105)*17,y],i%4===0?'#d1ded37a':'#8eb2ad74',i%4===0?1.5:.8)
 }
 line(c,[544,524,926,524,949,581,932,594,520,594,508,582],'#362d2a',1,true)
 for(let j=0;j<23;j++){
  const x=545+j*16.5,end=520+j*19
  line(c,[x,523,x+15,523,end+18,583,end,583],j%3===0?'#826c56':'#987e63',1,true)
  line(c,[x+2,526,end+4,577],'#bca17d',1.1)
  line(c,[x+3,532,x+12,532,end+10,559,end+3,552],j%3===0?'#a39e8c':'#aa987c',1,true)
  disc(c,end+7,574,1.5,'#4a3f36')
  line(c,[x+1,525,x+13,525,x+13,531,x+6,529,x,535],j%2===0?frost:'#c4c2ad',1,true)
 }
 line(c,[519,585,932,585],'#5d4537',4)
 for(const [j,x] of [542,611,680,751,820,895,928].entries()){
  const h=j===3?14:j===4?23:38
  line(c,[x,528,x,528-h],wood,6);line(c,[x-1,527,x-1,530-h],straw,1.8)
  line(c,[x-5,528-h,x+4,528-h],frost,3)
 }
 for(const [a,b] of [[542,611],[611,680],[820,895],[895,928]]){
  c.beginPath();c.moveTo(a,497);c.quadraticCurveTo((a+b)/2,517,b,497)
  c.strokeStyle='#553f33';c.lineWidth=2.7;c.stroke()
 }
 line(c,[680,497,699,511,708,523],wood,2.2)
 line(c,[820,508,802,519,792,523],wood,2.2)
 rock(c,582,582,.79,3);rock(c,892,595,1,8);rock(c,856,490,.58,12)
 c.restore()
}

function defenseGround(c:C,b:Battle,t:number){
 const ground=c.createLinearGradient(0,148,0,610)
 ground.addColorStop(0,'#b8c9c4f5');ground.addColorStop(.3,'#d4ded3f5');ground.addColorStop(1,'#e7e8d5fa')
 c.fillStyle=ground
 c.beginPath();c.moveTo(0,154)
 for(let x=0;x<=1440;x+=24)c.lineTo(x,142+noise(x+5)*4)
 c.lineTo(1440,610);c.lineTo(0,610);c.closePath();c.fill()
 paperTexture(c,114,153,1265,447,270,'#375b601e','#fffbe157')
 for(let lane=0;lane<5;lane++){
  const center=laneY(lane)
  if(lane===b.lane){
   const stripe=c.createLinearGradient(119,0,1355,0)
   stripe.addColorStop(0,'#126f6651');stripe.addColorStop(.47,'#5a9b7c24');stripe.addColorStop(1,'#68897004')
   c.fillStyle=stripe;c.fillRect(117,center-40,1235,80)
   for(const dy of [-40,40]){
    line(c,[118,center+dy,326,center+dy,381,center+dy+(dy<0?4:-4),1290,center+dy+(dy<0?4:-4)],'#2b736663',1.2)
    line(c,[119,center+dy,245,center+dy],'#e9e1a7ad',1.75)
   }
  }
  if(lane<4){
   line(c,[116,center+44,1390,center+44],'#4c6a6b35',1)
   line(c,[116,center+45,1390,center+45],'#fff8db8a',1)
  }
  const y=groundY(4,lane)+5
  gatehouse(c,151,y,.58,t,'pass','一二三四五'[lane],true)
  palisade(c,219,y+2,3,.77,'#687d70')
  banner(c,124,y,49,1,t,lane===b.lane?'#218376':'#4b625e')
  palisade(c,1335,y+2,4,.81)
  banner(c,1372,y,59,-1,t,'#824139')
  for(let j=0;j<2;j++)rock(c,258+j*1052,y+5+j*8,.54,lane*3+j+42)
 }
}

function trial(c:C,t:number){
 const x=731,y=547
 c.beginPath();c.ellipse(x,y,289,42,0,0,Math.PI*2)
 c.fillStyle='#34676222';c.fill()
 c.strokeStyle='#3e716a52';c.lineWidth=2;c.stroke()
 for(const w of [203,272]){
  c.beginPath();c.ellipse(x,y,w,w*.138,0,0,Math.PI*2);c.strokeStyle='#b0945847';c.lineWidth=1.3;c.stroke()
 }
 for(let i=0;i<14;i++){
  const a=i*Math.PI/7
  line(c,[x+Math.cos(a)*268,y+Math.sin(a)*36,x+Math.cos(a)*283,y+Math.sin(a)*41],'#8f7e526e',1.2)
 }
 for(const [x,y] of [[548,501],[922,498]]){
  drum(c,x,y,.93)
  banner(c,x-38,y,101,x<731?1:-1,t,'#285657','試')
  rock(c,x+27,y+4,.6,x)
 }
}

function snowVeil(c:C,index:number){
 const dusk=c.createLinearGradient(0,435,0,610)
 dusk.addColorStop(0,'#fff0d900')
 dusk.addColorStop(.47,index===1?'#e6dec277':'#e8ede280')
 dusk.addColorStop(.79,index===5?'#e4ddc78a':'#e9ead194')
 dusk.addColorStop(1,'#b8c3ad21')
 c.fillStyle=dusk;c.fillRect(0,435,1440,175)
}

function ritualGround(c:C,b:Battle,t:number){
 snowVeil(c,b.index)
 paperTexture(c,27,502,1370,94,144,'#253f4426','#fffde450')
 for(const [x,y,s] of [[26,564,24],[55,589,20],[135,590,16],[405,593,14],[1045,596,13],[1328,590,20],[1404,569,27]])reed(c,x,y,s,x)
 for(const [x,y,s] of [[49,575,1.1],[310,591,.51],[441,513,.58],[1005,514,.64],[1388,576,1.15],[1267,592,.58]])rock(c,x,y,s,x)
 const home=screenX(b.homeX),base=screenX(b.baseX)
 trial(c,t)
 for(const [x,y,s] of [[37,524,.86],[1390,520,.83],[1422,525,1.02]])pine(c,x,y,s)
 gatehouse(c,home-28,547,.75,t,'pass','试阵')
 gatehouse(c,base+36,547,.82,t,'pass','天罡')
}

function laneTracks(c:C,left:number,right:number,index:number,base:number){
 const step=240
 for(let tile=Math.floor((left-60)/step);tile*step<right+60;tile++){
  const start=tile*step
  const scorched=index===5&&start>base-1750
  for(const [y,color,w] of [[524,'#586d6b23',4],[537,'#fff9de8e',1.4],[570,'#6f787224',3.1],[575,'#fffbe399',2]] as const){
   const track:number[]=[]
   for(let x=start;x<=start+step;x+=40)track.push(x,y+Math.sin(x*.012+index)*2.8+Math.sin(x*.029)*1.4)
   line(c,track,scorched&&y<530?'#74504263':color,w)
  }
  for(let j=0;j<21;j++){
   const seed=tile*31+j+index*127,x=start+noise(seed)*step
   const y=502+noise(seed+181)*100,w=3+noise(seed+27)*31
   line(c,[x,y,x+w*.64,y-.6,x+w,y+.13],j%4===0?(scorched?'#67524542':'#253f4426'):'#fffde484',j%5===0?1.4:.7)
  }
  const x=start+40+noise(tile+89)*145
  softEllipse(c,x,599+noise(tile+61)*6,45+noise(tile+71)*35,3.5,'#485e571e')
  rock(c,x,587+noise(tile+31)*10,.28+noise(tile+27)*.38,tile+7)
  reed(c,x+16,600,8+noise(tile+53)*13,tile+17)
  if(tile%2===0)reed(c,start+195,504,11+noise(tile+96)*11,tile+89)
 }
}

function distantTrees(c:C,index:number,camera:number){
 const drift=camera*.59
 const step=index===0?142:index===1?235:190
 const veil=c.createLinearGradient(0,414,0,496)
 veil.addColorStop(0,'#d9e3d800');veil.addColorStop(.68,'#d2dfce36');veil.addColorStop(1,'#e4e6c900')
 c.fillStyle=veil;c.fillRect(0,414,1440,82)
 c.save();c.globalAlpha=index===0?.52:.37
 for(let i=Math.floor((drift-160)/step);i*step<drift+1480;i++){
  if(index===3&&i%4===1)continue
  const x=i*step+noise(i+index*8)*step*.52-drift,y=475+noise(i+9)*12
  for(let j=0;j<3;j++){
   const px=x+22*j,py=y+j*3,h=28+noise(i*3+j+21)*(index===0?61:35)
   line(c,[px-10,py,px-13,py-15,px-8,py-17,px-10,py-h*.56,px-5,py-h*.6,px,py-h,
    px+6,py-h*.56,px+12,py-h*.51,px+9,py-h*.39,px+16,py-13,px+11,py-11,px+13,py],j===0?'#426662':'#547775',1,true)
   line(c,[px,py-h,px-5,py-h*.61,px-9,py-h*.55,px-4,py-h*.56,px-8,py-15],frost,1)
  }
 }
 c.restore()
}

function winterTree(c:C,x:number,y:number,s:number,seed:number){
 c.save();c.translate(x,y);c.scale(s,s)
 softEllipse(c,8,0,39,5,'#26485235')
 line(c,[-9,0,-5,-34,-9,-64,1,-93,9,-124,13,-127,9,-91,5,-58,13,-16,17,1],wood,1,true)
 line(c,[4,-2,2,-32,-4,-64,1,-86,9,-113],'#a19a7d',2.7)
 for(let i=0;i<8;i++){
  const dir=i%2===0?1:-1,rootY=-17-i*11,reach=(32+noise(i+seed)*24-i*1.2)*dir
  const peak=rootY-24-noise(i+seed+19)*28
  line(c,[1,rootY,reach*.51,rootY-11,reach*.83,peak+9,reach,peak],wood,4-i*.31)
  line(c,[reach*.48,rootY-13,reach*.8,peak+7,reach,peak-1],i%3===0?'#a1957c':frost,1.7)
  line(c,[reach*.65,rootY-13,reach*.68,peak-5,reach*.77,peak-15],wood,1.4)
 }
 c.restore()
}

function forestBluff(c:C,x:number,y:number,s:number){
 c.save();c.translate(x,y);c.scale(s,s)
 softEllipse(c,0,4,124,9,'#28444c4b')
 line(c,[-121,1,-107,-32,-86,-43,-69,-70,-42,-63,-14,-86,14,-72,40,-80,64,-52,93,-41,115,-7,97,5], '#3c555a',1,true)
 line(c,[-107,-32,-86,-43,-69,-70,-42,-63,-14,-86,14,-72,40,-80,64,-52,93,-41,107,-19,76,-20,51,-43,29,-28,
  18,-47,-15,-56,-35,-33,-65,-39,-90,-28], '#bac7ba',1,true)
 line(c,[-107,-32,-86,-43,-69,-70,-42,-63,-14,-86,14,-72,40,-80,64,-52,93,-41,106,-22,78,-32,63,-43,42,-61,19,-56,
  -16,-72,-42,-52,-63,-60,-80,-37],frost,1,true)
 for(const [a,b,d,e] of [[-97,-25,-103,1],[-72,-35,-76,-7],[-29,-34,-40,3],[-5,-53,-2,-14],[19,-36,30,-4],[53,-26,67,0],[83,-18,97,-5]]){
  line(c,[a,b,(a+d)/2+3,(b+e)/2,d,e],'#203d47a7',2.1)
  line(c,[a+6,b+4,(a+d)/2+8,(b+e)/2,d+5,e-4],'#94a7a191',1.3)
 }
 c.restore()
}

function manorWall(c:C,x:number,y:number,w:number){
 const left=x-w/2,right=x+w/2
 line(c,[left-8,y,right+8,y,right+4,y+5,left-7,y+5],'#45595145',1,true)
 rect(c,left,y-52,w,51,'#78766b');rect(c,left+3,y-50,w-6,38,'#c1b39b');rect(c,left+3,y-50,w-6,4,'#928677')
 for(let z=31;z<w-21;z+=54){
  line(c,[left+z-9,y-31,left+z,y-39,left+z+9,y-31,left+z,y-24],'#9a8d7c',1,true)
  line(c,[left+z-5,y-31,left+z,y-36,left+z+5,y-31,left+z,y-26],'#676c65',1,true)
  line(c,[left+z-19,y-19,left+z+20,y-19],'#d7c7a8',1.05)
 }
 for(let i=8;i<w-12;i+=20){
  line(c,[left+i,y-5,left+i+12,y-5],'#ada18c',1.3)
  line(c,[left+i,y-12,left+i,y-7],'#5e6157',.9)
 }
 line(c,[left-13,y-57,left-8,y-62,left+6,y-57,right-6,y-57,right+8,y-62,right+13,y-57,right+6,y-46,left-6,y-46],'#28434d',1,true)
 line(c,[left-12,y-57,left-8,y-63,left+5,y-58,right-5,y-58,right+7,y-63,right+12,y-57],frost,2.5)
 for(let i=9;i<w;i+=11)line(c,[left+i+2,y-56,left+i,y-47],'#172d386f',1.1)
 for(const d of [-1,1]){rect(c,x+d*(w/2-7)-3,y-48,6,47,'#6d6150')}
}

function pavilion(c:C,x:number,y:number,s:number,t:number,label:string){
 c.save();c.translate(x,y);c.scale(s,s)
 softEllipse(c,0,3,86,6,'#25424d3e')
 line(c,[-65,-1,-53,-12,53,-12,65,-1,59,4,-59,4],'#747a70',1,true)
 line(c,[-61,-3,-54,-11,53,-11,60,-3],frost,2)
 for(const z of [-48,-22,22,48]){
  rect(c,z-3,-66,6,57,z%24===0?'#584234':'#815d43')
  line(c,[z-1,-61,z-1,-14],straw,1.25)
 }
 for(const d of [-1,1]){
  line(c,[d*22,-33,d*51,-33,d*51,-27,d*22,-27],'#44362e',1,true)
  lantern(c,d*43,-61,t,.49)
  line(c,[d*22,-58,d*27,-48,d*45,-48,d*48,-58],'#9c714d',3)
 }
 line(c,[-57,-58,57,-58],wood,5)
 roof(c,126,-69,26,true)
 box(c,-26,-64,52,18,ink,gold,3)
 txt(c,label,0,-55,13,paper,'center',true,48)
 c.restore()
}

function timber(c:C,x:number,y:number,s:number,burnt=false){
 c.save();c.translate(x,y);c.scale(s,s)
 softEllipse(c,0,0,55,5,'#2a3b3e57')
 for(const [u,v] of [[-29,-7],[8,-7],[-4,-19]]){
  const shade=burnt?'#513b32':'#705540'
  line(c,[u-8,v-8,u+46,v-13,u+52,v-9,u+51,v+3,u,v+6],shade,1,true)
  line(c,[u,v-5,u+43,v-10,u+48,v-8],burnt?'#a27353':frost,2.65)
  disc(c,u,v,7,shade,'#4d3f35',2)
  disc(c,u,v,5,burnt?'#9a7252':'#b39165','#5e4b3c',1)
  disc(c,u,v,2,'#76573f')
 }
 c.restore()
}

function smoke(c:C,x:number,y:number,s:number,t:number){
 c.save();c.translate(x,y);c.scale(s,s)
 const haze=c.createRadialGradient(0,36,6,0,36,82)
 haze.addColorStop(0,'#f6a24b53');haze.addColorStop(.55,'#d9703635');haze.addColorStop(1,'#d9663400')
 c.fillStyle=haze;c.fillRect(-83,-47,166,135)
 for(let i=7;i>=0;i--){
  const p=i/7,d=Math.sin(t*.75+i*.92)*6
  softEllipse(c,p*p*96+d,-p*122,19+p*28,12+p*14,i%3===0?'#82605128':'#49404434')
 }
 for(let i=0;i<8;i++){
  const lift=1+((t*.77+i*.14)%1)
  const dx=(noise(i+42)-.35)*49*lift
  disc(c,dx,18-(18+i%5*11)*lift,i%3===0?1.7:.9,'#f7ac59c9')
 }
 c.restore()
}

function waypost(c:C,x:number,taken:boolean,n:number,t:number){
 const y=510,light=taken?'#96ddc1':'#dce9dc',cloth=taken?'#227467':'#4b697a'
 const wave=Math.sin(t*4+x*.01)*4
 softEllipse(c,x,y-1,27,5,'#23394354')
 line(c,[x-17,y,x-13,y-10,x+13,y-10,x+20,y,x+17,y+5,x-18,y+5],'#566a68',1,true)
 line(c,[x-16,y-1,x-13,y-10,x+13,y-10,x+18,y-3],frost,2.1)
 line(c,[x,y+1,x,y-126],wood,6)
 line(c,[x-1,y-16,x-1,y-124],straw,1.6)
 line(c,[x-25,y-114,x+25,y-114],ink,3.6)
 disc(c,x,y-127,4.3,taken?gold:light,ink,1.6)
 c.beginPath();c.moveTo(x-23,y-112);c.lineTo(x+23,y-112)
 c.quadraticCurveTo(x+22+wave,y-89,x+24+wave,y-67)
 c.lineTo(x,y-58);c.lineTo(x-24+wave,y-67)
 c.quadraticCurveTo(x-20+wave,y-92,x-23,y-112);c.closePath()
 c.fillStyle=cloth;c.fill();c.strokeStyle=light;c.lineWidth=1.7;c.stroke()
 txt(c,('一二三四'[n]??String(n+1))+'里',x,y-89,17,'#fff4d4','center',true)
 box(c,x-26,y-147,52,17,taken?'#164841':'#314957',light,3)
 txt(c,taken?'已夺':'待占',x,y-138,12,light)
}

export function scenery(c:C,b:Battle,mild:boolean,camera=0){
 const t=mild?0:b.time
 if(b.index===4){defenseGround(c,b,t);return}
 if(b.index===2){ritualGround(c,b,t);return}
 const index=b.index,base=b.baseX,home=b.homeX
 const left=camera-120,right=left+1440
 const inView=(x:number,r=130)=>x+r>left&&x-r<right
 distantTrees(c,index,camera)
 snowVeil(c,index)
 c.save();c.translate(120-camera,0)
 laneTracks(c,left,right,index,base)
 for(let x=-93,i=0;x<base+270;x+=251,i++){
  if(!inView(x,103)||b.index===3&&Math.abs(x-1480)<226)continue
  const px=x+noise(i+index*11)*79,y=482+noise(i+67)*31
  const s=.52+noise(i+5)*(index===0?1.13:.57)
  if(index===1&&i%2===1)winterTree(c,px,y,s,i+27)
  else pine(c,px,y,s,index===0&&i%3===0)
  if(index===0&&i%3!==1)pine(c,px-41,y+4,s*.63,true)
  if(i%3===2)rock(c,px+42,y+5,.84,i+34)
 }
 if(index===0){
  if(inView(404,193)){forestBluff(c,404,500,1.1);pine(c,316,511,1.42,true);pine(c,450,513,1.08)}
  if(inView(1940,218)){forestBluff(c,1940,508,1.42);pine(c,2022,516,1.46,true);pine(c,1852,516,.90)}
  if(inView(2745,162)){forestBluff(c,2745,506,.93);pine(c,2670,517,1.42);pine(c,2819,519,1.10,true)}
  if(inView(home))gatehouse(c,home-25,529,.75,t,'pass','林口')
  if(inView(710))pavilion(c,710,505,.91,t,'歇马亭')
  if(inView(1350)){timber(c,1350,516,1.12);rock(c,1407,519,1.08,88)}
  if(inView(1730)){pine(c,1698,521,1.49,true);rock(c,1740,516,1.29,57);winterTree(c,1764,513,.96,21)}
  if(inView(2435)){pavilion(c,2435,517,.98,t,'望林亭');timber(c,2340,518,.82)}
  if(inView(base,250)){
   palisade(c,base+85,544,8,.98)
   gatehouse(c,base+13,550,1.05,t,'stockade','野猪林',b.base>0)
   banner(c,base-72,544,122,-1,t,'#8a4638')
  }
 }else if(index===1){
  if(inView(home))gatehouse(c,home-22,529,.73,t,'manor','柴',true)
  for(const [x,y,w] of [[602,497,193],[1315,507,246],[2420,511,272],[3180,505,202],[base-229,535,375],[base+163,535,130]]){
   if(inView(x,w/2+20))manorWall(c,x,y,w)
  }
  if(inView(493))pavilion(c,493,513,.86,t,'饮马亭')
  if(inView(1620))gatehouse(c,1620,521,.80,t,'manor','东院')
  if(inView(2180)){pavilion(c,2180,505,.89,t,'柴庄驿');winterTree(c,2281,511,.87,63)}
  if(inView(2785)){winterTree(c,2695,523,1.03,98);gatehouse(c,2785,522,.74,t,'pass','石门')}
  if(inView(3310))pavilion(c,3310,519,1.04,t,'庄前亭')
  if(inView(base,240)){
   gatehouse(c,base,549,1.11,t,'manor','柴进庄',b.base>0)
   for(const x of [base-163,base+145])banner(c,x,545,114,x<base?1:-1,t,'#8b5634')
  }
 }else if(index===3){
  if(inView(home))gatehouse(c,home-31,529,.83,t,'pass','粮仓')
  if(inView(556)){pavilion(c,556,506,.82,t,'屯粮');strawRack(c,650,514,.78,false,t)}
  if(inView(1172)){timber(c,1172,518,.83);reed(c,1223,526,20,51)}
  if(inView(1480,241))bridge(c,1480,t)
  if(inView(1780)){pavilion(c,1780,509,.91,t,'石桥驿');banner(c,1847,516,103,1,t,'#56786b','运')}
  if(inView(2370)){winterTree(c,2270,513,1.03,19);gatehouse(c,2370,518,.82,t,'pass','渡口')}
  if(inView(2695,170)){
   softEllipse(c,2695,504,151,14,'#61868b90')
   line(c,[2553,503,2590,501,2612,503,2642,499,2679,500,2720,494,2791,497,2828,502],frost,2.5)
   for(let i=0;i<7;i++)reed(c,2570+i*35,505+noise(i)*9,14+noise(i+11)*13,i+61)
  }
  if(inView(3110)){manorWall(c,3055,507,190);pavilion(c,3180,521,.81,t,'接粮亭')}
  if(inView(base,170)){
   gatehouse(c,base+35,546,.86,t,'pass','接粮')
   banner(c,base-24,547,87,-1,t,jade,'粮')
  }
 }else{
  if(inView(home))gatehouse(c,home-19,530,.76,t,'stockade','梁山')
  if(inView(633,211)){palisade(c,530,501,10,.8);gatehouse(c,674,517,.78,t,'pass','草场外哨');strawRack(c,780,515,.77,false,t)}
  if(inView(1394,210)){manorWall(c,1290,500,146);pavilion(c,1394,509,.98,t,'料仓');strawRack(c,1502,520,.86,false,t)}
  if(inView(2268,193)){palisade(c,2250,490,13,.9);strawRack(c,2212,521,1.1,false,t);timber(c,2350,524,.88)}
  if(inView(2845,190)){pavilion(c,2760,519,.95,t,'巡更亭');strawRack(c,2895,501,1.13,false,t);timber(c,2982,519,.85,true)}
  if(inView(3470,251)){
   smoke(c,3488,456,1.18,t);smoke(c,3620,456,1.06,t)
   palisade(c,3535,497,14,.91,'#664637')
   strawRack(c,3470,521,1.2,true,t);strawRack(c,3620,521,1.08,true,t)
   timber(c,3370,525,1,true)
  }
  if(inView(4140,230)){
   smoke(c,4140,446,1.28,t);winterTree(c,4068,526,.96,77)
   palisade(c,4230,510,9,.88,'#694b3d');strawRack(c,4140,525,1.32,true,t)
  }
  if(inView(base,285)){
   smoke(c,base-134,460,1.15,t);smoke(c,base+124,471,.92,t)
   for(const x of [base-189,base+152]){
    palisade(c,x,542,11,1.02)
    banner(c,x,542,132,x<base?1:-1,t,'#8a362d')
   }
   gatehouse(c,base,549,1.19,t,'citadel','草料场',b.base>0)
   strawRack(c,base-121,538,.93,true,t)
   strawRack(c,base+129,546,.8,true,t)
  }
 }
 for(const [n,post] of b.posts.entries()){
  if(inView(post.x,32))waypost(c,post.x,post.taken,n,t)
 }
 if(b.maxBase>0&&b.base>0&&inView(base,60)){
  const x=base+(index===0?13:0),y=index===0?409:index===1?376:302
  bar(c,x-43,y,86,5,b.base/b.maxBase,'#ba5b3e')
 }
 c.restore()
}
