import * as THREE from 'three'
import type { BikeSpec, TyreId, Weather } from '../types'

export const ROAD_HALF_WIDTH = 5.8

const points = [
  [0, 108, 80], [20, 105, 10], [74, 99, -72], [132, 91, -156],
  [167, 87, -186], [158, 83, -211], [85, 78, -241], [63, 75, -262],
  [86, 72, -282], [150, 68, -274], [190, 64, -286], [192, 61, -313],
  [153, 58, -340], [57, 54, -354], [-30, 49, -365], [-92, 45, -382], [-142, 41, -470],
  [-78, 39, -548], [36, 37, -610], [138, 35, -692], [122, 33, -780],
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
function progressAt(x: number, z: number) {
  let distance = Infinity
  let best = 0
  trackSamples.forEach((point, i) => {
    const distanceSquared = (point.x - x) ** 2 + (point.z - z) ** 2
    if (distanceSquared < distance) {
      best = i
      distance = distanceSquared
    }
  })
  return best / (trackSamples.length - 1)
}
export const finishProgress = progressAt(5, -1415)
export const ROUTE_KM = finishProgress * trackLength / 1000
export const START_PROGRESS = 1.5 / trackLength
export const switchbacks = [
  { progress: progressAt(165, -186), turn: 'left', speed: 28 },
  { progress: progressAt(65, -262), turn: 'right', speed: 21 },
  { progress: progressAt(189, -290), turn: 'left', speed: 29 },
] as const

export const waterfallGuides: { points: [number, number][]; width: number }[] = [
  { points: [[308, -220], [270, -206], [249, -178], [220, -159]], width: 12.6 },
  { points: [[-305, -433], [-274, -455], [-230, -473], [-198, -489]], width: 15.1 },
  { points: [[510, -1097], [479, -1120], [448, -1144], [418, -1158]], width: 12.2 },
]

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

export function roadCamber(progress: number) {
  const cell = wrapProgress(progress) * camber.length
  const i = Math.floor(cell)
  return THREE.MathUtils.lerp(camber[i], camber[(i + 1) % camber.length], cell - i)
}

const camber = Array.from({ length: 961 }, (_, index) => {
  const t = index / 961
  const a = roadFrame(t - 5 / trackLength).tangent
  const b = roadFrame(t + 5 / trackLength).tangent
  return THREE.MathUtils.clamp((a.z * b.x - a.x * b.z) * 0.28, -0.071, 0.071)
})

export function asphaltHeight(base: number, offset: number, bank: number) {
  const across = THREE.MathUtils.clamp(offset, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH)
  return base + bank * across - 0.11 * (Math.abs(across) / ROAD_HALF_WIDTH) ** 1.55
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
  return height * Math.exp(-(d ** 1.27))
}

function mountainNoise(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z)
  const tx = x - ix, tz = z - iz
  const a = tx * tx * (3 - 2 * tx), b = tz * tz * (3 - 2 * tz)
  const hash = (u: number, v: number) => {
    let n = Math.imul(u, 374761393) + Math.imul(v, 668265263)
    n = Math.imul(n ^ (n >>> 13), 1274126177)
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295
  }
  return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix, iz), hash(ix + 1, iz), a),
    THREE.MathUtils.lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), a), b)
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
  const cliffs = ridge(x, z, 282, -227, 82, 119, 173)
    + ridge(x, z, -315, -470, 103, 103, 125)
    + ridge(x, z, 497, -1120, 115, 142, 143)
  const horizon = ridge(xx, z, -125, -1900, 220, 235, 325)
    + ridge(xx, z, 390, -2080, 245, 270, 497)
  const summits = ridge(xx, z, -272, -596, 92, 124, 114)
    + ridge(xx, z, 460, -548, 119, 137, 118)
    + ridge(xx, z, 757, -1386, 135, 195, 131)
    + ridge(xx, z, -404, -1708, 135, 153, 179)
  const relief = western + eastern + horizon + cliffs + summits
  const ribs = 1 - Math.abs(mountainNoise((x + z * 0.28) * 0.021, (z - x * 0.16) * 0.009) * 2 - 1)
  const cuts = 1 - Math.abs(mountainNoise(x * 0.049 + ribs * 1.6, z * 0.025) * 2 - 1)
  const roughness = (ribs - 0.57) * Math.min(73, relief * 0.27)
    + (cuts - 0.62) * 18
    + (mountainNoise(x * 0.108, z * 0.082) - 0.5) * 8
  const mountain = -51 + relief + roughness
  return THREE.MathUtils.lerp(height - 1.05, mountain, THREE.MathUtils.smoothstep(distance, 13, 97))
}

export const railZones: [number, number, number][] = [
  [0.025, 0.049, 1], [progressAt(156, -177), progressAt(105, -234), -1],
  [progressAt(86, -240), progressAt(99, -282), 1],
  [progressAt(166, -279), progressAt(162, -335), -1],
  [0.20, 0.248, -1], [0.32, 0.365, 1], [0.43, 0.46, -1], [0.68, 0.74, -1],
]
