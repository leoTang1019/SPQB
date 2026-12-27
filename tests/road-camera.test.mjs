import test from 'node:test'
import assert from 'node:assert/strict'
import {RoadCamera} from '../src/road.ts'
const maps = [[3210,2100],[4050,2940],[1110,0],[3500,2390],[1110,0],[4650,3540]]
test('six map boundaries and reset', () => {
 for (const [baseX, edge] of maps) {
  const cam = new RoadCamera()
  cam.reset(baseX)
  assert.equal(cam.begin(1, 500, 300), edge > 0)
  if (edge) {
   cam.move(1, -1e6)
   assert.equal(cam.x, edge)
   cam.move(1, 1e6)
   assert.equal(cam.x, 0)
  } else {
   cam.follow(5000, 1, true)
   assert.equal(cam.x, 0)
  }
 }
 const cam = new RoadCamera()
 cam.reset(3210)
 cam.begin(1, 500, 300)
 cam.move(1, 100)
 cam.reset(4050)
 assert.equal(cam.x, 0)
 assert.equal(cam.looking, false)
 assert.equal(cam.move(1, 0), false)
 cam.begin(2, 500, 300)
 cam.move(2, -1e6)
 assert.equal(cam.x, 2940)
})

test('drag ownership and edge clamping', () => {
 const cam = new RoadCamera()
 cam.reset(3210)
 assert.equal(cam.begin(1, 500, 300), true)
 assert.equal(cam.move(2, 0), false)
 assert.equal(cam.begin(2, 500, 300), false)
 assert.equal(cam.move(1, 400), true)
 assert.equal(cam.x, 165)
 cam.move(1, -1000)
 assert.equal(cam.x, 2100)
 cam.move(1, 2000)
 assert.equal(cam.x, 0)
 cam.end(2)
 cam.move(1, 0)
 assert.equal(cam.x, 825)
 cam.end(1)
 assert.equal(cam.looking, false)
 assert.equal(cam.move(1, 0), false)
})

test('follow uses dt and mild snaps to clamped targets', () => {
 const cam = new RoadCamera()
 cam.reset(3210)
 cam.follow(1114, 0.1, false)
 const eased = 700 * (1 - Math.exp(-0.8))
 assert.ok(Math.abs(cam.x - eased) < 1e-9)
 cam.follow(1114, 0, false)
 assert.equal(cam.x, eased)
 cam.follow(1114, 10, false)
 assert.equal(cam.x, 700)
 cam.follow(999999, 0, true)
 assert.equal(cam.x, 2100)
 cam.follow(0, 0, true)
 assert.equal(cam.x, 0)
})

test('releasing restores follow', () => {
 const cam = new RoadCamera()
 cam.reset(3210)
 cam.begin(5, 600, 300)
 cam.move(5, 0)
 assert.equal(cam.x, 990)
 cam.follow(1500, 0.1, false)
 assert.equal(cam.x, 990)
 cam.end()
 assert.equal(cam.looking, false)
 cam.follow(1500, 0.1, false)
 const restored = 990 + (1086 - 990) * (1 - Math.exp(-0.8))
 assert.ok(Math.abs(cam.x - restored) < 1e-9)
 cam.follow(1500, 10, false)
 assert.equal(cam.x, 1086)
})