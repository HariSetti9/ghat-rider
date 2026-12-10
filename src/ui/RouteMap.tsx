import { memo, useMemo } from 'react'
import { finishProgress, setActiveRoute, switchbacks, terrainHeightAt, trackLength, trackSamples, waterfallGuides } from '../game/track'
import { remoteRiders } from '../game/friends'
import type { RouteId } from '../types'

function makeMap(routeId: RouteId, endless: boolean) {
  setActiveRoute(routeId)
  const samples = endless ? trackSamples : trackSamples.slice(0, Math.round(finishProgress * (trackSamples.length - 1)) + 1)
  const xs = samples.map((point) => point.x)
  const zs = samples.map((point) => point.z)
  const minX = Math.min(...xs), minZ = Math.min(...zs)
  const spanX = Math.max(...xs) - minX, spanZ = Math.max(...zs) - minZ
  const scale = Math.min(112 / spanX, 206 / spanZ)
  const xOffset = (148 - spanX * scale) / 2
  const yOffset = (238 - spanZ * scale) / 2
  const toMap = (x: number, z: number) => [xOffset + (x - minX) * scale, yOffset + (z - minZ) * scale]
  const points = samples.map(({ x, z }) => toMap(x, z))
  const trace = (vertices: number[][]) => vertices.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('')
  const line = trace(points)
  const falls = waterfallGuides.map(({ points }) => trace(points.map(([x, z]) => toMap(x, z))))
  const corners = switchbacks.map(({ progress }) => {
    const point = trackSamples[indexAt(progress, trackSamples.length)]
    return toMap(point.x, point.z)
  })
  const focus = switchbacks.map(({ progress }) => trackSamples[indexAt(progress, trackSamples.length)])
  const focusX = focus.map((point) => toMap(point.x, point.z)[0])
  const focusY = focus.map((point) => toMap(point.x, point.z)[1])
  const detail = `${Math.max(0, Math.min(...focusX) - 18)} ${Math.max(0, Math.min(...focusY) - 18)} ${Math.min(148, Math.max(...focusX) + 18) - Math.max(0, Math.min(...focusX) - 18)} ${Math.min(238, Math.max(...focusY) + 18) - Math.max(0, Math.min(...focusY) - 18)}`
  const bands = [25, 65, 105, 150, 200, 255, 315, 380]
  const rows = 47, cols = 28
  const heights = Array.from({ length: rows + 1 }, (_, y) => Array.from({ length: cols + 1 }, (_, x) =>
    terrainHeightAt(minX + (x * 148 / cols - xOffset) / scale, minZ + (y * 238 / rows - yOffset) / scale)))
  const contours = bands.map((level) => {
    let path = ''
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const values = [heights[y][x], heights[y][x + 1], heights[y + 1][x + 1], heights[y + 1][x]]
      const corners = [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]
      const crossings: string[] = []
      for (let i = 0; i < 4; i++) {
        const next = (i + 1) % 4
        if ((values[i] >= level) === (values[next] >= level)) continue
        const fraction = (level - values[i]) / (values[next] - values[i])
        const gx = corners[i][0] + (corners[next][0] - corners[i][0]) * fraction
        const gy = corners[i][1] + (corners[next][1] - corners[i][1]) * fraction
        crossings.push(`${(gx * 148 / cols).toFixed(1)} ${(gy * 238 / rows).toFixed(1)}`)
      }
      for (let i = 0; i + 1 < crossings.length; i += 2) path += `M${crossings[i]}L${crossings[i + 1]}`
    }
    return path
  })
  return { line, points, contours, falls, corners, detail }
}

const mapCache = new Map<string, ReturnType<typeof makeMap>>()

function getMap(routeId: RouteId, endless: boolean) {
  const key = `${routeId}:${endless ? 'circuit' : 'descent'}`
  const cached = mapCache.get(key)
  if (cached) return cached
  const data = makeMap(routeId, endless)
  mapCache.set(key, data)
  return data
}

function indexAt(progress: number, count: number) {
  return Math.round(Math.max(0, Math.min(1, progress)) * (count - 1))
}

const Contours = memo(function Contours({ data }: { data: ReturnType<typeof makeMap> }) {
  return <g className="map-contours">
    {data.contours.map((path, index) => <path d={path} key={index} />)}
  </g>
})

export function RouteMap({ progress, endless, routeId, zoom = false }: { progress: number; endless: boolean; routeId: RouteId; zoom?: boolean }) {
  const data = useMemo(() => getMap(routeId, endless), [routeId, endless])
  const { line, points, falls, corners, detail } = data
  const [x, y] = points[indexAt(progress, points.length)]
  const [startX, startY] = points[0]
  const [endX, endY] = points[points.length - 1]
  return <svg className={`trail-map${zoom ? ' trail-map-zoom' : ''}`} viewBox={zoom ? detail : '0 0 148 238'} role="img" aria-label={zoom ? `Close-up of ${routeId} hairpins` : 'Topographic route map'}>
    <Contours data={data} />
    <g className="map-water">{falls.map((path) => <path key={path} d={path} />)}</g>
    <path className="map-route-shadow" d={line} />
    <path className="map-route" d={line} />
    <path className="map-route-done" d={line} pathLength={1} strokeDasharray={`${Math.max(0.001, progress)} 1`} />
    <circle className="map-start" cx={startX} cy={startY} r="4" />
    {!endless && <rect className="map-finish" x={endX - 3} y={endY - 3} width="6" height="6" />}
    {corners.map(([cx, cy], index) => <g key={index}>
      <circle className="map-hairpin" cx={cx} cy={cy} r={zoom ? 1.05 : 3} />
      {zoom && <text className="map-hairpin-number" x={cx} y={cy} dy=".34em">{index + 1}</text>}
    </g>)}
    {endless && Array.from(remoteRiders.values(), ({ id, pose, color }) => {
      if (!pose) return null
      const [cx, cy] = points[indexAt(pose.progress, points.length)]
      const lift = pose.lift > 0.09 ? 'front' : pose.lift < -0.09 ? 'rear' : undefined
      return <circle className="map-friend" key={id} cx={cx} cy={cy} r={lift ? 4 : 3} fill={color} data-wheel-lift={lift} />
    })}
    <circle className="map-you-halo" cx={x} cy={y} r="7" />
    <circle className="map-you" cx={x} cy={y} r="4.1" />
  </svg>
}

export function upcomingHairpin(progress: number, endless: boolean) {
  const distance = progress * (endless ? 1 : finishProgress)
  for (const corner of switchbacks) {
    const metres = Math.round((corner.progress - distance) * trackLength)
    if (metres >= 0 && metres <= 120) return { turn: corner.turn, metres: Math.ceil(metres / 5) * 5, speed: corner.speed }
  }
  return null
}

