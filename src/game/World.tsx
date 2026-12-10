import { useFrame, useThree } from '@react-three/fiber'
import { Stars } from '@react-three/drei'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useGameStore } from '../store/useGameStore'
import { ROAD_HALF_WIDTH, railZones, roadFrame, roadNear, terrainHeightAt, trackLength } from './track'
import { grainTexture, MountainSky, Woodland } from './Scenery'

function Terrain() {
  const quality = useGameStore((s) => s.settings.quality)
  const winter = useGameStore((s) => s.settings.weather === 'snow')
  const geometry = useMemo(() => {
    const xSegments = 248
    const zSegments = 322
    const width = 1950
    const depth = 2680
    const zCenter = -900
    const positions: number[] = []
    const colors: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    const color = new THREE.Color()
    const meadow = new THREE.Color('#657844'), woods = new THREE.Color('#314d35')
    const stone = new THREE.Color(winter ? '#596579' : '#685f54')
    const snow = new THREE.Color(winter ? '#e7f1fc' : '#d6e6e9')
    for (let zi = 0; zi <= zSegments; zi++) {
      const z = zCenter + depth / 2 - (zi / zSegments) * depth
      for (let xi = 0; xi <= xSegments; xi++) {
        const x = -width / 2 + (xi / xSegments) * width
        const y = terrainHeightAt(x, z)
        positions.push(x, y, z)
        const patch = 0.49 + 0.29 * Math.sin(x * 0.044 + Math.sin(z * 0.049)) * Math.cos(z * 0.033)
        const scree = THREE.MathUtils.smoothstep(y + patch * 30, 210, 306)
        const snowline = winter ? 0.88 - 0.26 * patch + 0.25 * scree
          : THREE.MathUtils.smoothstep(y + patch * 53, 255, 365)
        color.copy(woods).lerp(meadow, patch).lerp(stone, scree).lerp(snow, snowline)
        colors.push(color.r, color.g, color.b)
        uvs.push(x / 9, z / 9)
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
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
  }, [winter])
  const surface = useMemo(() => grainTexture(true), [])

  return (
    <mesh geometry={geometry} receiveShadow>
      <meshStandardMaterial vertexColors map={surface} bumpMap={quality === 'low' ? null : surface} bumpScale={0.11} roughness={0.98} />
    </mesh>
  )
}

function buildRibbon(halfWidth: number, lift = 0, offset = 0) {
  const segments = 1600
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let i = 0; i <= segments; i++) {
    const p = i / segments
    const { point, side } = roadFrame(p)
    positions.push(
      point.x + side.x * (offset + halfWidth), point.y + lift, point.z + side.z * (offset + halfWidth),
      point.x + side.x * (offset - halfWidth), point.y + lift, point.z + side.z * (offset - halfWidth),
    )
    uvs.push(0, p * trackLength / 4, halfWidth / 2, p * trackLength / 4)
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
  const weather = useGameStore((s) => s.settings.weather)
  const wet = weather === 'rain'
  const snow = weather === 'snow'
  const texture = useMemo(() => grainTexture(false), [])
  const asphalt = useMemo(() => buildRibbon(ROAD_HALF_WIDTH, 0.1), [])
  const shoulder = useMemo(() => buildRibbon(ROAD_HALF_WIDTH + 1.15, -0.02), [])
  const lineRef = useRef<THREE.InstancedMesh>(null)
  const edges = useMemo(() => [-1, 1].map((side) => buildRibbon(0.058, 0.128, side * (ROAD_HALF_WIDTH - 0.23))), [])
  const stripes = Math.round(trackLength / 13.5)

  useLayoutEffect(() => {
    const dummy = new THREE.Object3D()
    if (lineRef.current) {
      let index = 0
      for (let i = 0; i < stripes; i++) {
        const t = (i + 0.5) / stripes
        const { point, tangent } = roadFrame(t)
        dummy.position.copy(point).add(new THREE.Vector3(0, 0.16, 0))
        dummy.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent)
        dummy.scale.set(0.13, 0.012, 3.4)
        dummy.updateMatrix()
        lineRef.current.setMatrixAt(index++, dummy.matrix)
      }
      lineRef.current.instanceMatrix.needsUpdate = true
    }
  }, [stripes])

  return (
    <group>
      <mesh geometry={shoulder} receiveShadow>
        <meshStandardMaterial color={snow ? '#d4e2ee' : '#857354'} map={texture} bumpMap={texture} bumpScale={0.09} roughness={1} />
      </mesh>
      <mesh geometry={asphalt} receiveShadow>
        <meshStandardMaterial color={snow ? '#929da5' : wet ? '#424b50' : '#62635f'} map={texture} bumpMap={texture} bumpScale={0.014} roughness={wet ? 0.25 : snow ? 0.54 : 0.88} />
      </mesh>
      <instancedMesh ref={lineRef} args={[undefined, undefined, stripes]} receiveShadow>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color="#d4c895" roughness={0.8} />
      </instancedMesh>
      {edges.map((edge, index) => <mesh key={index} geometry={edge} receiveShadow>
        <meshStandardMaterial color="#d4d1bb" roughness={0.8} />
      </mesh>)}
    </group>
  )
}

function Guardrails() {
  const segments = useMemo(() => {
    const list: { p: THREE.Vector3; yaw: number }[] = []
    railZones.forEach(([start, end, sign]) => {
      for (let t = start; t < end; t += 5 / trackLength) {
        const { point, tangent, side } = roadFrame(t)
        list.push({ p: point.clone().addScaledVector(side, sign * (ROAD_HALF_WIDTH + 0.42)), yaw: Math.atan2(tangent.x, tangent.z) })
      }
    })
    return list
  }, [])
  return (
    <group>
      {segments.map(({ p, yaw }, i) => (
        <group key={i} position={[p.x, p.y + 0.72, p.z]} rotation={[0, yaw, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[0.16, 0.24, 5.35]} />
            <meshStandardMaterial color="#9da19c" metalness={0.68} roughness={0.34} />
          </mesh>
          <mesh position={[0, -0.48, 0]} castShadow><boxGeometry args={[0.13, 0.95, 0.13]} /><meshStandardMaterial color="#777b76" metalness={0.55} /></mesh>
        </group>
      ))}
    </group>
  )
}

function Cascade() {
  const water = useMemo(() => grainTexture(true), [])
  const geometry = useMemo(() => {
    const vertices: number[] = [], indices: number[] = [], uvs: number[] = []
    const sections = 42
    for (let i = 0; i <= sections; i++) {
      const t = i / sections
      const x = -310 + t * 138
      const z = -337 + Math.sin(t * 3.6) * 16 - t * 9
      const reach = 1.3 + t * 1.8
      for (const side of [-1, 1]) {
        const bank = z + side * reach
        vertices.push(x, terrainHeightAt(x, bank) + 0.52, bank)
        uvs.push((side + 1) / 2, t * 12)
      }
      const a = i * 2
      if (i < sections && roadNear(x, z).distance > 22) indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    const mesh = new THREE.BufferGeometry()
    mesh.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    mesh.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    mesh.setIndex(indices)
    mesh.computeVertexNormals()
    return mesh
  }, [])
  useFrame(({ clock }) => { water.offset.y = -clock.elapsedTime * 0.66 })
  return <mesh geometry={geometry} receiveShadow>
    <meshStandardMaterial map={water} bumpMap={water} bumpScale={0.07} color="#91c2bd" roughness={0.29} metalness={0.12}
      emissive="#23403d" emissiveIntensity={0.22} side={THREE.DoubleSide} />
  </mesh>
}

function TrafficCar() {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const p = 0.16 - clock.elapsedTime * 13 / trackLength
    const { point, tangent, side } = roadFrame(p)
    if (!ref.current) return
    ref.current.position.copy(point).addScaledVector(side, -2.25).add(new THREE.Vector3(0, 0.8, 0))
    ref.current.rotation.set(0, Math.atan2(tangent.x, tangent.z), 0)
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

function Precipitation() {
  const weather = useGameStore((s) => s.settings.weather)
  const snow = weather === 'snow'
  const rain = weather === 'rain'
  const group = useRef<THREE.Group>(null)
  const positions = useMemo(() => Array.from({ length: 980 }, () => [
    (Math.random() - 0.5) * 54, Math.random() * 26 - 2, (Math.random() - 0.5) * 54,
  ]), [])
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(980 * (snow ? 3 : 6)), 3).setUsage(THREE.DynamicDrawUsage))
    return geo
  }, [snow])
  useFrame(({ camera, clock }, delta) => {
    if (!group.current || (!snow && !rain)) return
    group.current.position.copy(camera.position)
    group.current.position.y -= 4
    const attr = geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < positions.length; i++) {
      const drop = positions[i]
      drop[1] -= Math.min(delta, 0.07) * (snow ? 1.25 + (i % 3) * 0.44 : 24 + (i % 5))
      if (drop[1] < -3) drop[1] += 27
      const x = drop[0] + (snow ? Math.sin(clock.elapsedTime * 1.3 + i) * 0.5 : 0)
      const y = drop[1], z = drop[2]
      if (snow) attr.setXYZ(i, x, y, z)
      else {
        attr.setXYZ(i * 2, x, y, z)
        attr.setXYZ(i * 2 + 1, x - 0.16, y + 0.78, z)
      }
    }
    attr.needsUpdate = true
  })
  if (!snow && !rain) return null
  return <group ref={group}>
    {snow ? <points geometry={geometry} frustumCulled={false}>
      <pointsMaterial color="#ffffff" size={0.068} opacity={0.82} transparent depthWrite={false} />
    </points> : <lineSegments geometry={geometry} frustumCulled={false}>
      <lineBasicMaterial color="#c8d9e1" opacity={0.37} transparent depthWrite={false} />
    </lineSegments>}
  </group>
}

