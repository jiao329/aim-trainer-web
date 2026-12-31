<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { Engine } from './core/engine'
import type { InputMode } from './core/input'
import { MusicPlayer } from './core/music'
import { playUiClick } from './core/uiSound'
import type { GameSession, HudState } from './core/session'
import type { ModeConfig } from './modes/types'
import { gridshotConfig } from './modes/gridshot'
import { gridshot3x3Config } from './modes/gridshot3x3'
import { sixshotConfig } from './modes/sixshot'
import { sixshotBeginnerConfig } from './modes/sixshotBeginner'
import { loadSettings, type SensitivitySettings } from './store/settings'
import { findProfile } from './store/profiles'
import { LocalScoreStorage } from './store/scoreStorage'
import HudView from './ui/HudView.vue'
import SettingsView from './ui/SettingsView.vue'
import Crosshair from './ui/Crosshair.vue'
import { loadCrosshair, type CrosshairSettings } from './store/crosshair'
import {
  loadAppearance,
  type AppearanceSettings,
} from './store/appearance'
import {
  loadSoundSettings,
  saveSoundSettings,
  previewSoundSettings,
  type SoundSettings,
} from './store/sound'

const modes: ModeConfig[] = [
  gridshotConfig,
  gridshot3x3Config,
  sixshotBeginnerConfig,
  sixshotConfig,
]

const container = ref<HTMLDivElement | null>(null)
const screen = ref<'menu' | 'game'>('menu')
const selectedMode = ref<ModeConfig | null>(null)
const hud = ref<HudState | null>(null)
const paused = ref(false)
const result = ref<HudState | null>(null)
const resultBest = ref<number | null>(null)
const resultIsNew = ref(false)
const settingsOpen = ref(false)
const settingsTab = ref<'control' | 'crosshair' | 'scene' | 'sound'>('control')
const crosshair = ref<CrosshairSettings>(loadCrosshair())
const appearance = ref<AppearanceSettings>(loadAppearance())
const sound = ref<SoundSettings>(loadSoundSettings())
const sensitivity = ref(loadSettings())
const inputMode = ref<InputMode>('unlocked')
const inputStatus = computed(() => {
  if (inputMode.value === 'unlocked') return '等待锁定鼠标…'
  if (inputMode.value === 'adjusted') return '浏览器使用了兼容模式，系统鼠标加速可能影响手感'
  if (inputMode.value === 'unknown') return '浏览器未确认原始输入，转身距离可能有偏差'
  return ''
})
const isFullscreen = ref(false)
const fullscreenHint = ref('')
const lockHint = ref('')

let engine: Engine | null = null
let session: GameSession | null = null
let music: MusicPlayer | null = null
/** 首次用户交互时恢复被浏览器挂起的背景音乐（一次性） */
let startMusicOnGesture: (() => void) | null = null
const scoreStore = new LocalScoreStorage()

onMounted(() => {
  if (!container.value) return
  engine = new Engine(
    container.value,
    appearance.value.backgroundId,
    appearance.value.targetColor,
  )
  music = new MusicPlayer(sound.value)
  // 用户的第一次交互（任意点击/按键）时启动播放。
  startMusicOnGesture = () => {
    music?.start()
    if (startMusicOnGesture) {
      document.removeEventListener('pointerdown', startMusicOnGesture)
      document.removeEventListener('keydown', startMusicOnGesture)
      startMusicOnGesture = null
    }
  }
  document.addEventListener('pointerdown', startMusicOnGesture)
  document.addEventListener('keydown', startMusicOnGesture)
  engine.setSensitivity(sensitivity.value)
  engine.onInputModeChange = (mode) => { inputMode.value = mode }
  document.addEventListener('fullscreenchange', onFullscreenChange)
  document.addEventListener('visibilitychange', onVisibilityChange)
  // 全局按钮点击音效（事件委托，所有 <button> 自动生效）
  document.addEventListener('click', onDocClick)
  engine.onLockChange = (locked) => {
    if (!locked && screen.value === 'game' && !result.value) {
      paused.value = true
      engine?.detach() // 暂停：停止 session 计时推进
    } else if (locked) {
      lockHint.value = ''
    }
  }
  engine.onLockFail = () => {
    // 浏览器 Pointer Lock 冷却期内请求会被拒绝：回到暂停态，
    // 避免“画面在游戏但鼠标失灵”的失控状态
    if (screen.value === 'game' && !result.value) {
      paused.value = true
      engine?.detach()
      lockHint.value = '鼠标锁定失败，请稍候片刻再点击继续'
    }
  }
})

