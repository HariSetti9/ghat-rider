import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { useGameStore } from '../store/useGameStore'
import { roadFrame, roadNear, terrainHeightAt } from './track'

const randomSequence = (initial: number) => {
  let seed = initial
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646
}

export function grainTexture(ground: boolean) {
  const size = 128
  const random = randomSequence(ground ? 72 : 41)
  const pixels = new Uint8Array(size * size * 4)
  for (let i = 0; i < size * size; i++) {
    const x = i % size, y = Math.floor(i / size)
    const patches = Math.sin(x * Math.PI / 32 + Math.sin(y * Math.PI / 32)) * Math.cos(y * Math.PI / 32)
    const grain = random()
    const shade = Math.round((ground ? 204 : 177) + patches * 15 + grain * 38 - (grain < 0.06 ? 42 : 0))
    pixels.set([shade, shade, shade, 255], i * 4)
  }
  const texture = new THREE.DataTexture(pixels, size, size)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter
  texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}

function makeCrown(pine: boolean) {
  const random = randomSequence(pine ? 17 : 39)
  const pieces: THREE.BufferGeometry[] = []
  const color = new THREE.Color()
  for (let i = 0; i < (pine ? 9 : 7); i++) {
    const angle = i * 2.4
    const radius = pine ? 1 - i * 0.082 : 0.6 + random() * 0.4
    const size = pine ? radius : 0.88
    const piece = new THREE.IcosahedronGeometry(1, 2)
    const pos = piece.attributes.position
    const colors: number[] = []
    for (let j = 0; j < pos.count; j++) {
      const x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j)
      const variation = 0.9 + Math.sin(x * 13 + y * 17 + z * 19 + i * 5) * 0.15
      pos.setXYZ(j, x * variation, y * variation, z * variation)
      color.setScalar(0.64 + (y + 1) * 0.15 + variation * 0.12)
      colors.push(color.r, color.g, color.b)
    }
    piece.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    piece.scale(size, pine ? 0.73 : 0.72, size * 0.9)
    const spread = pine ? radius * 0.27 : radius * 0.9
    piece.translate(Math.cos(angle) * spread, pine ? 2.1 + i * 0.44 : 2.5 + random() * 1.15, Math.sin(angle) * spread)
    pieces.push(piece)
  }
  const merged = mergeGeometries(pieces)
  for (const piece of pieces) piece.dispose()
  merged.deleteAttribute('normal')
  merged.deleteAttribute('uv')
  const result = mergeVertices(merged)
  merged.dispose()
  result.computeVertexNormals()
  return result
}

