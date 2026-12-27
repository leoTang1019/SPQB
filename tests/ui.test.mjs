import test from 'node:test'
import assert from 'node:assert/strict'
import { UI } from '../src/ui.ts'
import { fresh, stages, stars, units, tools } from '../src/data.ts'

const IMAGES = Object.freeze(
  Array.from({ length: 5 }, (_, slot) => Object.freeze({ slot })),
)

function makeCanvas() {
  const calls = []
  const gradients = []
  const record = (name, args) => calls.push([name, ...args])

  const gradient = (kind, args) => {
    const current = {
      kind,
      args,
      stops: [],
      addColorStop(offset, color) {
        current.stops.push([offset, color])
        record('addColorStop', [offset, color])
      },
    }
    gradients.push(current)
    return current
  }

  const base = {
    canvas: null,
    width: 1440,
    height: 810,
    fillStyle: '#000000',
    strokeStyle: '#000000',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    miterLimit: 10,
    lineDashOffset: 0,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    font: '16px sans-serif',
    textAlign: 'start',
    textBaseline: 'alphabetic',
    direction: 'inherit',
    fontKerning: 'auto',
    fontStretch: 'normal',
    fontVariantCaps: 'normal',
    letterSpacing: '0px',
    wordSpacing: '0px',
    textRendering: 'auto',
    imageSmoothingEnabled: true,
    imageSmoothingQuality: 'low',
    shadowBlur: 0,
    shadowColor: 'transparent',
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    filter: 'none',
    calls,
    gradients,

    createLinearGradient(...args) {
      const result = gradient('createLinearGradient', args)
      record('createLinearGradient', args)
      return result
    },
    createRadialGradient(...args) {
      const result = gradient('createRadialGradient', args)
      record('createRadialGradient', args)
      return result
    },
    createConicGradient(...args) {
      const result = gradient('createConicGradient', args)
      record('createConicGradient', args)
      return result
    },
    createPattern(...args) {
      record('createPattern', args)
      return { setTransform() {} }
    },
    measureText(text) {
      record('measureText', [text])
      const match = /([0-9.]+)px/.exec(String(base.font))
      const size = match ? Number(match[1]) : 16
      const width = Array.from(String(text)).reduce(
        (sum, char) => sum + (char.codePointAt(0) > 0xff ? size : size * 0.56),
        0,
      )
      return {
        width,
        actualBoundingBoxLeft: 0,
        actualBoundingBoxRight: width,
        actualBoundingBoxAscent: size * 0.8,
        actualBoundingBoxDescent: size * 0.2,
        fontBoundingBoxAscent: size,
        fontBoundingBoxDescent: size * 0.25,
        emHeightAscent: size * 0.8,
        emHeightDescent: size * 0.2,
      }
    },
    fillRect(...args) {
      record('fillRect', args)
    },
    strokeRect(...args) {
      record('strokeRect', args)
    },
    clearRect(...args) {
      record('clearRect', args)
    },
    fill(...args) {
      record('fill', args)
    },
    stroke(...args) {
      record('stroke', args)
    },
    clip(...args) {
      record('clip', args)
    },
    fillText(...args) {
      record('fillText', args)
    },
    strokeText(...args) {
      record('strokeText', args)
    },
    drawImage(...args) {
      record('drawImage', args)
    },
    save() {
      record('save', [])
    },
    restore() {
      record('restore', [])
    },
    setLineDash(...args) {
      record('setLineDash', args)
    },
    getLineDash() {
      record('getLineDash', [])
      return []
    },
    isPointInPath() {
      record('isPointInPath', [])
      return false
    },
  }

  const proxy = new Proxy(base, {
    get(target, prop, receiver) {
      if (Reflect.has(target, prop)) return Reflect.get(target, prop, receiver)
      if (typeof prop === 'symbol') return undefined
      const fallback = (...args) => {
        record(String(prop), args)
        return undefined
      }
      target[prop] = fallback
      return fallback
    },
    set(target, prop, value) {
      target[prop] = value
      if (typeof prop === 'string') calls.push([`set:${prop}`, value])
      return true
    },
  })

  base.canvas = proxy
  return proxy
}

