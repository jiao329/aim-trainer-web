import { clampSensitivity, type GameProfile } from '../store/profiles'

/**
 * Converts native game sensitivity to radians per unaccelerated mouse count.
 * With the same mouse DPI, this preserves the game's cm/360 relationship.
 */
export function radPerPixel(profile: GameProfile, sensitivity: number): number {
  return (clampSensitivity(profile, sensitivity) * profile.yawDeg * Math.PI) / 180
}
