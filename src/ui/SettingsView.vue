<script setup lang="ts">
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import Crosshair from './Crosshair.vue'
import ControlSettings from './ControlSettings.vue'
import { SoundFX } from '../core/audio'
import { defaultDisplay, findProfile } from '../store/profiles'
import {
  DEFAULT_SETTINGS,
  settingsError,
  normalizeSettings,
  saveSettings,
  type SensitivitySettings,
} from '../store/settings'
import {
  CROSSHAIR_STYLES,
  DEFAULT_CROSSHAIR,
  PRESET_COLORS,
  loadCrosshair,
  saveCrosshair,
  type CrosshairSettings,
  type CrosshairStyle,
} from '../store/crosshair'
import {
  BACKGROUND_OPTIONS,
  DEFAULT_APPEARANCE,
  TARGET_COLORS,
  loadAppearance,
  saveAppearance,
  type AppearanceSettings,
} from '../store/appearance'
import {
  DEFAULT_SOUND,
  HIT_SOUNDS,
  MUSIC_TRACKS,
  loadSoundSettings,
  saveSoundSettings,
  type HitSoundId,
  type SoundSettings,
} from '../store/sound'

type SettingsTab = 'control' | 'crosshair' | 'scene' | 'sound'

const props = withDefaults(defineProps<{ initialTab?: SettingsTab; initialSensitivity: SensitivitySettings }>(), {
  initialTab: 'control',
})

const emit = defineEmits<{
  applySensitivity: [settings: SensitivitySettings]
  applyCrosshair: [settings: CrosshairSettings]
  applyAppearance: [settings: AppearanceSettings]
  applySound: [settings: SoundSettings]
  previewCrosshair: [settings: CrosshairSettings]
  previewSound: [settings: SoundSettings]
  close: []
}>()

const originalCrosshair = loadCrosshair()
const originalAppearance = loadAppearance()
const originalSound = loadSoundSettings()

const activeTab = ref<SettingsTab>(props.initialTab)
const sensitivity = ref<SensitivitySettings>({ ...props.initialSensitivity })
const controlRevision = ref(0)
const crosshair = reactive<CrosshairSettings>({ ...originalCrosshair })
const appearance = reactive<AppearanceSettings>({ ...originalAppearance })
const sound = reactive<SoundSettings>({ ...originalSound })
const soundPreview = new SoundFX()

onUnmounted(() => soundPreview.dispose())

const tabs: Array<{ id: SettingsTab; label: string; index: string }> = [
  { id: 'control', label: '操控', index: '01' },
  { id: 'crosshair', label: '准心', index: '02' },
  { id: 'scene', label: '场景', index: '03' },
  { id: 'sound', label: '声音', index: '04' },
]

const controlError = computed(() => settingsError(sensitivity.value))
const profile = computed(() => findProfile(sensitivity.value.profileId))
const fov = computed(() => profile.value.fov)
const activeTitle = computed(() => tabs.find((tab) => tab.id === activeTab.value)?.label ?? '')

watch(
  crosshair,
  () => emit('previewCrosshair', { ...crosshair }),
  { deep: true },
)

watch(
  sound,
  () => emit('previewSound', { ...sound }),
  { deep: true },
)

function previewSettings(style: CrosshairStyle): CrosshairSettings {
  return { ...crosshair, style, size: 24, thickness: 2, gap: 7 }
}

function selectHitSound(id: HitSoundId): void {
  sound.hitSoundId = id
  if (!sound.muted && sound.effectsVolume > 0) {
    soundPreview.previewHit(id, sound.effectsVolume / 100)
  }
}

function apply(): void {
  if (controlError.value) return
  const normalizedSensitivity = normalizeSettings(sensitivity.value)
  saveSettings(normalizedSensitivity)
  saveCrosshair({ ...crosshair })
  saveAppearance({ ...appearance })
  saveSoundSettings({ ...sound })
  emit('applySensitivity', normalizedSensitivity)
  emit('applyCrosshair', { ...crosshair })
  emit('applyAppearance', { ...appearance })
  emit('applySound', { ...sound })
  emit('close')
}

function cancel(): void {
  emit('previewCrosshair', { ...originalCrosshair })
  emit('previewSound', { ...originalSound })
  emit('close')
}

