import assert from 'node:assert/strict'
import test from 'node:test'
import { RoundScore } from '../src/core/scoring.ts'
import { LocalScoreStorage } from '../src/store/scoreStorage.ts'

test('a shorter time between hits earns more, with bounded points for simultaneous clicks', () => {
  for (const task of ['gridshot', 'sixshot']) {
    function secondHit(interval) {
      const score = new RoundScore(task)
      score.record(true, 0.4)
      const before = score.value
      score.record(true, 0.4 + interval)
      return score.value - before
    }
    assert.ok(Number.isFinite(secondHit(0)))
    assert.ok(secondHit(0) > secondHit(0.2))
    assert.ok(secondHit(0.2) > secondHit(0.5))
    assert.ok(secondHit(0.5) > secondHit(10))
    assert.ok(secondHit(10) > 0)
  }
})

test('misses lower the score without restarting the interval, and resetting clears all history', () => {
  const score = new RoundScore('sixshot')
  assert.equal(score.value, 0)
  score.record(false, 0.1)
  assert.equal(score.value, 0)
  function series(missAt) {
    score.reset()
    score.record(true, 0.25)
    assert.equal(score.value, 1055)
    score.record(false, missAt)
    assert.equal(score.value, 730)
    score.record(true, 1)
    assert.equal(score.hits, 2)
    assert.equal(score.shots, 3)
    return score.value
  }
  assert.equal(series(0.26), series(0.99))
})

test('uniform-pace estimates stay close to independent public 60-second examples', () => {
  // Ultimate / 9mm 周榜的匿名样本，依次为任务、命中、估算总枪数、公开得分。
  // 榜单没有逐枪时间，此处只检查整局分数的量级，不假设还原了原始射击序列。
  for (const [task, hits, shots, reference] of [
    ['gridshot', 310, 332, 109299],
    ['gridshot', 234, 266, 77279],
    ['gridshot', 195, 207, 64763],
    ['gridshot', 164, 186, 51176],
    ['gridshot', 116, 118, 35347],
    ['sixshot', 139, 145, 130557],
    ['sixshot', 110, 124, 94915],
    ['sixshot', 94, 103, 78839],
    ['sixshot', 78, 95, 59328],
    ['sixshot', 52, 57, 37030],
  ]) {
    const score = new RoundScore(task)
    for (let i = 1; i <= shots; i++) {
      const hit = Math.floor(i * hits / shots) > score.hits
      score.record(hit, hit ? (score.hits + 1) * 60 / hits : i * 60 / shots)
    }
    assert.ok(Math.abs(score.value - reference) / reference < 0.01, task + ' ' + hits)
  }
})

test('legacy records remain intact and new personal bests are isolated by mode', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const oldKey = 'aim-trainer-web.best.gridshot'
  const data = new Map([[oldKey, '200000']])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) },
  })
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  })
  const storage = new LocalScoreStorage()
  assert.equal(storage.getBest('gridshot'), null)
  assert.equal(storage.saveBest('gridshot', 65000), true)
  assert.equal(storage.saveBest('gridshot', 60000), false)
  assert.equal(storage.getBest('gridshot'), 65000)
  assert.equal(storage.getBest('gridshot-3x3'), null)
  assert.equal(data.get(oldKey), '200000')
})
