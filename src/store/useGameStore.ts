import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { BikeId, CameraMode, GameStatus, Screen, Settings, Telemetry, TyreId } from '../types'

type InputName = 'accelerate' | 'brake' | 'left' | 'right'

interface GameState {
  screen: Screen
  status: GameStatus
  cameraMode: CameraMode
  selectedBike: BikeId
  bikeColor: string
  tyre: TyreId
  input: Record<InputName, boolean>
  telemetry: Telemetry
  crashReason: string
  crashCount: number
  runStartedAt: number
  finishTime: number
  bestTime: number
  recoveryNonce: number
  settings: Settings
  setScreen: (screen: Screen) => void
  startRide: () => void
  pause: () => void
  resume: () => void
  crash: (reason: string) => void
  recover: () => void
  finish: () => void
  setInput: (name: InputName, active: boolean) => void
  clearInputs: () => void
  setTelemetry: (telemetry: Partial<Telemetry>) => void
  toggleCamera: () => void
  selectBike: (bike: BikeId) => void
  setBikeColor: (color: string) => void
  setTyre: (tyre: TyreId) => void
  setSettings: (settings: Partial<Settings>) => void
  resetProgress: () => void
}

const defaultTelemetry: Telemetry = {
  speed: 0,
  distance: 0,
  remaining: 4.8,
  progress: 0,
  gradient: 2.4,
  checkpoint: 0,
  lean: 0,
}

const defaultSettings: Settings = {
  quality: 'high',
  masterVolume: 0.72,
  environmentVolume: 0.68,
  effectsVolume: 0.78,
  muted: false,
  cameraShake: 0.35,
  motionEffects: true,
  steeringSensitivity: 1,
  weather: 'clear',
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      screen: 'menu',
      status: 'idle',
      cameraMode: 'first',
      selectedBike: 'trail',
      bikeColor: '#d7a447',
      tyre: 'all-terrain',
      input: { accelerate: false, brake: false, left: false, right: false },
      telemetry: defaultTelemetry,
      crashReason: '',
      crashCount: 0,
      runStartedAt: 0,
      finishTime: 0,
      bestTime: 0,
      recoveryNonce: 0,
      settings: defaultSettings,
      setScreen: (screen) => set({ screen }),
      startRide: () => set({
        screen: 'playing', status: 'riding', telemetry: defaultTelemetry,
        crashCount: 0, crashReason: '', runStartedAt: performance.now(), finishTime: 0,
        recoveryNonce: get().recoveryNonce + 1,
      }),
      pause: () => get().status === 'riding' && set({ status: 'paused' }),
      resume: () => get().status === 'paused' && set({ status: 'riding' }),
      crash: (crashReason) => get().status === 'riding' && set((state) => ({
        status: 'crashed', crashReason, crashCount: state.crashCount + 1,
        input: { accelerate: false, brake: false, left: false, right: false },
      })),
      recover: () => set((state) => ({
        status: 'riding', crashReason: '', recoveryNonce: state.recoveryNonce + 1,
      })),
      finish: () => {
        const finishTime = (performance.now() - get().runStartedAt) / 1000
        const best = get().bestTime
        set({ status: 'complete', finishTime, bestTime: !best || finishTime < best ? finishTime : best })
      },
      setInput: (name, active) => set((state) => ({ input: { ...state.input, [name]: active } })),
      clearInputs: () => set({ input: { accelerate: false, brake: false, left: false, right: false } }),
      setTelemetry: (telemetry) => set((state) => ({ telemetry: { ...state.telemetry, ...telemetry } })),
      toggleCamera: () => set((state) => ({ cameraMode: state.cameraMode === 'first' ? 'third' : 'first' })),
      selectBike: (selectedBike) => set({ selectedBike }),
      setBikeColor: (bikeColor) => set({ bikeColor }),
      setTyre: (tyre) => set({ tyre }),
      setSettings: (settings) => set((state) => ({ settings: { ...state.settings, ...settings } })),
      resetProgress: () => set({ bestTime: 0, crashCount: 0, telemetry: defaultTelemetry }),
    }),
    {
      name: 'ghat-rider-v1',
      partialize: (state) => ({
        selectedBike: state.selectedBike,
        bikeColor: state.bikeColor,
        tyre: state.tyre,
        settings: state.settings,
        bestTime: state.bestTime,
        cameraMode: state.cameraMode,
      }),
    },
  ),
)
