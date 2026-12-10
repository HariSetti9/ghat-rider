import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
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
  const foliage: THREE.PlaneGeometry[] = []
  const up = new THREE.Vector3(0, 1, 0)
  const add = (geometry: THREE.BufferGeometry, bark: boolean, shade: number) => {
    const piece = geometry.index ? geometry.toNonIndexed() : geometry
    if (piece !== geometry) geometry.dispose()
    piece.deleteAttribute('uv')
    const normal = piece.attributes.normal
    const colors = new Float32Array(normal.count * 3)
    for (let i = 0; i < normal.count; i++) {
      const light = shade * (0.76 + Math.max(-0.25, normal.getY(i)) * 0.26)
      colors.set(bark ? [light * 0.51, light * 0.22, light * 0.13] : [light, light * 1.07, light * 0.95], i * 3)
    }
    piece.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    pieces.push(piece)
  }
  const branch = (root: THREE.Vector3, tip: THREE.Vector3, radius: number) => {
    const direction = tip.clone().sub(root)
    const bark = new THREE.CylinderGeometry(radius * 0.23, radius, direction.length(), 5, 1, true)
    bark.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, direction.normalize()))
    bark.translate(...root.clone().lerp(tip, 0.5).toArray())
    add(bark, true, 0.89)
  }
  const branches = pine ? 23 : 13
  branch(new THREE.Vector3(0, 1.28, 0), new THREE.Vector3(0.055, pine ? 6.35 : 4.55, 0.06), 0.105)
  for (let i = 0; i < branches; i++) {
    const t = i / (branches - 1)
    const angle = i * 2.399 + (random() - 0.5) * 0.52
    const dir = new THREE.Vector3(Math.cos(angle), 0, Math.sin(angle))
    const length = (pine ? 1.45 * (1 - t) ** 0.84 + 0.10 : 0.58 + 0.82 * Math.sin(t * Math.PI)) * (0.68 + random() * 0.39)
    const root = new THREE.Vector3(0, (pine ? 1.62 : 1.41) + t * (pine ? 4.68 : 2.50), 0)
    const tip = root.clone().addScaledVector(dir, length)
    tip.y += pine ? (random() - 0.58) * 0.56 : 0.76 + random() * 0.37
    if (!pine || i % 2 === 0) branch(root, tip, 0.044 * (1 - t * 0.58))
    for (let twig = -1; twig <= 1; twig++) {
      const spread = root.clone().lerp(tip, twig ? 0.61 + random() * 0.18 : 0.94)
      spread.addScaledVector(new THREE.Vector3(-dir.z, 0, dir.x), twig * length * 0.19)
      const width = pine ? 0.14 + length * 0.19 : 0.36 + random() * 0.20
      for (let crossing = 0; crossing < (pine ? 2 : 3); crossing++) {
        const sheet = new THREE.PlaneGeometry(pine ? width * 3.3 + length * 0.45 : width * 3.8, pine ? width * 2.5 : width * 3.6)
        sheet.rotateZ((random() - 0.5) * 0.8)
        sheet.rotateX(pine ? (crossing ? 0.64 : 0.16) : crossing * 0.38)
        sheet.rotateY(-angle + crossing * 1.38 - twig * 0.32)
        sheet.translate(spread.x, spread.y + width * 0.18, spread.z)
        foliage.push(sheet)
      }
    }
  }
  const wood = mergeGeometries(pieces)
  const leaves = mergeGeometries(foliage)
  for (const piece of pieces) piece.dispose()
  for (const piece of foliage) piece.dispose()
  return { wood, leaves }
}

