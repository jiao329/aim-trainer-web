export interface GameProfile {
  id: string
  name: string
  shortName: string
  /** 腰射灵敏度为 1 时，每个原始鼠标计数对应的角度。来源见 README。 */
  yawDeg: number
  sensitivityRange: { min: number; max: number }
  fov: {
    basis: 'horizontal-16:9' | 'horizontal-4:3' | 'vertical' | 'apex'
    initial: number
    min: number
    max: number
  }
}

export type DisplayMode = 'native' | 'fit16' | 'stretch16' | 'stretch43'

export const GAME_PROFILES: GameProfile[] = [
  {
    id: 'valorant', name: '无畏契约 VALORANT', shortName: 'VALORANT',
    yawDeg: 0.07,
    sensitivityRange: { min: 0.001, max: 10 },
    fov: { basis: 'horizontal-16:9', initial: 103, min: 103, max: 103 },
  },
  {
    id: 'cs2', name: '反恐精英 2 CS2', shortName: 'CS2',
    yawDeg: 0.022,
    sensitivityRange: { min: 0.0001, max: 8 },
    fov: { basis: 'horizontal-4:3', initial: 90, min: 90, max: 90 },
  },
  {
    id: 'apex', name: 'Apex 英雄 Apex Legends', shortName: 'Apex',
    yawDeg: 0.022,
    sensitivityRange: { min: 0.2, max: 20 },
    fov: { basis: 'apex', initial: 70, min: 70, max: 110 },
  },
  {
    id: 'overwatch2', name: '守望先锋 2 Overwatch 2', shortName: 'OW2',
    yawDeg: 0.0066,
    sensitivityRange: { min: 0.01, max: 100 },
    fov: { basis: 'horizontal-16:9', initial: 103, min: 80, max: 103 },
  },
  {
    id: 'warzone', name: '使命召唤 Warzone', shortName: 'Warzone',
    yawDeg: 0.0066,
    sensitivityRange: { min: 0.01, max: 99 },
    fov: { basis: 'horizontal-16:9', initial: 80, min: 60, max: 120 },
  },
  {
    id: 'siege', name: '彩虹六号：围攻 Rainbow Six Siege', shortName: 'R6',
    // 默认 MouseSensitivityMultiplierUnit = 0.02 时每档为 0.0001 弧度。
    yawDeg: 0.0001 * 180 / Math.PI,
    sensitivityRange: { min: 1, max: 100 },
    fov: { basis: 'vertical', initial: 60, min: 60, max: 90 },
  },
  {
    id: 'tf2', name: '军团要塞 2 Team Fortress 2', shortName: 'TF2',
    yawDeg: 0.022,
    sensitivityRange: { min: 0.01, max: 100 },
    fov: { basis: 'horizontal-4:3', initial: 75, min: 75, max: 90 },
  },
]

export function findProfile(id?: string): GameProfile {
  return GAME_PROFILES.find((profile) => profile.id === id) ?? GAME_PROFILES[0]
}

export function defaultDisplay(profile: GameProfile): DisplayMode {
  return profile.id === 'valorant' ? 'fit16' : 'native'
}

// 除只能取整数的围攻外，保留手输小数和等距换算的精度。
export function clampSensitivity(profile: GameProfile, value: number): number {
  const { min, max } = profile.sensitivityRange
  const clamped = Math.max(min, Math.min(max, Number.isFinite(value) ? value : 1))
  return profile.id === 'siege' ? Math.round(clamped) : clamped
}
