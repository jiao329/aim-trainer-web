import assert from 'node:assert/strict'
import test from 'node:test'
import {
  cmPer360, convertSensitivity, degreesPerCount, radiansPerCount, projection,
} from '../src/core/sensitivity.ts'
import { findProfile } from '../src/store/profiles.ts'
import { DEFAULT_SETTINGS, loadSettings, normalizeSettings, saveSettings, settingsError } from '../src/store/settings.ts'

const valorant = normalizeSettings({ profileId: 'valorant', sensitivity: 0.4, dpi: 800 })
const close = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)

test('VALORANT 0.4: 1000 raw counts turn 28° at either DPI', () => {
  const highDpi = { ...valorant, dpi: 1600 }
  for (const s of [valorant, highDpi]) {
    close(degreesPerCount(s), 0.028)
    close(radiansPerCount(s) * 1000, 28 * Math.PI / 180)
  }
  close(cmPer360(valorant), 40.8214285714)
  close(cmPer360(highDpi), 20.4107142857)
  close(cmPer360({ ...highDpi, sensitivity: 0.2 }), cmPer360(valorant))
})

test('form validation blocks empty or invalid inputs instead of silently changing sensitivity', () => {
  for (const fields of [
    { dpi: '' }, { fov: NaN }, { sensitivity: 0 },
    { sensitivity: Infinity }, { profileId: 'siege', fov: 75, sensitivity: 2.1 },
  ]) assert.ok(settingsError({ ...valorant, ...fields }))
  assert.equal(settingsError(valorant), '')
})

test('hip-fire conversions retain theoretical precision at the same DPI', () => {
  const equivalent = {
    valorant: 0.4, cs2: 14 / 11, apex: 14 / 11, tf2: 14 / 11,
    overwatch2: 140 / 33, warzone: 140 / 33, siege: 14 * Math.PI / 9,
  }
  for (const [profileId, expected] of Object.entries(equivalent)) {
    const profile = findProfile(profileId)
    assert.equal(profile.id, profileId)
    const sensitivity = convertSensitivity(valorant, profile)
    close(sensitivity, expected)

    const applied = normalizeSettings({ profileId, sensitivity, dpi: 800 })
    if (profileId === 'siege') {
      assert.equal(applied.sensitivity, 5)
      close(cmPer360(applied), 39.8982267006)
    } else {
      close(cmPer360(applied), 40.8214285714)
      close(convertSensitivity(applied, findProfile('valorant')), 0.4)
    }
  }
})

test('VALORANT fits 103° into a 16:9 viewport on tall and ultrawide screens', () => {
  for (const [w, h, expectedW, expectedH] of [[1600, 1200, 1600, 900], [2560, 1080, 1920, 1080]]) {
    const view = projection(valorant, w, h)
    close(view.horizontal, 103)
    close(view.vertical, 70.5328004329)
    close(view.width, expectedW)
    close(view.height, expectedH)
    const stretched = projection({ ...valorant, display: 'stretch16' }, w, h)
    close(stretched.aspect, 16 / 9)
    assert.deepEqual([stretched.width, stretched.height], [w, h])
  }
})

test('projection uses the profile FOV convention while angular sensitivity stays constant', () => {
  const cs = normalizeSettings({ profileId: 'cs2', sensitivity: 1 })
  close(projection(cs, 1920, 1080).horizontal, 106.2602047083)
  const stretched = projection({ ...cs, display: 'stretch43' }, 1920, 1080)
  close(stretched.horizontal, 90)
  assert.deepEqual([stretched.width, stretched.height], [1920, 1080])
  for (const [profileId, fov, vertical] of [
    ['tf2', 75, 59.840444009], ['siege', 85, 85], ['warzone', 120, 88.5071554803],
    ['overwatch2', 80, 50.5340158467], ['apex', 70, 55.4129273526], ['apex', 110, 92.3464697797],
  ]) {
    const s = normalizeSettings({ profileId, sensitivity: 1, fov })
    close(projection(s, 1920, 1080).vertical, vertical)
    close(radiansPerCount(s), radiansPerCount(normalizeSettings({ profileId, sensitivity: 1 })))
  }
})

test('existing settings migrate without rounding and invalid stored data falls back safely', (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const data = new Map([['aim-trainer-web.settings', '{"profileId":"cs2","sensitivity":1.275}']])
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: key => data.get(key), setItem: (key, value) => data.set(key, value) },
  })
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else delete globalThis.localStorage
  })
  const migrated = loadSettings()
  assert.deepEqual(migrated, {
    ...DEFAULT_SETTINGS, profileId: 'cs2', sensitivity: 1.275, fov: 90, display: 'native',
  })
  const updated = { ...migrated, dpi: 1600 }
  saveSettings(updated)
  assert.deepEqual(loadSettings(), updated)
  data.set('aim-trainer-web.settings', '{')
  assert.deepEqual(loadSettings(), DEFAULT_SETTINGS)
  assert.deepEqual(normalizeSettings({ dpi: -1, fov: 50 }), DEFAULT_SETTINGS)
})