function makeHarness(options = {}) {
  const save = options.save ?? fresh()
  const canvas = makeCanvas()
  const persistCalls = []
  const sounds = []
  const sound = (tag) => {
    sounds.push(tag)
  }
  const persist = () => {
    const attempt = persistCalls.length + 1
    const result = options.persist
      ? Boolean(options.persist(attempt))
      : true
    persistCalls.push(result)
    return result
  }
  const ui = new UI(canvas, IMAGES, save, persist, sound)
  return { ui, save, canvas, persistCalls, sounds, sound }
}

function makeBattle(options = {}) {
  const index = options.index ?? 0
  const battle = {
    index,
    stage: stages[index],
    dir: 0,
    choices: [],
    result: undefined,
    reason: '',
    time: 0,
    kills: 0,
    skills: stars.map(() => 0),
    loadout: [0, 1, 2, -1, -1],
    toolCd: [0, 0, 0],
    qi: 100,
    maxQi: 100,
    food: 100,
    maxFood: 100,
    cd: units.map(() => 0),
    availableUnits: units.length,
    allies: [],
    enemies: [],
    lane: 0,
    summonResult: null,
    castResult: null,
    chooseResult: null,
    onAdvance: null,
    summon(i) {
      this.summoned.push(i)
      return this.summonResult ? this.summonResult(i) : true
    },
    cast(slot) {
      this.casts.push(slot)
      return this.castResult ? this.castResult(slot) : true
    },
    choose(id) {
      this.chosen.push(id)
      return this.chooseResult ? this.chooseResult(id) : true
    },
    switchLane(lane) {
      this.lanes.push(lane)
      this.lane = lane
    },
    advance(dt) {
      this.advanced.push(dt)
      if (this.onAdvance) this.onAdvance(dt, this)
    },
  }
  Object.assign(battle, options)
  battle.advanced = []
  battle.summoned = []
  battle.casts = []
  battle.chosen = []
  battle.lanes = []
  return battle
}

function attachBattle(harness, options = {}) {
  const battle = makeBattle(options)
  const { ui } = harness
  ui.b = battle
  ui.index = options.index ?? 0
  ui.mode = 'battle'
  ui.resume = 0
  ui.held.clear()
  ui.btns = []
  ui.tip = ''
  ui.tipTime = 0
  return battle
}

function addMoveRegions(ui) {
  ui.region(18, 627, 136, 170, () => {}, -1)
  ui.region(159, 627, 136, 170, () => {}, 1)
}

function regionAt(ui, x, y) {
  return ui.btns
    .slice()
    .reverse()
    .find(
      (region) =>
        x >= region.x &&
        x < region.x + region.w &&
        y >= region.y &&
        y < region.y + region.h,
    )
}

function stagePoint(index) {
  return {
    x: 160 + (index % 3) * 392,
    y: 218 + Math.floor(index / 3) * 182,
  }
}

function clearTip(ui) {
  ui.tip = ''
  ui.tipTime = 0
}

test('new game startup draws home, starts on Enter, and saves', () => {
  const h = makeHarness()
  h.ui.draw()

  assert.equal(h.ui.mode, 'home')
  assert.equal(h.ui.btns.length, 5)
  assert.ok(h.canvas.calls.some(([op]) => op === 'fillRect'))
  assert.ok(
    h.canvas.gradients.some(
      (item) => item.kind === 'createRadialGradient' && item.stops.length >= 2,
    ),
  )
  assert.ok(
    h.canvas.gradients.some(
      (item) => item.kind === 'createLinearGradient' && item.stops.length >= 2,
    ),
  )

  h.ui.key('Enter', true)

  assert.equal(h.ui.mode, 'battle')
  assert.equal(h.ui.index, 0)
  assert.equal(h.ui.resume, 0)
  assert.equal(h.ui.speed, 1)
  assert.equal(h.ui.first, false)
  assert.equal(h.ui.held.size, 0)
  assert.ok(h.ui.b)
  assert.equal(h.ui.b.stage.id, stages[0].id)
  assert.equal(h.ui.b.sound, h.sound)
  assert.deepEqual(h.persistCalls, [true])
  assert.equal(h.ui.pending, false)
  assert.equal(h.save.cleared, 0)

  h.ui.draw()

  assert.ok(
    h.canvas.calls.some(
      ([op, source]) => op === 'drawImage' && source === IMAGES[1],
    ),
  )
  assert.ok(h.ui.btns.length > 0)
})