function resetActive(): void {
  if (activeTab.value === 'control') {
    sensitivity.value = { ...DEFAULT_SETTINGS }
    controlRevision.value++
  }
  if (activeTab.value === 'crosshair') Object.assign(crosshair, DEFAULT_CROSSHAIR)
  if (activeTab.value === 'scene') {
    Object.assign(appearance, DEFAULT_APPEARANCE)
    sensitivity.value.fov = fov.value.initial
    sensitivity.value.display = defaultDisplay(profile.value)
  }
  if (activeTab.value === 'sound') Object.assign(sound, DEFAULT_SOUND)
}
</script>

<template>
  <div class="settings" @click.self="cancel">
    <section class="settings-shell" aria-label="游戏设置">
      <aside class="settings-nav">
        <header class="settings-brand">
          <span class="eyebrow">AIM TRAINER</span>
          <h2>设置中心</h2>
        </header>
        <nav aria-label="设置分类">
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            class="tab-btn"
            :class="{ active: activeTab === tab.id }"
            @click="activeTab = tab.id"
          >
            <span class="tab-index">{{ tab.index }}</span>
            <span>{{ tab.label }}</span>
          </button>
        </nav>
        <p class="nav-note">所有设置保存在当前浏览器</p>
      </aside>

      <div class="settings-main">
        <header class="content-header">
          <div>
            <span class="eyebrow">{{ activeTitle }} SETTINGS</span>
            <h3>{{ activeTitle }}设置</h3>
          </div>
          <button type="button" class="icon-close" title="关闭设置" @click="cancel">×</button>
        </header>

        <div class="settings-content">
          <ControlSettings v-show="activeTab === 'control'" :key="controlRevision" v-model="sensitivity" />

          <div v-if="activeTab === 'crosshair'" class="crosshair-layout">
            <div class="preview-stage">
              <span class="preview-label">LIVE PREVIEW</span>
              <Crosshair :settings="crosshair" />
            </div>

            <div class="section-stack crosshair-controls">
              <div class="field-block">
                <label>准心样式</label>
                <div class="style-options">
                  <button
                    v-for="style in CROSSHAIR_STYLES"
                    :key="style.id"
                    type="button"
                    class="style-option"
                    :class="{ active: crosshair.style === style.id }"
                    @click="crosshair.style = style.id"
                  >
                    <span class="mini-preview">
                      <Crosshair :settings="previewSettings(style.id)" />
                    </span>
                    <span>{{ style.name }}</span>
                  </button>
                </div>
              </div>

              <div class="field-block">
                <label>准心颜色</label>
                <div class="color-row">
                  <button
                    v-for="preset in PRESET_COLORS"
                    :key="preset.color"
                    type="button"
                    class="swatch"
                    :class="{ active: crosshair.color.toLowerCase() === preset.color }"
                    :style="{ background: preset.color }"
                    :title="preset.name"
                    @click="crosshair.color = preset.color"
                  />
                  <label class="color-picker">
                    <input v-model="crosshair.color" type="color" />
                    <span>{{ crosshair.color.toUpperCase() }}</span>
                  </label>
                </div>
              </div>

              <div class="slider-grid">
                <label class="slider-field">
                  <span>整体大小 <output>{{ crosshair.size }} px</output></span>
                  <input v-model.number="crosshair.size" type="range" min="8" max="48" step="1" />
                </label>
                <label class="slider-field">
                  <span>线条粗细 <output>{{ crosshair.thickness }} px</output></span>
                  <input v-model.number="crosshair.thickness" type="range" min="1" max="6" step="1" />
                </label>
                <label class="slider-field">
                  <span>中心间距 <output>{{ crosshair.gap }} px</output></span>
                  <input v-model.number="crosshair.gap" type="range" min="2" max="16" step="1" />
                </label>
                <label class="toggle-row">
                  <span>深色描边</span>
                  <input v-model="crosshair.outline" type="checkbox" />
                </label>
              </div>
            </div>
          </div>

          <div v-else-if="activeTab === 'scene'" class="section-stack">
            <div class="projection">
              <label class="field-block">
                画面比例
                <select id="display" v-model="sensitivity.display">
                  <option value="native">适应窗口</option>
                  <option value="fit16">16:9 等比</option>
                  <option value="stretch16">16:9 拉伸</option>
                  <option value="stretch43">4:3 拉伸</option>
                </select>
              </label>
              <label v-if="fov.min !== fov.max" class="field-block">
                {{ profile.shortName }} 游戏内视野（{{ fov.min }} – {{ fov.max }}）
                <input id="fov" v-model.number="sensitivity.fov" type="number"
                  :min="fov.min" :max="fov.max" step="any" />
              </label>
            </div>
            <div class="field-block">
              <label>训练背景</label>
              <div class="background-grid">
                <button
                  v-for="background in BACKGROUND_OPTIONS"
                  :key="background.id"
                  type="button"
                  class="background-option"
                  :class="{ active: appearance.backgroundId === background.id }"
                  @click="appearance.backgroundId = background.id"
                >
                  <span class="background-preview" :style="{ background: background.preview }" />
                  <span class="background-copy">
                    <b>{{ background.name }}</b>
                    <small>{{ background.description }}</small>
                  </span>
                </button>
              </div>
            </div>

            <div class="field-block target-color-block">
              <div>
                <label>目标颜色</label>
                <p>所有训练模式会统一使用该颜色。</p>
              </div>
              <div class="color-row">
                <button
                  v-for="preset in TARGET_COLORS"
                  :key="preset.color"
                  type="button"
                  class="swatch target-swatch"
                  :class="{ active: appearance.targetColor.toLowerCase() === preset.color }"
                  :style="{ background: preset.color }"
                  :title="preset.name"
                  @click="appearance.targetColor = preset.color"
                />
                <label class="color-picker">
                  <input v-model="appearance.targetColor" type="color" />
                  <span>{{ appearance.targetColor.toUpperCase() }}</span>
                </label>
              </div>
            </div>
          </div>

          <div v-else-if="activeTab === 'sound'" class="sound-layout">
            <div class="section-stack">
              <label class="master-toggle">
                <span>
                  <b>全部声音</b>
                  <small>一键静音音乐和反馈音效</small>
                </span>
                <input v-model="sound.muted" type="checkbox" />
              </label>

              <div class="volume-list" :class="{ disabled: sound.muted }">
                <label class="slider-field">
                  <span>背景音乐 <output>{{ sound.musicVolume }}%</output></span>
                  <input v-model.number="sound.musicVolume" type="range" min="0" max="100" />
                </label>
                <label class="slider-field">
                  <span>命中音效 <output>{{ sound.effectsVolume }}%</output></span>
                  <input v-model.number="sound.effectsVolume" type="range" min="0" max="100" />
                </label>
                <label class="slider-field">
                  <span>界面反馈 <output>{{ sound.uiVolume }}%</output></span>
                  <input v-model.number="sound.uiVolume" type="range" min="0" max="100" />
                </label>
              </div>

              <div class="field-block hit-sound-picker" :class="{ disabled: sound.muted }">
                <label>命中音效</label>
                <div class="hit-sound-grid">
                  <button
                    v-for="hitSound in HIT_SOUNDS"
                    :key="hitSound.id"
                    type="button"
                    class="hit-sound-option"
                    :class="{ active: sound.hitSoundId === hitSound.id }"
                    :disabled="sound.muted"
                    @click="selectHitSound(hitSound.id)"
                  >
                    <span class="hit-sound-icon" aria-hidden="true"><i /><i /><i /></span>
                    <span>
                      <b>{{ hitSound.name }}</b>
                      <small>{{ hitSound.description }}</small>
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <div class="field-block music-picker">
              <label>背景音乐</label>
              <div class="track-list">
                <button
                  v-for="track in MUSIC_TRACKS"
                  :key="track.id"
                  type="button"
                  class="track-option"
                  :class="{ active: sound.trackId === track.id }"
                  @click="sound.trackId = track.id"
                >
                  <span class="track-eq"><i /><i /><i /><i /></span>
                  <span class="track-copy">
                    <b>{{ track.name }}</b>
                    <small>{{ track.description }}</small>
                  </span>
                  <span class="track-bpm">{{ track.bpm }} BPM</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        <footer class="settings-footer">
          <button type="button" class="text-btn" @click="resetActive">恢复本页默认值</button>
          <div class="footer-actions">
            <button type="button" class="btn" @click="cancel">取消</button>
            <button type="button" class="btn primary" :disabled="!!controlError" @click="apply">
              {{ controlError || '保存并应用' }}
            </button>
          </div>
        </footer>
      </div>
    </section>
  </div>
