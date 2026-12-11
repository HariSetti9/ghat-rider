export type Screen = 'menu' | 'mountains' | 'garage' | 'settings' | 'playing' | 'howto'
export type GameStatus = 'idle' | 'riding' | 'paused' | 'crashed' | 'complete'
export type CameraMode = 'first' | 'third' | 'phone'
export type Weather = 'clear' | 'fog' | 'rain' | 'sunset' | 'night' | 'snow' | 'aurora'
export type WheelLift = 'front' | 'rear'
export type RideMode = 'free' | 'endless' | 'full-speed'
export type BikeId = 'downhill' | 'trail' | 'road' | 'gravel' | 'classic'
export type RouteId = 'araku' | 'falls'
export type TyreId = 'all-terrain' | 'grip' | 'road'
export type Quality = 'low' | 'medium' | 'high' | 'ultra'

export interface BikeSpec {
  id: BikeId
  name: string
  role: string
  mass: number
  pedalForce: number
  braking: number
  grip: number
  stability: number
  maxSpeed: number
}

export interface Settings {
  quality: Quality
  cameraShake: number
  motionEffects: boolean
  steeringSensitivity: number
  weather: Weather
}

export interface Telemetry {
  hazardWarning: string
  speed: number
  distance: number
  remaining: number
  progress: number
  gradient: number
  checkpoint: number
  lean: number
  lap: number
  peakSpeed: number
  lift: number
}
