import type { ModeConfig } from './types'
import { gridshotConfig } from './gridshot.ts'
import { compactLayout } from './targetPlane.ts'

/** 网格射击（3×3）：保留终极模式中心的九格与球径。 */
export const gridshot3x3Config: ModeConfig = {
  ...gridshotConfig,
  id: 'gridshot-3x3',
  name: '网格射击（3×3）',
  nameEn: 'GRIDSHOT 3X3',
  layout: compactLayout,
}
