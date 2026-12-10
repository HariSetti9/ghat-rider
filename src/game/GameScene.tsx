import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useGameStore } from '../store/useGameStore'
import { roadFrame } from './track'
import { World } from './World'
import { BicycleController } from './Bicycle'

function CinematicCamera() {
  const screen = useGameStore((s) => s.screen)
  const { camera } = useThree()
  const target = useMemo(() => new THREE.Vector3(), [])
  const desired = useMemo(() => new THREE.Vector3(), [])
  useEffect(() => { camera.up.set(0, 1, 0) }, [camera])
  useFrame(({ clock }) => {
    if (screen === 'playing' || screen === 'garage') return
    const t = 0.055 + Math.sin(clock.elapsedTime * 0.035) * 0.022
    const { point } = roadFrame(t)
    desired.set(point.x + 15 + Math.sin(clock.elapsedTime * 0.07) * 3.5, point.y + 6.4, point.z + 15)
    target.copy(point).add(new THREE.Vector3(0, 1.45, -2.5))
    camera.position.lerp(desired, 0.025)
    camera.lookAt(target)
  })
  return null
}

function GarageCamera() {
  const screen = useGameStore((s) => s.screen)
  const { camera } = useThree()
  const { point } = roadFrame(0.035)
  useEffect(() => {
    if (screen !== 'garage') return
    camera.position.set(point.x + 5.4, point.y + 3.6, point.z + 5.8)
    camera.up.set(0, 1, 0)
    camera.lookAt(point.x, point.y + 1.45, point.z)
  }, [camera, point.x, point.y, point.z, screen])
  if (screen !== 'garage') return null
  return <OrbitControls target={[point.x, point.y + 1.5, point.z]} minDistance={4.5} maxDistance={10} enablePan={false} autoRotate autoRotateSpeed={0.55} />
}

export function GameScene({ onReady }: { onReady: () => void }) {
  const quality = useGameStore((s) => s.settings.quality)
  const dpr = quality === 'low' ? [0.7, 1] : quality === 'medium' ? [0.85, 1.25] : quality === 'high' ? [1, 1.55] : [1, 2]
  return (
    <Canvas
      className="game-canvas"
      dpr={dpr as [number, number]}
      shadows={quality !== 'low'}
      camera={{ fov: 58, near: 0.08, far: 1200, position: [26, 124, 82] }}
      gl={{ antialias: quality !== 'low', powerPreference: 'high-performance', alpha: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 0.82
        onReady()
      }}
    >
      <Suspense fallback={null}>
        <World />
        <BicycleController />
        <CinematicCamera />
        <GarageCamera />
      </Suspense>
    </Canvas>
  )
}
