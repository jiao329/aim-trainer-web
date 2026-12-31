import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Plane, Raycaster, Scene, Vector3 } from 'three'
import { TargetManager } from '../src/core/target.ts'
import { EYE_HEIGHT } from '../src/modes/targetPlane.ts'
import { gridshotConfig as grid } from '../src/modes/gridshot.ts'
import { gridshot3x3Config as compact } from '../src/modes/gridshot3x3.ts'
import { sixshotConfig as six } from '../src/modes/sixshot.ts'
import { sixshotBeginnerConfig as beginner } from '../src/modes/sixshotBeginner.ts'

const modes = [grid, compact, six, beginner]
const eye = new Vector3(0, EYE_HEIGHT, 0)

function at(mode, slot, rng = () => 0) {
  const point = new Vector3()
  mode.layout.place(slot, point, rng)
  return point
}

test('all four layouts share the calibrated board, with a compact central 3×3', () => {
  assert.deepEqual(modes.map(m => m.targetCount), [3, 3, 6, 6])
  assert.deepEqual(modes.map(m => m.layout.slotCount), [25, 9, 25, 25])
  assert.equal(grid.target.radius, compact.target.radius)
  assert.equal(six.target.radius, grid.target.radius * 0.14)
  assert.equal(beginner.target.radius, six.target.radius * 2)
  const centers = new Set()
  for (let i = 0; i < 25; i++) {
    const point = at(grid, i)
    centers.add(point.toArray().join(','))
    assert.equal(point.z, -7)
    assert.equal(point.x, (i % 5 - 2) * 0.875)
    assert.ok(Math.abs(point.y - eye.y - (0.4 - Math.floor(i / 5) / 8) * 7) < 1e-9)
    assert.deepEqual(at(six, i), point)
    assert.deepEqual(at(beginner, i), point)
    const edge = at(six, i, () => 1 - Number.EPSILON)
    assert.ok(Math.abs(edge.distanceTo(point) - 0.3 * 0.875) < 1e-9)
  }
  assert.equal(centers.size, 25)
  for (let i = 0; i < 9; i++) {
    assert.deepEqual(at(compact, i), at(grid, 6 + 5 * Math.floor(i / 3) + i % 3))
  }
})

// 480×270 picture inside a 480×360 preview. The last two arguments are tangents
// of the estimated camera angles for each reference frame, see README.
function cameraAt(fov, yaw, pitch) {
  const focal = 240 / Math.tan(fov * Math.PI / 360)
  const camera = new PerspectiveCamera(2 * Math.atan(135 / focal) * 180 / Math.PI, 16 / 9)
  camera.position.copy(eye)
  camera.rotation.set(Math.atan(pitch), -Math.atan(yaw), 0, 'YXZ')
  camera.updateMatrixWorld()
  return camera
}

test('projected grid agrees with reference centers at two known horizontal FOVs', () => {
  for (const [fov, yaw, pitch, centers] of [
    [103, 0.220, 0.0244, [[21, 171.7, 205.4], [1, 173, 104.5], [18, 222.8, 179.9]]],
    [105, 0.2325, 0.037, [[5, 146.4, 131.8], [16, 172, 182.2], [13, 221.4, 159.5]]],
  ]) {
    const camera = cameraAt(fov, yaw, pitch)
    for (const [slot, x, y] of centers) {
      const screen = at(grid, slot).project(camera)
      assert.ok(Math.abs(240 + screen.x * 240 - x) < 1)
      assert.ok(Math.abs(180 - screen.y * 135 - y) < 1)
    }
  }
})

test('sixshot reference points fit distinct cells including the estimated scatter', () => {
  // Estimate pose from the room edges, then project each screen point back to the board.
  const ray = new Raycaster()
  const board = new Plane(new Vector3(0, 0, 1), 7)
  const cellSize = at(six, 1).distanceTo(at(six, 0))
  for (const [yaw, pitch, points] of [
    [0.2668, 0.1291, [[129.5, 149.8], [192.5, 177.2], [241.5, 225.2], [155.3, 221.7], [240.3, 180.3], [237.3, 202.9]]],
    [0.2658, 0.2782, [[168.4, 153.6], [131.5, 177.2], [240.2, 180.5], [236.5, 211.5], [215.5, 257.8], [242.3, 164.7]]],
  ]) {
    const camera = cameraAt(103, yaw, pitch)
    const occupied = new Set()
    for (const [x, y] of points) {
      ray.setFromCamera({ x: x / 240 - 1, y: (180 - y) / 135 }, camera)
      const point = ray.ray.intersectPlane(board, new Vector3())
      // Allow an extra 0.025 of a cell for subpixel measurement and pose errors.
      const distances = Array.from({ length: six.layout.slotCount }, (_, i) => at(six, i).distanceTo(point))
      const closest = Math.min(...distances)
      assert.ok(closest <= 0.325 * cellSize)
      occupied.add(distances.indexOf(closest))
    }
    assert.equal(occupied.size, six.targetCount)
  }
})

test('each empty cell is available once and only the struck ball changes cell', () => {
  for (const mode of modes) {
    const freeCount = mode.layout.slotCount - mode.targetCount
    const positions = new Set()
    for (let index = 0; index < freeCount; index++) {
      const scene = new Scene()
      let pick = 0
      const manager = new TargetManager(scene, mode, undefined, () => {
        const n = pick
        pick = 0
        return n
      })
      manager.spawnAll()
      const [first, ...others] = scene.children
      const before = others.map(m => m.position.clone())
      const start = first.position.clone()
      pick = (index + 0.5) / freeCount
      manager.hit(first)
      positions.add(first.position.toArray().join(','))
      assert.deepEqual(first.position, at(mode, mode.targetCount + index))
      assert.deepEqual(others.map(m => m.position), before)
      pick = (index + 0.5) / freeCount
      manager.hit(first)
      assert.deepEqual(first.position, start)
      manager.dispose()
    }
    assert.equal(positions.size, freeCount)
  }
})

test('10,000 replacements per mode preserve spacing, occupancy and ray hits', () => {
  let seed = 137
  const rng = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 2 ** 32
  }
  const ray = new Raycaster(eye)
  for (const mode of modes) {
    const scene = new Scene()
    const manager = new TargetManager(scene, mode, undefined, rng)
    const centers = Array.from({ length: mode.layout.slotCount }, (_, i) => at(mode, i))
    const visited = new Set()
    const isSix = mode.scoring === 'sixshot'
    const minGap = (isSix ? 0.35 : 0.875) - 1e-9
    manager.spawnAll()
    manager.spawnAll()
    assert.equal(scene.children.length, mode.targetCount)
    for (let step = 0; step < 10000; step++) {
      const mesh = scene.children[step % mode.targetCount]
      const old = mesh.position.clone()
      ray.ray.direction.subVectors(old, eye).normalize()
      assert.equal(manager.raycast(ray), mesh)
      manager.hit(mesh)
      assert.equal(manager.raycast(ray), null)
      const slot = centers.findIndex(c => c.distanceTo(mesh.position) <= (isSix ? 0.2625 : 0))
      assert.ok(slot >= 0)
      visited.add(slot)
      assert.ok(mesh.position.distanceTo(old) >= minGap)
      for (const other of scene.children) {
        if (other !== mesh) assert.ok(other.position.distanceTo(mesh.position) >= minGap)
      }
    }
    assert.equal(visited.size, centers.length)
    manager.dispose()
    assert.equal(scene.children.length, 0)
  }
})
