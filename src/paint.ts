import {drawPortrait} from './actors.ts'
export const ink='#132e34',paper='#fff1cd',gold='#eac27d',red='#ad3927',jade='#24655c'
export type C=CanvasRenderingContext2D
export function rect(c:C,x:number,y:number,w:number,h:number,color:string){c.fillStyle=color;c.fillRect(x,y,w,h)}
export function txt(c:C,t:string,x:number,y:number,size=26,color=paper,align:CanvasTextAlign='center',display=false,max=1600){
 c.font=(display?'bold ':'500 ')+size+'px '+(display?'"STKaiti","KaiTi","Kaiti SC",serif':'"Microsoft YaHei","PingFang SC",sans-serif')
 c.textAlign=align;c.textBaseline='middle';c.fillStyle=color;c.fillText(t,x,y,max)
}
export function line(c:C,xy:number[],color:string,w=2,fill=false){
 c.beginPath();c.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
 if(fill){c.closePath();c.fillStyle=color;c.fill()}else{c.strokeStyle=color;c.lineWidth=w;c.stroke()}
}
export function disc(c:C,x:number,y:number,r:number,color:string,ring='',w=2){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
 if(ring){c.strokeStyle=ring;c.lineWidth=w;c.stroke()}
}
export function box(c:C,x:number,y:number,w:number,h:number,fill=ink,edge=gold,cut=11){
 const z=x+w,b=y+h
 line(c,[x+cut,y,z-cut,y,z,y+cut,z,b-cut,z-cut,b,x+cut,b,x,b-cut,x,y+cut],fill,0,true)
 if(edge){c.strokeStyle=edge;c.lineWidth=1.7;c.stroke()}
}
export function medal(c:C,k:string,x:number,y:number,r:number,edge=gold){
 disc(c,x,y,r+2,ink,edge,3);drawPortrait(c,k,x,y,r)
}
export function bar(c:C,x:number,y:number,w:number,h:number,f:number,color:string){
 rect(c,x-2,y-2,w+4,h+4,'#11232ae3');rect(c,x,y,w,h,'#415557')
 rect(c,x,y,w*Math.max(0,Math.min(1,f)),h,color)
}
export function snow(c:C,t:number,n:number){
 c.fillStyle='#fffef2'
 for(let i=1;i<=(n===1?79:23);i++){
  const x=((i*173+Math.sin(i)*379+t*(17+i%11))%1550+1550)%1550-50
  const y=(i*137+t*(19+i%43))%850-20
  c.globalAlpha=.24+i%7/13;c.beginPath();c.arc(x,y,i%4*.63+.7,0,7);c.fill()
 }
 c.globalAlpha=1
}
export function brush(c:C,x:number,y:number,w:number,h:number,color:string){
 c.fillStyle=color
 for(let i=0;i<h;i+=1){
  const a=Math.sin(i*415)*5+Math.sin(i)*3,b=Math.sin(i*58)*8,r=(i/h-.5)*h*.26
  c.globalAlpha=.8+Math.abs(Math.sin(i*28))*.2;c.fillRect(x+r+a,y+i,w+b-a,1.6)
 }
 c.globalAlpha=1
}
export function spark(c:C,x:number,y:number,r:number,col:string){
 line(c,[x,y-r,x+r*.27,y-r*.25,x+r*.76,y,x+r*.25,y+r*.24,x,y+r,x-r*.24,y+r*.24,x-r*.76,y,x-r*.27,y-r*.25],col,1,true)
}
