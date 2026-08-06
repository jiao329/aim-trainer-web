import { clampSensitivity, findProfile } from './profiles'

export interface SensitivitySettings {
  profileId: string
  sensitivity: number
}

export const DEFAULT_SETTINGS: SensitivitySettings = {
  profileId: 'valorant',
  sensitivity: 1,
}

const KEY = 'aim-trainer-web.settings'

export function normalizeSettings(settings: SensitivitySettings): SensitivitySettings {
  const profile = findProfile(settings.profileId)
  return {
    profileId: profile.id,
    sensitivity: clampSensitivity(profile, settings.sensitivity),
  }
}

export function loadSettings(): SensitivitySettings {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<SensitivitySettings>
    return normalizeSettings({
      profileId:
        typeof parsed.profileId === 'string'
          ? parsed.profileId
          : DEFAULT_SETTINGS.profileId,
      sensitivity:
        typeof parsed.sensitivity === 'number'
          ? parsed.sensitivity
          : DEFAULT_SETTINGS.sensitivity,
    })
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: SensitivitySettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(normalizeSettings(settings)))
  } catch {
    // Persistence failure does not affect the current session.
  }
}