</template>

<style scoped>
.settings {
  position: absolute;
  inset: 0;
  z-index: 20;
  display: grid;
  place-items: center;
  padding: 24px;
  background: rgba(5, 9, 13, 0.78);
  backdrop-filter: blur(8px);
}

.settings-shell {
  width: min(1040px, 100%);
  height: min(720px, calc(100vh - 48px));
  display: grid;
  grid-template-columns: 190px minmax(0, 1fr);
  overflow: hidden;
  color: #edf3f5;
  background: #141a1e;
  border: 1px solid #34434b;
  border-radius: 6px;
  box-shadow: 0 24px 70px rgba(0, 0, 0, 0.48);
}

.settings-nav {
  display: flex;
  flex-direction: column;
  padding: 28px 16px 20px;
  background: #0e1418;
  border-right: 1px solid #2b373d;
}

.settings-brand {
  padding: 0 10px 28px;
}

.eyebrow {
  color: #78a5b5;
  font-family: 'Cascadia Mono', 'SFMono-Regular', monospace;
  font-size: 10px;
  letter-spacing: 0;
}

.settings-brand h2,
.content-header h3 {
  margin-top: 6px;
  letter-spacing: 0;
}

.settings-brand h2 {
  font-size: 22px;
}

.settings-nav nav {
  display: grid;
  gap: 4px;
}

