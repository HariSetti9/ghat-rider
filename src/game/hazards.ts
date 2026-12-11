import { MathUtils } from 'three'
import { finishProgress, ROAD_HALF_WIDTH, trackLength } from './track'
import type { RouteId } from '../types'

export type HazardKind = 'log' | 'deer' | 'tree'
export interface RoadHazard {
  kind: HazardKind
  progress: number
  direction: number
}

const HAZARD_LAYOUT: Record<RouteId, RoadHazard[]> = {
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

export function makeHazards(route: RouteId, seed: number, endless: boolean): RoadHazard[] {
  const random = MathUtils.seededRandom
  random(seed)
  const end = endless ? 0.97 : finishProgress
  const layout = HAZARD_LAYOUT[route].filter((hazard) => hazard.progress < end - 0.024)
  const last = layout.at(-1)?.progress ?? 0.03
  for (let progress = last + 0.045; progress < end - 0.024; progress += 0.045 + random() * 0.034) {
    const kinds: HazardKind[] = ['log', 'deer', 'tree']
    layout.push({ kind: kinds[Math.floor(random() * kinds.length)], progress, direction: 1 })
  }
  const kinds: HazardKind[] = ['log', 'deer', 'tree']
  return layout.map((hazard, index) => ({
    ...hazard,
    kind: index === 0 || random() < 0.45 ? hazard.kind : kinds[Math.floor(random() * kinds.length)],
    progress: hazard.progress + (random() - 0.5) * 0.012,
    direction: random() < 0.5 ? -1 : 1,
  }))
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
export const logHeight = 0.32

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
    const treeReach = (ROAD_HALF_WIDTH + 0.95) * Math.sin(treeAngle(elapsed ?? 0))
    const treeAcross = fallingTree && offset * hazard.direction >= ROAD_HALF_WIDTH + 0.75 - treeReach - 0.45
    if (distance >= -1 && distance < warningDistance) {
      if (hazard.kind === 'log' && distance < Math.max(34, speed * 2.2)) {
        warning = distance < Math.max(0.9, speed * 0.46)
          ? 'HOP NOW · ↑ + ↓ OR DOUBLE TAP ↑'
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
