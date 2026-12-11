import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { BikeId, CameraMode, GameStatus, RideMode, RouteId, Screen, Settings, Telemetry, TyreId, WheelLift } from '../types'
import { ROUTE_KM, setActiveRoute } from '../game/track'

type InputName = 'accelerate' | 'brake' | 'left' | 'right'

interface GameState {
  screen: Screen
  status: GameStatus
  endless: boolean
  rideMode: RideMode
  hopRequest: number
  hazardSeed: number
  rideRoomCode?: string
  cameraMode: CameraMode
  selectedBike: BikeId
  routeId: RouteId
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
  trick: { wheel: WheelLift; id: number; held: boolean } | null
  settings: Settings
  setScreen: (screen: Screen) => void
  startRide: (mode?: RideMode, roomCode?: string) => void
  requestHop: () => void
  pause: () => void
  resume: () => void
  crash: (reason: string) => void
  recover: () => void
  finish: () => void
  setInput: (name: InputName, active: boolean) => void
  clearInputs: () => void
  setTelemetry: (telemetry: Partial<Telemetry>) => void
  toggleCamera: () => void
  setCamera: (mode: CameraMode) => void
  setWheelLift: (wheel: WheelLift, held: boolean) => void
  selectBike: (bike: BikeId) => void
  selectRoute: (route: RouteId) => void
  setBikeColor: (color: string) => void
  setTyre: (tyre: TyreId) => void
  setSettings: (settings: Partial<Settings>) => void
  resetProgress: () => void
}

const defaultTelemetry: Telemetry = {
  hazardWarning: '',
  speed: 0,
  distance: 0,
  remaining: ROUTE_KM,
  progress: 0,
  gradient: 2.4,
  checkpoint: 0,
  lean: 0,
  lap: 1,
  peakSpeed: 0,
  lift: 0,
}

const defaultSettings: Settings = {
  quality: 'high',
  cameraShake: 0.35,
  motionEffects: true,
  steeringSensitivity: 1,
  weather: 'clear',
}

let liftRequest = 0

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      screen: 'menu',
      status: 'idle',
      endless: false,
      rideMode: 'free',
      hopRequest: 0,
      hazardSeed: 0,
      cameraMode: 'first',
      selectedBike: 'trail',
      routeId: 'araku',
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
      trick: null,
      settings: defaultSettings,
      setScreen: (screen) => set({ screen, ...(screen === 'menu' ? { status: 'idle' as const } : {}) }),
      startRide: (mode = 'free', roomCode) => {
        if (roomCode) setActiveRoute('araku')
        const hazardSeed = roomCode
          ? Array.from(roomCode).reduce((seed, letter) => seed * 31 + letter.charCodeAt(0), 0)
          : Math.floor(Math.random() * 0xffffffff)
        set({
          screen: 'playing', status: 'riding', telemetry: { ...defaultTelemetry, remaining: ROUTE_KM },
          endless: mode === 'endless',
          rideMode: mode,
          hazardSeed,
          rideRoomCode: roomCode,
          ...(roomCode ? { routeId: 'araku' as const } : {}),
          input: { accelerate: false, brake: false, left: false, right: false },
          crashCount: 0, crashReason: '', runStartedAt: performance.now(), finishTime: 0, trick: null,
          recoveryNonce: get().recoveryNonce + 1,
        })
      },
      requestHop: () => get().status === 'riding' && set((state) => ({ hopRequest: state.hopRequest + 1 })),
      pause: () => get().status === 'riding' && set({ status: 'paused', trick: null, input: { accelerate: false, brake: false, left: false, right: false } }),
      resume: () => get().status === 'paused' && set({ status: 'riding' }),
      crash: (crashReason) => get().status === 'riding' && set((state) => ({
        status: 'crashed', crashReason, crashCount: state.crashCount + 1, trick: null,
        input: { accelerate: false, brake: false, left: false, right: false },
      })),
      recover: () => set((state) => ({
        status: 'riding', crashReason: '', recoveryNonce: state.recoveryNonce + 1, trick: null,
      })),
      finish: () => {
        const finishTime = (performance.now() - get().runStartedAt) / 1000
        const best = get().bestTime
        set({ status: 'complete', finishTime, bestTime: !best || finishTime < best ? finishTime : best })
      },
      setInput: (name, active) => set((state) => ({ input: { ...state.input, [name]: active } })),
      clearInputs: () => set({ trick: null, input: { accelerate: false, brake: false, left: false, right: false } }),
      setTelemetry: (telemetry) => set((state) => ({ telemetry: { ...state.telemetry, ...telemetry } })),
      toggleCamera: () => set((state) => ({
        cameraMode: state.cameraMode === 'first' ? 'third' : state.cameraMode === 'third' ? 'phone' : 'first',
      })),
      setCamera: (cameraMode) => set({ cameraMode }),
      setWheelLift: (wheel, held) => {
        const { status, trick } = get()
        if (held && status === 'riding' && !(trick?.held && trick.wheel === wheel)) {
          set({ trick: { wheel, id: ++liftRequest, held: true } })
        } else if (!held && trick?.held && trick.wheel === wheel) {
          set({ trick: { ...trick, held: false } })
        }
      },
      selectBike: (selectedBike) => set({ selectedBike }),
      selectRoute: (routeId) => {
        setActiveRoute(routeId)
        set((state) => ({
          routeId, screen: 'mountains', status: 'idle',
          telemetry: { ...defaultTelemetry, remaining: ROUTE_KM },
          input: { accelerate: false, brake: false, left: false, right: false },
          recoveryNonce: state.recoveryNonce + 1,
        }))
      },
      setBikeColor: (bikeColor) => set({ bikeColor }),
      setTyre: (tyre) => set({ tyre }),
      setSettings: (settings) => set((state) => ({ settings: { ...state.settings, ...settings } })),
      resetProgress: () => set({ bestTime: 0, crashCount: 0, telemetry: defaultTelemetry }),
    }),
    {
      name: 'ghat-rider-v1',
      version: 2,
      migrate: (stored) => ({ ...(stored as Record<string, unknown>), bestTime: 0 }),
      partialize: (state) => ({
        selectedBike: state.selectedBike,
        bikeColor: state.bikeColor,
        tyre: state.tyre,
        settings: state.settings,
        bestTime: state.bestTime,
        cameraMode: state.cameraMode,
        routeId: state.routeId,
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.routeId) setActiveRoute(state.routeId)
      },
    },
  ),
)
