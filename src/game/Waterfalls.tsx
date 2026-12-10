import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'
import { terrainHeightAt } from './track'

const waterfalls = [
  { points: [[308, -220], [270, -206], [249, -178], [220, -159]], width: 12.6 },
  { points: [[-305, -433], [-274, -455], [-230, -473], [-198, -489]], width: 15.1 },
  { points: [[510, -1097], [479, -1120], [448, -1144], [418, -1158]], width: 12.2 },
] satisfies { points: [number, number][]; width: number }[]

const waterfallVertex = `
varying vec2 flowUv;
varying vec3 surface;
#include <fog_pars_vertex>
void main() {
  flowUv = uv;
  surface = normalize(normal);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`

const waterfallFragment = `
uniform float time;
varying vec2 flowUv;
varying vec3 surface;
#include <fog_pars_fragment>
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 279.1))) * 43758.55); }
float noise(vec2 p) {
  vec2 c = floor(p), f = fract(p);
  f = f*f*(3.-2.*f);
  return mix(mix(hash(c), hash(c+vec2(1,0)), f.x), mix(hash(c+vec2(0,1)), hash(c+1.), f.x), f.y);
}
void main() {
  vec2 uv = flowUv;
  float lane = noise(vec2(uv.x * 25., uv.y * .9 - time * .9));
  float ripples = noise(vec2(uv.x * 13. + lane, uv.y * 3.8 - time * 3.2));
  float streak = smoothstep(.19, .92, lane*.57 + ripples*.48);
  float steep = 1.-abs(surface.y);
  float foam = clamp(streak * (.58 + steep * .65) + smoothstep(.86, 1., uv.y / 10.) * .23, 0., 1.);
  vec3 color = mix(vec3(.04, .28, .37), vec3(.76, .94, 1.), foam);
  float edge = smoothstep(0., .14, uv.x) * smoothstep(0., .14, 1.-uv.x);
  gl_FragColor = vec4(color, edge * (.74 + foam * .26));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`

function Falls({ guide, width }: { guide: [number, number][]; width: number }) {
  const mist = useRef<THREE.Points>(null)
  const { ribbon, end, mistGeometry, motes } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(guide.map(([x, z]) => new THREE.Vector3(x, 0, z)))
    const vertices: number[] = [], indices: number[] = [], uvs: number[] = []
    const rows = 80, columns = 8
    for (let i = 0; i <= rows; i++) {
      const t = i / rows
      const line = curve.getPoint(t)
      const direction = curve.getTangent(t)
      const radius = width * (0.38 + t * 0.17 + Math.sin(t * 10) * 0.06)
      for (let j = 0; j <= columns; j++) {
        const across = j / columns
        const offset = (across * 2 - 1) * radius
        const x = line.x + direction.z * offset
        const z = line.z - direction.x * offset
        const y = terrainHeightAt(x, z) + 0.80 + Math.sin(Math.PI * across) * 0.96
        vertices.push(x, y, z)
        uvs.push(across, t * 10)
        if (i < rows && j < columns) {
          const a = i * (columns + 1) + j
          const b = a + columns + 1
          indices.push(a, a + 1, b, a + 1, b + 1, b)
        }
      }
    }
    const ribbon = new THREE.BufferGeometry()
    ribbon.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    ribbon.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
    ribbon.setIndex(indices)
    ribbon.computeVertexNormals()
    const end = curve.getPoint(0.92)
    end.y = terrainHeightAt(end.x, end.z) + 1.45
    const mistGeometry = new THREE.BufferGeometry()
    const motes = Array.from({ length: 56 }, (_, i) => {
      const angle = i * 2.39996
      return { x: Math.sin(angle) * width, z: Math.cos(angle) * width * 0.66, phase: (i * 0.1723) % 1 }
    })
    mistGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(motes.length * 3), 3).setUsage(THREE.DynamicDrawUsage))
    return { ribbon, end, mistGeometry, motes }
  }, [guide, width])
  const uniforms = useMemo(() => ({
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    time: { value: 0 },
  }), [])
  const spray = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 32
    const ctx = canvas.getContext('2d')
    if (ctx) {
      const fade = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
      fade.addColorStop(0, '#fff')
      fade.addColorStop(1, '#ffffff00')
      ctx.fillStyle = fade
      ctx.fillRect(0, 0, 32, 32)
    }
    return new THREE.CanvasTexture(canvas)
  }, [])
  useFrame(({ clock }) => {
    uniforms.time.value = clock.elapsedTime
    const attr = mist.current?.geometry.attributes.position
    if (!attr) return
    motes.forEach(({ x, z, phase }, i) => {
      const age = (clock.elapsedTime * 0.37 + phase) % 1
      attr.setXYZ(i, x * age, 1.6 * age + Math.sin(Math.PI * age) * width * 0.17, z * age)
    })
    attr.needsUpdate = true
  })
  return <group>
    <mesh geometry={ribbon} renderOrder={2}>
      <shaderMaterial fog transparent depthWrite={false} side={THREE.DoubleSide}
        vertexShader={waterfallVertex} fragmentShader={waterfallFragment} uniforms={uniforms} />
    </mesh>
    <points geometry={mistGeometry} ref={mist} position={end} frustumCulled={false} renderOrder={3}>
      <pointsMaterial map={spray} color="#ccf4fb" size={3.6} transparent opacity={0.32} depthWrite={false} />
    </points>
  </group>
}

export function Waterfalls() {
  return waterfalls.map(({ points, width }, i) => <Falls key={i} guide={points} width={width} />)
}
