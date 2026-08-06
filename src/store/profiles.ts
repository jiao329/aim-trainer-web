export interface GameProfile {
  id: string
  name: string
  /** Native horizontal rotation in degrees per raw mouse count at sensitivity 1. */
  yawDeg: number
  /** Vertical world FOV matching the game's standard aspect-ratio behavior. */
  verticalFovDeg: number
  sensitivityRange: { min: number; max: number; step: number }
}

const VALORANT_RANGE = { min: 0.001, max: 10, step: 0.001 }

export const GAME_PROFILES: GameProfile[] = [
  {
    id: 'valorant',
    name: '无畏契约 VALORANT',
    yawDeg: 0.07,
    // 103 degrees horizontal at 16:9.
    verticalFovDeg: 70.5328004329168,
    sensitivityRange: VALORANT_RANGE,
  },
  {
    id: 'cs2',
    name: '反恐精英 2 CS2',
    yawDeg: 0.022,
    // Source's 90-degree horizontal 4:3 base FOV (106.26 degrees at 16:9).
    verticalFovDeg: 73.739795291688,
    sensitivityRange: { min: 0.01, max: 8, step: 0.01 },
  },
]

export function findProfile(id: string): GameProfile {
  return GAME_PROFILES.find((profile) => profile.id === id) ?? GAME_PROFILES[0]
}

export function sensitivityRangeOf(profile: GameProfile) {
  return profile.sensitivityRange
}

export function clampSensitivity(profile: GameProfile, value: number): number {
  const { min, max, step } = profile.sensitivityRange
  const finiteValue = Number.isFinite(value) ? value : min
  const clamped = Math.max(min, Math.min(max, finiteValue))
  const stepped = Math.round(clamped / step) * step
  const precision = Math.max(0, Math.ceil(-Math.log10(step)))
  return Number(stepped.toFixed(precision))
}
