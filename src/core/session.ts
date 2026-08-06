import * as THREE from 'three'
import type { ModeConfig } from '../modes/types'
import { TargetManager } from './target'
import { SoundFX } from './audio'

/**
 * 单次击杀得分（对齐 Aim Lab 社区公认近似 score ≈ 击杀数 × 1000）。
 * Aim Lab 官方未公开精确公式，此系数为社区广泛接受的最佳近似。
 */
export const POINTS_PER_KILL = 1000

/** 单次打空（miss）的扣分，为击杀得分的十分之一，分数最低为 0 */
export const MISS_PENALTY = 100

export type Phase = 'idle' | 'countdown' | 'running' | 'ended'

/** 暴露给 UI 的 HUD 数据快照（每次变化时推送） */
export interface HudState {
  phase: Phase
  countdown: number
  timeLeft: number
  score: number
  hits: number
  shots: number
  accuracy: number // 0-100
  /** 平均击杀时间（秒/杀），未命中任何目标时为 null */
  avgKillTime: number | null
}

/**
 * 游戏会话 —— 一局游戏的状态机与规则执行
 *
 * 流程：countdown(3s) → running(duration 秒) → ended
 * 计分（对齐 Aim Lab）：每次命中 +1000 分（社区公认近似 score ≈ 击杀数 × 1000），
 * 打空（miss）扣 100 分（分数最低为 0）。每次射击 shots+1，
 * accuracy = hits/shots。命中率不直接乘入公式，
 * 而是通过 miss 浪费时间 → 击杀数减少 → 分数降低来间接影响。
 * 命中目标立即重生，保持目标总数恒定。
 */
export class GameSession {
  private targets: TargetManager
  private sound = new SoundFX()
  private raycaster = new THREE.Raycaster()
  private aimPoint = new THREE.Vector2(0, 0)
  private phase: Phase = 'idle'
  private countdown = 0
  private timeLeft: number
  private score = 0
  private hits = 0
  private shots = 0
  private lastHud: HudState | null = null
  private onHudCb: ((s: HudState) => void) | null = null
  private onEndCb: ((s: HudState) => void) | null = null

  constructor(
    scene: THREE.Scene,
    private camera: THREE.PerspectiveCamera,
    private config: ModeConfig,
    targetColor?: string,
  ) {
    this.timeLeft = config.duration
    this.targets = new TargetManager(scene, config, targetColor)
  }

  setTargetColor(color: string): void {
    this.targets.setColor(color)
  }

  set onHud(cb: ((s: HudState) => void) | null) {
    this.onHudCb = cb
  }

  set onEnd(cb: ((s: HudState) => void) | null) {
    this.onEndCb = cb
  }

  /** 开始一局：重置数据 + 生成目标 + 进入倒计时 */
  start(): void {
    this.phase = 'countdown'
    this.countdown = 3
    this.score = 0
    this.hits = 0
    this.shots = 0
    this.timeLeft = this.config.duration
    this.sound.prepare()
    this.targets.spawnAll()
    this.emitHud()
  }

  /** 射击（准星在屏幕中心，Pointer Lock 模式） */
  shoot(): void {
    if (this.phase !== 'running') return
    this.shots++
    this.raycaster.setFromCamera(this.aimPoint, this.camera)
    const hit = this.targets.raycast(this.raycaster)
    if (hit) {
      this.hits++
      this.score += POINTS_PER_KILL
      this.targets.hit(hit)
      this.sound.hit()
    } else {
      this.score = Math.max(0, this.score - MISS_PENALTY)
      this.sound.miss()
    }
    this.emitHud()
  }

  /** 每帧驱动（由 Engine 调用） */
  tick(dt: number): void {
    if (this.phase === 'countdown') {
      this.countdown -= dt
      if (this.countdown <= 0) {
        this.countdown = 0
        this.phase = 'running'
      }
      this.emitHud()
    } else if (this.phase === 'running') {
      this.timeLeft -= dt
      if (this.timeLeft <= 0) {
        this.timeLeft = 0
        this.phase = 'ended'
        this.emitHud()
        this.onEndCb?.(this.hud())
      } else {
        this.emitHud()
      }
    }
  }

  dispose(): void {
    this.targets.dispose()
    this.sound.dispose()
  }

  private hud(): HudState {
    const elapsed = this.config.duration - this.timeLeft
    return {
      phase: this.phase,
      countdown: Math.max(0, Math.ceil(this.countdown)),
      timeLeft: Math.max(0, Math.ceil(this.timeLeft)),
      score: this.score,
      hits: this.hits,
      shots: this.shots,
      accuracy: this.shots === 0 ? 0 : (this.hits / this.shots) * 100,
      avgKillTime: this.hits === 0 ? null : elapsed / this.hits,
    }
  }

  /** 仅当数值变化时推送，避免每帧触发 Vue 更新 */
  private emitHud(): void {
    const hud = this.hud()
    const prev = this.lastHud
    if (
      !prev ||
      prev.phase !== hud.phase ||
      prev.countdown !== hud.countdown ||
      prev.timeLeft !== hud.timeLeft ||
      prev.score !== hud.score ||
      prev.hits !== hud.hits ||
      prev.shots !== hud.shots
    ) {
      this.lastHud = hud
      this.onHudCb?.(hud)
    }
  }
}