test('startup with progress opens the map and start refuses a locked index', () => {
  const save = fresh()
  save.cleared = 2
  save.best[0] = 20
  save.best[1] = 30
  const h = makeHarness({ save })

  assert.equal(h.ui.index, 2)
  h.ui.key('Enter', true)

  assert.equal(h.ui.mode, 'map')
  assert.equal(h.ui.b, undefined)
  assert.deepEqual(h.persistCalls, [])

  const blocked = makeHarness()
  blocked.ui.index = 1
  blocked.ui.start()

  assert.equal(blocked.ui.mode, 'home')
  assert.equal(blocked.ui.b, undefined)
  assert.deepEqual(blocked.persistCalls, [])
})

test('map locks stages beyond cleared progress and explains why', () => {
  const h = makeHarness()
  h.ui.go('map')
  h.ui.draw()

  assert.equal(h.ui.btns.length, 9)

  for (let index = 1; index < stages.length; index++) {
    const point = stagePoint(index)
    h.ui.press(index, point.x, point.y)
    assert.equal(h.ui.mode, 'map')
    assert.equal(h.ui.index, 0)
    assert.equal(h.ui.tip, `请先通过${stages[index - 1].name}`)
    assert.equal(h.ui.tipTime, 1.8)
  }

  assert.deepEqual(h.sounds, ['tap', 'tap', 'tap', 'tap', 'tap'])

  const first = stagePoint(0)
  h.ui.press(20, first.x, first.y)

  assert.equal(h.ui.mode, 'prep')
  assert.equal(h.ui.index, 0)
  assert.equal(h.ui.tipTime, 0)
  assert.equal(h.ui.held.size, 0)
  assert.equal(h.sounds.length, 6)

  const save = fresh()
  save.cleared = 2
  save.best[0] = 15
  save.best[1] = 20
  const progressed = makeHarness({ save })
  progressed.ui.go('map')
  progressed.ui.draw()

  const locked = stagePoint(3)
  progressed.ui.press(30, locked.x, locked.y)
  assert.equal(progressed.ui.mode, 'map')
  assert.equal(progressed.ui.tip, `请先通过${stages[2].name}`)

  const completed = stagePoint(1)
  progressed.ui.press(31, completed.x, completed.y)
  assert.equal(progressed.ui.mode, 'prep')
  assert.equal(progressed.ui.index, 1)
})

test('pause hides battle controls and continue counts down before resuming', () => {
  const h = makeHarness()
  h.ui.key('Enter', true)
  const battle = h.ui.b
  const advances = []
  battle.advance = (dt) => {
    advances.push(dt)
  }

  h.ui.draw()
  assert.ok(h.ui.btns.length > 0)
  assert.equal(regionAt(h.ui, 86, 709).move, -1)
  assert.equal(regionAt(h.ui, 227, 709).move, 1)

  h.ui.press(1, 1340, 80)

  assert.equal(h.ui.mode, 'pause')
  assert.equal(h.ui.resume, 0)
  assert.equal(h.ui.held.size, 0)
  assert.equal(h.ui.btns.length, 0)
  assert.equal(battle.dir, 0)
  assert.deepEqual(h.sounds, [])

  h.ui.draw()
  assert.equal(h.ui.btns.length, 4)
  assert.equal(regionAt(h.ui, 86, 709), undefined)

  h.ui.press(2, 86, 709)
  assert.equal(h.ui.held.size, 0)
  assert.equal(h.ui.btns.length, 4)
  assert.deepEqual(h.sounds, [])

  h.ui.press(3, 965, 480)

  assert.equal(h.ui.mode, 'battle')
  assert.equal(h.ui.resume, 3)
  assert.equal(h.ui.held.size, 0)
  assert.equal(h.ui.btns.length, 0)
  assert.deepEqual(h.sounds, ['tap'])

  h.ui.key('ArrowRight', true)
  assert.equal(h.ui.held.size, 0)

  h.ui.update(1.25)
  assert.equal(h.ui.resume, 1.75)
  assert.equal(battle.dir, 0)
  assert.deepEqual(advances, [])

  h.ui.draw()
  assert.equal(h.ui.btns.length, 0)

  h.ui.update(1.75)
  assert.equal(h.ui.resume, 0)
  assert.deepEqual(advances, [])

  h.ui.key('ArrowRight', true)
  assert.equal(h.ui.held.get(-3), 1)
  h.ui.update(0.25)
  assert.equal(battle.dir, 1)
  assert.deepEqual(advances, [0.25])

  h.ui.draw()
  assert.equal(regionAt(h.ui, 86, 709).move, -1)
  assert.equal(regionAt(h.ui, 227, 709).move, 1)

  h.ui.key('KeyP', true)
  assert.equal(h.ui.mode, 'pause')
  assert.equal(h.ui.held.size, 0)
  assert.equal(battle.dir, 0)

  h.ui.key('KeyP', true)
  assert.equal(h.ui.mode, 'battle')
  assert.equal(h.ui.resume, 3)
})

