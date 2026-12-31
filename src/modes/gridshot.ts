import type { ModeConfig } from './types'
import { GRIDSHOT_RADIUS, gridshotLayout } from './targetPlane.ts'

/** 网格射击（终极）：三个固定大小的球，分布于 5×5 格心。 */
export const gridshotConfig: ModeConfig = {
  id: 'gridshot',
  scoring: 'gridshot',
  name: '网格射击（终极）',
  nameEn: 'GRIDSHOT ULTIMATE',
  duration: 60,
  targetCount: 3,
  target: {
    color: 0xf4f6ff,
    emissive: 0x63718a,
    radius: GRIDSHOT_RADIUS,
  },
  layout: gridshotLayout,
}
