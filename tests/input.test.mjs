import assert from 'node:assert/strict'
import test from 'node:test'
import { PointerLookController } from '../src/core/input.ts'

function setup(t, request = (options) => {
  assert.equal(options.unadjustedMovement, true)
  return Promise.resolve()
}) {
  const doc = new EventTarget()
  globalThis.document = doc
  const canvas = new EventTarget()
  canvas.requestPointerLock = request
  function lock(target = canvas) {
    doc.pointerLockElement = target
    doc.dispatchEvent(new Event('pointerlockchange'))
  }
  doc.exitPointerLock = () => lock(null)
  const events = []
  const look = new PointerLookController(canvas, (x, y) => events.push([x, y]))
  look.onInputModeChange = (mode) => events.push(mode)
  look.onLockChange = (locked) => events.push(locked)
  look.onLockFail = () => events.push('failed')
  look.onShoot = () => events.push('shot')
  t.after(() => {
    look.dispose()
    delete globalThis.document
  })
  return {
    look, events, canvas, lock, doc,
    move: (movementX, movementY) =>
      doc.dispatchEvent(Object.assign(new Event('mousemove'), { movementX, movementY })),
    down: (button = 0) =>
      doc.dispatchEvent(Object.assign(new Event('mousedown'), { button })),
    error: () => doc.dispatchEvent(new Event('pointerlockerror')),
  }
}

test('shots apply all preceding movement once, including the first and small corrections', (t) => {
  const { look, lock, move, down, events } = setup(t)
  look.request()
  lock()
  move(1, -2)
  down()
  move(0.25, -0.5)
  move(1, 2)
  down()
  move(450, -270)
  down()
  look.flush()
  move(-1, 1)
  look.flush()
  assert.deepEqual(events, [
    'raw', true, [1, -2], 'shot', [1.25, 1.5], 'shot', [450, -270], 'shot', [-1, 1],
  ])
})

test('movement totals stay identical across polling batches and frame rates', (t) => {
  const { look, lock, move, events } = setup(t)
  look.request()
  lock()
  for (const batch of [1, 8, 33, 133, 8000]) {
    events.length = 0
    for (let i = 0; i < 8000; ++i) {
      move(1, -1)
      if (i % batch === 0) look.flush()
    }
    look.flush()
    assert.deepEqual(
      events.reduce(([x, y], [dx, dy]) => [x + dx, y + dy], [0, 0]),
      [8000, -8000],
    )
  }
})

test('an unlock clears pending motion and another element cannot shoot', (t) => {
  const { look, lock, move, down, events } = setup(t)
  move(100, 10)
  down()
  look.request()
  lock()
  move(200, 20)
  lock(new EventTarget())
  move(300, 30)
  down()
  look.request()
  lock()
  move(NaN, 1)
  move(1, Infinity)
  move(1, 3)
  down(2)
  move(3, 1)
  look.flush()
  assert.deepEqual(events, ['raw', true, 'unlocked', false, 'raw', true, [4, 4]])
})

test('ignored options and event-only implementations do not claim raw input', (t) => {
  const { look, canvas, lock, events, doc } = setup(t, () => Promise.resolve())
  look.request()
  lock()
  doc.exitPointerLock()
  canvas.requestPointerLock = (options) => { void options.unadjustedMovement }
  look.request()
  lock()
  assert.deepEqual(events, ['unknown', true, 'unlocked', false, 'unknown', true])
})

test('unsupported raw mode retries once and ignores the original error event', async (t) => {
  const calls = []
  const { look, lock, error, events } = setup(t, (options) => {
    calls.push(options?.unadjustedMovement)
    return options
      ? Promise.reject(new DOMException('Unsupported', 'NotSupportedError'))
      : Promise.resolve()
  })
  look.request()
  look.request()
  error()
  await Promise.resolve()
  error()
  lock()
  assert.deepEqual(calls, [true, undefined])
  assert.deepEqual(events, ['adjusted', true])
})

test('legacy fallback errors and missing pointer lock report failure', (t) => {
  const { look, canvas, lock, error, events, doc } = setup(t, (options) => {
    if (options) throw new TypeError('Unsupported options')
  })
  look.request()
  error()
  error()
  look.request()
  lock()
  doc.exitPointerLock()
  delete canvas.requestPointerLock
  look.request()
  assert.deepEqual(events, ['failed', 'adjusted', true, 'unlocked', false, 'failed'])
})

test('permission failures are reported once without retrying', async (t) => {
  let calls = 0
  const { look, error, events } = setup(t, () => {
    calls++
    return Promise.reject(new DOMException('Denied', 'NotAllowedError'))
  })
  look.request()
  error()
  await Promise.resolve()
  assert.equal(calls, 1)
  assert.deepEqual(events, ['failed'])
})

test('disposal releases a late lock and prevents callbacks and movement', async (t) => {
  const { look, lock, error, move, down, events, doc } = setup(t)
  look.request()
  look.dispose()
  lock()
  await Promise.resolve()
  assert.equal(doc.pointerLockElement, null)
  look.request()
  error()
  move(3, 1)
  down()
  look.flush()
  assert.deepEqual(events, [])
})
