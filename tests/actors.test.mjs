import test from 'node:test'
import assert from 'node:assert/strict'
import {drawActor,drawPortrait} from '../src/actors.ts'
const kinds='lin zhu song du ruan wu shield pike bow blade vine horse horn yang boatman'.split(' ')
function record(fn){
  const ops=[]
  let depth=0
  const c=new Proxy({},{
    get(_,k){return (...v)=>{
      for(const n of v) if(typeof n==='number')assert.ok(Number.isFinite(n),k)
      if(k==='save')depth++
      if(k==='restore')assert.ok(--depth>=0)
      ops.push([k,...v])
    }},
    set(_,k,v){ops.push([k,v]);return true}
  })
  fn(c)
  assert.equal(depth,0)
  assert.ok(ops.filter(a=>a[0]==='fill').length>15)
  return ops
}
test('all units have distinct character art and clipped portraits',()=>{
  const faces=new Set(),units=new Set()
  for(const k of kinds){
    const face=record(c=>drawPortrait(c,k,90,60,32))
    assert.ok(face.some(a=>a[0]==='clip'))
    faces.add(JSON.stringify(face))
    units.add(JSON.stringify(record(c=>drawActor(c,k,70,100,1,-1,.1,true,.6,true))))
  }
  assert.equal(faces.size,kinds.length)
  assert.equal(units.size,kinds.length)
})
test('animation, facing and team state are independent and reproducible',()=>{
  const pose=(w=false,a=0,e=false,f=1)=>record(c=>drawActor(c,'lin',13,74,1,f,.7,w,a,e))
  assert.deepEqual(pose(),pose())
  for(const variant of [pose(true),pose(false,.5),pose(false,0,true),pose(false,0,false,-1)])assert.notDeepEqual(variant,pose())
})
test('both hands stay on the boatman paddle throughout the stroke',()=>{
  for(const a of [0,.2,.42,.64,.87,1]){
    const ops=record(c=>drawActor(c,'boatman',40,120,1,-1,.4,true,a,false))
    const [front,rear]=ops.filter(op=>op[0]==='arc').slice(-2)
    const angle=ops.findLast(op=>op[0]==='rotate')[1]
    const dx=rear[1]-front[1],dy=rear[2]-front[2]
    assert.ok(Math.abs(dx*Math.sin(angle)-dy*Math.cos(angle))<1e-6)
    const along=dx*Math.cos(angle)+dy*Math.sin(angle)
    assert.ok(along < -12 && along > -52)
  }
})
