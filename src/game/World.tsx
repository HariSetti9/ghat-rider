import { useFrame } from '@react-three/fiber'
import { Sky, Stars } from '@react-three/drei'
import { Physics, RigidBody } from '@react-three/rapier'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useGameStore } from '../store/useGameStore'
import { ROAD_HALF_WIDTH, roadFrame, terrainHeightAt, trackCurve } from './track'

function Terrain() {
  const quality = useGameStore((s) => s.settings.quality)
  const geometry = useMemo(() => {
    const xSegments = quality === 'low' ? 50 : quality === 'medium' ? 72 : 92
    const zSegments = quality === 'low' ? 115 : quality === 'medium' ? 150 : 190
    const width = 780
    const depth = 1780
    const zCenter = -675
    const positions: number[] = []
    const colors: number[] = []
    const indices: number[] = []
    const color = new THREE.Color()
    for (let zi = 0; zi <= zSegments; zi++) {
      const z = zCenter + depth / 2 - (zi / zSegments) * depth
      for (let xi = 0; xi <= xSegments; xi++) {
        const x = -width / 2 + (xi / xSegments) * width
        const y = terrainHeightAt(x, z)
        positions.push(x, y, z)
        const rock = THREE.MathUtils.smoothstep(y, 74, 128)
        color.set('#263b2c').lerp(new THREE.Color('#4f5147'), rock)
        const variation = Math.sin(x * 0.17 + z * 0.11) * 0.035
        color.offsetHSL(0, 0, variation)
        colors.push(color.r, color.g, color.b)
      }
    }
    const row = xSegments + 1
    for (let z = 0; z < zSegments; z++) {
      for (let x = 0; x < xSegments; x++) {
        const a = z * row + x
        const b = a + 1
        const c = a + row
        const d = c + 1
        indices.push(a, b, c, b, d, c)
      }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
  }, [quality])

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.96} metalness={0.01} />
    </mesh>
  )
}

function buildRibbon(halfWidth: number, lift = 0) {
  const segments = 440
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let i = 0; i <= segments; i++) {
    const p = i / segments
    const { point, side } = roadFrame(p)
    positions.push(
      point.x + side.x * halfWidth, point.y + lift, point.z + side.z * halfWidth,
      point.x - side.x * halfWidth, point.y + lift, point.z - side.z * halfWidth,
    )
    uvs.push(0, i * 0.11, 1, i * 0.11)
    if (i < segments) {
      const a = i * 2
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function Road() {
  const asphalt = useMemo(() => buildRibbon(ROAD_HALF_WIDTH, 0.1), [])
  const shoulder = useMemo(() => buildRibbon(ROAD_HALF_WIDTH + 1.15, -0.02), [])
  const lineRef = useRef<THREE.InstancedMesh>(null)
  const edgeRef = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D()
    if (lineRef.current) {
      let index = 0
      for (let i = 0; i < 105; i++) {
        const t = (i + 0.5) / 105
        const { point, tangent } = roadFrame(t)
        dummy.position.copy(point).add(new THREE.Vector3(0, 0.16, 0))
        dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0)
        dummy.scale.set(0.13, 0.018, i % 2 === 0 ? 2.6 : 1.5)
        dummy.updateMatrix()
        lineRef.current.setMatrixAt(index++, dummy.matrix)
      }
      lineRef.current.instanceMatrix.needsUpdate = true
    }
    if (edgeRef.current) {
      let index = 0
      for (let i = 0; i < 118; i++) {
        const t = (i + 0.25) / 118
        const { point, side, tangent } = roadFrame(t)
        for (const sign of [-1, 1]) {
          dummy.position.copy(point).addScaledVector(side, sign * (ROAD_HALF_WIDTH - 0.3)).add(new THREE.Vector3(0, 0.17, 0))
          dummy.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0)
          dummy.scale.set(0.08, 0.012, 2.2)
          dummy.updateMatrix()
          edgeRef.current.setMatrixAt(index++, dummy.matrix)
        }
      }
      edgeRef.current.instanceMatrix.needsUpdate = true
    }
  }, [])

  return (
    <group>
      <mesh geometry={shoulder} receiveShadow>
        <meshStandardMaterial color="#665e4c" roughness={1} />
      </mesh>
      <mesh geometry={asphalt} receiveShadow>
        <meshStandardMaterial color="#252a29" roughness={0.74} metalness={0.08} />
      </mesh>
      <instancedMesh ref={lineRef} args={[undefined, undefined, 105]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#d4c895" roughness={0.8} />
      </instancedMesh>
      <instancedMesh ref={edgeRef} args={[undefined, undefined, 236]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#e5e2d4" roughness={0.74} />
      </instancedMesh>
    </group>
  )
}

function Trees() {
  const quality = useGameStore((s) => s.settings.quality)
  const count = quality === 'low' ? 160 : quality === 'medium' ? 280 : quality === 'high' ? 440 : 620
  const trunks = useRef<THREE.InstancedMesh>(null)
  const crowns = useRef<THREE.InstancedMesh>(null)

  useLayoutEffect(() => {
    let seed = 918273
    const random = () => {
      seed = (seed * 16807) % 2147483647
      return (seed - 1) / 2147483646
    }
    const dummy = new THREE.Object3D()
    for (let i = 0; i < count; i++) {
      const t = random()
      const { point, side } = roadFrame(t)
      const sign = random() > 0.5 ? 1 : -1
      const offset = 18 + random() * 145
      const x = point.x + side.x * offset * sign + (random() - 0.5) * 34
      const z = point.z + side.z * offset * sign + (random() - 0.5) * 34
      const y = terrainHeightAt(x, z)
      const scale = 0.7 + random() * 1.15
      dummy.position.set(x, y + 2.1 * scale, z)
      dummy.rotation.set(0, random() * Math.PI, 0)
      dummy.scale.set(0.55 * scale, 4.2 * scale, 0.55 * scale)
      dummy.updateMatrix()
      trunks.current?.setMatrixAt(i, dummy.matrix)
      dummy.position.set(x, y + 6.1 * scale, z)
      dummy.scale.set(3.2 * scale, 6.8 * scale, 3.2 * scale)
      dummy.updateMatrix()
      crowns.current?.setMatrixAt(i, dummy.matrix)
    }
    if (trunks.current) trunks.current.instanceMatrix.needsUpdate = true
    if (crowns.current) crowns.current.instanceMatrix.needsUpdate = true
  }, [count])

  return (
    <group>
      <instancedMesh ref={trunks} args={[undefined, undefined, count]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.48, 1, 6]} />
        <meshStandardMaterial color="#3b2c20" roughness={1} />
      </instancedMesh>
      <instancedMesh ref={crowns} args={[undefined, undefined, count]} castShadow={quality !== 'low'}>
        <coneGeometry args={[1, 1, 7]} />
        <meshStandardMaterial color="#183c28" roughness={0.92} />
      </instancedMesh>
    </group>
  )
}

