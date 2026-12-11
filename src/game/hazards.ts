import { MathUtils } from 'three'
import { ROAD_HALF_WIDTH, trackLength } from './track'
import type { RouteId } from '../types'

export type HazardKind = 'log' | 'deer' | 'tree'
export interface RoadHazard {
  kind: HazardKind
  progress: number
  direction: number
}

export const HAZARD_LAYOUT: Record<RouteId, RoadHazard[]> = {
  araku: [
    { kind: 'log', progress: 0.033, direction: 1 },
    { kind: 'deer', progress: 0.066, direction: -1 },
    { kind: 'tree', progress: 0.109, direction: 1 },
    { kind: 'log', progress: 0.247, direction: -1 },
    { kind: 'deer', progress: 0.345, direction: 1 },
    { kind: 'tree', progress: 0.415, direction: -1 },
  ],
  falls: [
    { kind: 'log', progress: 0.032, direction: -1 },
    { kind: 'deer', progress: 0.065, direction: 1 },
    { kind: 'tree', progress: 0.105, direction: -1 },
    { kind: 'log', progress: 0.215, direction: 1 },
    { kind: 'deer', progress: 0.305, direction: -1 },
    { kind: 'tree', progress: 0.42, direction: 1 },
  ],
}

// The controller advances events on the physics clock. The scene reads the same phase.
export const hazardElapsed = new Map<RoadHazard, number>()
export const hazardDistance = (hazard: RoadHazard, progress: number) => {
  const delta = hazard.progress - progress
  return (delta - Math.round(delta)) * trackLength
}
export const deerOffset = (hazard: RoadHazard, elapsed: number) =>
  hazard.direction * (ROAD_HALF_WIDTH + 3.8) * (1 - 2 * MathUtils.clamp(elapsed / 2.7, 0, 1))
export const treeAngle = (elapsed: number) => Math.PI / 2 * MathUtils.smoothstep(elapsed, 0, 1.35)
export const logHeight = 0.32

export function advanceHazards(hazards: RoadHazard[], progress: number, offset: number, height: number, speed: number, dt: number) {
  let warning = ''
  let warningDistance = Infinity
  let collision: string | undefined
  for (const hazard of hazards) {
    const distance = hazardDistance(hazard, progress)
    if (distance > 100 || distance < -30) {
      hazardElapsed.delete(hazard)
      continue
    }
    let elapsed = hazardElapsed.get(hazard)
    if (elapsed !== undefined || distance >= 0 && distance <= Math.max(16, speed * 2.15)) {
      elapsed = (elapsed ?? 0) + dt
      hazardElapsed.set(hazard, elapsed)
    }
    const animalOffset = hazard.kind === 'deer' && elapsed !== undefined && elapsed < 2.7
      ? deerOffset(hazard, elapsed)
      : undefined
    const fallingTree = hazard.kind === 'tree' && elapsed !== undefined
    const treeReach = (ROAD_HALF_WIDTH + 0.95) * Math.sin(treeAngle(elapsed ?? 0))
    const treeAcross = fallingTree && offset * hazard.direction >= ROAD_HALF_WIDTH + 0.75 - treeReach - 0.45
    if (distance >= -1 && distance < warningDistance) {
      if (hazard.kind === 'log' && distance < Math.max(34, speed * 2.2)) {
        warning = distance < Math.max(0.9, speed * 0.46)
          ? 'HOP NOW · DOUBLE TAP ↑'
          : `LOG AHEAD · ${Math.ceil(distance)} M`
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
      if (hazard.kind === 'log' && Math.abs(distance) < 0.40 && Math.abs(offset) <= ROAD_HALF_WIDTH + 0.1 && height < logHeight) {
        collision = 'You hit a log. Double tap Up just before you reach it.'
      } else if (animalOffset !== undefined && Math.abs(offset - animalOffset) < 0.85) {
        collision = 'A deer crossed your line. Brake and let it pass.'
      } else if (treeAcross) {
        collision = 'A fallen tree blocked your lane. Steer around its tip.'
      }
    }
  }
  return { collision, warning }
}
