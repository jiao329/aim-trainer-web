import type { ModeConfig } from './types'
import { SIXSHOT_RADIUS, sixshotLayout } from './targetPlane.ts'

/** 六目标（终极）：六个小球，每次换位时在新格内采样。 */
export const sixshotConfig: ModeConfig = {
  id: 'sixshot',
  scoring: 'sixshot',
  name: '六目标（终极）',
  nameEn: 'SIXSHOT ULTIMATE',
  duration: 60,
  targetCount: 6,
  target: {
    color: 0xf4f6ff,
    emissive: 0x63718a,
    radius: SIXSHOT_RADIUS,
  },
  layout: sixshotLayout,
}
