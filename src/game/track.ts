import * as THREE from 'three'
import type { BikeSpec, RouteId, TyreId, Weather } from '../types'

export const routeDetails: Record<RouteId, { name: string; difficulty: string; elevation: string; weather: string; copy: string }> = {
  araku: { name: 'Araku Valley', difficulty: 'EASY', elevation: '1,180 M', weather: 'CLEAR / FOG / RAIN', copy: 'Coffee-green ridges, open valleys and the original fast-flowing descent.' },
  falls: { name: 'Waterfall Switchbacks', difficulty: 'EXPERT', elevation: '1,640 M', weather: 'MIST / RAIN / CLEAR', copy: 'A separate forest gorge route with tight hairpins, cliff faces and a chain of waterfalls.' },
}

const arakuPoints = [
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

const fallsPoints = [
  [550, 96, -405], [640, 91, -451], [748, 85, -503], [825, 81, -565],
  [858, 77, -625], [827, 73, -685], [751, 69, -712], [671, 66, -717],
  [620, 64, -760], [661, 62, -813], [747, 60, -835], [834, 57, -818],
  [906, 54, -850], [927, 51, -901], [900, 49, -949], [824, 46, -972],
  [743, 44, -971], [685, 42, -1009], [712, 39, -1060], [788, 37, -1094],
  [872, 36, -1094], [945, 34, -1120], [960, 32, -1166], [928, 31, -1211],
  [853, 30, -1240], [777, 32, -1237], [703, 35, -1267], [688, 38, -1311],
  [731, 42, -1354], [809, 45, -1382], [888, 49, -1381], [966, 55, -1348],
  [1020, 62, -1276], [1042, 70, -1170], [1031, 77, -1044], [1004, 84, -912],
  [970, 89, -778], [907, 93, -655], [806, 98, -546], [682, 101, -455],
  [570, 99, -399],
] as const

const routeSpecs: Record<RouteId, {
  points: readonly (readonly [number, number, number])[]
  finish: [number, number]
  width: number
  corners: { at: [number, number]; turn: 'left' | 'right'; speed: number }[]
  falls: { points: [number, number][]; width: number }[]
}> = {
  araku: {
    points: arakuPoints, finish: [5, -1415], width: 5.8,
    corners: [
      { at: [165, -186], turn: 'left', speed: 28 },
      { at: [65, -262], turn: 'right', speed: 21 },
      { at: [189, -290], turn: 'left', speed: 29 },
    ],
    falls: [],
  },
  falls: {
    points: fallsPoints, finish: [809, -1382], width: 4.35,
    corners: [
      { at: [827, -685], turn: 'left', speed: 17 },
      { at: [661, -813], turn: 'right', speed: 15 },
      { at: [900, -949], turn: 'left', speed: 16 },
      { at: [712, -1060], turn: 'right', speed: 14 },
      { at: [928, -1211], turn: 'left', speed: 15 },
      { at: [731, -1354], turn: 'right', speed: 13 },
    ],
    falls: [
      { points: [[938, -786], [907, -823], [875, -860], [846, -886]], width: 13.5 },
      { points: [[758, -1021], [781, -1054], [806, -1086], [828, -1113]], width: 10.8 },
      { points: [[963, -1173], [934, -1203], [900, -1233], [871, -1259]], width: 13.2 },
      { points: [[750, -1281], [777, -1314], [803, -1341], [828, -1367]], width: 9.6 },
    ],
  },
}

const routeDistanceCache = new Map<RouteId, number>()
function measureRouteKm(route: RouteId) {
  const spec = routeSpecs[route]
  const curve = new THREE.CatmullRomCurve3(spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal')
  curve.arcLengthDivisions = 3000
  const length = curve.getLength()
  let nearest = Infinity, progress = 0
  for (let i = 0; i <= 960; i++) {
    const point = curve.getPointAt(i / 960)
    const distance = (point.x - spec.finish[0]) ** 2 + (point.z - spec.finish[1]) ** 2
    if (distance < nearest) { nearest = distance; progress = i / 960 }
  }
  return progress * length / 1000
}
export function routeDistanceKm(route: RouteId) {
  if (route === activeRouteId) return ROUTE_KM
  const cached = routeDistanceCache.get(route)
  if (cached !== undefined) return cached
  const distance = measureRouteKm(route)
  routeDistanceCache.set(route, distance)
  return distance
}

export let ROAD_HALF_WIDTH = 5.8
export let activeRouteId: RouteId = 'araku'
export let trackCurve = new THREE.CatmullRomCurve3(arakuPoints.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal')
trackCurve.arcLengthDivisions = 3000
export let trackLength = trackCurve.getLength()
export let trackSamples = Array.from({ length: 961 }, (_, i) => trackCurve.getPointAt(i / 960))
export let finishProgress = 0
export let ROUTE_KM = 0
export let START_PROGRESS = 1.5 / trackLength
export let switchbacks: { progress: number; turn: 'left' | 'right'; speed: number }[] = []
export let waterfallGuides: { points: [number, number][]; width: number }[] = []
export let railZones: [number, number, number][] = []
export let roadWidth = routeSpecs.araku.width
let camber: number[] = []
let roadGrid = new Map<string, number[]>()
let initialized = false
const gridSize = 140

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

const makeGrid = () => {
  const grid = new Map<string, number[]>()
  for (let i = 0; i < trackSamples.length - 1; i++) {
    const { x, z } = trackSamples[i]
    const cellX = Math.floor(x / gridSize)
    const cellZ = Math.floor(z / gridSize)
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const key = `${cellX + dx}:${cellZ + dz}`
      const list = grid.get(key) ?? []
      list.push(i)
      grid.set(key, list)
    }
  }
  return grid
}

function makeRailZones(route: RouteId) {
  if (route === 'araku') return [
    [0.025, 0.049, 1], [progressAt(156, -177), progressAt(105, -234), -1],
    [progressAt(86, -240), progressAt(99, -282), 1],
    [progressAt(166, -279), progressAt(162, -335), -1],
    [0.20, 0.248, -1], [0.32, 0.365, 1], [0.43, 0.46, -1], [0.68, 0.74, -1],
  ] as [number, number, number][]
  const corners = routeSpecs.falls.corners
  return corners.map((corner, i) => {
    const start = progressAt(corner.at[0], corner.at[1])
    return [Math.max(0, start - 0.008), Math.min(1, start + 0.012), i % 2 ? 1 : -1] as [number, number, number]
  })
}

function setActiveTrack(route: RouteId) {
  if (route === activeRouteId && trackSamples.length) return
  const spec = routeSpecs[route]
  activeRouteId = route
  roadWidth = ROAD_HALF_WIDTH = spec.width
  trackCurve = new THREE.CatmullRomCurve3(spec.points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), true, 'centripetal')
  trackCurve.arcLengthDivisions = 3000
  trackLength = trackCurve.getLength()
  trackSamples = Array.from({ length: 961 }, (_, i) => trackCurve.getPointAt(i / 960))
  finishProgress = progressAt(...spec.finish)
  ROUTE_KM = finishProgress * trackLength / 1000
  START_PROGRESS = 1.5 / trackLength
  switchbacks = spec.corners.map((corner) => ({ ...corner, progress: progressAt(...corner.at) }))
  waterfallGuides = spec.falls
  railZones = makeRailZones(route)
  camber = Array.from({ length: 961 }, (_, index) => {
    const t = index / 961
    const a = roadFrame(t - 5 / trackLength).tangent
    const b = roadFrame(t + 5 / trackLength).tangent
    return THREE.MathUtils.clamp((a.z * b.x - a.x * b.z) * 0.28, -0.085, 0.085)
  })
  roadGrid = makeGrid()
  initialized = true
}

// Initialize the default route's derived geometry after all route helpers are defined.
export function setActiveRoute(route: RouteId) {
  if (route === activeRouteId && initialized) return
  setActiveTrack(route)
}

export function routeName(route: RouteId = activeRouteId) { return routeDetails[route].name }

export const tyreGrip = (tyre: TyreId) => tyre === 'grip' ? 1.12 : tyre === 'road' ? 0.88 : 1
export const weatherGrip = (weather: Weather) => weather === 'snow' ? 0.58 : weather === 'rain' ? 0.69 : weather === 'fog' ? 0.92 : 1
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
  if (!camber.length) return 0
  const cell = wrapProgress(progress) * camber.length
  const i = Math.floor(cell)
  return THREE.MathUtils.lerp(camber[i], camber[(i + 1) % camber.length], cell - i)
}

