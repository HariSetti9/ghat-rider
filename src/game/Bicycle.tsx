import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useGameStore } from '../store/useGameStore'
import { bikes, ROAD_HALF_WIDTH, roadFrame, ROUTE_KM, trackLength, tyreGrip, weatherGrip } from './track'
import { rideAudio } from './audio'

function Tube({ from, to, radius, color }: { from: [number, number, number], to: [number, number, number], radius: number, color: string }) {
  const { position, quaternion, length } = useMemo(() => {
    const a = new THREE.Vector3(...from)
    const b = new THREE.Vector3(...to)
    const direction = b.clone().sub(a)
    return {
      position: a.clone().add(b).multiplyScalar(0.5),
      quaternion: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize()),
      length: direction.length(),
    }
  }, [from, to])
  return <mesh position={position} quaternion={quaternion} castShadow><cylinderGeometry args={[radius, radius, length, 10]} /><meshStandardMaterial color={color} metalness={0.58} roughness={0.3} /></mesh>
}

function Wheel({ z, wheelRef }: { z: number, wheelRef?: React.RefObject<THREE.Group | null> }) {
  const spokes = Array.from({ length: 12 }, (_, i) => i * Math.PI / 6)
  return (
    <group position={[0, 0.66, z]} rotation={[0, 0, Math.PI / 2]} ref={wheelRef}>
      <mesh castShadow><torusGeometry args={[0.62, 0.055, 10, 32]} /><meshStandardMaterial color="#111411" roughness={0.82} /></mesh>
      <mesh><cylinderGeometry args={[0.08, 0.08, 0.16, 16]} /><meshStandardMaterial color="#a4aaa7" metalness={0.82} /></mesh>
      {spokes.map((angle) => (
        <mesh key={angle} rotation={[0, angle, Math.PI / 2]}><boxGeometry args={[0.012, 1.16, 0.012]} /><meshStandardMaterial color="#979d9a" metalness={0.72} /></mesh>
      ))}
    </group>
  )
}

function BikeModel() {
  const color = useGameStore((s) => s.bikeColor)
  const cameraMode = useGameStore((s) => s.cameraMode)
  const front = useRef<THREE.Group>(null)
  const rear = useRef<THREE.Group>(null)
  const pedals = useRef<THREE.Group>(null)
  const rider = useRef<THREE.Group>(null)
  const handlebar = useRef<THREE.Group>(null)
  useFrame((_, dt) => {
    const live = useGameStore.getState()
    const speed = live.telemetry.speed / 3.6
    const steering = (live.input.left ? -1 : 0) + (live.input.right ? 1 : 0)
    const rotation = speed * dt / 0.62
    if (front.current) front.current.rotation.y -= rotation
    if (rear.current) rear.current.rotation.y -= rotation
    if (pedals.current) pedals.current.rotation.x -= rotation * 0.52
    if (rider.current) rider.current.rotation.z = THREE.MathUtils.lerp(rider.current.rotation.z, -live.telemetry.lean * 0.36, 0.12)
    if (handlebar.current) handlebar.current.rotation.y = THREE.MathUtils.lerp(handlebar.current.rotation.y, steering * 0.22, 0.15)
  })
  return (
    <group scale={1.08}>
      <Wheel z={-1.05} wheelRef={front} />
      <Wheel z={1.05} wheelRef={rear} />
      <Tube from={[0, 0.72, 0.86]} to={[0, 1.42, 0.12]} radius={0.065} color={color} />
      <Tube from={[0, 1.42, 0.12]} to={[0, 0.72, -0.02]} radius={0.068} color={color} />
      <Tube from={[0, 0.72, -0.02]} to={[0, 0.72, 0.86]} radius={0.062} color={color} />
      <Tube from={[0, 1.42, 0.12]} to={[0, 1.56, 0.78]} radius={0.055} color={color} />
      <Tube from={[-0.05, 0.72, 0.86]} to={[-0.03, 0.66, 1.05]} radius={0.035} color="#9da5a2" />
      <Tube from={[0.05, 0.72, 0.86]} to={[0.03, 0.66, 1.05]} radius={0.035} color="#9da5a2" />
      <group ref={handlebar}>
        <Tube from={[-0.06, 1.56, -0.78]} to={[-0.03, 0.66, -1.05]} radius={0.04} color="#aab0ad" />
        <Tube from={[0.06, 1.56, -0.78]} to={[0.03, 0.66, -1.05]} radius={0.04} color="#aab0ad" />
        <Tube from={[-0.42, 1.62, -0.79]} to={[0.42, 1.62, -0.79]} radius={0.035} color="#171a18" />
        <mesh position={[-0.34, 1.65, -0.79]} castShadow><sphereGeometry args={[0.052, 12, 8]} /><meshStandardMaterial color="#1d2722" roughness={0.9} /></mesh>
        <mesh position={[0.34, 1.65, -0.79]} castShadow><sphereGeometry args={[0.052, 12, 8]} /><meshStandardMaterial color="#1d2722" roughness={0.9} /></mesh>
      </group>
      <mesh position={[0, 1.53, 0.79]} castShadow><boxGeometry args={[0.32, 0.1, 0.52]} /><meshStandardMaterial color="#171917" roughness={0.8} /></mesh>
      <group ref={pedals} position={[0, 0.72, 0.02]}>
        <Tube from={[-0.38, 0, 0]} to={[0.38, 0, 0]} radius={0.025} color="#aaa" />
        <mesh position={[-0.43, 0, 0]}><boxGeometry args={[0.2, 0.05, 0.09]} /><meshStandardMaterial color="#222" /></mesh>
        <mesh position={[0.43, 0, 0]}><boxGeometry args={[0.2, 0.05, 0.09]} /><meshStandardMaterial color="#222" /></mesh>
      </group>
      <group ref={rider} visible={cameraMode !== 'first'}>
        <mesh position={[0, 2.28, 0.42]} rotation={[0.35, 0, 0]} castShadow><capsuleGeometry args={[0.25, 0.68, 8, 12]} /><meshStandardMaterial color="#1f302a" roughness={0.74} /></mesh>
        <mesh position={[0, 2.94, 0.18]} castShadow><sphereGeometry args={[0.25, 18, 12]} /><meshStandardMaterial color="#b77d5f" roughness={0.82} /></mesh>
        <mesh position={[0, 3.08, 0.17]} scale={[1.08, 0.55, 1.08]} castShadow><sphereGeometry args={[0.27, 16, 10]} /><meshStandardMaterial color="#d2a346" metalness={0.18} roughness={0.38} /></mesh>
        <Tube from={[-0.18, 2.48, 0.18]} to={[-0.34, 1.68, -0.72]} radius={0.07} color="#b77d5f" />
        <Tube from={[0.18, 2.48, 0.18]} to={[0.34, 1.68, -0.72]} radius={0.07} color="#b77d5f" />
        <Tube from={[-0.14, 1.98, 0.58]} to={[-0.27, 0.77, 0.03]} radius={0.09} color="#242b29" />
        <Tube from={[0.14, 1.98, 0.58]} to={[0.27, 0.77, 0.03]} radius={0.09} color="#242b29" />
      </group>
      <mesh position={[0, 0.72, 0.02]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.22, 0.025, 8, 24]} /><meshStandardMaterial color="#8d918e" metalness={0.8} /></mesh>
    </group>
  )
}

