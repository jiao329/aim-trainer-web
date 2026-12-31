import type { TargetLayout } from './types'

export const EYE_HEIGHT = 1.6

export const AIM_TRAINER_ROOM = {
  width: 18,
  height: 7,
  backZ: -9,
  frontZ: 7,
} as const

// 按已知视野的实机画面估算相对深度的比例，依据见 README。
// 固定在世界空间，转头、切换分辨率和视野都不会改变两靶之间的转角。
const DEPTH = 7
const CENTER_Y = EYE_HEIGHT + DEPTH * 0.15
const SPACING = DEPTH / 8
export const GRIDSHOT_RADIUS = SPACING * 0.4
export const SIXSHOT_RADIUS = GRIDSHOT_RADIUS * 0.14

function grid(side: number, scatter = 0): TargetLayout {
  const center = (side - 1) / 2
  return {
    slotCount: side * side,
    place(slot, out, rng) {
      let x = slot % side - center
      let y = center - Math.floor(slot / side)
      if (scatter > 0) {
        // 六目标只在生成时于格中心附近均匀采样圆盘，出现后保持静止。
        const distance = scatter * Math.sqrt(rng())
        const angle = rng() * 2 * Math.PI
        x += Math.cos(angle) * distance
        y += Math.sin(angle) * distance
      }
      out.set(x * SPACING, CENTER_Y + y * SPACING, -DEPTH)
    },
  }
}

export const gridshotLayout = grid(5)
export const compactLayout = grid(3)
export const sixshotLayout = grid(5, 0.3)
