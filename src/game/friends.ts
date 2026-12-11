import { Peer, type DataConnection } from 'peerjs'
import { create } from 'zustand'
import type { BikeId } from '../types'
import { useGameStore } from '../store/useGameStore'
import { localRider, roomStart } from './riderPose'

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const prefix = 'ghat-rider-v4-'
export const ROOM_CAPACITY = 4
type Phase = 'idle' | 'connecting' | 'hosting' | 'joined' | 'error'
export type NetworkPose = typeof localRider
export interface RiderSnapshot { id: string; name: string; color: string; bikeId: BikeId; pose: NetworkPose | null }

export const useFriends = create<{ phase: Phase; code: string; issue: string; riders: Pick<RiderSnapshot, 'id' | 'name' | 'color' | 'bikeId'>[] }>(() => ({
  phase: 'idle', code: '', issue: '', riders: [],
}))
export const remoteRiders = new Map<string, RiderSnapshot>()
export const normalizeCode = (value: string) => value.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4)
export const validCode = (value: string) => /^[A-Z]{4}$/.test(value)
export function readRoomCode(value: string) {
  try {
    const url = new URL(value.trim())
    if (url.origin !== window.location.origin) return ''
    const code = url.searchParams.get('ride')?.toUpperCase() ?? ''
    return validCode(code) ? code : ''
  } catch {
    return normalizeCode(value)
  }
}

let peer: Peer | undefined
let stage = 0
let timeout: number | undefined
let updateTimer: number | undefined
let recentRelay = 0
let name = 'Rider'
const channels = new Map<string, DataConnection>()
const seats = new Map<string, number>()
const guests = new Map<string, { rider: RiderSnapshot; seen: number }>()
const palette = ['#deb362', '#69b2bd', '#ca795d', '#b9c97b']

function setRoster(riders: RiderSnapshot[]) {
  const nextIds = new Set(riders.map((rider) => rider.id))
  for (const id of remoteRiders.keys()) if (!nextIds.has(id)) remoteRiders.delete(id)
  for (const rider of riders) remoteRiders.set(rider.id, rider)
  const current = useFriends.getState().riders
  if (current.length !== riders.length || riders.some((rider, i) =>
    current[i]?.id !== rider.id || current[i].name !== rider.name || current[i].color !== rider.color || current[i].bikeId !== rider.bikeId)) {
    useFriends.setState({ riders: riders.map(({ id, name, color, bikeId }) => ({ id, name, color, bikeId })) })
  }
}

export function leaveRoom(issue = '') {
  stage++
  clearTimeout(timeout)
  clearInterval(updateTimer)
  const closing = peer
  peer = undefined
  channels.clear()
  seats.clear()
  guests.clear()
  roomStart.slot = 0
  setRoster([])
  useFriends.setState({ phase: issue ? 'error' : 'idle', code: '', issue, riders: [] })
  closing?.destroy()
}

function sanitizeName(value: unknown) {
  return typeof value === 'string' ? value.trim().slice(0, 18) || 'Rider' : 'Rider'
}

function sanitizeBike(value: unknown): BikeId {
  return value === 'downhill' || value === 'trail' || value === 'road' || value === 'gravel' || value === 'classic' ? value : 'trail'
}

function readPose(value: unknown): NetworkPose | null {
  if (!value || typeof value !== 'object') return null
  const pose = value as Partial<NetworkPose>
  const { progress, offset, speed, heading, steer, lean, fall } = pose
  if (typeof progress !== 'number' || !Number.isFinite(progress) || progress < 0 || progress >= 1) return null
  const limit = (n: unknown, max: number) => typeof n === 'number' && Number.isFinite(n) ? Math.max(-max, Math.min(max, n)) : 0
  return {
    progress, offset: limit(offset, 38), speed: Math.max(0, limit(speed, 30)),
    heading: limit(heading, 1.5), steer: limit(steer, 1), lean: limit(lean, 0.9), fall: limit(fall, 1.5),
    lift: limit(pose.lift, 0.65), landing: Math.max(0, limit(pose.landing, 0.8)),
    airHeight: Math.max(0, limit(pose.airHeight, 1)),
    forkCompression: Math.max(0, limit(pose.forkCompression, 0.55)), rearCompression: Math.max(0, limit(pose.rearCompression, 0.5)),
    pedal: pose.pedal === true, brake: pose.brake === true,
  }
}

function localSnapshot(color: string) {
  const { screen, rideRoomCode, selectedBike } = useGameStore.getState()
  const inRoomRide = screen === 'playing' && rideRoomCode === useFriends.getState().code
  return { id: peer?.id ?? '', name, color, bikeId: selectedBike, pose: inRoomRide ? { ...localRider } : null }
}

function send(channel: DataConnection, payload: object) {
  if (!channel.open || (channel.dataChannel?.bufferedAmount ?? 0) > 32_768) return
  void channel.send(payload)
}

function hostTick() {
  for (const [id, guest] of guests) {
    if (Date.now() - guest.seen > 15_000) {
      guests.delete(id)
      channels.get(id)?.close()
      channels.delete(id)
      seats.delete(id)
    }
  }
  const roster = [...guests.values()].map(({ rider }) => rider)
  setRoster(roster)
  const riders = [localSnapshot(palette[0]), ...roster]
  for (const [id, channel] of channels) send(channel, { kind: 'room', riders, slot: seats.get(id) })
}

