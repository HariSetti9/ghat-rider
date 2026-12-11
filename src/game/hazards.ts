import { MathUtils } from 'three'
import { finishProgress, ROAD_HALF_WIDTH, trackLength } from './track'
import type { RouteId } from '../types'

export type HazardKind = 'log' | 'deer' | 'tree'
export interface RoadHazard {
  kind: HazardKind
  progress: number
  direction: number
}

export function makeHazards(route: RouteId, seed: number, endless: boolean): RoadHazard[] {
  const random = MathUtils.seededRandom
  random(route === 'falls' ? seed ^ 0x37e9b2d1 : seed)
  const endMetres = (endless ? 1 : finishProgress) * trackLength
  const layout: RoadHazard[] = []
  let bag: HazardKind[] = []
  for (let metres = 50 + random() * 145; metres < endMetres - 80; metres += 112 + random() * 160) {
    if (!bag.length) bag = ['log', 'log', 'deer', 'tree']
    const [kind] = bag.splice(Math.floor(random() * bag.length), 1)
    layout.push({ kind, progress: metres / trackLength, direction: random() < 0.5 ? -1 : 1 })
  }
  return layout
}

// The controller advances events on the physics clock. The scene reads the same phase.
export const hazardElapsed = new Map<number, number>()
export const hazardDistance = (hazard: RoadHazard, progress: number) => {
  const delta = hazard.progress - progress
  return (delta - Math.round(delta)) * trackLength
}
export const deerOffset = (hazard: RoadHazard, elapsed: number) =>
  hazard.direction * (ROAD_HALF_WIDTH + 3.8) * (1 - 2 * MathUtils.clamp(elapsed / 2.7, 0, 1))
export const treeAngle = (elapsed: number) => Math.PI / 2 * MathUtils.smoothstep(elapsed, 0, 1.35)
export const logHeight = 0.38
export const logInnerEdge = 0.32

export function advanceHazards(hazards: RoadHazard[], progress: number, offset: number, height: number, speed: number, dt: number) {
  let warning = ''
  let warningDistance = Infinity
  let collision: string | undefined
  for (const hazard of hazards) {
    const distance = hazardDistance(hazard, progress)
    if (distance > 100 || distance < -30) {
      hazardElapsed.delete(hazard.progress)
      continue
    }
    let elapsed = hazardElapsed.get(hazard.progress)
    if (elapsed !== undefined || distance >= 0 && distance <= Math.max(16, speed * 2.15)) {
      elapsed = (elapsed ?? 0) + dt
      hazardElapsed.set(hazard.progress, elapsed)
    }
    const animalOffset = hazard.kind === 'deer' && elapsed !== undefined && elapsed < 2.7
      ? deerOffset(hazard, elapsed)
      : undefined
    const fallingTree = hazard.kind === 'tree' && elapsed !== undefined
    const logInLane = hazard.kind === 'log' && offset * hazard.direction >= logInnerEdge - 0.16
    const treeReach = (ROAD_HALF_WIDTH + 0.95) * Math.sin(treeAngle(elapsed ?? 0))
    const treeAcross = fallingTree && offset * hazard.direction >= ROAD_HALF_WIDTH + 0.75 - treeReach - 0.45
    if (distance >= -1 && distance < warningDistance) {
      if (hazard.kind === 'log' && distance < Math.max(34, speed * 2.2)) {
        warning = logInLane && distance < Math.max(0.9, speed * 0.46)
          ? 'HOP NOW · ↑ + ↓ OR DOUBLE TAP ↑'
          : `LOG ${hazard.direction > 0 ? 'LEFT' : 'RIGHT'} · ${Math.max(0, Math.ceil(distance))} M`
        warningDistance = distance
      } else if (animalOffset !== undefined) {
        warning = 'DEER CROSSING · BRAKE'
        warningDistance = distance
      } else if (fallingTree) {
        warning = `FALLEN TREE · KEEP ${hazard.direction > 0 ? 'RIGHT' : 'LEFT'}`
        warningDistance = distance
      }
    }
    if (Math.abs(distance) < 0.82 && speed > 0.3) {
      if (logInLane && Math.abs(distance) < 0.40 && height < logHeight) {
        collision = 'You hit a log. Hop over it or use the open lane.'
      } else if (animalOffset !== undefined && Math.abs(offset - animalOffset) < 0.85) {
        collision = 'A deer crossed your line. Brake and let it pass.'
      } else if (treeAcross) {
        collision = 'A fallen tree blocked your lane. Steer around its tip.'
      }
    }
  }
  return { collision, warning }
}
