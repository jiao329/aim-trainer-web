import * as THREE from 'three'
import type { ScoringProfile } from '../core/scoring'

/** 目标外观配置 */
export interface TargetStyle {
  color: number
  emissive: number
  /** 球体半径（世界单位） */
  radius: number
}

/** 一格最多容纳一靶。格子分配由目标管理器负责，布局负责把格子映射到世界坐标。 */
export interface TargetLayout {
  readonly slotCount: number
  place(slot: number, out: THREE.Vector3, rng: () => number): void
}

/**
 * 模式配置 —— 引擎与 UI 完全基于配置驱动。
 * 新增模式 = 新增一个配置文件，引擎代码零改动。
 */
export interface ModeConfig {
  id: string
  name: string
  nameEn: string
  scoring: ScoringProfile
  /** 单局时长（秒） */
  duration: number
  /** 同时存在的目标数量 */
  targetCount: number
  target: TargetStyle
  layout: TargetLayout
}