test('touch holds both directions, respects the last touch, drags, and cancels', () => {
  const h = makeHarness()
  const battle = attachBattle(h, { index: 0 })
  const { ui } = h
  addMoveRegions(ui)

  ui.press(101, 86, 709)
  assert.equal(ui.held.get(101), -1)
  assert.deepEqual(h.sounds, [])

  ui.update(0.25)
  assert.equal(battle.dir, -1)
  assert.deepEqual(battle.advanced, [0.25])

  ui.press(102, 227, 709)
  assert.deepEqual(
    [...ui.held.entries()],
    [
      [101, -1],
      [102, 1],
    ],
  )

  ui.update(0.25)
  assert.equal(battle.dir, 1)
  assert.deepEqual(battle.advanced, [0.25, 0.25])

  ui.release(102)
  ui.update(0.25)
  assert.equal(battle.dir, -1)

  ui.drag(999, 250, 700)
  assert.equal(ui.held.has(999), false)

  ui.drag(101, 250, 700)
  assert.equal(ui.held.get(101), 1)
  ui.update(0.25)
  assert.equal(battle.dir, 1)

  for (const [x, y] of [
    [-1, 700],
    [322, 700],
    [100, 589],
    [100, 831],
  ]) {
    ui.drag(101, x, y)
    assert.equal(ui.held.get(101), 0)
    ui.update(0.1)
    assert.equal(battle.dir, 0)
  }

  ui.drag(101, 321, 830)
  assert.equal(ui.held.get(101), 1)
  ui.update(0.1)
  assert.equal(battle.dir, 1)

  ui.drag(101, 152, 590)
  assert.equal(ui.held.get(101), -1)
  ui.update(0.1)
  assert.equal(battle.dir, -1)

  ui.drag(101, 153, 590)
  assert.equal(ui.held.get(101), 1)
  ui.update(0.1)
  assert.equal(battle.dir, 1)

  ui.mode = 'prep'
  ui.drag(101, 100, 700)
  assert.equal(ui.held.get(101), 1)
  const advanceCount = battle.advanced.length
  ui.update(0.2)
  assert.equal(battle.advanced.length, advanceCount)

  ui.mode = 'battle'
  ui.release(999)
  assert.equal(ui.held.size, 1)
  ui.release(101)
  assert.equal(ui.held.size, 0)
  ui.update(0.1)
  assert.equal(battle.dir, 0)

  ui.btns = []
  ui.press(105, 86, 709)
  assert.equal(ui.held.size, 0)
  assert.deepEqual(h.sounds, [])
})

