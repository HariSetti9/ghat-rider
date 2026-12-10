import { MathUtils } from 'three'
import type { BikeSpec, TyreId, Weather } from '../types'
import { ROAD_HALF_WIDTH, START_PROGRESS, railZones, roadFrame, terrainHeightAt, trackLength, tyreGrip, weatherGrip, wrapProgress, yawOf } from './track'

const { clamp, damp, lerp } = MathUtils
export const RIDE_STEP = 1 / 120
export const angleDelta = (to: number, from: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

export interface RideDynamics {
  progress: number
  offset: number
  heading: number
  steer: number
  speed: number
  lean: number
  tyreSlip: number
  skidTime: number
  gradient: number
  metres: number
}

export function makeRide(progress = START_PROGRESS): RideDynamics {
  return { progress, offset: 1.65, heading: 0, steer: 0, speed: 0, lean: 0, tyreSlip: 0, skidTime: 0, gradient: 0, metres: 0 }
}

export function groundHeight(progress: number, offset: number) {
  const { point, side } = roadFrame(progress)
  const absoluteOffset = Math.abs(offset)
  const blend = MathUtils.smoothstep(absoluteOffset, ROAD_HALF_WIDTH + 0.6, ROAD_HALF_WIDTH + 2.3)
  if (blend === 0) return point.y + 0.12
  return lerp(point.y + 0.12, terrainHeightAt(point.x + side.x * offset, point.z + side.z * offset), blend)
}

export function stepRide(ride: RideDynamics, input: { accelerate: boolean, brake: boolean, left: boolean, right: boolean },
  bike: BikeSpec, tyre: TyreId, weather: Weather, sensitivity: number): string | undefined {
  const dt = RIDE_STEP
  const frame = roadFrame(ride.progress)
  const direction = yawOf(frame.tangent)
  const ahead = roadFrame(ride.progress + 3 / trackLength)
  const curvature = angleDelta(yawOf(ahead.tangent), direction) / 3
  const offRoad = MathUtils.smoothstep(Math.abs(ride.offset), ROAD_HALF_WIDTH - 0.15, ROAD_HALF_WIDTH + 1.7)
  const mass = 70 + bike.mass
  const speed = ride.speed
  const compound = offRoad > 0.35 && tyre === 'road' ? 0.8 : tyreGrip(tyre)
  const friction = 9.81 * 0.76 * bike.grip * compound * weatherGrip(weather) * lerp(1, 0.57, offRoad)
  const steerInput = Number(input.left) - Number(input.right)
  ride.steer = damp(ride.steer, steerInput, 7.5, dt)

  const grade = offRoad > 0.08
    ? -(groundHeight(ride.progress + 1.8 / trackLength, ride.offset) - groundHeight(ride.progress, ride.offset)) / 1.8
    : -frame.tangent.y
  ride.gradient = grade * 100

  const gravity = 9.81 * grade
  const power = bike.pedalForce * 56
  const pedal = input.accelerate && !input.brake ? Math.min(2.45, power / (mass * Math.max(2.8, speed))) : 0
  const rolling = lerp(0.14, 0.63, offRoad) + speed * lerp(0.01, 0.033, offRoad)
  const drag = 0.245 * speed * speed / mass
  const steerCurvature = ride.steer * sensitivity * 0.32 / (1 + (speed / 3.9) ** 2)
  // Steering assistance follows the bend and gently straightens the bars when released.
  const assistance = curvature - ride.heading * (1 - Math.abs(ride.steer) * 0.48) * 0.17 * bike.stability
  const lateralDemand = (steerCurvature + assistance) * speed * speed
  const brake = input.brake ? Math.min(bike.braking * 0.69, friction * 0.92) : 0
  const gripReserve = Math.sqrt(Math.max(0.08, friction * friction - brake * brake))
  const lateralForce = clamp(lateralDemand, -gripReserve, gripReserve)
  ride.tyreSlip = damp(ride.tyreSlip, Math.abs(lateralDemand - lateralForce), 9, dt)
  ride.speed = clamp(speed + (gravity + pedal - rolling - drag - brake) * dt, 0, bike.maxSpeed)
  const forward = ride.speed * Math.cos(ride.heading)
  ride.metres += ride.speed * dt
  ride.heading = clamp(ride.heading + (lateralForce / Math.max(speed, 0.8) - curvature * forward) * dt, -1.12, 1.12)
  ride.offset += ride.speed * Math.sin(ride.heading) * dt
  ride.progress = wrapProgress(ride.progress + forward * dt / trackLength)
  ride.lean = damp(ride.lean, clamp(Math.atan2(lateralForce, 9.81), -0.65, 0.65), 8, dt)

  const rail = railZones.some(([start, end, side]) => ride.progress >= start && ride.progress <= end
    && ride.offset * side >= ROAD_HALF_WIDTH + 0.25 && ride.offset * side < ROAD_HALF_WIDTH + 1.2)
  if (rail && speed > 2.2) return 'You clipped the guardrail.'
  if (rail) {
    ride.offset = Math.sign(ride.offset) * (ROAD_HALF_WIDTH + 0.2)
    ride.heading *= -0.25
    ride.speed *= 0.35
  }
  ride.skidTime = ride.tyreSlip > 2.65 && speed > 8.5 ? ride.skidTime + dt : Math.max(0, ride.skidTime - dt * 2)
  if (ride.skidTime > 0.43 * bike.stability) return weather === 'rain' ? 'The wet tyres lost grip.' : 'The tyres lost grip in the turn.'
  const drop = frame.point.y - groundHeight(ride.progress, ride.offset)
  if ((drop > 6 && speed > 2.5) || Math.abs(ride.offset) > 29) return 'You ran out of rideable shoulder.'
}