onUnmounted(() => {
  if (startMusicOnGesture) {
    document.removeEventListener('pointerdown', startMusicOnGesture)
    document.removeEventListener('keydown', startMusicOnGesture)
    startMusicOnGesture = null
  }
  disposeSession()
  engine?.dispose()
  engine = null
  music?.dispose()
  music = null
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('fullscreenchange', onFullscreenChange)
  document.removeEventListener('visibilitychange', onVisibilityChange)
})

function onVisibilityChange(): void {
  if (document.hidden && engine?.locked) document.exitPointerLock()
}

function onFullscreenChange(): void {
  isFullscreen.value = !!document.fullscreenElement
}

async function toggleFullscreen(): Promise<void> {
  fullscreenHint.value = ''
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    fullscreenHint.value = '浏览器未允许全屏，可尝试按 F11'
  }
}

function startGame(mode: ModeConfig): void {
  if (!engine) return
  disposeSession()
  // 首次点击手势内启动背景音乐（满足浏览器自动播放策略）
  music?.start()
  lockHint.value = ''
  selectedMode.value = mode
  screen.value = 'game'
  paused.value = false
  result.value = null
  resultBest.value = null
  resultIsNew.value = false
  hud.value = null

  session = engine.createSession(mode)
  session.onHud = (s) => {
    hud.value = s
  }
  session.onEnd = (s) => {
    const mode = selectedMode.value
    if (mode) {
      const prev = scoreStore.getBest(mode.id)
      const isNew = scoreStore.saveBest(mode.id, s.score)
      resultBest.value = isNew ? s.score : (prev ?? s.score)
      // 首个纪录不显示 NEW RECORD（无旧纪录可刷新）
      resultIsNew.value = prev !== null && isNew
    }
    result.value = s
    engine?.detach()
    if (engine?.locked) document.exitPointerLock()
  }
  session.start()
  engine.requestLock()
}

function resume(): void {
  lockHint.value = ''
  paused.value = false
  if (session) engine?.attach(session)
  engine?.requestLock()
}

function restart(): void {
  if (selectedMode.value) startGame(selectedMode.value)
}

function backToMenu(): void {
  disposeSession()
  screen.value = 'menu'
  paused.value = false
  result.value = null
  resultBest.value = null
  resultIsNew.value = false
  settingsOpen.value = false
  hud.value = null
  selectedMode.value = null
}

function disposeSession(): void {
  session?.dispose()
  session = null
  engine?.detach()
}

function openSettings(tab: 'control' | 'crosshair' | 'scene' | 'sound' = 'control'): void {
  settingsTab.value = tab
  settingsOpen.value = true
}

function toggleMute(): void {
  const next = { ...sound.value, muted: !sound.value.muted }
  sound.value = next
  saveSoundSettings(next)
  music?.applySettings(next)
}

function applyCrosshair(s: CrosshairSettings): void {
  crosshair.value = s
}

function applyAppearance(s: AppearanceSettings): void {
  appearance.value = s
  engine?.setBackground(s.backgroundId)
  engine?.setTargetColor(s.targetColor)
}

function applySound(s: SoundSettings): void {
  sound.value = s
  music?.applySettings(s)
}

function previewSound(s: SoundSettings): void {
  sound.value = s
  // 同步 store 运行时值，命中/UI 音效立即使用新音量（无需等保存）
  previewSoundSettings(s)
  music?.applySettings(s)
  music?.start()
}

function applySettings(s: SensitivitySettings): void {
  sensitivity.value = s
  engine?.setSensitivity(s)
}

/** 全局按钮点击音效：仅响应 <button> 元素的 click */
function onDocClick(e: MouseEvent): void {
  const el = e.target as HTMLElement | null
  if (el && el.closest('button')) {
    playUiClick()
  }
}
</script>

