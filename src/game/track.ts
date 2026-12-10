import * as THREE from 'three'
import type { BikeSpec, TyreId, Weather } from '../types'

export const ROAD_HALF_WIDTH = 5.8

const points = [
  [0, 108, 80], [20, 105, 10], [74, 99, -72], [132, 91, -156],
  [94, 83, -244], [15, 76, -310], [-92, 68, -382], [-142, 61, -470],
  [-78, 54, -548], [36, 49, -610], [138, 43, -692], [122, 38, -780],
  [38, 34, -838], [-72, 29, -905], [-146, 24, -1000], [-94, 20, -1084],
  [18, 16, -1148], [120, 11, -1235], [90, 7, -1330], [5, 3, -1415],
  [-12, 5, -1510], [85, 11, -1585], [245, 22, -1540], [321, 35, -1380],
  [370, 57, -1170], [300, 70, -950], [285, 86, -730], [385, 105, -485],
  [420, 118, -255], [354, 131, -30], [266, 132, 132], [124, 119, 181], [37, 111, 151],
] as const

export const trackCurve = new THREE.CatmullRomCurve3(
  points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal',
)
trackCurve.arcLengthDivisions = 3000
export const trackLength = trackCurve.getLength()
export const trackSamples = Array.from({ length: 961 }, (_, i) => trackCurve.getPointAt(i / 960))
const finishPoint = new THREE.Vector3(...points[19])
export const finishProgress = trackSamples.reduce((best, point, i) =>
  point.distanceToSquared(finishPoint) < trackSamples[best].distanceToSquared(finishPoint) ? i : best, 0) / 960
export const ROUTE_KM = finishProgress * trackLength / 1000
export const START_PROGRESS = 1.5 / trackLength
export const SHAPES: Record<string, number> = { downhill: 1.18, trail: 1, road: 0.65 }

export const bikes: Record<string, BikeSpec> = {
  downhill: { id: 'downhill', name: 'Downhill Pro', role: 'Maximum control', mass: 17.8, pedalForce: 5.4, braking: 9.4, grip: 1.08, stability: 1.18, maxSpeed: 20.5 },
  trail: { id: 'trail', name: 'Trail X', role: 'Balanced all-rounder', mass: 14.6, pedalForce: 6.2, braking: 8.2, grip: 1, stability: 1, maxSpeed: 22.5 },
  road: { id: 'road', name: 'Road GT', role: 'Fast, unforgiving', mass: 10.8, pedalForce: 7.1, braking: 7.2, grip: 0.82, stability: 0.78, maxSpeed: 25.5 },
}

export function tyreGrip(tyre: TyreId) {
  return tyre === 'grip' ? 1.12 : tyre === 'road' ? 0.88 : 1
}

export function weatherGrip(weather: Weather) {
  return weather === 'snow' ? 0.58 : weather === 'rain' ? 0.69 : weather === 'fog' ? 0.92 : 1
}

export const wrapProgress = (value: number) => ((value % 1) + 1) % 1
export const yawOf = (tangent: THREE.Vector3) => Math.atan2(-tangent.x, -tangent.z)

export function roadFrame(progress: number) {
  const p = wrapProgress(progress)
  const point = trackCurve.getPointAt(p)
  const tangent = trackCurve.getTangentAt(p).normalize()
  const side = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize()
  return { point, tangent, side }
}

const gridSize = 140
const roadGrid = new Map<string, number[]>()
for (let i = 0; i < trackSamples.length - 1; i++) {
  const { x, z } = trackSamples[i]
  const cellX = Math.floor(x / gridSize)
  const cellZ = Math.floor(z / gridSize)
  for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
    const key = `${cellX + dx}:${cellZ + dz}`
    const list = roadGrid.get(key) ?? []
    list.push(i)
    roadGrid.set(key, list)
  }
}

export function roadNear(x: number, z: number) {
  const list = roadGrid.get(`${Math.floor(x / gridSize)}:${Math.floor(z / gridSize)}`)
  let distanceSquared = Infinity
  let height = 0
  for (const i of list ?? []) {
    const a = trackSamples[i], b = trackSamples[i + 1]
    const dx = b.x - a.x, dz = b.z - a.z
    const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1)
    const d = (x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2
    if (d < distanceSquared) {
      distanceSquared = d
      height = a.y + (b.y - a.y) * t
    }
  }
  return { distance: Math.sqrt(distanceSquared), height }
}

function ridge(x: number, z: number, px: number, pz: number, width: number, depth: number, height: number) {
  const d = Math.hypot((x - px) / width, (z - pz) / depth)
  return height * Math.exp(-(d ** 1.45))
}

export function terrainHeightAt(x: number, z: number) {
  const { distance, height } = roadNear(x, z)
  const warp = Math.sin(z * 0.009) * 42 + Math.sin(z * 0.019 + x * 0.008) * 18
  const xx = x + warp
  const western = ridge(xx, z, -365, -330, 175, 270, 263)
    + ridge(xx, z, -495, -755, 220, 275, 366)
    + ridge(xx, z, -332, -1280, 190, 275, 260)
  const eastern = ridge(xx, z, 570, -380, 180, 285, 271)
    + ridge(xx, z, 725, -980, 235, 365, 438)
  const horizon = ridge(xx, z, -125, -1900, 220, 235, 325)
    + ridge(xx, z, 390, -2080, 245, 270, 497)
  const roughness = Math.sin(x * 0.031 + z * 0.018) * 8
    + Math.cos(x * 0.062 - z * 0.033) * 4
    + Math.sin(x * 0.11 + z * 0.10) * 1.5
  const mountain = -44 + western + eastern + horizon + roughness
  return THREE.MathUtils.lerp(height - 0.62, mountain, THREE.MathUtils.smoothstep(distance, 12, 104))
}

export const railZones: [number, number, number][] = [[0.025, 0.069, 1], [0.20, 0.248, -1], [0.32, 0.365, 1], [0.43, 0.46, -1], [0.68, 0.74, -1]]
