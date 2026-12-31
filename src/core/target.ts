import * as THREE from 'three'
import type { ModeConfig } from '../modes/types'

/**
 * 目标管理器（实例池）
 *
 * 职责：批量生成目标、命中后立即换位（保持总数恒定）、射线拾取。
 * 目标用共享几何 + 共享材质，创建/销毁开销小。
 */
export class TargetManager {
  private readonly scene: THREE.Scene
  private readonly config: ModeConfig
  private readonly targets = new Map<THREE.Mesh, number>()
  private readonly freeSlots: number[] = []
  private readonly rng: () => number
  private readonly sphere = new THREE.Sphere()
  private readonly impact = new THREE.Vector3()
  private readonly geometry = new THREE.SphereGeometry(1, 48, 32)
  private readonly material: THREE.MeshStandardMaterial

  constructor(
    scene: THREE.Scene,
    config: ModeConfig,
    color?: string,
    rng: () => number = Math.random,
  ) {
    if (config.targetCount >= config.layout.slotCount) {
      throw new RangeError('靶面至少要预留一个空位用于换靶')
    }
    this.scene = scene
    this.config = config
    this.rng = rng
    const targetColor = new THREE.Color(color ?? config.target.color)
    this.material = new THREE.MeshStandardMaterial({
      color: targetColor,
      emissive: targetColor.clone().multiplyScalar(0.35),
      emissiveIntensity: 1.5,
      roughness: 0.35,
      metalness: 0.2,
    })
  }

  setColor(color: string): void {
    const targetColor = new THREE.Color(color)
    this.material.color.copy(targetColor)
    this.material.emissive.copy(targetColor).multiplyScalar(0.35)
  }

  /** 开局从全部格子等概率抽取，不放回。 */
  spawnAll(): void {
    this.clearTargets()
    for (let i = 0; i < this.config.layout.slotCount; i++) this.freeSlots.push(i)
    for (let i = 0; i < this.config.targetCount; i++) {
      const mesh = new THREE.Mesh(this.geometry, this.material)
      mesh.castShadow = true
      mesh.scale.setScalar(this.config.target.radius)
      const index = Math.floor(this.rng() * this.freeSlots.length)
      const [slot] = this.freeSlots.splice(index, 1)
      this.place(mesh, slot)
      this.scene.add(mesh)
    }
  }

  /** 先抽新格，再把旧格换回空位池。当前这一枪不会原地重生，下一枪可以回到旧格。 */
  hit(mesh: THREE.Mesh): void {
    const oldSlot = this.targets.get(mesh)
    if (oldSlot === undefined) return
    const index = Math.floor(this.rng() * this.freeSlots.length)
    const slot = this.freeSlots[index]
    this.freeSlots[index] = oldSlot
    this.place(mesh, slot)
  }

  private place(mesh: THREE.Mesh, slot: number): void {
    this.config.layout.place(slot, mesh.position, this.rng)
    this.targets.set(mesh, slot)
  }

  /**
   * 所有靶球都是场景根节点下的等比例球体。按实际球面判定，
   * 不受三角面细分程度和上一帧网格矩阵影响，取最近的交点。
   */
  raycast({ ray, near, far }: THREE.Raycaster): THREE.Mesh | null {
    let closest: THREE.Mesh | null = null
    let closestSq = far * far
    for (const mesh of this.targets.keys()) {
      this.sphere.set(mesh.position, mesh.scale.x)
      if (!ray.intersectSphere(this.sphere, this.impact)) continue
      const distanceSq = this.impact.distanceToSquared(ray.origin)
      if (distanceSq < near * near || distanceSq > closestSq) continue
      closestSq = distanceSq
      closest = mesh
    }
    return closest
  }

  dispose(): void {
    this.clearTargets()
    this.geometry.dispose()
    this.material.dispose()
  }

  private clearTargets(): void {
    for (const mesh of this.targets.keys()) this.scene.remove(mesh)
    this.targets.clear()
    this.freeSlots.length = 0
  }
}
