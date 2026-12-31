export type LookHandler = (dx: number, dy: number) => void
export type LockChangeHandler = (locked: boolean) => void
export type InputMode = 'raw' | 'adjusted' | 'unknown' | 'unlocked'

interface LockRequest {
  mode: InputMode
  legacy: boolean
}

export class PointerLookController {
  private readonly element: HTMLElement
  private readonly handler: LookHandler
  private disposed = false
  private pending: LockRequest | null = null
  private locked = false
  private pendingDx = 0
  private pendingDy = 0
  private modeCb: ((mode: InputMode) => void) | null = null
  private lockCb: LockChangeHandler | null = null
  private failCb: (() => void) | null = null
  private shootCb: (() => void) | null = null

  constructor(element: HTMLElement, handler: LookHandler) {
    this.element = element
    this.handler = handler
    this.element.addEventListener('click', this.request)
    document.addEventListener('mousemove', this.handleMouseMove)
    document.addEventListener('mousedown', this.handleMouseDown)
    document.addEventListener('pointerlockchange', this.handleLockChange)
    document.addEventListener('pointerlockerror', this.handleLockError)
  }

  set onInputModeChange(handler: ((mode: InputMode) => void) | null) {
    this.modeCb = handler
  }

  set onLockChange(handler: LockChangeHandler | null) {
    this.lockCb = handler
  }

  set onLockFail(handler: (() => void) | null) {
    this.failCb = handler
  }

  set onShoot(handler: (() => void) | null) {
    this.shootCb = handler
  }

  /** 每次位移只消费一次，在渲染或射击判定前同步更新视角。 */
  flush(): void {
    if (this.pendingDx === 0 && this.pendingDy === 0) return
    const dx = this.pendingDx
    const dy = this.pendingDy
    this.pendingDx = 0
    this.pendingDy = 0
    this.handler(dx, dy)
  }

  request = (): void => {
    if (this.disposed || this.pending || this.locked) return
    if (typeof this.element.requestPointerLock !== 'function') {
      this.failCb?.()
      return
    }
    this.requestLock(true)
  }

  private requestLock(raw: boolean): void {
    const request: LockRequest = { mode: raw ? 'unknown' : 'adjusted', legacy: false }
    this.pending = request

    // 旧浏览器会静默忽略不支持的字典字段。仅当浏览器读取了该选项、
    // 使用 Promise 接口且锁定成功，才报告已接受原始输入请求。
    const options = {
      get unadjustedMovement() {
        request.mode = 'raw'
        return true
      },
    }
    try {
      const result = raw
        ? this.element.requestPointerLock(options)
        : this.element.requestPointerLock()
      if (!result) {
        request.legacy = true
        if (raw) request.mode = 'unknown'
        return
      }
      result.then(
        () => {
          if (this.disposed && document.pointerLockElement === this.element) {
            document.exitPointerLock()
          }
        },
        (error: unknown) => this.rejectLock(request, raw, error),
      )
    } catch (error) {
      this.rejectLock(request, raw, error)
    }
  }

  private rejectLock(request: LockRequest, raw: boolean, error: unknown): void {
    if (this.pending !== request) return
    if (
      raw &&
      (error instanceof TypeError ||
        (error instanceof DOMException && error.name === 'NotSupportedError'))
    ) {
      this.requestLock(false)
    } else {
      this.pending = null
      this.failCb?.()
    }
  }

  private handleLockError = (): void => {
    // 新接口同时发出错误事件和 Promise 拒绝。仅旧接口需要依赖事件，
    // 否则原始输入请求的错误事件可能导致兼容模式重试被误判为失败。
    if (this.pending?.legacy) {
      this.pending = null
      this.failCb?.()
    }
  }

  private handleLockChange = (): void => {
    const locked = document.pointerLockElement === this.element
    if (locked === this.locked) return
    const mode = locked ? (this.pending?.mode ?? 'unknown') : 'unlocked'
    this.locked = locked
    this.pending = null
    this.pendingDx = this.pendingDy = 0
    this.modeCb?.(mode)
    this.lockCb?.(locked)
  }

  private handleMouseMove = (event: MouseEvent): void => {
    if (!this.locked) return
    const dx = event.movementX
    const dy = event.movementY
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return
    this.pendingDx += dx
    this.pendingDy += dy
  }

  private handleMouseDown = (event: MouseEvent): void => {
    if (!this.locked || event.button !== 0) return
    this.flush()
    this.shootCb?.()
  }

  dispose(): void {
    this.disposed = true
    this.pending = null
    this.pendingDx = this.pendingDy = 0
    this.element.removeEventListener('click', this.request)
    document.removeEventListener('mousemove', this.handleMouseMove)
    document.removeEventListener('mousedown', this.handleMouseDown)
    document.removeEventListener('pointerlockchange', this.handleLockChange)
    document.removeEventListener('pointerlockerror', this.handleLockError)
    if (document.pointerLockElement === this.element) {
      document.exitPointerLock()
    }
  }
}
