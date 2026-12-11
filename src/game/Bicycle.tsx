import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useGameStore } from '../store/useGameStore'
import { bikes, finishProgress, ROAD_HALF_WIDTH, roadFrame, ROUTE_KM, START_PROGRESS, terrainHeightAt, trackLength, yawOf } from './track'
import { BikeModel, type BikeMotion } from './BikeModel'
import { angleDelta, contactOffset, groundHeight, makeRide, RIDE_STEP, stepRide, tryHop, tryWheelLift } from './dynamics'
import { advanceHazards, makeHazards, hazardElapsed } from './hazards'
import { localRider, roomStart } from './riderPose'

export function BicycleController() {
  const group = useRef<THREE.Group>(null)
  const cameraMode = useGameStore((s) => s.cameraMode)
  const recoveryNonce = useGameStore((s) => s.recoveryNonce)
  const screen = useGameStore((s) => s.screen)
  const color = useGameStore((s) => s.bikeColor)
  const tyre = useGameStore((s) => s.tyre)
  const selectedBike = useGameStore((s) => s.selectedBike)
  const night = useGameStore((s) => s.settings.weather === 'night' || s.settings.weather === 'aurora')
  const { camera } = useThree()
  const phoneAnchor = useRef<THREE.Group>(null)
  const handledTrick = useRef(0)
  const handledHop = useRef(0)
  const hazardWarning = useRef('')
  const rideHazards = useRef<ReturnType<typeof makeHazards>>([])
  const ride = useRef(makeRide())
  const elapsed = useRef(0)
  const reportTimer = useRef(0)
  const fall = useRef(0)
  const crashSlide = useRef(0)
  const lap = useRef(1)
  const peakSpeed = useRef(0)
  const smoothYaw = useRef(0)
  const smoothPitch = useRef(0)
  const headRoll = useRef(0)
  const suspension = useRef(0)
  const motion = useRef<BikeMotion>({ speed: 0, lean: 0, steer: 0, pedal: false, brake: false, lift: 0, landing: 0, forkCompression: 0, rearCompression: 0 })
  const cameraPosition = useMemo(() => new THREE.Vector3(), [])
  const cockpitOffset = useMemo(() => new THREE.Vector3(), [])
  const cameraUp = useMemo(() => new THREE.Vector3(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])
  const headingVector = useMemo(() => new THREE.Vector3(), [])
  const vertical = useRef(0)
  const resetPresentation = useRef(true)

  useEffect(() => {
    const { telemetry, endless, routeId, hazardSeed } = useGameStore.getState()
    rideHazards.current = makeHazards(routeId, hazardSeed, endless)
    const circuitEnd = endless ? 1 : finishProgress
    const progress = telemetry.checkpoint === 0 ? START_PROGRESS : telemetry.checkpoint * circuitEnd / 5
    const slot = endless ? roomStart.slot : 0
    ride.current = makeRide(progress + Math.floor(slot / 2) * 3.25 / trackLength)
    if (slot % 2 === 1) ride.current.offset = -1.65
    ride.current.metres = telemetry.distance * 1000
    lap.current = telemetry.lap
    peakSpeed.current = telemetry.peakSpeed
    const { tangent } = roadFrame(ride.current.progress)
    vertical.current = groundHeight(ride.current.progress, ride.current.offset)
    resetPresentation.current = true
    smoothYaw.current = yawOf(tangent)
    smoothPitch.current = Math.asin(tangent.y)
    headRoll.current = suspension.current = 0
    elapsed.current = 0
    reportTimer.current = 0
    fall.current = 0
    crashSlide.current = 0
    handledTrick.current = 0
    handledHop.current = useGameStore.getState().hopRequest
    hazardWarning.current = ''
    hazardElapsed.clear()
  }, [recoveryNonce])

  useFrame((_, rawDt) => {
    if (!group.current) return
    const dt = Math.min(rawDt, 0.1)
    const store = useGameStore.getState()
    const bike = bikes[store.selectedBike]
    const active = screen === 'playing' && store.status === 'riding'
    const fullSpeed = store.rideMode === 'full-speed'
    const current = ride.current
    let finished = false
    if (active) {
      if (handledHop.current !== store.hopRequest) {
        handledHop.current = store.hopRequest
        tryHop(current)
      }
      const held = store.trick?.held ? store.trick.wheel : null
      if (store.trick && (store.trick.id !== handledTrick.current || (held && !current.manoeuvre))) {
        handledTrick.current = store.trick.id
        tryWheelLift(current, store.trick.wheel, bike, store.settings.weather)
      }
      elapsed.current += dt
      while (elapsed.current >= RIDE_STEP) {
        elapsed.current -= RIDE_STEP
        const before = current.progress
        const handlingCrash = stepRide(current, store.input, bike, store.tyre, store.settings.weather, store.settings.steeringSensitivity, held, fullSpeed)
        const hazard = advanceHazards(rideHazards.current, current.progress, current.offset, current.airHeight, current.speed, RIDE_STEP)
        hazardWarning.current = hazard.warning
        const crash = handlingCrash ?? hazard.collision
        if (crash) {
          crashSlide.current = current.speed
          fall.current = 0.001
          store.crash(crash)
          break
        }
        if (store.endless && current.progress < before - 0.5) lap.current++
        if (!store.endless && current.progress >= finishProgress) {
          finished = true
          current.progress = finishProgress
          break
        }
      }
      peakSpeed.current = Math.max(peakSpeed.current, current.speed * 3.6)
    } else if (screen === 'playing' && store.status === 'crashed') {
      fall.current += dt
      crashSlide.current = THREE.MathUtils.damp(crashSlide.current, 0, 3.8, dt)
      current.progress = Math.min(store.endless ? 0.99999 : finishProgress, current.progress + crashSlide.current * dt / trackLength)
      const edge = ROAD_HALF_WIDTH - 0.3
      current.offset = THREE.MathUtils.clamp(current.offset + crashSlide.current * Math.sin(current.heading) * dt, -edge, edge)
      current.speed = crashSlide.current
      current.lift = THREE.MathUtils.damp(current.lift, 0, 4.6, dt)
      current.airHeight = THREE.MathUtils.damp(current.airHeight, 0, 12, dt)
    }

    if (active) {
      reportTimer.current -= dt
      const liftChanged = Math.sign(Math.abs(current.lift) > 0.09 ? current.lift : 0)
        !== Math.sign(Math.abs(store.telemetry.lift) > 0.09 ? store.telemetry.lift : 0)
      if (reportTimer.current <= 0 || finished || liftChanged || hazardWarning.current !== store.telemetry.hazardWarning) {
        const progress = current.progress / (store.endless ? 1 : finishProgress)
        store.setTelemetry({
          speed: current.speed * 3.6,
          hazardWarning: hazardWarning.current,
          distance: current.metres / 1000,
          remaining: Math.max(0, (1 - progress) * ROUTE_KM),
          progress: Math.min(progress, 1),
          gradient: current.gradient,
          checkpoint: Math.min(4, Math.floor(progress * 5)),
          lean: current.lean,
          lap: lap.current,
          peakSpeed: peakSpeed.current,
          lift: current.lift,
        })
        reportTimer.current = 0.10
      }
      if (finished) store.finish()
    }

    const progress = screen === 'playing' ? current.progress : screen === 'garage' ? 0.012 : 0.021
    const { point, tangent, side } = roadFrame(progress)
    const offset = screen === 'playing' ? current.offset : 1.45
    const yaw = yawOf(tangent) + (screen === 'playing' ? current.heading : 0)
    const ridePosition = point.addScaledVector(side, offset)
    const surface = groundHeight(progress, offset)
    const fallTilt = Math.min(1.45, fall.current * 2.8)
    const lean = screen === 'playing' ? current.lean : 0
    const airHeight = screen === 'playing' ? current.airHeight : 0
    const airPitch = airHeight * THREE.MathUtils.clamp(current.airVelocity * 0.022, -0.08, 0.08)
    const lift = screen === 'playing' ? current.lift + airPitch : 0
    const cockpit = screen === 'playing' && cameraMode !== 'third'
    const bodyYaw = cockpit ? yawOf(tangent) + current.heading * 0.4 : yaw
    const followCockpit = cockpit && !resetPresentation.current && !fallTilt
    vertical.current = followCockpit ? THREE.MathUtils.damp(vertical.current, surface, 13, dt) : surface
    ridePosition.y = vertical.current + contactOffset(lift) + airHeight
    // Smooth the visible pose between physics steps, with the camera sharing the same pose.
    if (followCockpit) {
      const blend = 1 - Math.exp(-24 * dt)
      ridePosition.x = THREE.MathUtils.lerp(group.current.position.x, ridePosition.x, blend)
      ridePosition.z = THREE.MathUtils.lerp(group.current.position.z, ridePosition.z, blend)
    }
    group.current.position.copy(ridePosition)
    const bodyPitch = Math.asin(tangent.y) + lift + fallTilt * 0.2
    const bodyRoll = fallTilt ? (current.offset < 0 ? -fallTilt : fallTilt) : cockpit ? 0 : lean
    if (followCockpit) {
      group.current.rotation.set(
        THREE.MathUtils.damp(group.current.rotation.x, bodyPitch, 10, dt),
        group.current.rotation.y + angleDelta(bodyYaw, group.current.rotation.y) * (1 - Math.exp(-18 * dt)),
        THREE.MathUtils.damp(group.current.rotation.z, bodyRoll, 10, dt), 'YXZ')
    } else {
      group.current.rotation.set(bodyPitch, bodyYaw, bodyRoll, 'YXZ')
    }
    resetPresentation.current = false

    motion.current = {
      speed: screen === 'playing' ? current.speed : 0,
      steer: screen === 'playing' ? current.steer : 0,
      lean,
      pedal: active && store.input.accelerate,
      brake: active && store.input.brake,
      lift,
      landing: active ? current.landing : 0,
      forkCompression: active ? current.forkCompression : 0,
      rearCompression: active ? current.rearCompression : 0,
    }
    if (screen !== 'playing') return
    Object.assign(localRider, {
      ...motion.current, progress, offset, heading: current.heading, fall: fallTilt, airHeight,
    })
    const phone = cameraMode === 'phone'
    const { clamp, damp, smoothstep } = THREE.MathUtils
    const rolling = smoothstep(current.speed, 0.3, 4)
    const feedback = store.settings.motionEffects ? store.settings.cameraShake * rolling : 0
    const lookAhead = roadFrame(progress + (1.6 + current.speed * 0.26) / trackLength)
    const anticipation = clamp(angleDelta(yawOf(lookAhead.tangent), yawOf(tangent)), -0.38, 0.38) * rolling * 0.25
    smoothYaw.current += angleDelta(yaw + anticipation, smoothYaw.current) * (1 - Math.exp(-dt * (cockpit ? 12 : 7)))
    const grade = Math.asin(tangent.y * 0.77 + lookAhead.tangent.y * 0.23)
    smoothPitch.current = damp(smoothPitch.current, grade, 6.5, dt)
    const pitchChange = lookAhead.tangent.y - tangent.y
    const travel = feedback * (clamp(pitchChange * 0.32, -0.031, 0.031) - current.landing * 0.065)
    suspension.current = damp(suspension.current, travel, travel < suspension.current ? 16 : 7, dt)
    const rollTarget = store.settings.motionEffects ? lean * (cockpit ? -0.20 : -0.10) : 0
    headRoll.current = damp(headRoll.current, rollTarget, 7, dt)
    headingVector.set(-Math.sin(smoothYaw.current), 0, -Math.cos(smoothYaw.current))
    if (cockpit) {
      cockpitOffset.set(0, (phone ? 1.53 : 1.48) - fallTilt * 0.59, phone ? 0.59 : 0.49)
      cameraPosition.copy(ridePosition).add(cockpitOffset.applyQuaternion(group.current.quaternion))
    } else {
      cameraPosition.copy(ridePosition).addScaledVector(headingVector, -4.65).addScaledVector(side, -lean * 0.55)
      cameraPosition.y += 2.65 + suspension.current
      lookTarget.copy(ridePosition).addScaledVector(headingVector, 4.4)
      lookTarget.y += 0.91 + smoothPitch.current * 3
    }
    if (!cockpit || fallTilt) {
      cameraPosition.y = Math.max(cameraPosition.y, terrainHeightAt(cameraPosition.x, cameraPosition.z) + 0.22)
    }
    const cameraBlend = cockpit || camera.position.distanceToSquared(cameraPosition) > 140 ? 1 : 1 - Math.exp(-dt * 7)
    camera.position.lerp(cameraPosition, cameraBlend)
    if (cockpit) {
      lookTarget.copy(camera.position).add(cockpitOffset.set(0, phone ? -1.32 : -0.99, -15)
        .applyQuaternion(group.current.quaternion))
      camera.up.copy(cameraUp.set(0, 1, 0).applyQuaternion(group.current.quaternion))
    } else {
      const roll = headRoll.current
      camera.up.set(Math.cos(smoothYaw.current) * Math.sin(roll), Math.cos(roll), -Math.sin(smoothYaw.current) * Math.sin(roll))
    }
    camera.lookAt(lookTarget)
    if (camera instanceof THREE.PerspectiveCamera) {
      const speedFov = !cockpit && store.settings.motionEffects ? Math.min(fullSpeed ? 8 : 3.2, current.speed * 0.23) : 0
      camera.fov = cockpit ? 59 : damp(camera.fov, 59 + speedFov, 3, dt)
      camera.updateProjectionMatrix()
    }
  })

  return <group ref={group}><BikeModel color={color} tyre={tyre} bikeId={selectedBike} motion={motion}
    garage={screen === 'garage'} cockpit={screen === 'playing' && cameraMode !== 'third'}
    phoneAnchor={screen === 'playing' && cameraMode !== 'third' ? phoneAnchor : undefined} headlight={night} /></group>
}