<template>
  <div class="viewport">
    <div ref="container" class="stage" />
    <div v-if="screen === 'game' && !paused && !result"
      class="playfield" :class="{ fitted: sensitivity.display === 'fit16' }">
      <Crosshair :settings="crosshair" />
      <HudView v-if="hud" :hud="hud" />
      <p v-if="inputStatus && hud?.phase === 'countdown'" class="input-status">
        {{ inputStatus }}
      </p>
    </div>
    <SettingsView
      v-if="settingsOpen"
      :key="settingsTab"
      :initial-tab="settingsTab"
      :initial-sensitivity="sensitivity"
      @apply-sensitivity="applySettings"
      @apply-crosshair="applyCrosshair"
      @apply-appearance="applyAppearance"
      @apply-sound="applySound"
      @preview-crosshair="applyCrosshair"
      @preview-sound="previewSound"
      @close="settingsOpen = false"
    />

    <!-- 主菜单 -->
    <Transition name="fade">
      <div v-if="screen === 'menu'" class="menu">
        <button class="fullscreen-btn" @click="toggleFullscreen">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
            <path d="M2 6V2h4m4 0h4v4m0 4v4h-4m-4 0H2v-4" />
          </svg>
          {{ isFullscreen ? '退出全屏' : '全屏' }}
        </button>
        <button
          class="mute-btn"
          :title="sound.muted ? '开启声音' : '静音'"
          @click="toggleMute"
        >
          <span class="sound-bars" :class="{ muted: sound.muted }"><i /><i /><i /></span>
        </button>
        <div class="menu-inner">
          <div class="logo">
            <h1>AIM<span class="accent">TRAINER</span><span class="web">WEB</span></h1>
            <p class="tagline">在线 FPS 练枪 · 无需下载</p>
          </div>

          <div class="modes">
            <button
              v-for="m in modes"
              :key="m.id"
              class="mode-card"
              @click="startGame(m)"
            >
              <span class="mode-name">{{ m.name }}</span>
              <span class="mode-detail">{{ m.nameEn }} · {{ m.duration }}s</span>
            </button>
          </div>
          <div class="menu-actions">
            <button class="cta" @click="openSettings('control')">游戏设置</button>
            <span class="current-profile">
              {{ findProfile(sensitivity.profileId).shortName }} · {{ Number(sensitivity.sensitivity.toFixed(6)) }}
              <small>{{ sensitivity.dpi }} DPI</small>
            </span>
          </div>
          <p class="hint">{{ fullscreenHint || '点击模式开始 · 锁定鼠标后移动视角，左键射击 · Esc 暂停' }}</p>
        </div>
      </div>
    </Transition>

    <!-- 暂停 -->
    <Transition name="fade">
      <div v-if="paused" class="overlay">
        <div class="panel">
          <h2>已暂停</h2>
          <p v-if="lockHint" class="lock-hint">{{ lockHint }}</p>
          <div class="panel-actions">
            <button class="btn primary" @click="resume">继续</button>
            <button class="btn" @click="restart">重新开始</button>
            <button class="btn" @click="openSettings('control')">设置</button>
            <button class="btn" @click="backToMenu">返回菜单</button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- 结算 -->
    <Transition name="fade">
      <div v-if="result" class="overlay">
        <div class="panel">
          <div class="grade-wrap">
            <span class="score-main">{{ result.score.toLocaleString() }}</span>
            <span v-if="resultIsNew" class="new-record">NEW RECORD</span>
          </div>
          <h2 class="result-title">结算</h2>
          <div class="result-stats">
            <div class="rs">
              <span class="rs-label">HITS</span>
              <span class="rs-value">{{ result.hits }}</span>
            </div>
            <div class="rs">
              <span class="rs-label">ACCURACY</span>
              <span class="rs-value">{{ result.accuracy.toFixed(1) }}%</span>
            </div>
            <div class="rs">
              <span class="rs-label">AVG KILL TIME</span>
              <span class="rs-value">{{
                result.avgKillTime === null ? '—' : result.avgKillTime.toFixed(2) + 's'
              }}</span>
            </div>
          </div>
          <div class="best-line">
            BEST <b>{{ resultBest !== null ? resultBest.toLocaleString() : '—' }}</b>
          </div>
          <div class="panel-actions">
            <button class="btn primary" @click="restart">再来一局</button>
            <button class="btn" @click="backToMenu">返回菜单</button>
          </div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.viewport {
  position: fixed;
  inset: 0;
}