function Guardrails() {
  const segments = useMemo(() => {
    const list: { p: THREE.Vector3; yaw: number }[] = []
    const zones: [number, number, number][] = [[0.22, 0.34, 1], [0.47, 0.59, -1], [0.68, 0.79, 1], [0.84, 0.94, -1]]
    zones.forEach(([start, end, sign]) => {
      for (let t = start; t < end; t += 0.012) {
        const { point, tangent, side } = roadFrame(t)
        list.push({ p: point.clone().addScaledVector(side, sign * (ROAD_HALF_WIDTH + 0.42)), yaw: Math.atan2(tangent.x, tangent.z) })
      }
    })
    return list
  }, [])
  return (
    <group>
      {segments.map(({ p, yaw }, i) => (
        <RigidBody key={i} type="fixed" colliders="cuboid" position={[p.x, p.y + 0.72, p.z]} rotation={[0, yaw, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.14, 0.16, 3.3]} />
            <meshStandardMaterial color="#9da19c" metalness={0.68} roughness={0.34} />
          </mesh>
          {i % 3 === 0 && <mesh position={[0, -0.62, 0]} castShadow><boxGeometry args={[0.13, 1.15, 0.13]} /><meshStandardMaterial color="#777b76" metalness={0.55} /></mesh>}
        </RigidBody>
      ))}
    </group>
  )
}

function Waterfall() {
  const material = useRef<THREE.MeshStandardMaterial>(null)
  useFrame(({ clock }) => {
    if (material.current) material.current.opacity = 0.54 + Math.sin(clock.elapsedTime * 3) * 0.08
  })
  return (
    <group position={[-238, 60, -700]} rotation={[0, -0.2, 0]}>
      <mesh>
        <planeGeometry args={[13, 58, 1, 14]} />
        <meshStandardMaterial ref={material} color="#b8d8d3" transparent opacity={0.6} roughness={0.18} metalness={0.05} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -30, 4]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[12, 32]} />
        <meshStandardMaterial color="#527c75" transparent opacity={0.62} />
      </mesh>
    </group>
  )
}

