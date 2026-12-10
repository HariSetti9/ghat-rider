import { useFrame } from '@react-three/fiber'
import { useMemo, useRef, type RefObject } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { TyreId } from '../types'

type XYZ = [number, number, number]
const axis = new THREE.Vector3(0, 1, 0)
const forward = new THREE.Vector3(0, 0, -1)
const v = (point: XYZ) => new THREE.Vector3(...point)
export const BIKE_SCALE = 0.61
const WHEEL_RADIUS = 0.61

export interface BikeMotion {
  speed: number
  steer: number
  lean: number
  pedal: boolean
  brake: boolean
  lift: number
  landing: number
}

function rod(a: THREE.Vector3, b: THREE.Vector3, radius: number, base = radius, sides = 7) {
  const direction = b.clone().sub(a)
  const geometry = new THREE.CylinderGeometry(radius, base, direction.length(), sides)
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(axis, direction.normalize()))
  geometry.translate(...a.clone().lerp(b, 0.5).toArray())
  return geometry
}

function pipeBatch(pipes: Array<[XYZ, XYZ, number]>) {
  const parts = pipes.map(([a, b, radius]) => rod(v(a), v(b), radius))
  const geometry = mergeGeometries(parts)
  parts.forEach((part) => part.dispose())
  return geometry
}

