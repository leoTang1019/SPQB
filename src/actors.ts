/** Brush silhouettes are authored in local coordinates. Cache the numeric commands,
 * so the same artwork works on mini-game canvases without a DOM or Path2D. */
type Ctx = CanvasRenderingContext2D
const contours = new Map<string, (number|string)[]>()
const ink='#171b2c', hair='#222538', glint='#45526a', gold='#edb558', light='#fff0ac', bronze='#aa5835', white='#ffefd0', red='#d33432', wine='#812733'
const leaders=new Set(['lin','zhu','song','du','ruan','wu','yang'])
class Brush {
  c:Ctx
  constructor(c:Ctx){this.c=c}
  paint(fill:string,edge:string,width:number){
    const c=this.c
    if(fill){c.fillStyle=fill;c.fill()}
    if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke()}
  }
  p(s:string,fill:string,edge=ink,width=1.6){
    let a=contours.get(s)
    if(!a){
      a=s.split(' ').map(n=>isNaN(+n)?n:+n)
      contours.set(s,a)
    }
    const c=this.c
    c.beginPath();c.moveTo(+a[0],+a[1])
    for(let i=2;i<a.length;){
      const n=a[i++]
      if(n==='Q')c.quadraticCurveTo(+a[i++],+a[i++],+a[i++],+a[i++])
      else if(n==='C')c.bezierCurveTo(+a[i++],+a[i++],+a[i++],+a[i++],+a[i++],+a[i++])
      else if(n==='Z')c.closePath()
      else c.lineTo(+n,+a[i++])
    }
    this.paint(fill,edge,width)
  }
  dot(x:number,y:number,r:number,fill:string,edge='',w=1){
    this.c.beginPath();this.c.arc(x,y,r,0,Math.PI*2);this.paint(fill,edge,w)
  }
  line(x:number,y:number,u:number,v:number,color:string,w:number){
    const c=this.c
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);this.paint('',color,w)
  }
}
function palette(k:string,enemy:boolean){
  if(enemy)return ['#852935','#d54632','#ff8850']
  switch(k){
    case 'lin':return ['#1b304d','#325782','#7bbbd1']
    case 'song':return ['#244051','#367d78','#78d9b0']
    case 'zhu':return ['#153946','#14877f','#67ddc2']
    case 'du':return ['#223858','#3d6994','#80cbd9']
    case 'wu':return ['#264353','#51828b','#efebbd']
    case 'ruan':return ['#1a465b','#207ca3','#5adad6']
    case 'boatman':return ['#1d414a','#287977','#79c8ac']
    default:return ['#16394a','#147887','#58c8c7']
  }
}
// The eyes are asymmetric to keep the gaze on the opponent when the sprite flips.
function head(b:Brush,k:string,colors:string[],detail:boolean){
  const c=b.c,[shade,cloth,hi]=colors
  const broad=k==='song'||k==='du', tan=broad||k==='ruan'||k==='boatman'
  const skin=tan?'#e99a59':'#ffca8b',shadow=tan?'#b7593e':'#d67b53',shine=tan?'#ffbd75':'#ffe0a5'
  const hat=k==='boatman'||k==='zhu'||k==='vine'
  const helm=['pike','shield','horse','yang'].includes(k)
  const scarf=k==='lin'?red:cloth
  if(broad)c.scale(1.09,1)
  if(k==='lin'||k==='ruan'||k==='yang'){
    b.p('-14 -17 Q -27 -30 -34 -16 Q -38 -6 -46 -9 Q -42 -3 -36 -4 Q -44 6 -51 3 Q -44 14 -31 9 -36 15 Q -20 12 -14 -17 Z',hair)
    b.p('-19 -17 Q -28 -25 -34 -13 Q -27 -18 -26 -12 Q -25 -16 -19 -17',glint,'')
  }
  if(!hat&&!helm&&k!=='song'&&k!=='wu'){
    b.p('-15 -18 Q -24 -34 -10 -35 Q 2 -36 2 -20 Z',hair)
    b.p('-17 -28 Q -16 -35 -7 -33 Q -13 -32 -12 -27 Z',glint,'')
    b.p('-18 -24 -1 -28 1 -22 -15 -19 Z',k==='lin'?gold:cloth,ink,1.2)
    b.line(-21,-24,5,-29,gold,1.7);b.dot(-21,-24,2,gold,ink)
  }
  b.p('-20 18 Q -29 15 -27 -2 Q -29 -20 -12 -24 Q 9 -31 22 -16 Q 28 -8 22 6 21 17 9 21 -11 22 Z',hair)
  b.p('-20 -6 Q -16 -20 3 -19 Q 23 -19 23 -3 24 5 22 8 Q 26 17 11 23 Q 6 27 -7 22 Q -20 18 -20 -6 Z',shadow)
  b.p('-12 -4 -10 -16 11 -17 Q 23 -14 22 1 21 8 Q 25 15 11 21 Q 6 24 -4 19 Q -12 15 -12 -4',skin,'')
  b.p('-8 -3 Q 3 -15 21 -8 21 0 Q 11 -4 -8 -3',shine,'')
  b.p('-17 4 Q -23 -3 -26 3 Q -29 12 -17 14 Z',skin,ink,1.4)
  b.p('-24 5 Q -20 2 -19 10 -22 8 -21 11',shadow,'')
  if(k==='yang'){
    b.p('-15 -10 Q -8 -3 0 -4 -3 0 Q 10 4 0 11 -4 17 -6 12 -11 13 Z','#387080','')
    b.p('-12 -5 -3 1 -7 1 1 9 -8 6','#629795','')
  }
  b.p('-17 12 Q -21 8 -21 -4 -24 0 Q -28 -20 -8 -24 Q 15 -29 24 -12 26 -5 Q 14 -7 11 -13 13 -7 Q 6 -8 2 -15 Q 0 -7 -12 -4 -10 -9 Q -14 -5 -14 3 -13 11 Z',hair)
  b.p('-24 -7 Q -22 -21 -2 -22 -10 -19 2 -19 Q -9 -17 -19 -10 -16 -15 Z',glint,'')
  if(k==='lin'||k==='ruan'){
    b.p('-16 -11 Q -9 -20 9 -17 Q 5 -8 -6 -4 -1 -10 Q -8 -3 -14 -2 Q -12 -6 -16 -11 Z',hair,ink,1)
    b.p('-11 -10 Q -3 -16 4 -15 -5 -10 -3 -13 Z',glint,'')
  }
  const calm=k==='wu'||k==='boatman',smirk=k==='zhu'||k==='ruan'
  for(let i=0;i<2;i++){
    c.save();c.translate(i?17:-3,5);c.scale(i?-.7:1,1)
    if(calm||k==='zhu')b.p('-7 1 Q -1 -3 6 1 Q -1 -1 -6 3 Z',ink,'')
    else {
      b.p('-7 -2 Q -3 -3 6 0 Q 4 6 -2 5 Q -6 5 -7 -2 Z','#fff6db',ink,1)
      b.dot(i?0:2,1.8,3.6,ink);b.dot(i?0:3,1,.95,'#fffadf')
      b.p('-9 -4 Q -4 -4 7 0 0 0 -7 -1 Z',ink,'')
    }
    c.translate(0,calm?-1:0)
    b.p(calm?'-8 -4 Q -4 -9 6 -4 5 -3 Q -3 -6 -8 -4':broad?'-10 -9 -4 -8 7 -3 5 0 -5 -3 -7 -6 Z':'-10 -8 -5 -7 Q 1 -6 7 -2 5 -1 -4 -4 Z',ink,ink,.65)
    if(detail)b.p('-9 6 -5 6 -8 7 Z',shadow,'')
    c.restore()
  }
  b.p('9 6 13 11 8 12 6 11 10 10',shadow,'')
  b.p('9 6 11 9 8 9',shine,'')
  if(k==='du'){
    b.p('-11 -7 -5 -1 -7 -1 -1 13 -6 7 -5 10 Z','#9d4436','')
    b.line(-8,1,-4,0,shine,1)
  }
  if(detail&&k!=='wu')for(let i=0;i<3;i++)b.line(-11+i*2,12,-10+i*2,10,shadow,.65)
  if(broad||k==='boatman'||k==='wu'||k==='zhu'){
    b.p(broad?'-17 9 Q -11 18 1 15 11 17 22 11 Q 22 21 15 24 17 26 8 26 5 30 -6 27 -4 29 Q -19 24 -17 9 Z':'-4 20 Q 7 23 15 19 Q 13 26 5 30 6 27 1 28 Z',hair)
    b.p('-6 16 Q 0 17 5 13 9 14 Q 13 12 20 17 14 17 9 15 Q 0 20 -6 16',hair,ink,.9)
    b.p('-1 23 6 25 4 26 Z',glint,'')
  }else if(k==='lin'||k==='yang'){
    b.p('-10 16 Q -1 23 10 22 15 20 11 25 5 26 -2 23 Z',hair,'')
    b.p('0 16 Q 5 13 9 14 13 13 17 15 10 15 8 15 Z',hair,'')
  }
  b.p(smirk?'-1 14 Q 6 19 14 15 Q 4 23 -1 14 Z':'3 18 Q 8 16 14 18',smirk?white:'',ink,1.25)
  if(k==='du'){
    b.p('-14 17 -5 22 -1 31 -11 26 -15 30 Z',hair)
    b.p('15 19 14 31 8 26 7 22 Z',hair)
  }
  if(k==='ruan'||k==='du'||k==='zhu')b.dot(-21,13,2.2,gold,bronze)
  if(hat){
    b.p('-38 -5 Q -30 -9 -5 -31 Q 0 -34 4 -31 35 -10 Q 10 -13 -23 -3 Z',k==='vine'?cloth:'#d49645')
    b.p('-34 -6 -2 -30 -15 -11 -21 -10 -12 -19 Z','#ffe29a','')
    b.p('-1 -30 33 -11 11 -13 Z','#965035','')
    for(let i=-2;i<=2;i++)b.line(-1,-28,i*11,-12-i,bronze,.7)
    b.p('-38 -5 Q -1 -19 35 -10 Q 25 -7 16 -8 Q -15 -5 -33 -2 Z',k==='zhu'?cloth:gold,ink,1.3)
    b.p('-33 -6 Q 4 -17 28 -11 Q 4 -14 -33 -6',light,'')
    if(k==='zhu')b.p('-26 -7 Q -35 -10 -29 -24 -27 -17 -23 -20 -24 -10 Z',red)
  }else if(helm){
    if(k==='pike')b.p('-9 -25 -12 -36 1 -30 8 -34 7 -25 Z',hi)
    if(k==='horse'||k==='yang')b.p('0 -19 Q 0 -39 -21 -36 -32 -31 -24 -31 Q -30 -28 -30 -22 Q -22 -29 -14 -25 Z',red)
    b.p('-25 0 Q -30 -29 -3 -29 Q 21 -31 25 -9 27 -5 15 -8 -13 -5 -17 8 -23 3 Z',shade)
    b.p('-22 -8 Q -22 -24 -4 -27 -10 -21 -10 -11 Z',hi,'')
    b.p('-6 -11 Q -6 -26 1 -28 8 -9 Z',cloth,'')
    b.p('-25 -5 Q 0 -15 26 -9 29 -5 Q 2 -10 -23 0 Z',gold)
    b.p('4 -11 8 -17 13 -11 9 -5 Z',gold,ink,1);b.dot(8.5,-11,2,cloth)
    b.p('-24 -2 -15 -4 -14 13 -25 18 Z',cloth);b.line(-22,0,-22,13,hi,1.5)
  }else if(k==='wu'){
    b.p('-23 -6 -21 -31 Q -5 -38 17 -31 22 -10 Z',shade)
    b.p('-17 -29 -5 -32 -8 -12 -17 -10 Z',cloth,'')
    b.p('-23 -12 Q -2 -18 22 -13 23 -8 Q 1 -12 -23 -6 Z',hi)
    b.dot(4,-13,4,gold,ink);b.dot(4,-13,2,cloth)
  }else{
    b.p('-26 -5 Q -10 -18 23 -13 24 -9 Q -6 -12 -25 1 Z',scarf,ink,1.1)
    b.p('-22 -6 Q -9 -14 19 -12 Q -5 -13 -22 -6',k==='lin'?'#ff9070':hi,'')
    if(k==='song'||k==='du'||k==='horn'||k==='blade'){
      b.p('-27 -5 Q -27 -26 -6 -26 Q 12 -28 23 -14 Q -3 -18 -27 -5 Z',cloth)
      b.p('-22 -12 Q -21 -24 2 -24 Q -14 -20 -14 -16 Z',hi,'')
      b.p('-25 -9 -39 -14 -33 -8 -40 -6 -26 -4 Z',cloth)
    }
    if(k==='lin'||k==='song'||k==='horn'){
      b.p('0 -12 6 -18 12 -12 7 -7 Z',gold,ink,1)
      b.p('4 -12 6 -15 9 -12 7 -10 Z',light,'')
    }
  }
}