function leafTexture(pine: boolean) {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')!
  const random = randomSequence(pine ? 216 : 923)
  ctx.lineCap = 'round'
  for (let branch = 0; branch < 9; branch++) {
    const side = branch % 2 === 0 ? -1 : 1
    const base = 224 - branch * 14
    const endX = 128 + side * (58 + random() * 38) * (1 - branch * 0.055)
    const endY = base - 61 - random() * 32
    ctx.strokeStyle = '#765d45'
    ctx.lineWidth = 2.0
    ctx.beginPath()
    ctx.moveTo(128, base)
    ctx.quadraticCurveTo((endX + 128) * 0.5, base - 51, endX, endY)
    ctx.stroke()
    for (let i = 0; i < (pine ? 80 : 43); i++) {
      const t = random()
      const spread = Math.sin(t * Math.PI) * (pine ? 34 : 49) + 7
      const x = 128 + (endX - 128) * t + (random() - 0.5) * 12
      const y = base + (endY - base) * t - 21 * Math.sin(t * Math.PI) + (random() - 0.5) * spread
      const angle = (random() - 0.5) * 2.0 - side * 0.46
      const light = 108 + Math.floor(random() * 139)
      ctx.fillStyle = `rgb(${light - 7},${light},${light - 13})`
      ctx.beginPath()
      ctx.ellipse(x, y, pine ? 0.9 + random() * 2.2 : 3.8 + random() * 4.4, pine ? 4.5 + random() * 10 : 3.3 + random() * 4.7, angle, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

export function Woodland() {
  const quality = useGameStore((s) => s.settings.quality)
  const winter = useGameStore((s) => s.settings.weather === 'snow')
  const count = { low: 450, medium: 880, high: 1650, ultra: 2300 }[quality]
  const trunks = useRef<THREE.InstancedMesh>(null)
  const pine = useRef<THREE.InstancedMesh>(null)
  const broadleaf = useRef<THREE.InstancedMesh>(null)
  const pineWood = useRef<THREE.InstancedMesh>(null)
  const leafWood = useRef<THREE.InstancedMesh>(null)
  const rock = useRef<THREE.InstancedMesh>(null)
  const grass = useRef<THREE.InstancedMesh>(null)
  const pineGeometry = useMemo(() => makeCrown(true), [])
  const broadleafGeometry = useMemo(() => makeCrown(false), [])
  const pineLeaves = useMemo(() => leafTexture(true), [])
  const broadLeaves = useMemo(() => leafTexture(false), [])

  useLayoutEffect(() => {
    const meshes = [trunks.current, pine.current, broadleaf.current, rock.current, grass.current, pineWood.current, leafWood.current]
    const [trunkMesh, pineMesh, leafMesh, rockMesh, grassMesh, pineBranches, leafBranches] = meshes
    if (!trunkMesh || !pineMesh || !leafMesh || !rockMesh || !grassMesh || !pineBranches || !leafBranches) return
    const random = randomSequence(14731)
    const dummy = new THREE.Object3D()
    const tint = new THREE.Color()
    const frost = new THREE.Color('#c6d5d0')
    let pineCount = 0, leafCount = 0, treeCount = 0
    for (let i = 0; i < count; i++) {
      const { point, side, tangent } = roadFrame(random() ** 1.45)
      const offset = (8.5 + random() ** 1.43 * 295) * (random() < 0.48 ? -1 : 1)
      point.addScaledVector(side, offset).addScaledVector(tangent, (random() - 0.5) * 16)
      const ground = roadNear(point.x, point.z)
      if (ground.distance < 9) continue
      const y = terrainHeightAt(point.x, point.z)
      if (y > 390 || (ground.distance > 26 && Math.abs(terrainHeightAt(point.x + 3.8, point.z + 2.2) - y) > 5.6)) continue
      const isPine = y > 160 || random() > 0.55
      const scale = 0.72 + random() ** 1.72 * 2.24
      dummy.rotation.set((random() - 0.5) * 0.12, random() * Math.PI * 2, (random() - 0.5) * 0.12)
      dummy.position.set(point.x, y + 0.92 * scale - 0.27, point.z)
      dummy.scale.set(scale * 0.19, scale * 2.5, scale * 0.19)
      dummy.updateMatrix()
      trunkMesh.setMatrixAt(treeCount++, dummy.matrix)
      dummy.position.y = y - 0.25
      dummy.scale.set(scale * (isPine ? 1.00 : 1.49), scale * (isPine ? 1.38 : 1.18), scale * (isPine ? 1.03 : 1.46))
      dummy.updateMatrix()
      const mesh = isPine ? pineMesh : leafMesh
      const wood = isPine ? pineBranches : leafBranches
      const index = isPine ? pineCount++ : leafCount++
      mesh.setMatrixAt(index, dummy.matrix)
      wood.setMatrixAt(index, dummy.matrix)
      tint.setHSL((isPine ? 0.266 : 0.194) + random() * 0.065, 0.30 + random() * 0.19, 0.30 + random() * 0.19)
      if (winter) tint.lerp(frost, 0.35)
      mesh.setColorAt(index, tint)
    }
    trunkMesh.count = treeCount
    pineMesh.count = pineCount
    leafMesh.count = leafCount
    pineBranches.count = pineCount
    leafBranches.count = leafCount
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
    <instancedMesh key={`pine-bark-${count}`} ref={pineWood} args={[pineGeometry.wood, undefined, count]} receiveShadow>
      <meshStandardMaterial vertexColors color="#ae9680" roughness={1} />
    </instancedMesh>
    <instancedMesh key={`leaf-bark-${count}`} ref={leafWood} args={[broadleafGeometry.wood, undefined, count]} receiveShadow>
      <meshStandardMaterial vertexColors color="#ae9680" roughness={1} />
    </instancedMesh>
    <instancedMesh key={`pines-${count}`} ref={pine} args={[pineGeometry.leaves, undefined, count]} castShadow={quality !== 'low'} receiveShadow>
      <meshStandardMaterial map={pineLeaves} alphaTest={0.30} alphaToCoverage={quality !== 'low'} side={THREE.DoubleSide} roughness={0.91} />
    </instancedMesh>
    <instancedMesh key={`leaves-${count}`} ref={broadleaf} args={[broadleafGeometry.leaves, undefined, count]} castShadow={quality !== 'low'} receiveShadow>
      <meshStandardMaterial map={broadLeaves} alphaTest={0.38} alphaToCoverage={quality !== 'low'} side={THREE.DoubleSide} roughness={0.92} />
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
