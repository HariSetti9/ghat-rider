import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useGameStore } from '../store/useGameStore'
import { bikes, finishProgress, roadFrame, ROUTE_KM, START_PROGRESS, terrainHeightAt, trackLength, yawOf } from './track'
import { rideAudio } from './audio'
import { BikeModel, type BikeMotion } from './BikeModel'
import { angleDelta, contactOffset, groundHeight, makeRide, RIDE_STEP, stepRide, tryWheelLift } from './dynamics'
import { localRider, phoneMount, roomStart } from './riderPose'

export function BicycleController() {
  const group = useRef<THREE.Group>(null)
  const cameraMode = useGameStore((s) => s.cameraMode)
  const recoveryNonce = useGameStore((s) => s.recoveryNonce)
  const screen = useGameStore((s) => s.screen)
  const color = useGameStore((s) => s.bikeColor)
  const tyre = useGameStore((s) => s.tyre)
  const night = useGameStore((s) => s.settings.weather === 'night' || s.settings.weather === 'aurora')
  const { camera, size } = useThree()
  const phoneAnchor = useRef<THREE.Group>(null)
  const handledTrick = useRef(0)
  const ride = useRef(makeRide())
  const elapsed = useRef(0)
  const reportTimer = useRef(0)
  const brakeTimer = useRef(0)
  const fall = useRef(0)
  const crashSlide = useRef(0)
  const lap = useRef(1)
  const peakSpeed = useRef(0)
  const smoothYaw = useRef(0)
  const smoothPitch = useRef(0)
  const motion = useRef<BikeMotion>({ speed: 0, lean: 0, steer: 0, pedal: false, brake: false, lift: 0, landing: 0 })
  const cameraPosition = useMemo(() => new THREE.Vector3(), [])
  const projection = useMemo(() => new THREE.Vector3(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])
  const headingVector = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    const { telemetry, endless } = useGameStore.getState()
    const circuitEnd = endless ? 1 : finishProgress
    const progress = telemetry.checkpoint === 0 ? START_PROGRESS : telemetry.checkpoint * circuitEnd / 5
    const slot = endless ? roomStart.slot : 0
    ride.current = makeRide(progress + Math.floor(slot / 2) * 3.25 / trackLength)
    if (slot % 2 === 1) ride.current.offset = -1.65
    ride.current.metres = telemetry.distance * 1000
    lap.current = telemetry.lap
    peakSpeed.current = telemetry.peakSpeed
    smoothYaw.current = yawOf(roadFrame(ride.current.progress).tangent)
    elapsed.current = 0
    reportTimer.current = 0
    fall.current = 0
    crashSlide.current = 0
    handledTrick.current = 0
  }, [recoveryNonce])

  useFrame((state, rawDt) => {
    if (!group.current) return
    const dt = Math.min(rawDt, 0.1)
    const store = useGameStore.getState()
    const bike = bikes[store.selectedBike]
    const active = screen === 'playing' && store.status === 'riding'
    const current = ride.current
    let finished = false
    if (active) {
      if (store.trick && store.trick.id !== handledTrick.current) {
        handledTrick.current = store.trick.id
        tryWheelLift(current, store.trick.wheel, bike, store.settings.weather)
      }
      elapsed.current += dt
      while (elapsed.current >= RIDE_STEP) {
        elapsed.current -= RIDE_STEP
        const before = current.progress
        const crash = stepRide(current, store.input, bike, store.tyre, store.settings.weather, store.settings.steeringSensitivity)
        if (crash) {
          crashSlide.current = current.speed
          fall.current = 0.001
          store.crash(crash)
          rideAudio.crash(Math.max(0.55, current.speed / 9))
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
      brakeTimer.current -= dt
      if (brakeTimer.current <= 0 && (store.input.brake || current.tyreSlip > 1.3) && current.speed > 5) {
        rideAudio.brake(Math.min(0.85, current.speed / bike.maxSpeed))
        brakeTimer.current = 0.19
      }
      rideAudio.update(current.speed, store.input.accelerate)
    } else if (screen === 'playing' && store.status === 'crashed') {
      fall.current += dt
      crashSlide.current = THREE.MathUtils.damp(crashSlide.current, 0, 3.8, dt)
      current.progress = Math.min(store.endless ? 0.99999 : finishProgress, current.progress + crashSlide.current * dt / trackLength)
      current.offset += crashSlide.current * Math.sin(current.heading) * dt
      current.speed = crashSlide.current
      current.lift = THREE.MathUtils.damp(current.lift, 0, 4.6, dt)
    } else {
      rideAudio.update(0, false)
    }

    if (active) {
      reportTimer.current -= dt
      if (reportTimer.current <= 0 || finished) {
        const progress = current.progress / (store.endless ? 1 : finishProgress)
        store.setTelemetry({
          speed: current.speed * 3.6,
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
    ridePosition.y = groundHeight(progress, offset)
    const fallTilt = Math.min(1.45, fall.current * 2.8)
    const lean = screen === 'playing' ? current.lean : 0
    const lift = screen === 'playing' ? current.lift : 0
    ridePosition.y += contactOffset(lift)
    group.current.position.copy(ridePosition)
    group.current.rotation.set(Math.asin(tangent.y) + lift + fallTilt * 0.2, yaw,
      fallTilt ? (current.offset < 0 ? -fallTilt : fallTilt) : lean, 'YXZ')

    motion.current = {
      speed: screen === 'playing' ? current.speed : 0,
      steer: screen === 'playing' ? current.steer : 0,
      lean,
      pedal: active && store.input.accelerate,
      brake: active && store.input.brake,
      lift,
      landing: active ? current.landing : 0,
    }
    if (screen !== 'playing') return
    Object.assign(localRider, {
      ...motion.current, progress, offset, heading: current.heading, fall: fallTilt,
    })
    const cockpit = cameraMode !== 'third'
    const phone = cameraMode === 'phone'
    smoothYaw.current += angleDelta(yaw, smoothYaw.current) * (1 - Math.exp(-dt * (cockpit ? 17 : 7)))
    smoothPitch.current = THREE.MathUtils.damp(smoothPitch.current, tangent.y, 8, dt)
    headingVector.set(-Math.sin(smoothYaw.current), 0, -Math.cos(smoothYaw.current))
    const shake = store.settings.motionEffects ? store.settings.cameraShake : 0
    const bump = Math.sin(state.clock.elapsedTime * 32) * shake * Math.min(0.013, current.speed * 0.001) - current.landing * shake * 0.035
    if (cockpit) {
      cameraPosition.copy(ridePosition).addScaledVector(headingVector, phone ? -0.76 : -0.49)
      cameraPosition.y += (phone ? 1.60 : 1.47) + bump - fallTilt * 0.59 + lift * 0.24
      lookTarget.copy(cameraPosition).addScaledVector(headingVector, 15)
      lookTarget.y += smoothPitch.current * 13 - (phone ? 1.85 : 1.0) - fallTilt * 0.9 + lift * 1.2
    } else {
      cameraPosition.copy(ridePosition).addScaledVector(headingVector, -4.65).addScaledVector(side, -lean * 0.55)
      cameraPosition.y += 2.65 + bump
      lookTarget.copy(ridePosition).addScaledVector(headingVector, 4.4)
      lookTarget.y += 0.91 + smoothPitch.current * 3
    }
    cameraPosition.y = Math.max(cameraPosition.y, terrainHeightAt(cameraPosition.x, cameraPosition.z) + 0.22)
    const cameraBlend = camera.position.distanceToSquared(cameraPosition) > 140 ? 1 : 1 - Math.exp(-dt * (cockpit ? 22 : 7))
    camera.position.lerp(cameraPosition, cameraBlend)
    const roll = store.settings.motionEffects ? lean * (cockpit ? -0.41 : -0.14) : 0
    camera.up.set(Math.cos(smoothYaw.current) * Math.sin(roll), Math.cos(roll), -Math.sin(smoothYaw.current) * Math.sin(roll))
    camera.lookAt(lookTarget)
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = THREE.MathUtils.damp(camera.fov, 59 + (store.settings.motionEffects ? Math.min(7, current.speed * 0.38) : 0), 6, dt)
      camera.updateProjectionMatrix()
    }
    if (phone && phoneAnchor.current && phoneMount.element) {
      camera.updateMatrixWorld()
      phoneAnchor.current.getWorldPosition(projection).project(camera)
      const x = THREE.MathUtils.clamp((projection.x + 1) * 0.5, 0.34, 0.66) * size.width
      const y = THREE.MathUtils.clamp((1 - projection.y) * 0.5, 0.49, 0.88) * size.height
      phoneMount.element.style.setProperty('--mount-x', `${x}px`)
      phoneMount.element.style.setProperty('--mount-y', `${y}px`)
    }
  })

  return <group ref={group}><BikeModel color={color} tyre={tyre} motion={motion}
    garage={screen === 'garage'} cockpit={screen === 'playing' && cameraMode !== 'third'}
    phoneAnchor={screen === 'playing' && cameraMode === 'phone' ? phoneAnchor : undefined} headlight={night} /></group>
}