.tab-btn {
  height: 48px;
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 0 12px;
  color: #9eacb2;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  cursor: pointer;
  font-size: 14px;
  text-align: left;
}

.tab-btn:hover {
  color: #e8f2f5;
  background: #172126;
}

.tab-btn.active {
  color: #f3fbfd;
  background: #17262c;
  border-color: #29515d;
}

.tab-index {
  color: #4fc8dd;
  font-family: 'Cascadia Mono', monospace;
  font-size: 10px;
}

.nav-note {
  margin-top: auto;
  padding: 0 10px;
  color: #607179;
  font-size: 10px;
  line-height: 1.6;
}

.settings-main {
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
}

.content-header,
.settings-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 22px 28px;
  border-bottom: 1px solid #2b373d;
}

.content-header h3 {
  font-size: 24px;
}

.icon-close {
  width: 40px;
  height: 40px;
  color: #9eacb2;
  background: transparent;
  border: 1px solid #34434b;
  border-radius: 4px;
  cursor: pointer;
  font-size: 25px;
  line-height: 1;
}

.icon-close:hover {
  color: #ffffff;
  border-color: #5a737e;
}

.settings-content {
  min-height: 0;
  min-width: 0;
  padding: 26px 28px;
  overflow: auto;
}

.section-stack {
  display: grid;
  align-content: start;
  gap: 26px;
}

.field-block {
  display: grid;
  gap: 10px;
}

.field-block > label,
.target-color-block label {
  color: #c4d0d4;
  font-size: 13px;
  font-weight: 700;
}

.field-block p,
.master-toggle small,
.hit-sound-option small,
.track-copy small,
.background-copy small {
  color: #71838b;
  font-size: 11px;
  line-height: 1.5;
}