.stage {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  background: #000;
}

.playfield {
  position: absolute;
  inset: 0;
  margin: auto;
  pointer-events: none;
}

.playfield.fitted {
  width: min(100vw, 100vh * 16 / 9);
  height: min(100vh, 100vw * 9 / 16);
}

.input-status {
  position: absolute;
  bottom: 24px;
  right: 28px;
  padding: 6px 10px;
  font-size: 12px;
  color: #ffcd8c;
  background: rgba(10, 16, 30, 0.68);
  border-radius: 5px;
  pointer-events: none;
}

.menu {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(
    ellipse at center,
    rgba(10, 14, 26, 0.55) 0%,
    rgba(10, 14, 26, 0.92) 100%
  );
  backdrop-filter: blur(2px);
  overflow: auto;
}

.menu-inner {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 24px;
  padding: 24px;
}

.logo {
  text-align: center;
}

.logo h1 {
  font-size: 64px;
  font-weight: 800;
  letter-spacing: 0;
  text-shadow: 0 0 30px rgba(0, 212, 255, 0.45);
}

.accent {
  color: var(--neon);
}

.web {
  font-size: 28px;
  vertical-align: super;
  letter-spacing: 0;
  color: var(--text-dim);
}

.tagline {
  margin-top: 8px;
  color: var(--text-dim);
  letter-spacing: 0;
  font-size: 14px;
}

.modes {
  width: min(620px, calc(100vw - 48px));
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.mode-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 92px;
  padding: 18px 16px;
  background: var(--bg-panel);
  border: 1px solid var(--neon-dim);
  border-radius: 10px;
  color: var(--text);
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s,
    transform 0.2s;
}

.mode-card:hover {
  border-color: var(--neon);
  box-shadow: 0 0 24px rgba(0, 212, 255, 0.25);
  transform: translateY(-2px);
}

.mode-name {
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0;
  white-space: nowrap;
}

.mode-detail {
  font-size: 12px;
  color: var(--text-dim);
  letter-spacing: 0;
}

.hint {
  color: var(--text-dim);
  font-size: 12px;
  letter-spacing: 0;
}

.overlay {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(6, 10, 20, 0.72);
  backdrop-filter: blur(3px);
}

.panel {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 28px;
  padding: 40px 56px;
  background: var(--bg-panel);
  border: 1px solid var(--neon-dim);
  border-radius: 14px;
  box-shadow: 0 0 40px rgba(0, 0, 0, 0.5);
}

.panel h2 {
  font-size: 32px;
  letter-spacing: 0;
}

.result-title {
  color: var(--neon);
  text-shadow: 0 0 20px rgba(0, 212, 255, 0.5);
}

.result-stats {
  display: flex;
  gap: 48px;
}

