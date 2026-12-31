<script setup lang="ts">
import { computed, ref } from 'vue'
import { cmPer360, convertSensitivity, degreesPerCount } from '../core/sensitivity'
import { GAME_PROFILES, clampSensitivity, defaultDisplay, findProfile } from '../store/profiles'
import { normalizeSettings, settingsError, type SensitivitySettings } from '../store/settings'

const settings = defineModel<SensitivitySettings>({ required: true })
const range = computed(() => findProfile(settings.value.profileId).sensitivityRange)
const error = computed(() => settingsError(settings.value))

// 连续切换时使用最后手填的值，防止整数档位或量程限制导致往返换算漂移。
const source = ref<SensitivitySettings | null>(null)
const views = new Map<string, Pick<SensitivitySettings, 'fov' | 'display'>>()
const sensitivityField = computed({
  get: () => {
    const value = settings.value.sensitivity
    return Number.isFinite(value) ? Number(value.toPrecision(10)) : value
  },
  set: (value: number) => {
    source.value = null
    settings.value.sensitivity = value
  },
})

function switchProfile(event: Event) {
  const current = normalizeSettings(settings.value)
  const target = findProfile((event.target as HTMLSelectElement).value)
  source.value ??= current
  const exact = target.id === source.value.profileId ? source.value.sensitivity
    : convertSensitivity(source.value, target)
  views.set(current.profileId, { fov: current.fov, display: current.display })
  settings.value = {
    ...settings.value,
    profileId: target.id,
    sensitivity: clampSensitivity(target, exact),
    ...(views.get(target.id) ?? { fov: target.fov.initial, display: defaultDisplay(target) }),
  }
}

const approximate = computed(() => source.value &&
  Math.abs(degreesPerCount(source.value) - degreesPerCount(settings.value)) > 1e-12)
</script>

<template>
  <div class="controls">
    <label>
      游戏
      <select id="profile" :value="settings.profileId" @change="switchProfile">
        <option v-for="p in GAME_PROFILES" :key="p.id" :value="p.id">{{ p.name }}</option>
      </select>
    </label>
    <div class="pair">
      <label>
        鼠标 DPI
        <input id="dpi" v-model.number="settings.dpi" type="number" min="1" max="100000" />
      </label>
      <label>
        游戏内灵敏度
        <input id="sensitivity" v-model.number="sensitivityField" type="number"
          :min="range.min" :max="range.max" step="any" />
      </label>
    </div>

    <div class="distance" aria-live="polite">
      <span v-if="error" role="alert">{{ error }}</span>
      <template v-else>
        <span>转一圈需要移动鼠标</span>
        <strong>{{ cmPer360(settings).toFixed(2) }} <small>厘米</small></strong>
      </template>
    </div>
    <p v-if="!error && approximate">该游戏无法精确匹配，已选用最接近的灵敏度。</p>
    <p v-else>保持鼠标 DPI 与游戏中一致。切换游戏时会自动换算灵敏度。</p>
  </div>
</template>

<style scoped>
.controls {
  max-width: 590px;
  margin: 12px auto;
  display: grid;
  gap: 24px;
  color: #d3dee2;
  font-size: 14px;
}
label {
  display: grid;
  gap: 10px;
  min-width: 0;
  font-weight: 600;
}
select, input {
  min-width: 0;
  width: 100%;
  height: 48px;
  padding: 0 14px;
  color: #edf5f7;
  font: inherit;
  font-size: 16px;
  font-weight: 400;
  background: #0d1316;
  border: 1px solid #34434b;
  border-radius: 4px;
}
input:focus, select:focus { outline: 1px solid #4ccce2; }
.pair {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
}
.distance {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  min-height: 84px;
  padding: 16px 20px;
  background: #14292f;
  border: 1px solid #2b515b;
  border-radius: 5px;
}
strong {
  color: #69dfed;
  font-size: 32px;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}
small { font-size: 14px; }
[role='alert'] { color: #ffcc80; }
p { margin-top: -10px; font-size: 13px; color: #9cb0ba; line-height: 1.6; }
@media (max-width: 520px) {
  .controls { margin-top: 0; gap: 18px; }
  .pair { grid-template-columns: 1fr; gap: 18px; }
  .distance { padding: 12px; }
  strong { font-size: 24px; }
}
</style>
