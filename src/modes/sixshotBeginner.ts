import type { ModeConfig } from './types'
import { sixshotConfig } from './sixshot.ts'

/** 六目标（初级）：同样的转枪距离，双倍球径。 */
export const sixshotBeginnerConfig: ModeConfig = {
  ...sixshotConfig,
  id: 'sixshot-beginner',
  name: '六目标（初级）',
  nameEn: 'SIXSHOT BEGINNER',
  target: {
    ...sixshotConfig.target,
    radius: sixshotConfig.target.radius * 2,
  },
}