export function BicycleController() {
  const group = useRef<THREE.Group>(null)
  const cameraMode = useGameStore((s) => s.cameraMode)
  const recoveryNonce = useGameStore((s) => s.recoveryNonce)
  const screen = useGameStore((s) => s.screen)
  const selectedBike = useGameStore((s) => s.selectedBike)
  const { camera } = useThree()
  const progress = useRef(0.004)
  const speed = useRef(0)
  const lateral = useRef(0)
  const lateralVelocity = useRef(0)
  const lean = useRef(0)
  const reportTimer = useRef(0)
  const brakeTimer = useRef(0)
  const fall = useRef(0)
  const cameraPosition = useMemo(() => new THREE.Vector3(), [])
  const lookTarget = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => {
    const checkpoint = useGameStore.getState().telemetry.checkpoint
    progress.current = Math.max(0.004, checkpoint * 0.2 - 0.012)
    speed.current = 0
    lateral.current = 0
    lateralVelocity.current = 0
    lean.current = 0
    fall.current = 0
  }, [recoveryNonce])

  useFrame((state, rawDt) => {
    if (!group.current) return
    const dt = Math.min(rawDt, 1 / 30)
    const store = useGameStore.getState()
    const spec = bikes[selectedBike]
    const active = screen === 'playing' && store.status === 'riding'
    const input = store.input
    const steer = (input.left ? -1 : 0) + (input.right ? 1 : 0)

    if (active) {
      const current = roadFrame(progress.current)
      const slopeForce = -9.81 * current.tangent.y
      const grip = spec.grip * tyreGrip(store.tyre) * weatherGrip(store.settings.weather)
      const pedal = input.accelerate ? spec.pedalForce * 0.36 : 0
      const rolling = 0.24 + speed.current * 0.022
      const aero = speed.current * speed.current * 0.0085
      const braking = input.brake ? spec.braking : 0
      const acceleration = pedal + slopeForce - rolling - aero - braking
      speed.current = THREE.MathUtils.clamp(speed.current + acceleration * dt, 0, spec.maxSpeed)
      const highSpeedSteer = THREE.MathUtils.lerp(1.25, 0.55, Math.min(1, speed.current / spec.maxSpeed))
      lateralVelocity.current += steer * store.settings.steeringSensitivity * highSpeedSteer * (2.2 + speed.current * 0.12) * dt
      lateralVelocity.current *= Math.pow(0.2, dt)
      lateral.current += lateralVelocity.current * dt
      lean.current = THREE.MathUtils.lerp(lean.current, -steer * Math.min(0.58, speed.current / 24) - lateralVelocity.current * 0.035, 1 - Math.pow(0.03, dt))
      progress.current = Math.min(1, progress.current + (speed.current * dt) / trackLength)

      const next = roadFrame(Math.min(1, progress.current + 0.006))
      const curvature = current.tangent.angleTo(next.tangent) / 0.006
      const stabilityDemand = Math.abs(steer) * speed.current * speed.current * 0.0036 + curvature * speed.current * 0.028
      const edgeRisk = Math.abs(lateral.current) / ROAD_HALF_WIDTH
      const riderOvercorrection = Math.abs(steer) > 0.7 && stabilityDemand > spec.stability * grip * 1.2
      const excessiveCornerSpeed = curvature * speed.current * 0.006 > spec.stability * grip && speed.current > 17
      const unstable = (riderOvercorrection || excessiveCornerSpeed) && speed.current > 9
      const leftRoad = Math.abs(lateral.current) > ROAD_HALF_WIDTH + 0.75
      if (unstable || leftRoad) {
        store.crash(leftRoad ? 'You left the asphalt at speed.' : store.settings.weather === 'rain' ? 'The wet tyres lost grip.' : 'The bike lost balance in the turn.')
        rideAudio.crash(Math.max(0.7, speed.current / 12))
        fall.current = 0.001
      }
      if (input.brake) {
        brakeTimer.current -= dt
        if (brakeTimer.current <= 0 && speed.current > 7) {
          rideAudio.brake(speed.current / spec.maxSpeed)
          brakeTimer.current = 0.16
        }
      }
      rideAudio.update(speed.current, input.accelerate)

      reportTimer.current -= dt
      if (reportTimer.current <= 0) {
        const checkpoint = Math.min(4, Math.floor(progress.current / 0.2))
        store.setTelemetry({
          speed: speed.current * 3.6,
          distance: progress.current * ROUTE_KM,
          remaining: Math.max(0, (1 - progress.current) * ROUTE_KM),
          progress: progress.current,
          gradient: -current.tangent.y * 100,
          checkpoint,
          lean: lean.current,
        })
        reportTimer.current = 0.08
      }
      if (progress.current >= 0.999) store.finish()
      if (edgeRisk > 0.72) speed.current *= 1 - dt * 0.7
    } else if (store.status === 'crashed') {
      fall.current += dt
      speed.current *= Math.pow(0.08, dt)
    }

    const frameProgress = screen === 'playing' ? progress.current : screen === 'garage' ? 0.035 : 0.075
    const { point, tangent, side } = roadFrame(frameProgress)
    const ridePosition = point.clone().addScaledVector(side, screen === 'playing' ? lateral.current : 0).add(new THREE.Vector3(0, 0.14, 0))
    const yaw = Math.atan2(-tangent.x, -tangent.z)
    group.current.position.lerp(ridePosition, screen === 'playing' ? 0.8 : 0.12)
    group.current.rotation.set(
      store.status === 'crashed' ? Math.min(1.25, fall.current * 1.8) : 0,
      yaw,
      store.status === 'crashed' ? Math.min(1.45, fall.current * 2.2) : lean.current,
    )

    if (screen === 'playing') {
      const settings = store.settings
      const shake = settings.motionEffects ? settings.cameraShake * Math.min(1, speed.current / 18) : 0
      const jitter = Math.sin(state.clock.elapsedTime * 34) * 0.012 * shake
      if (cameraMode === 'first') {
        cameraPosition.copy(ridePosition).add(new THREE.Vector3(0, 2.05 + jitter, 0)).addScaledVector(tangent, -0.2)
        lookTarget.copy(ridePosition).addScaledVector(tangent, 17).add(new THREE.Vector3(0, 0.72, 0)).addScaledVector(side, -lean.current * 0.5)
      } else {
        cameraPosition.copy(ridePosition).addScaledVector(tangent, -8.3).add(new THREE.Vector3(0, 4.1 + jitter, 0)).addScaledVector(side, -lean.current * 1.2)
        lookTarget.copy(ridePosition).addScaledVector(tangent, 6).add(new THREE.Vector3(0, 1.3, 0))
      }
      camera.position.lerp(cameraPosition, cameraMode === 'first' ? 0.32 : 0.12)
      camera.up.set(Math.sin(lean.current * 0.45), Math.cos(lean.current * 0.45), 0)
      camera.lookAt(lookTarget)
      if (camera instanceof THREE.PerspectiveCamera) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, 58 + Math.min(10, speed.current * 0.42), 0.06)
        camera.updateProjectionMatrix()
      }
    }
  })

  return <group ref={group}><BikeModel /></group>
}

