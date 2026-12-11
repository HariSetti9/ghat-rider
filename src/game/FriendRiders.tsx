import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useGameStore } from '../store/useGameStore'
import { BikeModel, type BikeMotion } from './BikeModel'
import { angleDelta, contactOffset, groundHeight } from './dynamics'
import { remoteRiders, useFriends } from './friends'
import { roadFrame, yawOf } from './track'
import type { BikeId } from '../types'

function Friend({ id, color, bikeId }: { id: string; color: string; bikeId: BikeId }) {
  const group = useRef<THREE.Group>(null)
  const memo = useMemo(() => new THREE.Vector3(), [])
  const motion = useRef<BikeMotion>({ speed: 0, steer: 0, lean: 0, pedal: false, brake: false, lift: 0, landing: 0, forkCompression: 0, rearCompression: 0 })
  useFrame((_, dt) => {
    if (!group.current) return
    const pose = remoteRiders.get(id)?.pose
    if (!pose) {
      group.current.visible = false
      return
    }
    const frame = roadFrame(pose.progress)
    memo.copy(frame.point).addScaledVector(frame.side, pose.offset)
    memo.y = groundHeight(pose.progress, pose.offset) + contactOffset(pose.lift) + pose.airHeight
    const blend = !group.current.visible || group.current.position.distanceToSquared(memo) > 160 ? 1 : 1 - Math.exp(-12 * dt)
    group.current.position.lerp(memo, blend)
    const rotation = group.current.rotation
    const yaw = yawOf(frame.tangent) + pose.heading
    rotation.set(THREE.MathUtils.lerp(rotation.x, Math.asin(frame.tangent.y) + pose.lift + pose.fall * 0.2, blend),
      rotation.y + angleDelta(yaw, rotation.y) * blend,
      THREE.MathUtils.lerp(rotation.z, pose.fall || pose.lean, blend), 'YXZ')
    group.current.visible = true
    motion.current = { ...pose, forkCompression: pose.forkCompression ?? 0, rearCompression: pose.rearCompression ?? 0 }
  })
  return <group ref={group} name="Friend bicycle" visible={false}>
    <BikeModel color={color} bikeId={bikeId} jersey={color} tyre="all-terrain" motion={motion} />
  </group>
}

export function FriendRiders() {
  const riders = useFriends((state) => state.riders)
  const roomCode = useFriends((state) => state.code)
  const visible = useGameStore((state) => state.screen === 'playing' && Boolean(roomCode) && state.rideRoomCode === roomCode)
  return visible ? riders.map((rider) => <Friend key={rider.id} id={rider.id} color={rider.color} bikeId={rider.bikeId} />) : null
}
