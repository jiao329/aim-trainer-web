<script setup lang="ts">
import { computed } from 'vue'
import type { CrosshairSettings } from '../store/crosshair'

const props = defineProps<{ settings: CrosshairSettings }>()

const cssVars = computed(() => ({
  '--ch': props.settings.color,
  '--ch-size': `${props.settings.size}px`,
  '--ch-thickness': `${props.settings.thickness}px`,
  '--ch-gap': `${props.settings.gap}px`,
  '--ch-dot': `${Math.max(2, Math.round(props.settings.size * 0.22))}px`,
  '--ch-outline': props.settings.outline ? 'rgba(0, 0, 0, 0.72)' : 'transparent',
}))
</script>

<template>
  <div class="crosshair" :style="cssVars">
    <!-- 点准心 -->
    <span v-if="settings.style === 'dot'" class="ch dot" />

    <!-- 十字准心（实心，两线中心相交） -->
    <template v-else-if="settings.style === 'cross'">
      <span class="ch bar h" />
      <span class="ch bar v" />
    </template>

    <!-- 空心十字准心（四段线段，中心留空隙） -->
    <template v-else-if="settings.style === 'hollow-cross'">
      <span class="ch line up" />
      <span class="ch line down" />
      <span class="ch line left" />
      <span class="ch line right" />
    </template>

    <!-- 空心圆环准心 -->
    <span v-else-if="settings.style === 'ring'" class="ch ring" />

    <!-- 圆环 + 中心点 -->
    <template v-else>
      <span class="ch ring" />
      <span class="ch dot small" />
    </template>
  </div>
</template>

<style scoped>
.crosshair {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 5;
}

.ch {
  position: absolute;
  left: 50%;
  top: 50%;
  background: var(--ch);
}

/* 点 */
.ch.dot {
  width: var(--ch-dot);
  height: var(--ch-dot);
  border-radius: 50%;
  transform: translate(-50%, -50%);
  box-shadow:
    0 0 0 1px var(--ch-outline),
    0 0 4px var(--ch);
}

.ch.dot.small {
  width: max(2px, calc(var(--ch-dot) * 0.72));
  height: max(2px, calc(var(--ch-dot) * 0.72));
}

/* 空心圆环 */
.ch.ring {
  width: var(--ch-size);
  height: var(--ch-size);
  border-radius: 50%;
  background: transparent;
  border: var(--ch-thickness) solid var(--ch);
  transform: translate(-50%, -50%);
  box-shadow:
    0 0 0 1px var(--ch-outline),
    0 0 5px var(--ch);
}

/* 实心十字：横竖两线贯穿相交 */
.ch.bar {
  background: var(--ch);
  box-shadow:
    0 0 0 1px var(--ch-outline),
    0 0 3px var(--ch);
}

.ch.bar.h {
  width: var(--ch-size);
  height: var(--ch-thickness);
  transform: translate(-50%, -50%);
}

.ch.bar.v {
  width: var(--ch-thickness);
  height: var(--ch-size);
  transform: translate(-50%, -50%);
}

/* 四段独立线条，段尾停在中心留白之外，绝不绘制中心像素。 */
.ch.line {
  width: var(--ch-thickness);
  height: calc((var(--ch-size) - var(--ch-gap)) / 2);
  box-shadow:
    0 0 0 1px var(--ch-outline),
    0 0 3px var(--ch);
}

.ch.line.up {
  top: calc(50% - var(--ch-gap) / 2);
  transform: translate(-50%, -100%);
}

.ch.line.down {
  top: calc(50% + var(--ch-gap) / 2);
  transform: translateX(-50%);
}

.ch.line.left {
  left: calc(50% - var(--ch-gap) / 2);
  width: calc((var(--ch-size) - var(--ch-gap)) / 2);
  height: var(--ch-thickness);
  transform: translate(-100%, -50%);
}

.ch.line.right {
  left: calc(50% + var(--ch-gap) / 2);
  width: calc((var(--ch-size) - var(--ch-gap)) / 2);
  height: var(--ch-thickness);
  transform: translateY(-50%);
}
</style>
