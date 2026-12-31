import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import { GameSession } from '../src/core/session.ts'
import { TargetManager } from '../src/core/target.ts'
import { gridshot3x3Config } from '../src/modes/gridshot3x3.ts'

function mode(place, targetCount = 1, radius = 0.05) {
  return {
    scoring: 'gridshot', duration: 60, targetCount, target: { radius, color: 0xffffff },
    layout: { slotCount: targetCount + 1, place },
  }
}

test('shots between renders use the latest camera and target positions', () => {
  const scene = new Scene()
  const camera = new PerspectiveCamera(70, 16 / 9)
  camera.position.y = 1.6
  camera.updateMatrixWorld()
  let x = -1
  const session = new GameSession(scene, camera, mode((_, out) => out.set(x *= -1, 1.6, -7)))
  let hud
  session.onHud = state => { hud = state }
  session.start()
  assert.equal(session.shoot(), false)
  session.tick(3.25)

  camera.rotation.y = -Math.atan(1 / 7)
  assert.equal(session.shoot(), true)
  assert.equal(hud.avgKillTime, 0.25)
  assert.equal(hud.score, 352)
  assert.equal(session.shoot(), false)
  assert.equal(hud.score, 242)
  camera.rotation.y *= -1
  assert.equal(session.shoot(), true)
  assert.equal(hud.hits, 2)
  assert.equal(hud.shots, 3)
  assert.equal(hud.score, 625)
  session.tick(60)
  assert.equal(hud.phase, 'ended')
  assert.equal(hud.score, 625)
  assert.equal(session.shoot(), false)
  session.dispose()
  assert.equal(scene.children.length, 0)
})

test('the same timed flicks give the same live and final score across frame rates', () => {
  for (const [scoring, expected] of [['gridshot', 862], ['sixshot', 2580]]) {
    for (const fps of [60, 144, 240]) {
      const camera = new PerspectiveCamera()
      let x = -1
      const config = mode((_, out) => out.set(x *= -1, 0, -7))
      const session = new GameSession(new Scene(), camera, { ...config, scoring })
      let live, result
      session.onHud = state => { live = state }
      session.onEnd = state => { result = state }
      session.start()
      let now = 0
      for (const [time, aim] of [[3.25, 1], [3.4, 0], [3.6, -1], [4.14, 1]]) {
        // Advance to the last frame and then account for the time up to the shot.
        while (now + 1 / fps < time) {
          session.tick(1 / fps)
          now += 1 / fps
        }
        session.tick(time - now)
        now = time
        camera.rotation.y = -Math.atan(aim / 7)
        assert.equal(session.shoot(), aim !== 0)
      }
      assert.equal(live.score, expected)
      assert.equal(live.accuracy, 75)
      session.tick(63 - now)
      assert.equal(result.score, expected)
      session.dispose()
    }
  }
})

test('sphere edge is independent of mesh tessellation, with nearest hit and ray bounds', () => {
  const scene = new Scene()
  const depths = [-7, 2, -4]
  const targets = new TargetManager(scene, mode((_, out) => out.set(0, 0, depths.shift()), 3, 0.5))
  targets.spawnAll()
  const ray = new Raycaster(new Vector3(0.3, 0.4, 0), new Vector3(0, 0, -1))
  assert.equal(targets.raycast(ray), scene.children[2])
  ray.near = 5
  assert.equal(targets.raycast(ray), scene.children[0])
  ray.far = 6
  assert.equal(targets.raycast(ray), null)
  ray.far = Infinity
  ray.ray.origin.x += 0.000001
  assert.equal(targets.raycast(ray), null)
  targets.dispose()
})

test('countdown and end times are independent of refresh rate, including a long frame', () => {
  for (const fps of [60, 144, 240]) {
    const session = new GameSession(new Scene(), new PerspectiveCamera(), gridshot3x3Config)
    const updates = []
    let ended = 0
    session.onHud = state => updates.push(state)
    session.onEnd = () => { ended++ }
    session.start()
    for (let i = 0; i < fps * 3; i++) session.tick(1 / fps)
    assert.equal(updates.at(-1).phase, 'running')
    assert.equal(updates.length, 4)
    for (let i = 0; i < fps * 60; i++) session.tick(1 / fps)
    assert.equal(updates.at(-1).phase, 'ended')
    assert.equal(updates.at(-1).timeLeft, 0)
    assert.equal(updates.length, 64)
    session.tick(10)
    assert.equal(session.shoot(), false)
    assert.equal(ended, 1)
    session.dispose()
  }
  const session = new GameSession(new Scene(), new PerspectiveCamera(), gridshot3x3Config)
  let result
  session.onEnd = state => { result = state }
  session.start()
  session.tick(63)
  assert.equal(result.timeLeft, 0)
  session.dispose()
})