test('movement hotkeys hold both directions, release independently, and honor speed', () => {
  const h = makeHarness()
  const { ui } = h
  const battle = attachBattle(h, { index: 0 })

  ui.key('ArrowLeft', true)
  assert.deepEqual([...ui.held.entries()], [[-1, -1]])
  ui.update(0.25)
  assert.equal(battle.dir, -1)

  ui.key('KeyA', true)
  assert.equal(ui.held.get(-2), -1)
  ui.update(0.25)
  assert.equal(battle.dir, -1)

  ui.key('ArrowRight', true)
  assert.equal(ui.held.get(-3), 1)
  ui.update(0.25)
  assert.equal(battle.dir, 1)

  ui.key('ArrowRight', false)
  assert.equal(ui.held.has(-3), false)
  assert.equal(ui.held.has(-1), true)
  ui.update(0.25)
  assert.equal(battle.dir, -1)

  ui.key('KeyA', false)
  assert.equal(ui.held.has(-2), false)
  assert.equal(ui.held.has(-1), true)
  ui.update(0.25)
  assert.equal(battle.dir, -1)

  ui.key('ArrowLeft', false)
  assert.equal(ui.held.size, 0)
  ui.update(0.25)
  assert.equal(battle.dir, 0)

  ui.key('KeyD', true)
  ui.speed = 3
  ui.update(0.5)
  assert.equal(battle.dir, 1)
  assert.equal(battle.advanced.at(-1), 1.5)
  assert.ok(battle.advanced.slice(0, 6).every((dt) => dt === 0.25))

  ui.key('ArrowLeft', false)
  assert.equal(ui.held.get(-4), 1)
  ui.key('Digit1', false)
  assert.equal(ui.held.get(-4), 1)

  ui.key('KeyD', false)
  assert.equal(ui.held.size, 0)
  ui.update(0.1)
  assert.equal(battle.dir, 0)
  assert.ok(Math.abs(battle.advanced.at(-1) - 0.3) < 1e-12)

  ui.key('ArrowUp', true)
  ui.key('ArrowDown', true)
  assert.equal(ui.held.size, 0)
  assert.deepEqual(battle.lanes, [])

  ui.b = undefined
  assert.doesNotThrow(() => ui.key('Digit1', true))
})

test('recruit hotkeys summon units and report cooldown, food, and capacity negatives', () => {
  const h = makeHarness()
  const { ui } = h
  const battle = attachBattle(h, { index: 0, availableUnits: 5 })

  for (const key of ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5']) {
    ui.key(key, true)
  }
  assert.deepEqual(battle.summoned, [0, 1, 2, 3, 4])
  assert.equal(ui.tip, '')

  ui.key('Digit6', true)
  ui.key('Digit0', true)
  ui.key('KeyQ', true)
  ui.key('Digit1', false)
  assert.deepEqual(battle.summoned, [0, 1, 2, 3, 4])

  battle.availableUnits = 2
  battle.summonResult = () => false
  battle.cd[0] = 0.8
  battle.food = 0
  ui.key('Digit1', true)
  assert.equal(ui.tip, '部众正在集结')
  assert.equal(ui.tipTime, 1.8)
  assert.deepEqual(battle.summoned.slice(-1), [0])

  clearTip(ui)
  battle.cd[0] = 0
  battle.food = units[0].cost - 1
  ui.key('Digit1', true)
  assert.equal(ui.tip, '粮草不足，再等片刻')
  assert.equal(ui.tipTime, 1.8)

  clearTip(ui)
  battle.food = units[0].cost
  battle.summonResult = () => true
  ui.key('Digit1', true)
  assert.equal(ui.tip, '')
  assert.equal(ui.tipTime, 0)

  clearTip(ui)
  battle.summonResult = () => false
  ui.key('Digit1', true)
  assert.equal(ui.tip, '兵力已满')

  clearTip(ui)
  battle.availableUnits = 1
  const summonedBefore = battle.summoned.length
  ui.key('Digit2', true)
  assert.equal(battle.summoned.length, summonedBefore)
  assert.equal(ui.tip, '')
})

