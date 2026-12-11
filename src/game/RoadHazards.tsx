import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import type { Group } from 'three'
import { useGameStore } from '../store/useGameStore'
import { groundHeight } from './dynamics'
import { deerOffset, makeHazards, hazardElapsed, logHeight, treeAngle, type RoadHazard } from './hazards'
import { ROAD_HALF_WIDTH, roadFrame, yawOf } from './track'

function Deer({ hazard }: { hazard: RoadHazard }) {
  const model = useRef<Group>(null)
  const legs = useRef<Array<Group | null>>([])
  useFrame(() => {
    if (!model.current) return
    const time = hazardElapsed.get(hazard.progress)
    model.current.visible = time !== undefined && time < 2.7
    if (time === undefined || !model.current.visible) return
    const offset = deerOffset(hazard, time)
    const { point } = roadFrame(hazard.progress)
    model.current.position.set(-offset, groundHeight(hazard.progress, offset) - point.y + Math.abs(Math.sin(time * 16)) * 0.13, 0)
    legs.current.forEach((leg, index) => {
      if (leg) leg.rotation.x = Math.sin(time * 16 + index * Math.PI / 2) * 0.56
    })
  })
  return <group ref={model} visible={false} rotation-y={-hazard.direction * Math.PI / 2}>
    <mesh position={[0, 0.94, 0]} scale={[0.26, 0.31, 0.68]} castShadow>
      <sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#9b6540" />
    </mesh>
    <mesh position={[0, 1.18, -0.43]} rotation-x={-0.42}>
      <capsuleGeometry args={[0.14, 0.42, 4, 8]} /><meshStandardMaterial color="#98643e" />
    </mesh>
    <mesh position={[0, 1.48, -0.62]} scale={[0.16, 0.15, 0.28]}>
      <sphereGeometry args={[1, 12, 8]} /><meshStandardMaterial color="#ad7650" />
    </mesh>
    {[-1, 1].map((side) => <mesh key={side} position={[side * 0.12, 1.62, -0.54]} rotation-z={side * -0.43}>
      <coneGeometry args={[0.064, 0.24, 6]} /><meshStandardMaterial color="#704c37" />
    </mesh>)}
    {[-1, 1].flatMap((side) => [-1, 1].map((end, index) =>
      <group key={`${side}:${end}`} position={[side * 0.17, 0.87, end * 0.39]} ref={(leg) => { legs.current[(side > 0 ? 2 : 0) + index] = leg }}>
        <mesh position={[0, -0.39, 0]}><cylinderGeometry args={[0.062, 0.035, 0.79, 6]} /><meshStandardMaterial color="#664731" /></mesh>
      </group>
    ))}
  </group>
}

function Obstacle({ hazard }: { hazard: RoadHazard }) {
  const tree = useRef<Group>(null)
  const { point, tangent } = roadFrame(hazard.progress)
  const width = ROAD_HALF_WIDTH
  const reach = width + 0.95
  const leftHeight = groundHeight(hazard.progress, width)
  const rightHeight = groundHeight(hazard.progress, -width)
  const logY = (leftHeight + rightHeight) / 2 - point.y + logHeight / 2
  useFrame(() => {
    if (tree.current) tree.current.rotation.z = -hazard.direction * treeAngle(hazardElapsed.get(hazard.progress) ?? 0)
  })
  return <group position={point} rotation-y={yawOf(tangent)}>
    {hazard.kind === 'deer' && <Deer hazard={hazard} />}
    {hazard.kind === 'log' && <group position-y={logY} rotation-z={Math.atan2(rightHeight - leftHeight, width * 2)}>
      <mesh rotation-z={Math.PI / 2} castShadow receiveShadow>
        <cylinderGeometry args={[0.14, 0.17, width * 2 + 0.25, 10]} /><meshStandardMaterial color="#80583a" roughness={0.97} />
      </mesh>
      {[-1, 1].map((side) => <mesh key={side} position-x={side * (width + 0.13)} rotation-z={Math.PI / 2}>
        <cylinderGeometry args={[0.126, 0.126, 0.028, 12]} /><meshStandardMaterial color="#c29a68" />
      </mesh>)}
      <mesh position={[width * 0.77, 0.12, 0.2]} rotation-x={0.8}>
        <cylinderGeometry args={[0.048, 0.074, 0.43, 6]} /><meshStandardMaterial color="#644733" />
      </mesh>
    </group>}
    {hazard.kind === 'tree' && <group ref={tree} position={[-hazard.direction * (width + 0.75), logY - 0.11, 0]}>
      <mesh position-y={reach * 0.5} castShadow receiveShadow>
        <cylinderGeometry args={[0.13, 0.32, reach, 9]} /><meshStandardMaterial color="#614733" roughness={0.95} />
      </mesh>
      {[0.64, 0.79, 0.92].map((height, i) => <mesh key={height} position-y={reach * height} castShadow>
        <coneGeometry args={[1.25 - i * 0.25, reach * 0.39, 8]} /><meshStandardMaterial color={i === 1 ? '#3b5537' : '#30472e'} roughness={0.94} />
      </mesh>)}
    </group>}
  </group>
}

export function RoadHazards() {
  const route = useGameStore((state) => state.routeId)
  const seed = useGameStore((state) => state.hazardSeed)
  const endless = useGameStore((state) => state.endless)
  const playing = useGameStore((state) => state.screen === 'playing')
  const hazards = useMemo(() => makeHazards(route, seed, endless), [route, seed, endless])
  return playing ? hazards.map((hazard) => <Obstacle key={`${route}:${hazard.progress}`} hazard={hazard} />) : null
}
