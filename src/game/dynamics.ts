import { MathUtils } from 'three'
import type { BikeSpec, TyreId, Weather, WheelLift } from '../types'
import { ROAD_HALF_WIDTH, START_PROGRESS, asphaltHeight, railZones, roadCamber, roadFrame, roadSurfaceBump, terrainHeightAt, trackLength, tyreGrip, weatherGrip, wrapProgress, yawOf } from './track'

const { clamp, damp, lerp } = MathUtils
export const RIDE_STEP = 1 / 120
export const angleDelta = (to: number, from: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

export interface RideDynamics {
  progress: number
  offset: number
  heading: number
  lateralSpeed: number
  steer: number
  speed: number
  lean: number
  tyreSlip: number
  skidTime: number
  gradient: number
  metres: number
  lift: number
  liftVelocity: number
  landing: number
  forkCompression: number
  rearCompression: number
  airHeight: number
  airVelocity: number
  manoeuvre: { wheel: WheelLift; time: number; peak: number } | null
}

export function makeRide(progress = START_PROGRESS): RideDynamics {
  return {
    progress, offset: 1.65, heading: 0, lateralSpeed: 0, steer: 0, speed: 0, lean: 0,
    tyreSlip: 0, skidTime: 0, gradient: 0, metres: 0,
    lift: 0, liftVelocity: 0, landing: 0, forkCompression: 0, rearCompression: 0,
    airHeight: 0, airVelocity: 0, manoeuvre: null,
  }
}

// The chassis rotates about the axle that still supports the bike.
export const contactOffset = (lift: number) => 0.622 * Math.abs(Math.sin(lift))

export function tryHop(ride: RideDynamics) {
  if (ride.airHeight > 0 || ride.airVelocity > 0 || ride.speed < 1.2 || Math.abs(ride.offset) >= ROAD_HALF_WIDTH) return
  ride.manoeuvre = null
  ride.lift = 0
  ride.liftVelocity = 0
  ride.airVelocity = 5.1
}

export function groundHeight(progress: number, offset: number) {
  const { point, side } = roadFrame(progress)
  const absoluteOffset = Math.abs(offset)
  const blend = MathUtils.smoothstep(absoluteOffset, ROAD_HALF_WIDTH + 0.6, ROAD_HALF_WIDTH + 2.3)
  const tarmac = asphaltHeight(point.y, offset, roadCamber(progress)) + roadSurfaceBump(progress, offset) + 0.12
  if (blend === 0) return tarmac
  return lerp(tarmac, terrainHeightAt(point.x + side.x * offset, point.z + side.z * offset), blend)
}

export function tryWheelLift(ride: RideDynamics, wheel: WheelLift, bike: BikeSpec, weather: Weather) {
  const front = wheel === 'front'
  const minimum = front ? 0.95 : 1.25
  const maximum = front ? 15.8 : 13.3
  if (ride.manoeuvre || ride.lift * (front ? -1 : 1) > 0.09 || ride.speed < minimum || ride.speed > maximum ||
    Math.abs(ride.offset) > ROAD_HALF_WIDTH - 0.25 || Math.abs(ride.lean) > 0.35) return false
  const grip = weatherGrip(weather)
  const peak = (front ? 0.50 : -0.37) * (0.85 + bike.stability * 0.15) * lerp(0.64, 1.0, grip)
  ride.manoeuvre = { wheel, time: 0, peak }
  return true
}

function updateWheelContact(ride: RideDynamics, cancel: boolean, held: WheelLift | null) {
  const trick = ride.manoeuvre
  let target = 0
  if (trick) {
    trick.time += RIDE_STEP
    const front = trick.wheel === 'front'
    if (cancel || ride.speed < (front ? 0.72 : 0.96) || ride.speed > (front ? 17.2 : 14.4)
      || (held !== trick.wheel && trick.time >= 0.25)) {
      ride.manoeuvre = null
    } else {
      target = trick.peak
    }
  }
  ride.liftVelocity += ((target - ride.lift) * (target ? 520 : 260) - ride.liftVelocity * (target ? 38 : 27)) * RIDE_STEP
  const previous = Math.abs(ride.lift)
  ride.lift = clamp(ride.lift + ride.liftVelocity * RIDE_STEP, -0.50, 0.62)
  if (previous >= 0.055 && Math.abs(ride.lift) < 0.055 && !ride.manoeuvre) {
    ride.landing = clamp(Math.abs(ride.liftVelocity) * 0.5, 0.08, 0.8)
  }
  ride.landing = damp(ride.landing, 0, 6.5, RIDE_STEP)
}

export function stepRide(ride: RideDynamics, input: { accelerate: boolean, brake: boolean, left: boolean, right: boolean },
  bike: BikeSpec, tyre: TyreId, weather: Weather, sensitivity: number, held: WheelLift | null, fullSpeed: boolean): string | undefined {
  const dt = RIDE_STEP
  const frame = roadFrame(ride.progress)
  const direction = yawOf(frame.tangent)
  const turnLook = lerp(2.2, 6.0, clamp(ride.speed / 18, 0, 1))
  const ahead = roadFrame(ride.progress + turnLook / trackLength)
  const curvature = angleDelta(yawOf(ahead.tangent), direction) / turnLook
  const offRoad = MathUtils.smoothstep(Math.abs(ride.offset), ROAD_HALF_WIDTH - 0.15, ROAD_HALF_WIDTH + 1.7)
  const mass = 70 + bike.mass
  const airborne = ride.airHeight > 0 || ride.airVelocity > 0
  if (airborne) {
    ride.airVelocity -= 12.5 * dt
    ride.airHeight = Math.max(0, ride.airHeight + ride.airVelocity * dt)
    if (ride.airHeight === 0) {
      ride.landing = clamp(-ride.airVelocity * 0.14, 0, 0.7)
      ride.airVelocity = 0
    }
  }
  const compound = offRoad > 0.35 && tyre === 'road' ? 0.8 : tyreGrip(tyre)
  const friction = 9.81 * 0.76 * bike.grip * compound * weatherGrip(weather) * lerp(1, 0.57, offRoad)
  const steerInput = Number(input.left) - Number(input.right)
  ride.steer = damp(ride.steer, steerInput, 7.5, dt)
  updateWheelContact(ride, airborne || offRoad > 0.24 || Math.abs(ride.lean) > 0.45 || (input.brake && ride.manoeuvre?.wheel === 'front'), held)
  const oneWheel = MathUtils.smoothstep(Math.abs(ride.lift), 0.045, 0.32)

  const grade = offRoad > 0.08
    ? -(groundHeight(ride.progress + 1.8 / trackLength, ride.offset) - groundHeight(ride.progress, ride.offset)) / 1.8
    : -frame.tangent.y
  ride.gradient = grade * 100

  const gravity = 9.81 * grade
  // Give each turn a speed budget, including enough distance to slow for the next bend.
  const bendGrip = friction * (steerInput === 0 ? 1.2 : 0.9)
  const localBendSpeed = Math.sqrt(bendGrip / Math.max(0.001, Math.abs(curvature)))
  let cornerSpeed = Math.min(localBendSpeed, bike.maxSpeed * (fullSpeed ? 1.64 : 1.26))
  let previousYaw = direction
  const lookDistance = clamp(ride.speed * ride.speed / 9, 24, 112)
  for (let distance = 8; distance <= lookDistance; distance += 8) {
    const nextYaw = yawOf(roadFrame(ride.progress + distance / trackLength).tangent)
    const bend = Math.abs(angleDelta(nextYaw, previousYaw)) / 8
    const bendSpeedSquared = bendGrip / Math.max(0.001, bend)
    cornerSpeed = Math.min(cornerSpeed, Math.sqrt(bendSpeedSquared + 9 * (distance - 8)))
    previousYaw = nextYaw
  }
  const speed = Math.min(ride.speed, cornerSpeed + 0.8)
  const power = bike.pedalForce * 180
  const pedal = input.accelerate && !input.brake && !airborne
    ? Math.min(fullSpeed ? 5.3 : 3.55, power / (mass * Math.max(2.8, speed)) + (fullSpeed ? 3.45 : 1.20))
    : 0
  const rolling = lerp(0.14, 0.63, offRoad) + speed * lerp(0.01, 0.033, offRoad)
  const drag = (fullSpeed ? 0.155 : 0.185) * speed * speed / mass
  const roadEdge = ROAD_HALF_WIDTH - 0.55
  const edgeRoom = roadEdge - steerInput * ride.offset
  // An arrow requests sideways speed relative to the road, even through a bend.
  const targetLateralSpeed = steerInput * Math.min(speed * 0.38, 3.4)
    * sensitivity * MathUtils.smoothstep(edgeRoom, 0, 1.15)
  const steeringDemand = (targetLateralSpeed - ride.lateralSpeed) * 8
  const curveDemand = curvature * speed * speed
  const rearLift = ride.manoeuvre?.wheel === 'rear' ? ride.manoeuvre : null
  const pivotBrake = rearLift && rearLift.time < 0.16 ? 2.1 : 0
  const braking = airborne ? 0 : input.brake && !rearLift ? bike.braking * 0.82 : pivotBrake
  const frontLift = ride.lift > 0 ? oneWheel : 0
  const rearWheelLift = ride.lift < 0 ? oneWheel : 0
  const loadTransfer = clamp(braking * 0.86 / (9.81 * 2.05), 0, 0.34)
  const frontLoad = clamp(0.44 + loadTransfer - frontLift * 0.25 + rearWheelLift * 0.12, 0.18, 0.82)
  const landingGrip = 1 - clamp(ride.landing * 0.20, 0, 0.18)
  const frontGrip = friction * frontLoad / 0.44 * (1 - frontLift) * landingGrip
  const rearGrip = friction * (1 - frontLoad) / 0.56 * (1 - rearWheelLift) * landingGrip
  const frontBrakeBias = rearLift ? 1 : 0.72
  const frontBrake = Math.min(braking * frontBrakeBias, frontGrip * 0.94)
  const rearBrake = Math.min(braking * (1 - frontBrakeBias), rearGrip * 0.94)
  const brake = frontBrake + rearBrake
  const corneringFrontShare = clamp(0.58 + loadTransfer * 0.30, 0.56, 0.70)
  const frontLateralLimit = Math.sqrt(Math.max(0, frontGrip * frontGrip - frontBrake * frontBrake))
  const rearLateralLimit = Math.sqrt(Math.max(0, rearGrip * rearGrip - rearBrake * rearBrake))
  const lateralLimit = Math.min(frontLateralLimit / corneringFrontShare, rearLateralLimit / (1 - corneringFrontShare))
  const availableSteering = Math.max(0, lateralLimit - Math.abs(curveDemand))
  const lateralDemand = curveDemand + clamp(steeringDemand, -availableSteering, availableSteering) * (airborne ? 0.1 : 1)
  const frontLateral = clamp(lateralDemand * corneringFrontShare, -frontLateralLimit, frontLateralLimit)
  const rearLateral = clamp(lateralDemand * (1 - corneringFrontShare), -rearLateralLimit, rearLateralLimit)
  const lateralForce = frontLateral + rearLateral
  ride.tyreSlip = damp(ride.tyreSlip, Math.abs(lateralDemand - lateralForce), 9, dt)
  ride.speed = clamp(speed + (gravity + pedal - rolling - drag - brake) * dt, 0, cornerSpeed)
  if (steerInput === 0) {
    // Stop changing lanes on release while letting the visible bike straighten smoothly.
    ride.lateralSpeed = 0
    ride.heading = damp(ride.heading, 0, 12, dt)
  } else {
    const movingWithInput = ride.lateralSpeed * steerInput > 0
    const response = (6 + clamp(availableSteering, 0, 4)) * (airborne ? 0.4 : 1 - oneWheel * 0.4)
    ride.lateralSpeed = damp(movingWithInput ? ride.lateralSpeed : 0, targetLateralSpeed, response, dt)
    const nextOffset = ride.offset + ride.lateralSpeed * dt
    // Use the existing road edge as the hard limit. The softer target leaves tire clearance.
    const boundedOffset = clamp(nextOffset, -ROAD_HALF_WIDTH + 0.3, ROAD_HALF_WIDTH - 0.3)
    if (boundedOffset !== nextOffset) ride.lateralSpeed = 0
    ride.offset = boundedOffset
    const visualHeading = Math.atan2(ride.lateralSpeed, Math.max(5, ride.speed))
    ride.heading = damp(ride.heading, visualHeading, 11, dt)
  }
  const forward = Math.sqrt(Math.max(0, ride.speed * ride.speed - ride.lateralSpeed * ride.lateralSpeed))
  ride.metres += ride.speed * dt
  ride.progress = wrapProgress(ride.progress + forward * dt / trackLength)
  ride.lean = damp(ride.lean, clamp(Math.atan2(lateralForce, 9.81) - roadCamber(ride.progress), -0.65, 0.65), 8, dt)

  const sample = 0.48
  const beforeBump = offRoad > 0.20 ? groundHeight(ride.progress - sample / trackLength, ride.offset) : roadSurfaceBump(ride.progress - sample / trackLength, ride.offset)
  const centerBump = offRoad > 0.20 ? groundHeight(ride.progress, ride.offset) : roadSurfaceBump(ride.progress, ride.offset)
  const afterBump = offRoad > 0.20 ? groundHeight(ride.progress + sample / trackLength, ride.offset) : roadSurfaceBump(ride.progress + sample / trackLength, ride.offset)
  const surfaceAcceleration = clamp(Math.abs((afterBump - 2 * centerBump + beforeBump) / (sample * sample)) * speed * speed, 0, 18)
  const bumpCompression = clamp(surfaceAcceleration / 30, 0, 0.44)
  ride.forkCompression = damp(ride.forkCompression,
    clamp(braking * 0.044 + bumpCompression * 0.68 + ride.landing * 0.24, 0, 0.52), 18, dt)
  ride.rearCompression = damp(ride.rearCompression,
    clamp(braking * 0.020 + bumpCompression + ride.landing * 0.36 + pedal * 0.035, 0, 0.44), 15, dt)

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