test('skill and lane hotkeys cast loadout slots and report rejections', () => {
  const h = makeHarness()
  const { ui } = h
  const battle = attachBattle(h, { index: 4 })

  ui.key('KeyJ', true)
  ui.key('Space', true)
  ui.key('KeyK', true)
  ui.key('KeyL', true)
  assert.deepEqual(battle.casts, [0, 0, 1, 2])
  assert.equal(ui.tip, '')

  battle.loadout = [-1, 1, 2]
  ui.key('KeyJ', true)
  assert.equal(battle.casts.length, 4)
  assert.equal(ui.tip, '')

  battle.loadout = [0, 1, 2]
  battle.castResult = () => false

  clearTip(ui)
  battle.toolCd = [2, 0, 0]
  battle.qi = 0
  ui.key('KeyJ', true)
  assert.equal(ui.tip, '军械尚未就绪')
  assert.equal(ui.tipTime, 1.8)

  clearTip(ui)
  battle.toolCd = [0, 0, 0]
  battle.qi = 0
  ui.key('KeyJ', true)
  assert.equal(ui.tip, '气力不足')

  clearTip(ui)
  battle.qi = tools[0].cost
  ui.key('KeyJ', true)
  assert.equal(ui.tip, '请靠近目标再施展')

  clearTip(ui)
  battle.qi = tools[2].cost
  ui.key('KeyL', true)
  assert.equal(ui.tip, '附近无人需要疗伤')

  clearTip(ui)
  battle.qi = tools[1].cost
  ui.key('KeyK', true)
  assert.equal(ui.tip, '请靠近目标再施展')

  assert.equal(battle.lane, 0)
  ui.key('ArrowUp', true)
  assert.equal(battle.lane, 4)
  assert.deepEqual(battle.lanes, [4])

  ui.key('ArrowDown', true)
  assert.equal(battle.lane, 0)
  assert.deepEqual(battle.lanes, [4, 0])

  ui.index = 3
  ui.key('ArrowUp', true)
  assert.deepEqual(battle.lanes, [4, 0])

  ui.index = 4
  battle.choices = [0]
  ui.key('ArrowUp', true)
  assert.deepEqual(battle.lanes, [4, 0])
})

test('an appearing choice prompt freezes the battle and clears held controls', () => {
  const h = makeHarness()
  const { ui } = h
  const battle = attachBattle(h, { index: 0 })
  battle.onAdvance = () => {
    battle.choices = [1, 4, 8]
  }

  const sentinel = { x: 0, y: 0, w: 1, h: 1, click() {} }
  ui.held.set(7, 1)
  ui.btns = [sentinel]
  ui.tipTime = 1
  ui.update(0.1)

  assert.deepEqual(battle.advanced, [0.1])
  assert.deepEqual(battle.choices, [1, 4, 8])
  assert.equal(ui.held.size, 0)
  assert.equal(ui.btns.length, 0)
  assert.equal(battle.dir, 0)
  assert.equal(ui.tipTime, 0)

  ui.held.set(8, -1)
  ui.update(0.2)
  assert.deepEqual(battle.advanced, [0.1])
  assert.equal(ui.held.get(8), -1)
  assert.equal(battle.dir, 0)
})

test('level-up hotkeys choose injected star ids and ignore invalid input', () => {
  const h = makeHarness()
  const { ui } = h
  const battle = attachBattle(h, {
    index: 0,
    choices: [1, 4, 8],
    chooseResult: () => false,
  })
  const recruited = []
  const casts = []
  battle.summon = (index) => {
    recruited.push(index)
    return true
  }
  battle.cast = (slot) => {
    casts.push(slot)
    return true
  }

  const sentinel = { x: 0, y: 0, w: 1, h: 1, click() {} }
  ui.held.set(20, -1)
  ui.btns = [sentinel]

  ui.key('Digit1', true)
  assert.deepEqual(battle.chosen, [1])
  assert.equal(ui.held.has(20), true)
  assert.equal(ui.btns[0], sentinel)

  ui.key('Digit4', true)
  ui.key('Digit0', true)
  ui.key('KeyJ', true)
  ui.key('Space', true)
  ui.key('ArrowDown', true)

  assert.deepEqual(battle.chosen, [1])
  assert.deepEqual(recruited, [])
  assert.deepEqual(casts, [])
  assert.equal(ui.held.has(20), true)
  assert.equal(ui.btns[0], sentinel)

  battle.chooseResult = () => true
  ui.key('Digit3', true)

  assert.deepEqual(battle.chosen, [1, 8])
  assert.equal(ui.held.size, 0)
  assert.equal(ui.btns.length, 0)
})