function TrafficCar() {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const p = ((clock.elapsedTime * 0.008 + 0.18) % 0.72) + 0.12
    const { point, tangent, side } = roadFrame(p)
    if (!ref.current) return
    ref.current.position.copy(point).addScaledVector(side, -2.25).add(new THREE.Vector3(0, 0.8, 0))
    ref.current.rotation.set(0, Math.atan2(-tangent.x, -tangent.z), 0)
  })
  return (
    <group ref={ref}>
      <mesh castShadow><boxGeometry args={[1.8, 0.8, 3.8]} /><meshStandardMaterial color="#344443" metalness={0.45} roughness={0.35} /></mesh>
      <mesh position={[0, 0.62, -0.2]} castShadow><boxGeometry args={[1.55, 0.68, 2]} /><meshStandardMaterial color="#252d2e" metalness={0.6} roughness={0.2} /></mesh>
      {[[-0.95, -0.38, 1.2], [0.95, -0.38, 1.2], [-0.95, -0.38, -1.2], [0.95, -0.38, -1.2]].map((p, i) => (
        <mesh key={i} position={p as [number, number, number]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.4, 0.4, 0.22, 16]} /><meshStandardMaterial color="#111" /></mesh>
      ))}
    </group>
  )
}

function Rain() {
  const weather = useGameStore((s) => s.settings.weather)
  const points = useRef<THREE.Points>(null)
  const geometry = useMemo(() => {
    const positions = new Float32Array(900 * 3)
    for (let i = 0; i < 900; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 120
      positions[i * 3 + 1] = Math.random() * 65
      positions[i * 3 + 2] = (Math.random() - 0.5) * 140
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
    return geo
  }, [])
  useFrame(({ camera }, delta) => {
    if (!points.current || weather !== 'rain') return
    points.current.position.x = camera.position.x
    points.current.position.z = camera.position.z
    const attr = points.current.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < attr.count; i++) {
      let y = attr.getY(i) - delta * 35
      if (y < -5) y = 55
      attr.setY(i, y)
    }
    attr.needsUpdate = true
  })
  if (weather !== 'rain') return null
  return <points ref={points} geometry={geometry}><pointsMaterial color="#b8cdd2" size={0.12} transparent opacity={0.66} depthWrite={false} /></points>
}

function Atmosphere() {
  const weather = useGameStore((s) => s.settings.weather)
  const night = weather === 'night'
  const sunset = weather === 'sunset'
  const fogDensity = weather === 'fog' ? 0.012 : weather === 'rain' ? 0.006 : 0.0034
  return (
    <>
      <color attach="background" args={[night ? '#071116' : sunset ? '#5f615d' : weather === 'rain' ? '#617072' : '#8da8a3']} />
      <fogExp2 attach="fog" args={[night ? '#071116' : weather === 'fog' ? '#9aa7a2' : weather === 'rain' ? '#677475' : '#819995', fogDensity]} />
      <ambientLight intensity={night ? 0.16 : 0.72} color={sunset ? '#ffc8a0' : '#d9ece8'} />
      <directionalLight
        castShadow
        position={sunset ? [-80, 42, 20] : [110, 170, 85]}
        intensity={night ? 0.22 : weather === 'rain' ? 1.1 : 2.35}
        color={sunset ? '#ffae72' : '#fff1d0'}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-far={350}
        shadow-camera-left={-120}
        shadow-camera-right={120}
        shadow-camera-top={120}
        shadow-camera-bottom={-120}
      />
      {!night && <Sky distance={450000} sunPosition={sunset ? [-120, 24, 80] : [100, 85, 55]} turbidity={weather === 'rain' ? 15 : 9} rayleigh={weather === 'fog' ? 0.55 : 1.35} mieCoefficient={0.006} mieDirectionalG={0.82} />}
      {night && <Stars radius={320} depth={70} count={2500} factor={3.5} fade speed={0.25} />}
      {night && <pointLight position={[0, 104, 50]} intensity={4} distance={80} color="#d8e6ff" />}
      <Rain />
    </>
  )
}

export function World() {
  return (
    <>
      <Atmosphere />
      <Physics gravity={[0, -9.81, 0]} timeStep={1 / 60}>
        <Terrain />
        <Road />
        <Trees />
        <Guardrails />
        <Waterfall />
        <TrafficCar />
      </Physics>
    </>
  )
}