function Wheel({ spin, tyre, rear = false }: { spin: RefObject<THREE.Group | null>; tyre: TyreId; rear?: boolean }) {
  const road = tyre === 'road'
  const thickness = road ? 0.034 : tyre === 'grip' ? 0.060 : 0.048
  const wheel = useMemo(() => {
    const tubes: Array<[XYZ, XYZ, number]> = []
    const tread: THREE.BufferGeometry[] = []
    const radius = WHEEL_RADIUS - thickness
    for (let i = 0; i < 32; i++) {
      const angle = i * Math.PI / 16
      const cross = angle + (i % 4 < 2 ? 0.83 : -0.83)
      const flange = i % 2 === 0 ? -0.101 : 0.101
      tubes.push([[flange, Math.sin(cross) * 0.066, Math.cos(cross) * 0.066],
        [Math.sign(flange) * 0.017, Math.sin(angle) * (radius - 0.013), Math.cos(angle) * (radius - 0.013)], 0.0042])
      if (!road) {
        for (const side of [-1, 1]) {
          const a = angle + side * 0.022
          const block = new THREE.BoxGeometry(thickness * 0.48, 0.016, 0.037)
          block.rotateX(a)
          block.translate(side * thickness * 0.45, Math.cos(a) * (WHEEL_RADIUS - 0.004), Math.sin(a) * (WHEEL_RADIUS - 0.004))
          tread.push(block)
        }
      }
    }
    const treadGeometry = tread.length ? mergeGeometries(tread) : null
    tread.forEach((block) => block.dispose())
    const rotor = new THREE.Shape()
    rotor.absarc(0, 0, 0.152, 0, Math.PI * 2, false)
    const inner = new THREE.Path()
    inner.absarc(0, 0, 0.089, 0, Math.PI * 2, true)
    rotor.holes.push(inner)
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8
      const slot = new THREE.Path()
      slot.absellipse(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.011, 0.006, 0, Math.PI * 2, true, a + 0.34)
      rotor.holes.push(slot)
    }
    return { spokes: pipeBatch(tubes), tread: treadGeometry, rotor: new THREE.ShapeGeometry(rotor, 28) }
  }, [road, thickness])
  return <group ref={spin}>
    <mesh rotation={[0, Math.PI / 2, 0]} castShadow>
      <torusGeometry args={[WHEEL_RADIUS - thickness, thickness, 14, 72]} />
      <meshStandardMaterial color="#232622" roughness={0.91} />
    </mesh>
    {wheel.tread && <mesh geometry={wheel.tread}><meshStandardMaterial color="#353832" roughness={0.95} /></mesh>}
    <mesh rotation={[0, Math.PI / 2, 0]}>
      <torusGeometry args={[WHEEL_RADIUS - thickness - 0.028, 0.025, 9, 72]} />
      <meshStandardMaterial color="#7c8588" metalness={0.62} roughness={0.30} />
    </mesh>
    <mesh geometry={wheel.spokes}><meshStandardMaterial color="#aeb8b9" metalness={0.65} roughness={0.38} /></mesh>
    <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.059, 0.059, 0.24, 18]} /><meshStandardMaterial color="#6e7576" metalness={0.65} roughness={0.27} /></mesh>
    <mesh position={[-0.09, 0, 0]} rotation={[0, Math.PI / 2, 0]} geometry={wheel.rotor}>
      <meshStandardMaterial color="#a3acae" side={THREE.DoubleSide} metalness={0.76} roughness={0.28} />
    </mesh>
    {rear && <mesh position={[0.108, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
      <cylinderGeometry args={[0.115, 0.084, 0.047, 24]} /><meshStandardMaterial color="#858a85" metalness={0.66} roughness={0.38} />
    </mesh>}
  </group>
}

const frameWelds: Array<[XYZ, XYZ, number]> = [
  [[0, 1.48, -0.77], [0, 1.37, 0.45], 0.060],
  [[0, 1.48, -0.77], [0, 0.68, 0.13], 0.077],
  [[0, 0.68, 0.13], [0, 1.37, 0.45], 0.060],
  [[-0.12, 0.62, 1.02], [-0.10, 0.68, 0.13], 0.034],
  [[0.12, 0.62, 1.02], [0.10, 0.68, 0.13], 0.034],
  [[-0.115, 0.62, 1.02], [-0.03, 1.31, 0.43], 0.029],
  [[0.115, 0.62, 1.02], [0.03, 1.31, 0.43], 0.029],
]

function joint(mesh: THREE.Object3D | null, a: THREE.Vector3, b: THREE.Vector3) {
  if (!mesh) return
  mesh.position.copy(a).lerp(b, 0.5)
  const direction = b.clone().sub(a)
  mesh.scale.y = direction.length()
  mesh.quaternion.setFromUnitVectors(axis, direction.normalize())
}

const PEDAL_ARM = 0.265

function Rider({ crank, motion, color }: { crank: RefObject<number>; motion: RefObject<BikeMotion>; color: string }) {
  const limbs = useRef<(THREE.Mesh | null)[]>([])
  const shoes = useRef<(THREE.Mesh | null)[]>([])
  const torso = useRef<THREE.Group>(null)
  const hip = useRef(new THREE.Vector3())
  const knee = useRef(new THREE.Vector3())
  const foot = useRef(new THREE.Vector3())
  const shoulder = useRef(new THREE.Vector3())
  const elbow = useRef(new THREE.Vector3())
  const hand = useRef(new THREE.Vector3())
  const leg = useRef(new THREE.Vector3())
  const kneePlane = useRef(new THREE.Vector3())
  useFrame(() => {
    const braced = motion.current.brake ? 0.15 : 0
    const shift = motion.current.lift * 0.48
    const sway = motion.current.pedal ? Math.sin(crank.current) * 0.045 : 0
    if (torso.current) {
      torso.current.rotation.x = -braced + motion.current.lift * 0.38
      torso.current.rotation.z = -motion.current.lean * 0.23 + sway
      torso.current.position.x = sway * 0.42
      torso.current.position.z = braced * 0.45 + shift
    }
    for (let i = 0; i < 2; i++) {
      const side = i * 2 - 1
      const phase = crank.current + i * Math.PI
      hip.current.set(side * 0.15 + sway * 0.42, 1.74 + sway * side * 0.37, 0.49 + braced + shift)
      foot.current.set(side * 0.26, 0.745 + Math.cos(phase) * PEDAL_ARM, 0.13 + Math.sin(phase) * PEDAL_ARM)
      leg.current.subVectors(foot.current, hip.current)
      const length = leg.current.length()
      leg.current.multiplyScalar(1 / length)
      const thigh = 0.72, shin = 0.71
      const along = (thigh * thigh - shin * shin + length * length) / (2 * length)
      kneePlane.current.set(side * 0.16, 0, -1)
      kneePlane.current.addScaledVector(leg.current, -kneePlane.current.dot(leg.current)).normalize()
      knee.current.copy(hip.current).addScaledVector(leg.current, along)
        .addScaledVector(kneePlane.current, Math.sqrt(Math.max(0, thigh * thigh - along * along)))
      shoulder.current.set(side * 0.26, 2.37, -0.13 + braced + shift)
      elbow.current.set(side * 0.39, 1.96, -0.45 + braced + shift * 0.5)
      hand.current.set(side * 0.46, 1.72, -0.78 - side * motion.current.steer * 0.12)
      joint(limbs.current[i * 4], hip.current, knee.current)
      joint(limbs.current[i * 4 + 1], knee.current, foot.current)
      joint(limbs.current[i * 4 + 2], shoulder.current, elbow.current)
      joint(limbs.current[i * 4 + 3], elbow.current, hand.current)
      const shoe = shoes.current[i]
      if (shoe) {
        shoe.position.copy(foot.current).addScaledVector(forward, 0.07)
        shoe.rotation.x = Math.sin(phase) * 0.17
      }
    }
  })
  return <group>
    <group ref={torso}>
      <mesh position={[0, 2.05, 0.23]} rotation={[-0.68, 0, 0]} castShadow>
        <capsuleGeometry args={[0.26, 0.62, 6, 14]} /><meshStandardMaterial color={color} roughness={0.72} />
      </mesh>
      <mesh position={[0, 1.77, 0.51]} scale={[1.06, 0.69, 0.92]} castShadow>
        <sphereGeometry args={[0.265, 14, 9]} /><meshStandardMaterial color="#292e2d" roughness={0.83} />
      </mesh>
      <mesh position={[0, 2.56, -0.36]} scale={[0.82, 1.0, 0.96]}>
        <sphereGeometry args={[0.209, 17, 12]} /><meshStandardMaterial color="#a97152" roughness={0.77} />
      </mesh>
      <mesh position={[0, 2.68, -0.33]} scale={[0.91, 0.61, 1.16]} castShadow>
        <sphereGeometry args={[0.24, 20, 13]} /><meshStandardMaterial color="#d9dfd0" roughness={0.39} />
      </mesh>
      <mesh position={[0, 2.55, -0.50]} scale={[1, 0.45, 0.36]}>
        <sphereGeometry args={[0.196, 14, 10]} /><meshStandardMaterial color="#283b42" metalness={0.38} roughness={0.24} />
      </mesh>
    </group>
    {[0, 1].map((side) => <group key={side}>
      {[0.138, 0.105, 0.096, 0.069].map((size, i) => <mesh key={i} ref={(mesh) => { limbs.current[side * 4 + i] = mesh }} castShadow>
        <cylinderGeometry args={[size * 0.80, size, 1, 11]} /><meshStandardMaterial color={i < 2 ? '#303634' : i === 2 ? color : '#a97152'} roughness={0.77} />
      </mesh>)}
      <mesh ref={(mesh) => { shoes.current[side] = mesh }} scale={[0.92, 0.56, 1.62]} castShadow>
        <sphereGeometry args={[0.13, 13, 8]} /><meshStandardMaterial color="#252a28" roughness={0.9} />
      </mesh>
    </group>)}
  </group>
}

export function BikeModel({ color, tyre, motion, cockpit = false, garage = false, headlight = false, jersey = '#934332', phoneAnchor }: {
  color: string; tyre: TyreId; motion: RefObject<BikeMotion>; cockpit?: boolean; garage?: boolean
  headlight?: boolean; jersey?: string; phoneAnchor?: RefObject<THREE.Group | null>
}) {
  const front = useRef<THREE.Group>(null)
  const rear = useRef<THREE.Group>(null)
  const fork = useRef<THREE.Group>(null)
  const levers = useRef<(THREE.Group | null)[]>([])
  const crank = useRef<THREE.Group>(null)
  const pedals = useRef<(THREE.Mesh | null)[]>([])
  const angle = useRef(0)
  const cadence = useRef(0)
  const spin = useRef({ front: 0, rear: 0 })
  const tubes = useMemo(() => pipeBatch(frameWelds), [])
  const hardware = useMemo(() => pipeBatch([
    [[0, 1.31, 0.43], [0, 1.61, 0.56], 0.043],
    [[0.113, 0.71, 0.12], [0.113, 0.67, 1.02], 0.016],
    [[0.113, 0.55, 0.12], [0.113, 0.56, 1.02], 0.016],
  ]), [])
  const cockpitParts = useMemo(() => pipeBatch([
    [[-0.13, -0.82, -0.24], [-0.104, -0.40, -0.14], 0.050],
    [[0.13, -0.82, -0.24], [0.104, -0.40, -0.14], 0.050],
    [[-0.105, -0.17, -0.07], [0.105, -0.17, -0.07], 0.051],
    [[0, 0, 0], [0, 0.21, -0.06], 0.043],
    [[-0.48, 0.22, 0.015], [-0.20, 0.197, -0.028], 0.029],
    [[0.48, 0.22, 0.015], [0.20, 0.197, -0.028], 0.029],
    [[-0.20, 0.197, -0.028], [0, 0.19, -0.06], 0.035],
    [[0.20, 0.197, -0.028], [0, 0.19, -0.06], 0.035],
  ]), [])
  const cables = useMemo(() => {
    const parts = [-1, 1].map((side) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
      v([side * 0.38, 0.2, -0.055]), v([side * 0.18, 0.14, -0.21]),
      v([side * 0.06, -0.02, -0.18]), v([side * 0.12, -0.17, -0.07]),
    ]), 17, 0.008, 5, false))
    const geometry = mergeGeometries(parts)
    parts.forEach((part) => part.dispose())
    return geometry
  }, [])
  const forearms = useMemo(() => {
    const parts = [-1, 1].map((side) => rod(v([side * 0.76, -0.06, 0.77]), v([side * 0.48, 0.25, 0.079]), 0.057, 0.097, 16))
    const geometry = mergeGeometries(parts)
    parts.forEach((part) => part.dispose())
    return geometry
  }, [])
  const suspension = useMemo(() => pipeBatch([
    [[-0.109, -0.43, -0.145], [-0.095, -0.09, -0.057], 0.032],
    [[0.109, -0.43, -0.145], [0.095, -0.09, -0.057], 0.032],
  ]), [])
  const lampTarget = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, dt) => {
    const { speed, steer, brake, pedal, lift, landing } = motion.current
    const omega = speed / (WHEEL_RADIUS * BIKE_SCALE)
    spin.current.front = lift > 0.1 ? spin.current.front * Math.exp(-dt * 0.37) : omega
    spin.current.rear = lift < -0.1 ? spin.current.rear * Math.exp(-dt * 0.59) : omega
    if (front.current) front.current.rotation.x -= spin.current.front * dt
    if (rear.current) rear.current.rotation.x -= spin.current.rear * dt
    if (fork.current) {
      fork.current.rotation.y = THREE.MathUtils.damp(fork.current.rotation.y, steer * 0.24, 12, dt)
      fork.current.position.y = THREE.MathUtils.damp(fork.current.position.y, 1.48 + (brake ? 0.025 : 0) + landing * 0.055, 12, dt)
    }
    levers.current.forEach((lever, index) => {
      if (lever) lever.rotation.y = THREE.MathUtils.damp(lever.rotation.y, brake ? (index === 0 ? 0.38 : -0.38) : 0, 26, dt)
    })
    cadence.current = THREE.MathUtils.damp(cadence.current, pedal && !brake ? Math.min(12.1, 5.8 + speed * 0.43) : 0, pedal ? 11 : 19, dt)
    angle.current = (angle.current - cadence.current * dt) % (Math.PI * 2)
    if (crank.current) crank.current.rotation.x = angle.current
    pedals.current.forEach((platform, index) => {
      if (platform) platform.rotation.x = -angle.current + Math.sin(angle.current + index * Math.PI) * 0.17
    })
  })
  return <group scale={BIKE_SCALE}>
    <group position={[0, 0.615, 1.02]}><Wheel spin={rear} tyre={tyre} rear /></group>
    <mesh geometry={tubes} castShadow><meshStandardMaterial color={color} metalness={0.45} roughness={0.27} /></mesh>
    <mesh geometry={hardware}><meshStandardMaterial color="#4e5656" metalness={0.65} roughness={0.32} /></mesh>
    <group ref={fork} position={[0, 1.48, -0.77]}>
      <group position={[0, -0.865, -0.25]}><Wheel spin={front} tyre={tyre} /></group>
      <mesh geometry={cockpitParts} castShadow><meshStandardMaterial color="#3d4548" metalness={0.62} roughness={0.38} /></mesh>
      <mesh geometry={cables}><meshStandardMaterial color="#222b30" metalness={0.25} roughness={0.65} /></mesh>
      <mesh position={[0, 0.201, -0.075]} rotation={[0.32, 0, 0]}>
        <boxGeometry args={[0.13, 0.032, 0.12]} /><meshStandardMaterial color="#222b2f" metalness={0.75} roughness={0.32} />
      </mesh>
      <mesh geometry={suspension}><meshStandardMaterial color="#c9a871" metalness={0.86} roughness={0.24} /></mesh>
      <mesh position={[-0.123, -0.69, -0.237]} rotation={[0.38, 0, 0]}>
        <boxGeometry args={[0.061, 0.11, 0.079]} /><meshStandardMaterial color="#a5502b" metalness={0.64} roughness={0.38} />
      </mesh>
      {phoneAnchor && <group ref={phoneAnchor} position={[0, 0.305, -0.15]}>
        <mesh position={[0, -0.083, 0.045]} rotation={[0.31, 0, 0]}>
          <boxGeometry args={[0.115, 0.17, 0.068]} /><meshStandardMaterial color="#202625" metalness={0.58} roughness={0.42} />
        </mesh>
        <mesh rotation={[-1.03, 0, 0]} castShadow>
          <boxGeometry args={[0.35, 0.205, 0.031]} /><meshStandardMaterial color="#111a19" metalness={0.48} roughness={0.28} />
        </mesh>
      </group>}
      {cockpit && <mesh geometry={forearms}><meshStandardMaterial color="#b17a57" roughness={0.89} /></mesh>}
      {[-1, 1].map((side, index) => <group key={side} position={[side * 0.427, 0.218, 0.006]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.044, 0.047, 0.162, 18]} /><meshStandardMaterial color="#1c2323" roughness={0.88} /></mesh>
        {[-1, 1].map((end) => <mesh key={end} position={[end * 0.081, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.044, 0.045, 0.015, 16]} /><meshStandardMaterial color="#747c79" metalness={0.82} roughness={0.29} />
        </mesh>)}
        <group ref={(lever) => { levers.current[index] = lever }} position={[-side * 0.061, -0.016, -0.025]}>
          <mesh position={[side * 0.053, -0.024, -0.047]} rotation={[0, side * 0.33, -side * 1.39]}>
            <capsuleGeometry args={[0.013, 0.116, 4, 10]} /><meshStandardMaterial color="#a4aeab" metalness={0.87} roughness={0.32} />
          </mesh>
        </group>
        {cockpit ? <>
          <mesh position={[side * 0.029, 0.044, 0.039]} rotation={[0.14, side * 0.21, side * 0.29]} scale={[1.12, 0.64, 1.45]}>
            <sphereGeometry args={[0.080, 17, 11]} /><meshStandardMaterial color="#215f57" roughness={0.67} />
          </mesh>
          <mesh position={[side * 0.086, 0.023, 0.105]} rotation={[1.2, 0, side * 0.38]}>
            <cylinderGeometry args={[0.074, 0.077, 0.09, 12]} /><meshStandardMaterial color="#172220" roughness={0.92} />
          </mesh>
          {[-0.04, -0.009, 0.024, 0.056].map((x) => <mesh key={x} position={[x, 0.025, -0.033]} rotation={[0.52, 0, 0]}>
            <capsuleGeometry args={[0.0175, 0.047, 4, 9]} /><meshStandardMaterial color="#18312d" roughness={0.8} />
          </mesh>)}
        </> : !garage && <mesh position={[0, 0.037, 0.018]} scale={[0.97, 0.66, 1.38]}><sphereGeometry args={[0.074, 14, 9]} /><meshStandardMaterial color="#313735" roughness={0.9} /></mesh>}
      </group>)}
      {headlight && <>
        <primitive object={lampTarget} position={[0, -0.85, -9]} />
        <spotLight target={lampTarget} position={[0, 0.14, -0.10]} color="#dff0ff" intensity={55} distance={34} angle={0.41} penumbra={0.6} />
      </>}
    </group>
    <mesh position={[0, 1.65, 0.55]} scale={[1, 0.35, 1.61]} castShadow>
      <sphereGeometry args={[0.16, 16, 9]} /><meshStandardMaterial color="#262a27" roughness={0.8} />
    </mesh>
    <group ref={crank} position={[0, 0.7, 0.13]}>
      <mesh position={[0.115, 0, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.147, 0.018, 8, 30]} /><meshStandardMaterial color="#858a83" metalness={0.58} /></mesh>
      {[-1, 1].map((side, index) => <group key={side} position={[side * 0.26, -side * PEDAL_ARM, 0]}>
        <mesh position={[-side * 0.067, side * (PEDAL_ARM / 2), 0]}><boxGeometry args={[0.054, PEDAL_ARM + 0.035, 0.050]} /><meshStandardMaterial color="#717875" metalness={0.62} /></mesh>
        <mesh ref={(platform) => { pedals.current[index] = platform }}><boxGeometry args={[0.19, 0.041, 0.145]} /><meshStandardMaterial color="#2a2e2b" roughness={0.83} /></mesh>
      </group>)}
    </group>
    {!cockpit && !garage && <Rider crank={angle} motion={motion} color={jersey} />}
  </group>
}