test('tapping a level-up card uses injected choices and dismisses controls', () => {
  const h = makeHarness()
  h.ui.key('Enter', true)
  const battle = h.ui.b
  const picked = []
  battle.choose = (id) => {
    picked.push(id)
    return true
  }
  battle.choices = [2, 5, 11]
  h.ui.held.set(44, 1)

  h.ui.draw()

  assert.equal(h.ui.btns.length, 3)
  assert.equal(regionAt(h.ui, 86, 709), undefined)

  h.ui.press(45, 720, 450)

  assert.deepEqual(picked, [5])
  assert.equal(h.ui.held.size, 0)
  assert.equal(h.ui.btns.length, 0)
  assert.deepEqual(h.sounds, [])
})

test('winning settles using injected b.time and never grants double rewards', () => {
  const h = makeHarness()
  const { ui, save } = h
  const skills = stars.map((_, index) => (index === 0 ? 2 : 0))
  const first = attachBattle(h, {
    index: 0,
    result: 'win',
    time: 27,
    kills: 9,
    skills,
  })
  ui.held.set(8, 1)

  ui.update(0.016)

  assert.equal(ui.mode, 'result')
  assert.equal(ui.first, true)
  assert.deepEqual(first.advanced, [0.016])
  assert.equal(first.dir, 0)
  assert.equal(save.best[0], 27)
  assert.equal(save.cleared, 1)
  assert.equal(save.coins, stages[0].coin)
  assert.equal(save.skills[0], 2)
  assert.deepEqual(save.owned, [0, 1])
  assert.deepEqual(save.loadout, [0, 1, -1, -1, -1])
  assert.deepEqual(h.persistCalls, [true])
  assert.equal(ui.pending, false)

  ui.update(0.016)
  assert.equal(first.advanced.length, 1)
  assert.equal(h.persistCalls.length, 1)
  assert.equal(save.coins, stages[0].coin)

  ui.key('Enter', true)
  assert.equal(ui.index, 1)
  assert.equal(ui.mode, 'prep')
  assert.equal(h.persistCalls.length, 1)

  const second = attachBattle(h, {
    index: 0,
    result: 'win',
    time: 10,
    skills: stars.map(() => 3),
  })
  ui.update(0.01)

  assert.equal(ui.mode, 'result')
  assert.equal(ui.first, false)
  assert.deepEqual(second.advanced, [0.01])
  assert.equal(save.best[0], 10)
  assert.equal(save.cleared, 1)
  assert.equal(save.coins, stages[0].coin)
  assert.equal(save.skills[0], 2)
  assert.deepEqual(save.owned, [0, 1])
  assert.deepEqual(save.loadout, [0, 1, -1, -1, -1])
  assert.deepEqual(h.persistCalls, [true, true])
  assert.equal(ui.pending, false)
})

test('failed saves submit a retry button and only clear pending after success', () => {
  const h = makeHarness({ persist: (attempt) => attempt === 3 })
  const { ui } = h

  ui.draw()
  ui.press(1, 980, 80)

  assert.equal(h.save.music, false)
  assert.equal(ui.pending, true)
  assert.deepEqual(h.persistCalls, [false])

  ui.draw()
  assert.equal(ui.btns.length, 6)
  const retry = regionAt(ui, 500, 20)
  assert.ok(retry)
  assert.equal(retry.w, 520)

  ui.press(2, 500, 20)
  assert.deepEqual(h.persistCalls, [false, false])
  assert.equal(ui.pending, true)
  assert.equal(ui.tip, '')
  assert.equal(ui.tipTime, 0)

  ui.press(3, 500, 20)
  assert.deepEqual(h.persistCalls, [false, false, true])
  assert.equal(ui.pending, false)
  assert.equal(ui.tip, '进度已保存')
  assert.equal(ui.tipTime, 1.8)
  assert.deepEqual(h.sounds, ['tap', 'tap', 'tap'])

  ui.draw()
  assert.equal(ui.btns.length, 5)
  assert.equal(regionAt(ui, 500, 20), undefined)
})

