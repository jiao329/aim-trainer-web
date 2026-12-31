// 根据公开的 60 秒任务榜单估算，非官方逐枪公式。取样和验证方法见 README。
const CURVES = {
  gridshot: { base: 137, bonus: 278, decay: 1.18, missWeight: 0.455 },
  sixshot: { base: 360, bonus: 896, decay: 1.16, missWeight: 0.445 },
} as const

export type ScoringProfile = keyof typeof CURVES

/** 每局一份。只使用本局有效训练时间，不读取系统时钟或取整后的 HUD 时间。 */
export class RoundScore {
  private readonly curve: (typeof CURVES)[ScoringProfile]
  private lastHit = 0
  private earned = 0
  hits = 0
  shots = 0

  constructor(profile: ScoringProfile) {
    this.curve = CURVES[profile]
  }

  reset(): void {
    this.hits = 0
    this.shots = 0
    this.lastHit = 0
    this.earned = 0
  }

  record(hit: boolean, elapsedSeconds: number): void {
    this.shots++
    if (!hit) return

    // 第一靶从倒计时结束算起。打空不会重置上一次命中的时间。
    const interval = Math.max(0, elapsedSeconds - this.lastHit)
    const { base, bonus, decay } = this.curve
    this.earned += base + bonus / (1 + decay * interval)
    this.lastHit = elapsedSeconds
    this.hits++
  }

  get value(): number {
    if (!this.hits) return 0
    // 每发空枪即时降低得分。仅在显示与结算时取整，不累计舍入误差。
    const misses = this.shots - this.hits
    return Math.round(this.earned * this.hits / (this.hits + this.curve.missWeight * misses))
  }
}
