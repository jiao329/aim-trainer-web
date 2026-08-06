<script setup lang="ts">
import type { HudState } from '../core/session'

defineProps<{ hud: HudState }>()
</script>

<template>
  <!-- 倒计时阶段：屏幕中央大数字 -->
  <div v-if="hud.phase === 'countdown'" class="countdown">
    {{ hud.countdown || 'GO' }}
  </div>

  <!-- 运行阶段：HUD 面板 -->
  <div v-else-if="hud.phase === 'running'" class="hud">
    <div class="top-right">
      <div class="stat score">
        <span class="label">SCORE</span>
        <span class="value">{{ hud.score.toLocaleString() }}</span>
      </div>
      <div class="stat time">
        <span class="label">TIME</span>
        <span class="value">{{ hud.timeLeft }}</span>
      </div>
    </div>
    <div class="bottom-left">
      <div class="stat">
        <span class="label">ACCURACY</span>
        <span class="value">{{ hud.accuracy.toFixed(1) }}%</span>
      </div>
      <div class="stat">
        <span class="label">SHOTS</span>
        <span class="value">{{ hud.shots }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.countdown {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 120px;
  font-weight: 800;
  color: var(--neon);
  text-shadow: 0 0 40px rgba(0, 212, 255, 0.6);
  pointer-events: none;
}

.hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
  font-family: 'Segoe UI', 'PingFang SC', sans-serif;
}

.top-right {
  position: absolute;
  top: 24px;
  right: 32px;
  display: flex;
  gap: 32px;
  align-items: flex-end;
}

.stat {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.label {
  font-size: 12px;
  letter-spacing: 0;
  color: var(--text-dim);
}

.value {
  font-size: 40px;
  font-weight: 800;
  line-height: 1;
  color: var(--text);
  text-shadow: 0 0 16px rgba(0, 212, 255, 0.35);
}

.stat.score .value {
  font-size: 64px;
  color: var(--neon);
}

.bottom-left {
  position: absolute;
  bottom: 24px;
  left: 32px;
  display: flex;
  gap: 40px;
}

.bottom-left .value {
  font-size: 24px;
}
</style>