test('losing grants nothing and pressing retry starts and saves a fresh battle', () => {
  const h = makeHarness()
  h.ui.key('Enter', true)
  const oldBattle = h.ui.b
  oldBattle.advance = () => {}
  oldBattle.result = 'lose'
  oldBattle.reason = '林冲负伤撤退'
  oldBattle.time = 12

  h.ui.update(0.1)

  assert.equal(h.ui.mode, 'result')
  assert.equal(h.ui.first, false)
  assert.equal(h.persistCalls.length, 1)
  assert.equal(h.save.cleared, 0)
  assert.equal(h.save.coins, 0)
  assert.equal(h.save.best[0], 0)
  assert.equal(h.save.owned.length, 1)

  h.ui.draw()
  assert.equal(h.ui.btns.length, 3)
  assert.equal(regionAt(h.ui, 86, 709), undefined)

  h.ui.press(41, 900, 570)

  assert.notEqual(h.ui.b, oldBattle)
  assert.equal(h.ui.mode, 'battle')
  assert.equal(h.ui.index, 0)
  assert.equal(h.ui.b.stage.id, stages[0].id)
  assert.equal(h.ui.b.sound, h.sound)
  assert.equal(h.ui.first, false)
  assert.equal(h.persistCalls.length, 2)
  assert.equal(h.ui.pending, false)
  assert.deepEqual(h.sounds, ['tap'])
})

test('menu controls, help, back navigation, and camp return paths work', () => {
  const h = makeHarness()
  const { ui, save } = h

  ui.draw()
  ui.press(1, 980, 80)
  assert.equal(save.music, false)
  assert.equal(h.persistCalls.length, 1)

  ui.press(2, 1130, 80)
  assert.equal(save.sound, false)
  assert.equal(h.persistCalls.length, 2)
  assert.deepEqual(h.sounds, ['tap', 'tap'])

  ui.press(3, 550, 680)
  assert.equal(ui.mode, 'help')
  assert.equal(ui.back, 'home')
  assert.deepEqual(h.sounds, ['tap', 'tap', 'tap'])

  ui.draw()
  assert.equal(ui.btns.length, 4)

  ui.key('Escape', true)
  assert.equal(ui.mode, 'home')

  ui.go('map')
  ui.key('KeyP', true)
  assert.equal(ui.mode, 'home')

  ui.go('home')
  ui.key('KeyP', true)
  assert.equal(ui.mode, 'map')

  ui.go('map')
  ui.key('Enter', true)
  assert.equal(ui.mode, 'prep')

  ui.key('Escape', true)
  assert.equal(ui.mode, 'map')

  ui.back = 'prep'
  ui.go('help')
  ui.key('Escape', true)
  assert.equal(ui.mode, 'prep')

  ui.openCamp('map')
  assert.equal(ui.mode, 'camp')
  assert.equal(ui.campBack, 'map')

  let allowDismiss = true
  ui.camp = { dismiss: () => allowDismiss }
  ui.key('Escape', true)
  assert.equal(ui.mode, 'camp')

  allowDismiss = false
  ui.key('KeyP', true)
  assert.equal(ui.mode, 'map')

  ui.go('prep')
  ui.key('Enter', true)
  assert.equal(ui.mode, 'battle')
  assert.equal(ui.b.stage.id, stages[0].id)
  assert.equal(h.persistCalls.length, 3)
})

test('idle updates, blocked pause, and final-chapter next are harmless boundaries', () => {
  const h = makeHarness()
  const { ui } = h

  ui.msg('keep')
  ui.update(0.5)
  assert.equal(ui.time, 0.5)
  assert.ok(Math.abs(ui.tipTime - 1.3) < 1e-9)
  assert.equal(ui.mode, 'home')

  ui.pause()
  assert.equal(ui.mode, 'home')
  assert.equal(ui.resume, 0)

  const finalChapter = makeHarness()
  finalChapter.ui.index = 5
  finalChapter.ui.mode = 'result'
  finalChapter.ui.b = makeBattle({ index: 5, result: 'win', time: 10 })
  finalChapter.ui.next()

  assert.equal(finalChapter.ui.mode, 'map')
  assert.equal(finalChapter.ui.index, 5)
  assert.equal(finalChapter.ui.b.dir, 0)
  assert.deepEqual(finalChapter.persistCalls, [])
})