.slider-field > span {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

output {
  color: #55d2e7;
  font-family: 'Cascadia Mono', monospace;
  font-size: 12px;
}

input[type='range'] {
  width: 100%;
  accent-color: #40c7dc;
}

.crosshair-layout {
  display: grid;
  grid-template-columns: minmax(240px, 0.72fr) minmax(360px, 1.28fr);
  gap: 28px;
}

.preview-stage {
  position: relative;
  min-height: 360px;
  overflow: hidden;
  background-color: #20282d;
  background-image:
    linear-gradient(rgba(88, 112, 122, 0.3) 1px, transparent 1px),
    linear-gradient(90deg, rgba(88, 112, 122, 0.3) 1px, transparent 1px);
  background-size: 36px 36px;
  border: 1px solid #34434b;
  border-radius: 4px;
}

.preview-stage::after {
  content: '';
  position: absolute;
  inset: 0 50% 0 0;
  background: rgba(235, 239, 239, 0.74);
}

.preview-label {
  position: absolute;
  top: 14px;
  left: 14px;
  z-index: 6;
  color: #0e181d;
  font-family: 'Cascadia Mono', monospace;
  font-size: 9px;
  letter-spacing: 0;
}

.crosshair-controls {
  gap: 20px;
}

.style-options {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 7px;
}

.style-option {
  min-width: 0;
  height: 78px;
  display: grid;
  grid-template-rows: 42px auto;
  place-items: center;
  padding: 6px;
  color: #86969d;
  background: #0f1518;
  border: 1px solid #2f3c42;
  border-radius: 4px;
  cursor: pointer;
  font-size: 10px;
}

.style-option:hover,
.style-option.active {
  color: #eef7f9;
  border-color: #42bfd5;
}

.mini-preview {
  position: relative;
  width: 42px;
  height: 42px;
}

.color-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.swatch {
  width: 30px;
  height: 30px;
  border: 2px solid #1a2327;
  border-radius: 50%;
  cursor: pointer;
  box-shadow: 0 0 0 1px #3a494f;
}

.swatch.active {
  box-shadow: 0 0 0 2px #48c9df;
}

.color-picker {
  height: 34px;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 9px;
  color: #a8b6bb;
  background: #0e1417;
  border: 1px solid #34434b;
  border-radius: 4px;
  font-family: 'Cascadia Mono', monospace;
  font-size: 10px;
}

.color-picker input {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  background: transparent;
}

.slider-grid,
.volume-list {
  display: grid;
  gap: 16px;
}

.slider-grid {
  grid-template-columns: 1fr 1fr;
}

.slider-field {
  display: grid;
  gap: 9px;
  color: #aebcc1;
  font-size: 12px;
}

.toggle-row,
.master-toggle {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}

.toggle-row {
  min-height: 44px;
  color: #aebcc1;
  font-size: 12px;
}

input[type='checkbox'] {
  width: 40px;
  height: 22px;
  accent-color: #42bfd5;
}

.projection {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  font-size: 13px;
}

.projection label { flex: 1 1 200px; }
.projection select, .projection input {
  height: 38px;
  padding: 0 10px;
  color: #edf5f7;
  background: #0d1316;
  border: 1px solid #34434b;
  border-radius: 4px;
}

.background-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
}

.background-option {
  min-width: 0;
  display: grid;
  grid-template-rows: 94px auto;
  overflow: hidden;
  color: #e9f0f2;
  background: #0f1518;
  border: 1px solid #2e3b41;
  border-radius: 4px;
  cursor: pointer;
  text-align: left;
}

.background-option:hover,
.background-option.active {
  border-color: #43c5da;
}

.background-option.active {
  box-shadow: inset 0 -2px #43c5da;
}

.background-preview {
  display: block;
  border-bottom: 1px solid #2e3b41;
}

.background-copy {
  display: grid;
  gap: 3px;
  padding: 10px 11px;
}

.background-copy b,
.track-copy b {
  font-size: 12px;
}

.target-color-block {
  grid-template-columns: 1fr auto;
  align-items: center;
  padding-top: 22px;
  border-top: 1px solid #2b373d;
}

.target-swatch {
  width: 34px;
  height: 34px;
}

.sound-layout {
  display: grid;
  grid-template-columns: minmax(260px, 0.8fr) minmax(360px, 1.2fr);
  gap: 34px;
}

.master-toggle {
  padding-bottom: 18px;
  border-bottom: 1px solid #2b373d;
}

.master-toggle > span {
  display: grid;
  gap: 3px;
}

.master-toggle b {
  font-size: 13px;
}

.volume-list.disabled {
  opacity: 0.4;
}

.hit-sound-picker {
  gap: 10px;
}

.hit-sound-picker.disabled {
  opacity: 0.4;
}

.hit-sound-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 7px;
}

.hit-sound-option {
  min-width: 0;
  min-height: 62px;
  display: grid;
  grid-template-columns: 28px minmax(0, 1fr);
  align-items: center;
  gap: 9px;
  padding: 8px 9px;
  color: #e8f0f2;
  background: #0f1518;
  border: 1px solid #2e3b41;
  border-radius: 4px;
  cursor: pointer;
  text-align: left;
}

.hit-sound-option:hover,
.hit-sound-option.active {
  border-color: #43c5da;
}

