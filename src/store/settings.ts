import { clampSensitivity, defaultDisplay, findProfile, type DisplayMode } from './profiles.ts'

export interface SensitivitySettings {
  profileId: string
  sensitivity: number
  dpi: number
  fov: number
  display: DisplayMode
}

export const DEFAULT_SETTINGS: SensitivitySettings = {
  profileId: 'valorant',
  sensitivity: 0.4,
  dpi: 800,
  fov: 103,
  display: 'fit16',
}

const KEY = 'aim-trainer-web.settings'

function inRange(n: unknown, min: number, max: number): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max
}

export function settingsError(s: SensitivitySettings): string {
  const { sensitivityRange: range, fov } = findProfile(s.profileId)
  if (!inRange(s.dpi, 1, 100000)) return '请输入有效的鼠标 DPI'
  if (!inRange(s.sensitivity, range.min, range.max)) {
    return `灵敏度应在 ${range.min} 至 ${range.max} 之间`
  }
  if (s.profileId === 'siege' && !Number.isInteger(s.sensitivity)) {
    return '围攻的灵敏度应为 1 至 100 的整数'
  }
  if (!inRange(s.fov, fov.min, fov.max)) return `视野应在 ${fov.min} 至 ${fov.max} 之间`
  return ''
}

export function normalizeSettings(settings: Partial<SensitivitySettings>): SensitivitySettings {
  const profile = findProfile(settings.profileId)
  const { dpi, display, sensitivity, fov } = settings
  return {
    profileId: profile.id,
    sensitivity: clampSensitivity(profile, typeof sensitivity === 'number' && Number.isFinite(sensitivity)
      ? sensitivity : DEFAULT_SETTINGS.sensitivity),
    dpi: inRange(dpi, 1, 100000) ? dpi : DEFAULT_SETTINGS.dpi,
    fov: inRange(fov, profile.fov.min, profile.fov.max) ? fov : profile.fov.initial,
    display: display === 'native' || display === 'fit16' || display === 'stretch16' || display === 'stretch43'
      ? display : defaultDisplay(profile),
  }
}

export function loadSettings(): SensitivitySettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return normalizeSettings(JSON.parse(raw))
  } catch {
    // 损坏的本地数据不影响启动。
  }
  return { ...DEFAULT_SETTINGS }
}

export function saveSettings(settings: SensitivitySettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(normalizeSettings(settings)))
  } catch {
    // Persistence failure does not affect the current session.
  }
}