export function roadSurfaceBump(progress: number, offset = 0) {
  const metres = wrapProgress(progress) * trackLength
  const shoulderWear = THREE.MathUtils.smoothstep(Math.abs(offset), roadWidth * 0.55, roadWidth)
  const ripple = Math.sin(metres * 0.79 + Math.sin(metres * 0.19) * 1.4 + offset * 0.21) * 0.013
    + Math.sin(metres * 2.35 - offset * 0.54) * 0.006
    + Math.sin(metres * 0.22 + offset * 0.63) * 0.018
  return ripple * (1 - shoulderWear * 0.75)
}

export function asphaltHeight(base: number, offset: number, bank: number) {
  const across = THREE.MathUtils.clamp(offset, -roadWidth, roadWidth)
  return base + bank * across - 0.11 * (Math.abs(across) / roadWidth) ** 1.55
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
  let western: number, eastern: number, cliffs: number, horizon: number, summits: number
  if (activeRouteId === 'araku') {
    western = ridge(xx, z, -365, -330, 175, 270, 263)
      + ridge(xx, z, -495, -755, 220, 275, 366)
      + ridge(xx, z, -332, -1280, 190, 275, 260)
    eastern = ridge(xx, z, 570, -380, 180, 285, 271)
      + ridge(xx, z, 725, -980, 235, 365, 438)
    cliffs = ridge(x, z, 282, -227, 82, 119, 173)
      + ridge(x, z, -315, -470, 103, 103, 125)
      + ridge(x, z, 497, -1120, 115, 142, 143)
    horizon = ridge(xx, z, -125, -1900, 220, 235, 325)
      + ridge(xx, z, 390, -2080, 245, 270, 497)
    summits = ridge(xx, z, -272, -596, 92, 124, 114)
      + ridge(xx, z, 460, -548, 119, 137, 118)
      + ridge(xx, z, 757, -1386, 135, 195, 131)
      + ridge(xx, z, -404, -1708, 135, 153, 179)
  } else {
    western = ridge(xx, z, 486, -760, 185, 310, 315) + ridge(xx, z, 538, -1322, 198, 280, 288)
    eastern = ridge(xx, z, 1008, -673, 179, 294, 338) + ridge(xx, z, 1100, -1135, 212, 324, 404)
    cliffs = ridge(xx, z, 824, -749, 83, 175, 186) + ridge(xx, z, 844, -1086, 79, 184, 171)
      + ridge(xx, z, 807, -1328, 73, 151, 164)
    horizon = ridge(xx, z, 574, -1732, 223, 254, 314) + ridge(xx, z, 1125, -1682, 224, 265, 381)
    summits = ridge(xx, z, 462, -1112, 91, 148, 121) + ridge(xx, z, 1040, -966, 102, 172, 141)
      + ridge(xx, z, 990, -1437, 133, 191, 164) + ridge(xx, z, 584, -536, 126, 163, 124)
  }
  const relief = western + eastern + horizon + cliffs + summits
  const ribs = 1 - Math.abs(mountainNoise((x + z * 0.28) * 0.021, (z - x * 0.16) * 0.009) * 2 - 1)
  const cuts = 1 - Math.abs(mountainNoise(x * 0.049 + ribs * 1.6, z * 0.025) * 2 - 1)
  const roughness = (ribs - 0.57) * Math.min(73, relief * 0.27)
    + (cuts - 0.62) * 18 + (mountainNoise(x * 0.108, z * 0.082) - 0.5) * 8
  const mountain = -51 + relief + roughness
  return THREE.MathUtils.lerp(height - 1.05, mountain, THREE.MathUtils.smoothstep(distance, 13, 97))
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

export const bikes: Record<string, BikeSpec> = {
  downhill: { id: 'downhill', name: 'Downhill Pro', role: 'Full-suspension · maximum control', mass: 17.8, pedalForce: 5.4, braking: 9.4, grip: 1.08, stability: 1.18, maxSpeed: 20.5 },
  trail: { id: 'trail', name: 'Trail X', role: 'Hardtail · balanced all-rounder', mass: 14.6, pedalForce: 6.2, braking: 8.2, grip: 1, stability: 1, maxSpeed: 22.5 },
  road: { id: 'road', name: 'Road GT', role: 'Carbon road bike · light and fast', mass: 10.8, pedalForce: 7.1, braking: 7.2, grip: 0.82, stability: 0.78, maxSpeed: 25.5 },
  gravel: { id: 'gravel', name: 'Ghat Gravel', role: 'Drop bar · all-road grip', mass: 12.4, pedalForce: 6.8, braking: 8.3, grip: 0.98, stability: 0.97, maxSpeed: 23.5 },
  classic: { id: 'classic', name: 'Classic Roadster', role: 'Steel frame · fenders and carrier', mass: 15.7, pedalForce: 5.2, braking: 7.6, grip: 0.93, stability: 1.04, maxSpeed: 19.5 },
}

setActiveTrack('araku')