export function Woodland() {
  const quality = useGameStore((s) => s.settings.quality)
  const winter = useGameStore((s) => s.settings.weather === 'snow')
  const count = { low: 420, medium: 720, high: 1050, ultra: 1400 }[quality]
  const trunks = useRef<THREE.InstancedMesh>(null)
  const pine = useRef<THREE.InstancedMesh>(null)
  const broadleaf = useRef<THREE.InstancedMesh>(null)
  const rock = useRef<THREE.InstancedMesh>(null)
  const grass = useRef<THREE.InstancedMesh>(null)
  const pineGeometry = useMemo(() => makeCrown(true), [])
  const broadleafGeometry = useMemo(() => makeCrown(false), [])

  useLayoutEffect(() => {
    const meshes = [trunks.current, pine.current, broadleaf.current, rock.current, grass.current]
    const [trunkMesh, pineMesh, leafMesh, rockMesh, grassMesh] = meshes
    if (!trunkMesh || !pineMesh || !leafMesh || !rockMesh || !grassMesh) return
    const random = randomSequence(14731)
    const dummy = new THREE.Object3D()
    const tint = new THREE.Color()
    let pineCount = 0, leafCount = 0, treeCount = 0
    for (let i = 0; i < count; i++) {
      const { point, side, tangent } = roadFrame(random() ** 1.45)
      const offset = (10 + random() ** 1.7 * 215) * (random() < 0.48 ? -1 : 1)
      point.addScaledVector(side, offset).addScaledVector(tangent, (random() - 0.5) * 16)
      const ground = roadNear(point.x, point.z)
      if (ground.distance < 9) continue
      const y = terrainHeightAt(point.x, point.z)
      const isPine = y > 165 || random() > 0.48
      const scale = 0.65 + random() ** 1.6 * 1.65
      dummy.rotation.set((random() - 0.5) * 0.12, random() * Math.PI * 2, (random() - 0.5) * 0.12)
      dummy.position.set(point.x, y + 1.4 * scale - 0.22, point.z)
      dummy.scale.set(scale * 0.13, scale * (isPine ? 3.6 : 3.0), scale * 0.13)
      dummy.updateMatrix()
      trunkMesh.setMatrixAt(treeCount++, dummy.matrix)
      dummy.position.y = y - 0.25
      dummy.scale.set(scale * (isPine ? 1.45 : 1.85), scale * 1.24, scale * 1.55)
      dummy.updateMatrix()
      const mesh = isPine ? pineMesh : leafMesh
      const index = isPine ? pineCount++ : leafCount++
      mesh.setMatrixAt(index, dummy.matrix)
      tint.setHSL(0.215 + random() * 0.095, 0.26 + random() * 0.19, 0.23 + random() * 0.12)
      if (winter) tint.lerp(new THREE.Color('#b2ccdc'), 0.46)
      mesh.setColorAt(index, tint)
    }
    trunkMesh.count = treeCount
    pineMesh.count = pineCount
    leafMesh.count = leafCount
    for (let i = 0; i < count; i++) {
      const { point, side } = roadFrame(random())
      point.addScaledVector(side, (7.25 + random() ** 2 * 31) * (random() > 0.5 ? 1 : -1))
      const y = terrainHeightAt(point.x, point.z)
      const s = 0.35 + random() * 0.7
      dummy.position.set(point.x, y + s * 0.16, point.z)
      dummy.rotation.set(0, random() * 6.28, random() * 0.22)
      dummy.scale.set(s, s * 1.5, s)
      dummy.updateMatrix()
      grassMesh.setMatrixAt(i, dummy.matrix)
      tint.setHSL(0.18 + random() * 0.13, 0.35, 0.26 + random() * 0.18)
      if (winter) tint.set('#c2d3e2')
      grassMesh.setColorAt(i, tint)
      if (i < Math.floor(count / 5)) {
        point.addScaledVector(side, random() * 6)
        dummy.position.set(point.x, terrainHeightAt(point.x, point.z) - 0.1, point.z)
        dummy.scale.set(s * 1.65, s * 0.75, s * 1.2)
        dummy.updateMatrix()
        rockMesh.setMatrixAt(i, dummy.matrix)
      }
    }
    for (const mesh of meshes) {
      if (!mesh) continue
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [count, winter])

  return <group>
    <instancedMesh key={`trunks-${count}`} ref={trunks} args={[undefined, undefined, count]} castShadow>
      <cylinderGeometry args={[0.35, 0.85, 1, 7]} /><meshStandardMaterial color="#615040" roughness={1} />
    </instancedMesh>
    <instancedMesh key={`pines-${count}`} ref={pine} args={[pineGeometry, undefined, count]} castShadow={quality !== 'low'} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.95} />
    </instancedMesh>
    <instancedMesh key={`leaves-${count}`} ref={broadleaf} args={[broadleafGeometry, undefined, count]} castShadow={quality !== 'low'} receiveShadow>
      <meshStandardMaterial vertexColors roughness={0.96} />
    </instancedMesh>
    <instancedMesh key={`rock-${count}`} ref={rock} args={[undefined, undefined, Math.floor(count / 5)]} receiveShadow>
      <dodecahedronGeometry args={[1, 0]} /><meshStandardMaterial color="#716960" roughness={1} flatShading />
    </instancedMesh>
    <instancedMesh key={`grass-${count}`} ref={grass} args={[undefined, undefined, count]} receiveShadow>
      <icosahedronGeometry args={[0.6, 0]} /><meshStandardMaterial roughness={1} />
    </instancedMesh>
  </group>
}

const skyVertex = `
varying vec3 ray;
void main() {
  ray = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const skyFragment = `
varying vec3 ray;
uniform vec3 topColor;
uniform vec3 horizonColor;
uniform vec3 sunDirection;
uniform vec3 sunColor;
uniform float cloudCover;
uniform float time;

float hash(vec2 n) {
  return fract(sin(dot(n, vec2(127.1, 311.7))) * 43758.5453);
}
float noise(vec2 n) {
  vec2 p = floor(n), f = fract(n);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(p), hash(p + vec2(1, 0)), f.x), mix(hash(p + vec2(0, 1)), hash(p + 1.0), f.x), f.y);
}
float cloudNoise(vec2 p) {
  float height = 0.0, strength = 0.54;
  for (int i = 0; i < 5; i++) {
    height += noise(p) * strength;
    p = mat2(1.72, -1.11, 1.11, 1.72) * p + 4.3;
    strength *= 0.49;
  }
  return height;
}
void main() {
  vec3 direction = normalize(ray);
  float elevation = max(0.0, direction.y);
  float facing = max(0.0, dot(direction, sunDirection));
  vec3 sky = mix(horizonColor, topColor, pow(elevation, 0.62));
  sky += sunColor * (pow(facing, 13.0) * 0.31 + pow(facing, 180.0) * 0.44);
  sky += sunColor * smoothstep(0.99970, 0.99991, facing) * 4.5;
  vec2 uv = direction.xz * (2.1 / max(0.115, elevation + 0.085)) + vec2(time * 0.008, -time * 0.0015);
  float cloud = cloudNoise(uv);
  float edge = smoothstep(cloudCover, cloudCover + 0.17, cloud) * smoothstep(0.025, 0.16, elevation);
  float warm = clamp((sunColor.r - sunColor.b) * 1.37, 0.0, 1.0);
  float overcast = 1.0 - smoothstep(0.13, 0.37, cloudCover);
  vec3 cloudLight = mix(vec3(0.84, 0.90, 0.93), mix(vec3(0.42, 0.21, 0.29), vec3(1.0, 0.57, 0.33), pow(facing, 3.0)), warm);
  cloudLight *= 1.0 - overcast * 0.43;
  vec3 shade = mix(topColor * 0.67, cloudLight, smoothstep(0.11, 0.69, cloud));
  shade += sunColor * pow(facing, 5.0) * 0.29;
  gl_FragColor = vec4(mix(sky, shade, edge * 0.87), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function MountainSky({ top, horizon, sun, warmth, cover }: {
  top: string, horizon: string, sun: THREE.Vector3, warmth: string, cover: number
}) {
  const dome = useRef<THREE.Mesh>(null)
  const { camera } = useThree()
  const uniforms = useMemo(() => ({
    topColor: { value: new THREE.Color(top) },
    horizonColor: { value: new THREE.Color(horizon) },
    sunDirection: { value: sun.clone().normalize() },
    sunColor: { value: new THREE.Color(warmth) },
    cloudCover: { value: cover },
    time: { value: 0 },
  }), [top, horizon, sun, warmth, cover])
  useFrame(({ clock }) => {
    dome.current?.position.copy(camera.position)
    uniforms.time.value = clock.elapsedTime
  })
  return <mesh ref={dome} frustumCulled={false} renderOrder={-20}>
    <sphereGeometry args={[2000, 28, 16]} />
    <shaderMaterial uniforms={uniforms} vertexShader={skyVertex} fragmentShader={skyFragment} side={THREE.BackSide} depthWrite={false} fog={false} />
  </mesh>
}
