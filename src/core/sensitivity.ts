import { findProfile, type GameProfile } from '../store/profiles.ts'
import type { SensitivitySettings } from '../store/settings'

const RAD = Math.PI / 180

/** 每个原始鼠标计数对应的转角。同一只鼠标的计数已包含硬件 DPI。 */
export function degreesPerCount(s: SensitivitySettings): number {
  return s.sensitivity * findProfile(s.profileId).yawDeg
}

/** 训练和游戏使用相同的 DPI。无需乘屏幕缩放、帧时长或视野角。 */
export function radiansPerCount(s: SensitivitySettings): number {
  return degreesPerCount(s) * RAD
}

export function cmPer360(s: SensitivitySettings): number {
  return (360 * 2.54) / (s.dpi * degreesPerCount(s))
}

/** DPI 不变时只需换算游戏系数，保留理论值，由界面提示整数档位误差。 */
export function convertSensitivity(s: SensitivitySettings, target: GameProfile): number {
  return degreesPerCount(s) / target.yawDeg
}

function verticalFov(profile: GameProfile, value: number): number {
  const basis = profile.fov.basis
  if (basis === 'vertical') return value
  // Apex 菜单 70–110 对应 cl_fovScale 1–1.55，以 4:3 水平 70° 为基准。
  const horizontal = basis === 'apex' ? 70 * (1 + (value - 70) * 0.55 / 40) : value
  const aspect = basis === 'horizontal-16:9' ? 16 / 9 : 4 / 3
  return 2 * Math.atan(Math.tan(horizontal * RAD / 2) / aspect) / RAD
}

/** 镜头投影比例和实际显示区域分开计算，允许等比留边或模拟游戏内拉伸。 */
export function projection(s: SensitivitySettings, width: number, height: number) {
  const aspect = s.display === 'native' ? width / height
    : s.display === 'stretch43' ? 4 / 3 : 16 / 9
  const fit = s.display === 'fit16'
  const vertical = verticalFov(findProfile(s.profileId), s.fov)
  return {
    aspect,
    width: fit ? Math.min(width, height * aspect) : width,
    height: fit ? Math.min(height, width / aspect) : height,
    vertical,
    horizontal: 2 * Math.atan(Math.tan(vertical * RAD / 2) * aspect) / RAD,
  }
}