.rs {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.rs-label {
  font-size: 12px;
  letter-spacing: 0;
  color: var(--text-dim);
}

.rs-value {
  font-size: 44px;
  font-weight: 800;
}

.panel-actions {
  display: flex;
  gap: 14px;
}

.btn {
  padding: 12px 32px;
  font-size: 15px;
  font-weight: 600;
  letter-spacing: 0;
  color: var(--text);
  background: transparent;
  border: 1px solid var(--neon-dim);
  border-radius: 8px;
  cursor: pointer;
  transition:
    border-color 0.2s,
    box-shadow 0.2s,
    transform 0.15s;
}

.btn:hover {
  border-color: var(--neon);
  box-shadow: 0 0 16px rgba(0, 212, 255, 0.3);
  transform: translateY(-1px);
}

.btn.primary {
  color: #04121f;
  background: linear-gradient(135deg, var(--neon), #4db8ff);
  border: none;
  box-shadow: 0 0 20px rgba(0, 212, 255, 0.35);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.3s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.fade-leave-active {
  pointer-events: none;
}

.menu-actions {
  display: flex;
  gap: 18px;
  align-items: center;
}

.current-profile {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}

.current-profile small {
  display: block;
  color: #b7c8dd;
  margin-top: 4px;
}

.fullscreen-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  position: absolute;
  top: 24px;
  right: 86px;
  height: 44px;
  background: transparent;
  border: 0;
  color: var(--text);
  cursor: pointer;
}

.fullscreen-btn:hover {
  color: var(--neon);
}

/* 主菜单右上角静音按钮 */
.mute-btn {
  position: absolute;
  top: 24px;
  right: 28px;
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text);
  background: rgba(10, 16, 30, 0.7);
  border: 1px solid var(--neon-dim);
  border-radius: 50%;
  cursor: pointer;
  z-index: 6;
  transition:
    border-color 0.2s,
    box-shadow 0.2s,
    transform 0.15s;
}

.sound-bars {
  width: 22px;
  height: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
}

.sound-bars i {
  width: 3px;
  height: 8px;
  background: var(--neon);
  border-radius: 1px;
}

.sound-bars i:nth-child(2) {
  height: 16px;
}

.sound-bars i:nth-child(3) {
  height: 12px;
}

.sound-bars.muted i {
  height: 3px;
  background: var(--text-dim);
}

.mute-btn:hover {
  border-color: var(--neon);
  box-shadow: 0 0 14px rgba(0, 212, 255, 0.35);
  transform: translateY(-1px);
}

/* 主菜单「灵敏度设置」按钮 —— 与设置面板按钮同款霓虹风格 */
.cta {
  position: relative;
  padding: 14px 44px;
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0;
  color: #04121f;
  background: linear-gradient(120deg, var(--neon), #4db8ff, #7ce3ff, var(--neon));
  background-size: 220% 100%;
  background-position: 0% 0%;
  border: none;
  border-radius: 10px;
  cursor: pointer;
  box-shadow: 0 0 20px rgba(0, 212, 255, 0.35);
  transition:
    background-position 0.5s ease,
    box-shadow 0.25s ease,
    transform 0.15s ease,
    filter 0.25s ease;
}

.cta:hover {
  background-position: 100% 0%;
  box-shadow:
    0 0 32px rgba(0, 212, 255, 0.6),
    0 6px 22px rgba(0, 212, 255, 0.22);
  transform: translateY(-2px);
  filter: brightness(1.06);
}

.cta:active {
  transform: translateY(0);
  box-shadow: 0 0 16px rgba(0, 212, 255, 0.4);
  filter: brightness(0.98);
}

.cta:focus-visible {
  outline: 2px solid var(--neon);
  outline-offset: 3px;
}

.grade-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.score-main {
  font-size: 72px;
  font-weight: 800;
  line-height: 1;
  color: var(--neon);
  text-shadow: 0 0 30px rgba(0, 212, 255, 0.6);
}

.new-record {
  padding: 4px 14px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0;
  color: #04121f;
  background: linear-gradient(135deg, #ffd166, #ff9f43);
  border-radius: 999px;
  animation: pulse 1.2s ease-in-out infinite;
}

@keyframes pulse {
  0%,
  100% {
    transform: scale(1);
  }
  50% {
    transform: scale(1.08);
  }
}

.best-line {
  font-size: 14px;
  letter-spacing: 0;
  color: var(--text-dim);
}

.best-line b {
  color: var(--text);
  font-size: 18px;
}

.lock-hint {
  font-size: 13px;
  letter-spacing: 0;
  color: var(--text-dim);
}

@media (max-width: 720px) {
  .logo h1 {
    font-size: 36px;
    letter-spacing: 0;
  }

  .web {
    font-size: 20px;
  }

  .modes {
    width: min(320px, calc(100vw - 32px));
    grid-template-columns: 1fr;
  }

  .mode-card {
    width: 100%;
    min-height: 78px;
  }

  .result-stats {
    gap: 24px;
  }
}

@media (max-width: 420px) {
  .menu-actions { gap: 12px; }
  .cta { padding: 12px 22px; }
  .current-profile { font-size: 12px; }
  .menu-inner {
    padding: 20px 16px;
  }

  .hint {
    max-width: 320px;
    line-height: 1.7;
    text-align: center;
  }
}
</style>