function Atmosphere() {
  const weather = useGameStore((s) => s.settings.weather)
  const quality = useGameStore((s) => s.settings.quality)
  const night = weather === 'night'
  const sunset = weather === 'sunset'
  const winter = weather === 'snow'
  const overcast = weather === 'rain' || weather === 'fog'
  const horizon = night ? '#131f31' : sunset ? '#df9f67' : winter ? '#c7ddf5' : overcast ? '#97aeb5' : '#c9d5c3'
  const fogDensity = weather === 'fog' ? 0.0098 : weather === 'rain' ? 0.0047 : winter ? 0.00134 : sunset ? 0.00102 : 0.00078
  const sun = useMemo(() => sunset ? new THREE.Vector3(-0.42, 0.12, -0.9)
    : winter ? new THREE.Vector3(-0.4, 0.61, -0.60)
    : new THREE.Vector3(-0.55, 0.35, -0.56), [sunset, winter])
  const light = useRef<THREE.DirectionalLight>(null)
  const { camera } = useThree()
  useFrame(() => {
    if (!light.current) return
    const target = light.current.target
    target.position.set(Math.round(camera.position.x / 8) * 8, Math.round(camera.position.y / 8) * 8 - 4, Math.round(camera.position.z / 8) * 8)
    target.updateMatrixWorld()
    light.current.position.copy(target.position).addScaledVector(sun, 105)
  })
  return (
    <>
      <color attach="background" args={[horizon]} />
      <fogExp2 attach="fog" args={[horizon, fogDensity]} />
      <hemisphereLight args={[sunset ? '#f5c9d6' : '#dcecff', winter ? '#afc7df' : '#827350', night ? 0.28 : 1.1]} />
      <directionalLight
        ref={light}
        castShadow={quality !== 'low' && !night}
        intensity={night ? 0.13 : overcast ? 0.48 : sunset ? 2.7 : 2.4}
        color={sunset ? '#ff9c54' : winter ? '#f8faff' : '#ffe2af'}
        shadow-mapSize={quality === 'ultra' ? [2048, 2048] : [1024, 1024]}
        shadow-normalBias={0.04}
        shadow-camera-far={225}
        shadow-camera-left={-42}
        shadow-camera-right={42}
        shadow-camera-top={42}
        shadow-camera-bottom={-42}
      />
      {!night && <MountainSky top={sunset ? '#262958' : winter ? '#2464ab' : overcast ? '#516b7c' : '#3886b8'}
        horizon={horizon} sun={sun} warmth={sunset ? '#ff7435' : overcast ? '#78868b' : winter ? '#e1efff' : '#ffd08c'}
        cover={overcast ? 0.13 : winter ? 0.52 : sunset ? 0.34 : 0.46} />}
      {night && <Stars radius={1800} depth={190} count={2200} factor={3.5} fade speed={0.25} />}
      <Precipitation />
    </>
  )
}

export function World() {
  return (
    <>
      <Atmosphere />
        <Terrain />
        <Road />
        <Woodland />
        <Guardrails />
        <Cascade />
        <TrafficCar />
    </>
  )
}