function coat(b:Brush,k:string,colors:string[]){
  const [dark,base,hi]=colors
  b.p('-15 22 Q -19 42 -29 58 -15 56 -16 61 2 57 21 61 18 53 27 54 Q 17 36 15 23 Z',dark)
  b.p('-9 35 -21 56 -7 52 2 41 11 57 21 57 14 39 Z',base,'')
  b.p('-16 21 Q 1 13 18 23 21 36 13 46 -14 46 -22 31 Z',base)
  b.p('-14 25 1 39 14 22 17 25 -1 44 -18 29 Z',k==='lin'?hi:white,ink,1)
  b.p('-17 39 Q 0 44 17 39 16 46 Q 0 50 -16 46 Z','#573333')
  b.p('-3 41 5 41 7 46 1 49 -4 46 Z',gold,ink,1)
  b.dot(1,45,2,dark)
  b.p('-16 19 Q -30 19 -31 32 -15 37 -6 24 Z',dark)
  b.p('-29 31 Q -28 20 -15 22 -9 24 -17 28 Z',hi,'')
  b.p('-31 31 -15 34 -12 30 -15 37 -31 34 Z',gold,ink,1)
  b.dot(-24,29,1.6,gold,ink,.7)
  const lin=k==='lin'
  b.p('-23 16 Q -11 21 14 21 22 18 Q 23 25 16 28 7 33 Q -14 31 -21 25 Z',lin?wine:dark)
  b.p('-22 17 Q -2 25 19 20 Q 12 27 -3 26 8 30 Q -17 28 -22 17 Z',lin?red:base,'')
  b.p('-20 18 Q -6 24 12 22 Q 1 26 -13 22 Z',lin?'#ff8955':hi,'')
  if(k==='song'||k==='du')for(let i=0;i<6;i++)b.dot(-16+i*6,25+6*Math.sin(i*.65),3,gold,ink)
}
/** Canvas paths are not saved by save/restore. Call beginPath() before your next path. */
export function drawPortrait(c:Ctx,kind:string,x:number,y:number,r:number,enemy=false):void{
  if(r<=0)return
  c.save();c.translate(x,y);c.scale(r/39,r/39);c.lineJoin='round';c.lineCap='round'
  const b=new Brush(c), colors=palette(kind,enemy)
  b.dot(0,0,39,colors[0]);c.clip()
  b.dot(6,-6,34,colors[1])
  b.p('-40 21 38 -22 41 6 -32 32 Z',colors[2],'')
  c.translate(-2,-1);c.scale(1.08,1.08)
  coat(b,kind,colors)
  head(b,kind,colors,true)
  c.restore()
}
function mount(b:Brush,stride:number,lift:number,colors:string[]){
  const c=b.c
  b.p('-23 -39 Q -40 -50 -47 -32 -56 -24 -48 -26 -52 -18 Q -36 -18 -36 -32 Z',hair)
  for(const side of [-1,1])for(const front of [-1,1]){
    c.save();c.translate(front*19,-26);c.rotate(stride*side*front*.59)
    b.p('-6 -6 4 -6 3 9 6 22 9 25 0 25 -3 13 Z',side===1?'#995035':'#653635')
    b.p('-1 20 6 19 10 26 0 26 Z',ink)
    c.restore()
  }
  c.save();c.translate(0,lift)
  b.p('-30 -24 Q -39 -47 -15 -45 9 -44 25 -66 39 -64 51 -44 Q 49 -36 41 -40 34 -46 Q 34 -18 15 -18 Q -22 -13 -30 -24 Z','#a75433')
  b.p('8 -44 Q 20 -75 36 -66 24 -55 22 -40 16 -45 12 -39 Z',hair)
  b.p('25 -56 26 -72 33 -63 40 -68 38 -58 48 -46 38 -51 32 -56 Z','#d88142')
  b.p('34 -55 42 -52 37 -51 Z',ink,'');b.dot(37,-53,.9,white)
  b.line(42,-46,47,-51,gold,3);b.p('44 -46 Q 19 -32 3 -51','',gold,1.8)
  b.p('-21 -43 13 -43 12 -26 -5 -21 -21 -26 Z',colors[1],ink)
  b.p('-21 -31 -6 -26 12 -30 12 -26 -5 -21 -21 -26 Z',gold,ink,1)
  c.restore()
}
function shaftAngle(k:string,hit:number,wind:number){
  return (k==='boatman'?-1.1:-.38)*(1-hit)-wind*.25
}
function weapon(b:Brush,k:string,colors:string[],hit:number,wind:number){
  const c=b.c,[dark,cloth,hi]=colors
  if(k==='lin'||k==='pike'||k==='du'||k==='horse'||k==='boatman'){
    c.rotate(shaftAngle(k,hit,wind))
    b.line(-57,0,47,0,ink,5);b.line(-56,0,46,0,'#ab6138',2.6)
    b.line(-53,-.7,43,-.7,'#f9b966',.75)
    b.line(-56,0,-51,0,gold,3)
    if(k==='boatman')b.p('36 0 42 -5 62 -6 62 6 42 5 Z',bronze)
    else if(k==='du')b.p('38 -5 50 -7 56 0 50 7 38 5 Z',gold)
    else{
      b.p('44 -3 Q 35 2 24 -2 29 2 19 3 Q 32 8 42 4 34 11 Q 45 7 44 -3 Z',red,ink,1)
      b.p('41 1 36 3 27 3 35 5 Z','#ff9562','')
      b.p('42 0 51 -6 70 0 51 5 Z','#a5d2db')
      b.p('44 0 51 -5 68 0 Z','#fffdea','')
      b.line(43,-3,43,3,gold,3)
    }
  }else if(k==='bow'||k==='zhu'){
    const pull=wind*18
    b.p('-10 -35 Q -10 -29 -3 -28 Q 10 -21 4 0 Q 10 21 -3 28 Q -10 29 -10 35','',ink,6)
    b.p('-10 -35 Q -10 -29 -3 -28 Q 10 -21 4 0 Q 10 21 -3 28 Q -10 29 -10 35','',gold,3)
    b.line(-10,-34,-19-pull,0,white,1);b.line(-10,34,-19-pull,0,white,1)
    if(hit<.85){
      c.save();c.translate(-pull,0);b.line(-19,0,26,0,ink,2.7);b.line(-19,0,26,0,white,1)
      b.p('19 -4 31 0 19 4 Z',hi,ink,1);b.p('-14 0 -19 -4 -10 -3 -6 0 -10 3 -19 4 Z',red,ink,.7);c.restore()
    }
  }else if(k==='song'||k==='shield'||k==='vine'){
    c.rotate(-.1+hit*.3)
    if(k==='vine'){
      b.dot(0,0,23,bronze,ink,2)
      for(let i=21;i>0;i-=4)b.dot(0,0,i,'',gold,2)
    }else{
      b.p('-18 -17 0 -25 18 -20 19 6 Q 17 19 0 27 Q -17 19 -19 6 Z',gold,ink,2)
      b.p('-14 -14 0 -20 14 -17 14 7 0 21 -14 8 Z',dark)
      b.p('0 -19 13 -16 13 6 0 20 Z',cloth,'')
      b.p('-14 -9 -5 -6 0 2 6 -7 14 -10 10 -1 5 2 0 15 -5 2 -10 0 Z',gold,ink,1)
      for(const s of [-1,1])b.dot(s*11,7,1.6,light)
    }
    b.dot(0,0,5,gold,ink);b.dot(-1,-1,2,light)
  }else if(k==='wu'){
    c.rotate(.45+hit*.7)
    for(let i=-2;i<=2;i++){
      c.rotate(i*.32);b.p('0 0 Q -10 -22 0 -36 Q 10 -24 0 0 Z',white,ink,1)
      b.line(0,0,0,-24,bronze,.8);c.rotate(-i*.32)
    }
  }else if(k==='horn'){
    c.rotate(-.2-hit*.4)
    b.p('-9 -3 Q 18 -1 27 -14 26 11 Q 18 4 -9 3 Z',gold)
    b.line(27,-14,27,11,bronze,4)
  }else if(k==='ruan'){
    b.p('0 0 Q 15 17 22 0 Q 29 -24 41 -17','',ink,4)
    b.p('0 0 Q 15 17 22 0 Q 29 -24 41 -17','',gold,2)
    b.p('35 -20 Q 54 -19 49 -33 45 -27 44 -40 Q 65 -22 38 -13 Z',hi)
  }else{
    c.rotate(-.85+hit*1.18-wind*.37)
    b.p('0 3 0 -4 Q 35 -4 49 -13 Q 45 5 0 3 Z','#98bed1')
    b.p('5 2 Q 41 2 48 -10 Q 42 4 5 2 Z',white,'')
    b.line(4,-7,4,7,ink,5);b.line(4,-7,4,7,gold,3)
  }
}
/** Canvas paths are not saved by save/restore. Call beginPath() before your next path. */
export function drawActor(c:Ctx,kind:string,x:number,y:number,scale:number,facing:number,time:number,walk:boolean,attack:number,enemy:boolean,charge=0):void{
  const b=new Brush(c),k=kind,colors=palette(k,enemy),hero=leaders.has(k),horse=k==='horse'
  const s=scale*(hero?1:.75),phase=time*11,stride=walk?Math.sin(phase):0
  const lift=walk?-Math.abs(Math.cos(phase))*3:Math.sin(time*3)*.85
  const wind=charge||((attack>0&&attack<.4)?Math.sin(attack*7.854):0)
  const hit=attack>.28?Math.sin(Math.PI*(attack-.28)/.72):0
  const reach=hit*hit,lean=reach*9-wind*5
  const bow=k==='zhu'||k==='bow',horn=k==='horn'
  c.save();c.translate(x,y);c.scale(s*(facing<0?-1:1),s);c.lineJoin='round';c.lineCap='round'
  if(horse){mount(b,stride,lift,colors);c.translate(0,-17)}
  for(const side of [-1,1]){
    if(horse&&side<0)continue
    const dx=horse?-3:side*(11+stride*10),dy=horse?lift-3:Math.min(0,side*Math.cos(phase))*(walk?7:0)
    c.save();c.translate(dx,dy)
    b.line(lean-dx+side*6,-31+lift-dy,0,-9,ink,15)
    b.line(lean-dx+side*6,-31+lift-dy,0,-9,colors[0],11)
    b.p('-6 -14 6 -14 6 -8 Q 14 -6 11 -1 -6 -1 Z',hair)
    b.line(-5,-12,5,-12,gold,2);b.line(-4,-3,10,-3,glint,1.5)
    c.restore()
  }
  c.translate(lean,-78+lift)
  if(k==='lin'||k==='ruan'||k==='yang'){
    c.save();c.translate(-14,20);c.rotate(Math.sin(time*6)*.08+reach*.14)
    b.p('0 -3 C -18 7 -27 -15 -54 -7 -44 -4 -52 1 Q -39 -4 -27 4 -41 10 -44 18 -33 14 -36 20 Q -25 10 1 8 Z',k==='ruan'?colors[1]:wine)
    b.p('-1 0 Q -15 4 -29 -5 -16 5 -34 12 -16 4 0 6 Z',k==='ruan'?colors[2]:red,'')
    b.p('-47 -7 Q -35 -11 -22 -4 -36 -8 -47 -7',k==='ruan'?white:'#ff8160','')
    c.restore()
  }
  const paddle=k==='boatman'
  const hx=(paddle?12:horn?20:bow?38:(k==='blade'||k==='yang'?32:23))+reach*(bow?5:16)-wind*7,hy=(paddle?30:horn?18:bow?32:39)-reach*5
  b.line(12,26,hx,hy,ink,15);b.line(12,26,hx,hy,colors[1],11)
  coat(b,k,colors)
  c.save();c.translate(0,walk?Math.sin(phase)*.8:0);c.rotate(reach*.08-wind*.06)
  head(b,k,colors,false);c.restore()
  const pole=k==='lin'||k==='pike'||k==='du'||horse
  const angle=shaftAngle(k,reach,wind)-charge*.64
  const rearX=paddle?hx-26*Math.cos(angle):bow?hx-19-wind*18:-5+reach*12
  const rearY=paddle?hy-26*Math.sin(angle):bow?hy:pole?hy-(hx-rearX)*Math.tan(angle):47-reach*12
  if(k==='lin'||k==='yang'){
    for(let i=0;i<3;i++){
      c.save();c.translate(-12+i*9,48+i%2)
      b.p('-4 0 4 0 4 7 0 10 -5 7 Z',colors[1],ink,1)
      b.line(-3,2,3,2,colors[2],1);b.dot(0,5,1,gold)
      c.restore()
    }
  }
  b.line(-21,34,rearX,rearY,ink,15);b.line(-21,34,rearX,rearY,colors[1],11)
  b.line(-21,33,rearX-3,rearY-2,colors[2],2)
  c.save();c.translate(hx,hy);if(charge)c.rotate(-charge*.64);weapon(b,k,colors,reach,wind);c.restore()
  if(!['song','shield','vine'].includes(k))b.dot(hx,hy,5.5,'#f3ac69',ink,1.7)
  b.dot(rearX,rearY,6,'#ffbf79',ink,1.8)
  b.line(rearX-3,rearY-2,rearX+1,rearY-3,white,1.4)
  c.restore()
}


