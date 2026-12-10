import * as THREE from 'three'
import type { BikeSpec, TyreId, Weather } from '../types'

export const ROUTE_KM = 4.8
export const ROAD_HALF_WIDTH = 5.8

const points = [
  [0, 108, 80], [20, 105, 10], [74, 99, -72], [132, 91, -156],
  [94, 83, -244], [15, 76, -310], [-92, 68, -382], [-142, 61, -470],
  [-78, 54, -548], [36, 49, -610], [138, 43, -692], [122, 38, -780],
  [38, 34, -838], [-72, 29, -905], [-146, 24, -1000], [-94, 20, -1084],
  [18, 16, -1148], [120, 11, -1235], [90, 7, -1330], [5, 3, -1415],
] as const

export const trackCurve = new THREE.CatmullRomCurve3(
  points.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, 'catmullrom', 0.34,
)
export const trackLength = trackCurve.getLength()
export const trackSamples = Array.from({ length: 361 }, (_, i) => trackCurve.getPointAt(i / 360))

export const bikes: Record<string, BikeSpec> = {
  downhill: { id: 'downhill', name: 'Downhill Pro', role: 'Maximum control', mass: 17.8, pedalForce: 5.4, braking: 9.4, grip: 1.08, stability: 1.18, maxSpeed: 20.5 },
  trail: { id: 'trail', name: 'Trail X', role: 'Balanced all-rounder', mass: 14.6, pedalForce: 6.2, braking: 8.2, grip: 1, stability: 1, maxSpeed: 22.5 },
  road: { id: 'road', name: 'Road GT', role: 'Fast, unforgiving', mass: 10.8, pedalForce: 7.1, braking: 7.2, grip: 0.82, stability: 0.78, maxSpeed: 25.5 },
}

export function tyreGrip(tyre: TyreId) {
  return tyre === 'grip' ? 1.12 : tyre === 'road' ? 0.88 : 1
}

export function weatherGrip(weather: Weather) {
  return weather === 'rain' ? 0.7 : weather === 'fog' ? 0.92 : 1
}

export function roadFrame(progress: number) {
  const p = THREE.MathUtils.clamp(progress, 0, 1)
  const point = trackCurve.getPointAt(p)
  const tangent = trackCurve.getTangentAt(p).normalize()
  const side = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize()
  return { point, tangent, side }
}

export function terrainHeightAt(x: number, z: number) {
  let closest = trackSamples[0]
  let minSq = Infinity
  for (let i = 0; i < trackSamples.length; i += 3) {
    const p = trackSamples[i]
    const d = (p.x - x) ** 2 + (p.z - z) ** 2
    if (d < minSq) { minSq = d; closest = p }
  }
  const distance = Math.sqrt(minSq)
  const noise = Math.sin(x * 0.031 + z * 0.008) * 5.2
    + Math.sin(x * 0.009 - z * 0.021) * 8.4
    + Math.cos((x + z) * 0.014) * 3.6
  const mountain = closest.y - 4 + noise + Math.max(0, distance - 28) * 0.065
  if (distance < 22) {
    const blend = THREE.MathUtils.smoothstep(distance, 6.8, 22)
    return THREE.MathUtils.lerp(closest.y - 0.48, mountain, blend)
  }
  return mountain
}
