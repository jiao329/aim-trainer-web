import * as THREE from 'three'
import type { ModeConfig } from '../modes/types'
import { TargetManager } from './target.ts'
import { SoundFX } from './audio.ts'
import { RoundScore } from './scoring.ts'

// 累计帧间隔时吸收浮点舍入误差，避免在整秒边界上多等一帧。
const TIME_EPSILON = 1e-9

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
 * 倒数三秒后开始计分，命中目标立即换位，保持目标总数恒定。
 */
export class GameSession {
  private readonly camera: THREE.PerspectiveCamera
  private readonly config: ModeConfig
  private targets: TargetManager
  private sound = new SoundFX()
  private raycaster = new THREE.Raycaster()
  private aimPoint = new THREE.Vector2(0, 0)
  private phase: Phase = 'idle'
  private countdown = 0
  private timeLeft: number
  private readonly score: RoundScore
  private lastHud: HudState | null = null
  private onHudCb: ((s: HudState) => void) | null = null
  private onEndCb: ((s: HudState) => void) | null = null

  constructor(
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    config: ModeConfig,
    targetColor?: string,
  ) {
    this.camera = camera
    this.config = config
    this.score = new RoundScore(config.scoring)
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
    this.score.reset()
    this.timeLeft = this.config.duration
    this.sound.prepare()
    this.targets.spawnAll()
    this.emitHud()
  }

  /** 命中返回 true，此时目标已换位，需更新阴影。 */
  shoot(): boolean {
    if (this.phase !== 'running') return false
    // 两次渲染之间可能已经转过视角。setFromCamera 读取世界矩阵。
    this.camera.updateWorldMatrix(true, false)
    this.raycaster.setFromCamera(this.aimPoint, this.camera)
    const hit = this.targets.raycast(this.raycaster)
    this.score.record(hit !== null, this.config.duration - this.timeLeft)
    if (hit) {
      this.targets.hit(hit)
      this.sound.hit()
    } else {
      this.sound.miss()
    }
    this.emitHud()
    return hit !== null
  }

  /** 每帧驱动（由 Engine 调用） */
  tick(dt: number): void {
    if (!Number.isFinite(dt) || dt <= 0) return
    if (this.phase === 'countdown') {
      this.countdown -= dt
      if (this.countdown > TIME_EPSILON) {
        this.emitHud()
        return
      }
      // 跨过倒计时终点的时间也属于本局。
      dt = Math.max(0, -this.countdown)
      this.countdown = 0
      this.phase = 'running'
    }
    if (this.phase !== 'running') return
    this.timeLeft -= dt
    if (this.timeLeft <= TIME_EPSILON) {
      this.timeLeft = 0
      this.phase = 'ended'
      const result = this.emitHud()
      this.onEndCb?.(result)
    } else {
      this.emitHud()
    }
  }

  dispose(): void {
    this.targets.dispose()
    this.sound.dispose()
  }

  /** 数值不变的帧直接复用快照。 */
  private emitHud(): HudState {
    const countdown = Math.max(0, Math.ceil(this.countdown - TIME_EPSILON))
    const timeLeft = Math.max(0, Math.ceil(this.timeLeft - TIME_EPSILON))
    const prev = this.lastHud
    if (
      prev?.phase === this.phase &&
      prev.countdown === countdown &&
      prev.timeLeft === timeLeft &&
      prev.shots === this.score.shots
    ) return prev

    const elapsed = this.config.duration - this.timeLeft
    const { hits, shots } = this.score
    const hud: HudState = {
      phase: this.phase,
      countdown,
      timeLeft,
      score: this.score.value,
      hits,
      shots,
      accuracy: shots === 0 ? 0 : (hits / shots) * 100,
      avgKillTime: hits === 0 ? null : elapsed / hits,
    }
    this.lastHud = hud
    this.onHudCb?.(hud)
    return hud
  }
}
