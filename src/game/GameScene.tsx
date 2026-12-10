import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useGameStore } from '../store/useGameStore'
import { roadFrame } from './track'
import { World } from './World'
import { BicycleController } from './Bicycle'
import { FriendRiders } from './FriendRiders'

function CinematicCamera() {
  const screen = useGameStore((s) => s.screen)
  const route = useGameStore((s) => s.routeId)
  const { camera } = useThree()
  const target = useMemo(() => new THREE.Vector3(), [])
  const desired = useMemo(() => new THREE.Vector3(), [])
  useEffect(() => { camera.up.set(0, 1, 0) }, [camera])
  useFrame(({ clock }) => {
    if (screen === 'playing' || screen === 'garage') return
    const { point } = roadFrame(0.021)
    desired.set(point.x + 22 + Math.sin(clock.elapsedTime * 0.10) * 5, point.y + 9.4, point.z + 21)
    target.copy(point).add(new THREE.Vector3(-62, 23, -104))
    camera.position.lerp(desired, camera.position.distanceToSquared(desired) > 100_000 ? 1 : 0.045)
    camera.lookAt(target)
  })
  void route
  return null
}

function GarageCamera() {
  const screen = useGameStore((s) => s.screen)
  const route = useGameStore((s) => s.routeId)
  const { camera } = useThree()
  const { point } = roadFrame(0.012)
  useEffect(() => {
    if (screen !== 'garage') return
    camera.position.set(point.x + 3.1, point.y + 1.6, point.z + 2.6)
    camera.up.set(0, 1, 0)
    camera.lookAt(point.x, point.y + 1.45, point.z)
  }, [camera, point.x, point.y, point.z, screen, route])
  if (screen !== 'garage') return null
  const { side } = roadFrame(0.012)
  return <OrbitControls target={[point.x + side.x * 1.45, point.y + 0.63, point.z + side.z * 1.45]} minDistance={1.85} maxDistance={7} maxPolarAngle={1.49} enablePan={false} autoRotate autoRotateSpeed={0.75} />
}

export function GameScene({ onReady }: { onReady: () => void }) {
  const quality = useGameStore((s) => s.settings.quality)
  const dpr = quality === 'low' ? [0.7, 1] : quality === 'medium' ? [0.85, 1.25] : quality === 'high' ? [1, 1.55] : [1, 2]
  return (
    <Canvas
      className="game-canvas"
      dpr={dpr as [number, number]}
      shadows={quality !== 'low'}
      camera={{ fov: 58, near: 0.055, far: 2600, position: [32, 118, 57] }}
      gl={{ antialias: quality !== 'low', powerPreference: 'high-performance', alpha: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.02
        onReady()
      }}
    >
      <Suspense fallback={null}>
        <World />
        <BicycleController />
        <FriendRiders />
        <CinematicCamera />
        <GarageCamera />
      </Suspense>
    </Canvas>
  )
}

