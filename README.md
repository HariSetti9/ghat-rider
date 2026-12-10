# GHAT RIDER — Beyond the Edge

A real-time browser-based 3D mountain bicycle simulator inspired by the landscapes and road character of Indian ghat routes. The first playable release focuses on one polished fictional Araku Valley descent.

## Playable features

- Genuine WebGL 3D terrain and a continuous spline-built asphalt road
- Gravity, slope, momentum, pedalling, aerodynamic drag, braking, grip, lean and stability simulation
- Four-key laptop controls: arrow keys only
- Multi-touch mobile controls with simultaneous steering and pedalling/braking
- First-person rider camera and damped third-person chase camera
- Speed-sensitive field of view, adjustable camera shake and cinematic HUD mode
- Clear, fog, rain, sunset and night conditions; rain reduces tyre grip
- Crash detection for overspeed cornering and leaving the road; checkpoint recovery
- Procedural wind, bicycle-chain, brake and crash audio through Web Audio
- Interactive 3D garage with three bicycles, tyre compounds and frame colours that alter physics
- Settings and best time persisted in LocalStorage
- Responsive fullscreen UI and landscape guidance on phones

Lambasingi, Kolli Hills and Himalayan Escape are intentionally marked unavailable rather than exposed as broken routes.

## Local development

Requirements: Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite.

## Production build

```bash
npm run build
npm run preview
```

The deployable static output is generated in `dist/`.

## Vercel

The included `vercel.json` configures the Vite build and single-page-app routing. Import the GitHub repository in Vercel or run:

```bash
vercel
vercel --prod
```

No environment variables, APIs, paid services or backend are required.

## Controls

- Up Arrow: pedal / accelerate
- Down Arrow: brake
- Left Arrow: steer and lean left
- Right Arrow: steer and lean right

Pause, camera switching, settings and fullscreen are deliberately on-screen controls.

## Known limitations

- The current release contains one complete route and Free Ride mode.
- The bicycle and rider are detailed procedural geometry rather than externally sourced skeletal GLTF assets; the rider uses physics-linked procedural animation rather than full inverse kinematics.
- Traffic is environmental in this release. Vehicle avoidance AI and collision-driven ragdolls are planned.
- Procedural Web Audio is used so the project has no external audio licensing or hotlink dependency.
- Ultra quality is intended for discrete GPUs; mobile devices should use Low or Medium.

## License and location note

The route is fictional and only inspired by the atmosphere of Araku Valley. It is not a geographic reconstruction.