.hit-sound-option:disabled {
  cursor: default;
}

.hit-sound-option > span:last-child {
  min-width: 0;
  display: grid;
  gap: 3px;
}

.hit-sound-option b {
  font-size: 11px;
}

.hit-sound-icon {
  height: 28px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 2px;
}

.hit-sound-icon i {
  width: 3px;
  height: 34%;
  background: #3f7884;
}

.hit-sound-icon i:nth-child(2) { height: 82%; }
.hit-sound-icon i:nth-child(3) { height: 52%; }
.hit-sound-option.active .hit-sound-icon i { background: #4fd2e8; }

.music-picker {
  align-content: start;
}

.track-list {
  display: grid;
  gap: 7px;
}

.track-option {
  min-width: 0;
  min-height: 66px;
  display: grid;
  grid-template-columns: 38px minmax(0, 1fr) auto;
  align-items: center;
  gap: 12px;
  padding: 9px 12px;
  color: #e8f0f2;
  background: #0f1518;
  border: 1px solid #2e3b41;
  border-radius: 4px;
  cursor: pointer;
  text-align: left;
}

.track-option:hover,
.track-option.active {
  border-color: #43c5da;
}

.track-copy {
  min-width: 0;
  display: grid;
  gap: 3px;
}

.track-bpm {
  color: #6f858e;
  font-family: 'Cascadia Mono', monospace;
  font-size: 9px;
}

.track-eq {
  height: 28px;
  display: flex;
  align-items: end;
  justify-content: center;
  gap: 3px;
}

.track-eq i {
  width: 3px;
  height: 45%;
  background: #3f7884;
}

.track-eq i:nth-child(2) { height: 85%; }
.track-eq i:nth-child(3) { height: 62%; }
.track-eq i:nth-child(4) { height: 100%; }
.track-option.active .track-eq i { background: #4fd2e8; }

.settings-footer {
  border-top: 1px solid #2b373d;
  border-bottom: 0;
}

.footer-actions {
  display: flex;
  gap: 10px;
}

.btn,
.text-btn {
  height: 40px;
  padding: 0 18px;
  color: #b9c5c9;
  background: transparent;
  border: 1px solid #3a4a51;
  border-radius: 4px;
  cursor: pointer;
}

.btn:hover,
.text-btn:hover {
  color: #ffffff;
  border-color: #607780;
}

.btn.primary:disabled { opacity: .55; cursor: default; }

.btn.primary {
  color: #041317;
  background: #4ccce2;
  border-color: #4ccce2;
  font-weight: 700;
}

.text-btn {
  padding: 0;
  border-color: transparent;
  color: #72858d;
  font-size: 11px;
}

@media (max-width: 820px) {
  .settings {
    padding: 0;
  }

  .settings-shell {
    width: 100%;
    height: 100%;
    grid-template-columns: 1fr;
    grid-template-rows: auto minmax(0, 1fr);
    border: 0;
    border-radius: 0;
  }

  .settings-nav {
    padding: 14px 16px 0;
    border-right: 0;
    border-bottom: 1px solid #2b373d;
  }

  .settings-brand,
  .nav-note {
    display: none;
  }

  .settings-nav nav {
    grid-template-columns: repeat(4, 1fr);
  }

  .tab-btn {
    justify-content: center;
  }

  .tab-index {
    display: none;
  }

  .content-header,
  .settings-content,
  .settings-footer {
    padding-left: 18px;
    padding-right: 18px;
  }

  .crosshair-layout,
  .sound-layout {
    grid-template-columns: 1fr;
  }

  .preview-stage {
    min-height: 190px;
  }

  .background-grid {
    grid-template-columns: 1fr 1fr;
  }

  .target-color-block {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 520px) {
  .content-header {
    padding-top: 14px;
    padding-bottom: 14px;
  }

  .settings-content {
    padding-top: 18px;
    padding-bottom: 18px;
  }

  .style-options {
    grid-template-columns: repeat(3, 1fr);
  }

  .slider-grid,
  .background-grid,
  .hit-sound-grid {
    grid-template-columns: 1fr;
  }

  .settings-footer {
    gap: 12px;
  }

  .text-btn {
    display: none;
  }

  .footer-actions {
    width: 100%;
  }

  .footer-actions .btn {
    flex: 1;
  }
}
</style>