function acceptGuest(channel: DataConnection, generation: number) {
  if (channels.size >= ROOM_CAPACITY - 1) {
    channel.on('open', () => {
      send(channel, { kind: 'full' })
      window.setTimeout(() => channel.close(), 900)
    })
    return
  }
  const id = channel.peer
  if (channels.has(id)) {
    channel.close()
    return
  }
  channels.set(id, channel)
  const slot = [1, 2, 3].find((candidate) => ![...seats.values()].includes(candidate)) ?? 1
  seats.set(id, slot)
  const color = palette[slot]
  const handshake = window.setTimeout(() => {
    if (!guests.has(id)) {
      channels.delete(id)
      seats.delete(id)
      channel.close()
    }
  }, 12_000)
  const removed = () => {
    if (generation !== stage || channels.get(id) !== channel) return
    clearTimeout(handshake)
    channels.delete(id)
    seats.delete(id)
    guests.delete(id)
    hostTick()
  }
  channel.on('close', removed)
  channel.on('error', removed)
  channel.on('data', (data: unknown) => {
    if (generation !== stage || !data || typeof data !== 'object') return
    const message = data as { kind?: string; name?: unknown; bikeId?: unknown; pose?: unknown }
    if (message.kind !== 'pose') return
    clearTimeout(handshake)
    guests.set(id, { rider: { id, color, bikeId: sanitizeBike(message.bikeId), name: sanitizeName(message.name), pose: readPose(message.pose) }, seen: Date.now() })
  })
}

function connectGuest(client: Peer, room: string, generation: number) {
  const connection = client.connect(prefix + room, { serialization: 'json', reliable: false })
  const update = () => send(connection, { kind: 'pose', ...localSnapshot('') })
  connection.on('open', () => {
    if (generation !== stage) return
    update()
    updateTimer = window.setInterval(() => {
      if (useFriends.getState().phase === 'joined' && Date.now() - recentRelay > 15_000) {
        leaveRoom('The host stopped responding. Ask them to reopen the room.')
      } else {
        update()
      }
    }, 100)
  })
  connection.on('data', (data: unknown) => {
    if (generation !== stage || !data || typeof data !== 'object') return
    const { kind, riders, slot } = data as { kind?: string; riders?: unknown; slot?: number }
    if (kind === 'full') {
      leaveRoom('This room is full. Ask the host to free up a spot.')
      return
    }
    if (kind !== 'room' || !Array.isArray(riders) || riders.length > ROOM_CAPACITY) return
    if (slot === 1 || slot === 2 || slot === 3) roomStart.slot = slot
    recentRelay = Date.now()
    clearTimeout(timeout)
    if (useFriends.getState().phase !== 'joined') useFriends.setState({ phase: 'joined' })
    setRoster(riders.filter((rider) => rider && typeof rider.id === 'string' && rider.id !== client.id)
      .map((rider) => ({ id: rider.id.slice(0, 100), name: sanitizeName(rider.name), bikeId: sanitizeBike(rider.bikeId),
        color: palette.includes(rider.color) ? rider.color : palette[1], pose: readPose(rider.pose) })))
  })
  connection.on('close', () => { if (generation === stage) leaveRoom('The host closed the room.') })
  connection.on('error', () => { if (generation === stage) leaveRoom('Could not reach the host. Check the code or try another network.') })
}

export async function openRoom(displayName: string, code?: string, attempt = 0) {
  if (code !== undefined && !validCode(code)) {
    useFriends.setState({ phase: 'error', issue: 'Enter the four-letter room code.' })
    return
  }
  leaveRoom()
  if (typeof window.RTCPeerConnection !== 'function' || typeof window.WebSocket !== 'function') {
    leaveRoom('This window cannot open multiplayer connections. Open GHAT RIDER directly in Chrome, Edge, or Safari and try again.')
    return
  }
  const generation = stage
  const room = code ?? Array.from(crypto.getRandomValues(new Uint8Array(4)), (byte) => alphabet[byte % alphabet.length]).join('')
  name = sanitizeName(displayName)
  useFriends.setState({ phase: 'connecting', code: room, issue: '' })
  timeout = window.setTimeout(() => {
    if (generation === stage) leaveRoom(code ? 'Could not join. Check that the host still has the room open.' : 'The room service timed out. Try again in a moment.')
  }, 18_000)
  try {
    const guestId = Array.from(crypto.getRandomValues(new Uint8Array(12)), (byte) => byte.toString(16).padStart(2, '0')).join('')
    const clientId = code ? `${prefix}guest-${guestId}` : prefix + room
    const client = new Peer(clientId, { secure: true })
    peer = client
    client.on('error', (error) => {
      if (generation !== stage) return
      if (!code && error.type === 'unavailable-id' && attempt < 2) {
        void openRoom(displayName, undefined, attempt + 1)
        return
      }
      leaveRoom(error.type === 'peer-unavailable' ? 'Room not found. Check the code and ask the host to keep the game open.' :
        error.type === 'browser-incompatible' ? 'WebRTC is unavailable in this window. Open the game directly in your browser.' :
        error.type === 'unavailable-id' ? 'That code is already in use. Create another room.' : 'The connection service is unavailable. Try again or switch networks.')
    })
    client.on('disconnected', () => {
      if (generation === stage) leaveRoom('Connection to the room service was lost. Reopen the room to reconnect.')
    })
    if (!code) client.on('connection', (channel) => acceptGuest(channel, generation))
    client.on('open', () => {
      if (generation !== stage) return
      if (code) {
        try {
          connectGuest(client, room, generation)
        } catch (error) {
          console.error('Could not open the room data channel.', error)
          leaveRoom('Could not open a connection to the host. Try again from the game in a regular browser tab.')
        }
      } else {
        clearTimeout(timeout)
        useFriends.setState({ phase: 'hosting' })
        updateTimer = window.setInterval(hostTick, 100)
      }
    })
  } catch (error) {
    console.error('Could not initialize the room connection.', error)
    if (generation === stage) leaveRoom('Multiplayer setup failed before connecting. Reload the game and try again.')
  }
}
