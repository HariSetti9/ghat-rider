import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

const vertex = `
varying vec3 skyRay;
void main() {
  skyRay = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`

const fragment = `
varying vec3 skyRay;
uniform float time;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec3 curtain(vec2 field, float phase, vec3 base, vec3 upper) {
  float fold = .052 * sin(field.x * 5.7 + phase) + .034 * sin(field.x * 11.5 - phase * .9)
    + .014 * sin(field.x * 21.7 + phase * .5);
  float foot = field.y - (.36 + fold);
  float fine = sin(field.x * 213. + sin(field.x * 19.0 + phase) * 5.0) * .15
    + sin(field.x * 504. + phase * 2.3) * .09;
  float lit = .54 + .37 * sin(field.x * 3.48 + phase * .31) + fine;
  float ray = smoothstep(-.038, .014, foot) * exp(-max(0., foot) * (9.0 + 5.0 * fine));
  float edge = exp(-abs(foot - .006) * 47.) * .28;
  return mix(base, upper, smoothstep(.045, .25, foot)) * (ray * lit + edge)
    * smoothstep(-2.7, -1.3, field.x) * (1. - smoothstep(1.3, 2.5, field.x));
}
void main() {
  vec3 n = normalize(skyRay);
  float azimuth = atan(n.x, -n.z);
  vec2 field = vec2(azimuth, n.y);
  vec3 sky = mix(vec3(.043,.099,.137), vec3(.006,.013,.053), pow(max(n.y, 0.), .55));
  vec3 lights = curtain(field, time * .25, vec3(.025, 1.30, .47), vec3(.20,.22,.98));
  lights += curtain(vec2(azimuth * 1.3 + .8, n.y - .21), time * .18 + 4.2, vec3(.035,.61,.53), vec3(.60,.07,.85)) * .67;
  lights += curtain(vec2(azimuth * .78 - .62, n.y + .12), time * .22 + 2., vec3(.20,.21,.69), vec3(.65,.12,.74)) * .46;
  vec2 grid = vec2(azimuth * 222., n.y * 173.);
  float star = step(.9905, hash(floor(grid))) * exp(-dot(fract(grid)-.5, fract(grid)-.5) * 28.);
  float fade = smoothstep(.015, .18, n.y);
  gl_FragColor = vec4(sky + (lights + vec3(star*.66)) * fade, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function Aurora() {
  const dome = useRef<THREE.Mesh>(null)
  const uniforms = useMemo(() => ({ time: { value: 0 } }), [])
  useFrame(({ camera, clock }) => {
    dome.current?.position.copy(camera.position)
    uniforms.time.value = clock.elapsedTime
  })
  return <mesh ref={dome} frustumCulled={false} renderOrder={-20}>
    <sphereGeometry args={[2000, 36, 24]} />
    <shaderMaterial depthWrite={false} side={THREE.BackSide} uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment} />
  </mesh>
}
