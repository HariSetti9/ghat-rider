# GHAT RIDER — Beyond the Edge

A real-time browser-based 3D mountain bicycle simulator inspired by Indian ghat roads. Araku Valley has a timed 2.12 km descent and a 4.62 km circuit you can repeat in Endless Ride.

## Playable features

- Genuine WebGL 3D terrain and a continuous spline-built asphalt road
- Fixed 120 Hz riding simulation with gradient, drivetrain power, drag, steering inertia and shared braking and cornering grip
- Four-key laptop controls: arrow keys only
- Multi-touch mobile controls with simultaneous steering and pedalling/braking
- First-person rider camera and damped third-person chase camera
- Speed-sensitive field of view, adjustable camera shake and cinematic HUD mode
- Layered ridges, moving clouds, textured road surfaces and clear, fog, rain, sunset and night presets
- Laced wheels with tyre tread and disc brakes, and a rider animated to match pedal cadence
- Crash detection for overspeed cornering and leaving the road; checkpoint recovery
- Procedural wind, bicycle-chain, brake and crash audio through Web Audio
- Interactive 3D garage with three bicycles, tyre compounds and frame colours that alter physics
- Settings and best time persisted in LocalStorage
- Responsive fullscreen UI and landscape guidance on phones
- Personal music from a device file, direct HTTPS audio URL, or YouTube and Spotify links
- Endless Ride rooms for up to four riders, with four-letter codes and invite links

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

The build needs no environment variables or paid services. Friend rooms use the free [PeerJS Cloud signaling service](https://peerjs.com/client/faq) to connect browsers.

## Music and friend rooms

Open **Music** from the menu or ride HUD. Choose a device audio file or paste a YouTube video or playlist, a Spotify Share link, or a direct HTTPS audio URL. Music files stay in the browser. The streaming player remains visible during the ride. If the provider blocks playback or plays only a preview, use **Open in YouTube** or **Open in Spotify**.

Choose **Ride with Friends → Create room** and share the four-letter code or copy the invite link. Each rider chooses **Start Endless Ride** once connected. The host must keep the room open. Rooms are live sessions and disappear when the host leaves. Restrictive networks may prevent browsers from establishing a direct WebRTC connection.

Open **Weather** to preview and select the live 3D conditions. The gallery uses the supplied landscape photos.

## Controls

- Up Arrow: pedal / accelerate
- Down Arrow: brake
- Left Arrow: steer and lean left
- Right Arrow: steer and lean right

Pause, camera switching, settings and fullscreen are deliberately on-screen controls.

## Known limitations

- Araku Valley is the playable area. Endless Ride repeats its continuous circuit.
- The bicycle and rider use original procedural geometry and physics-linked rider animation.
- Traffic is environmental in this release. Vehicle avoidance AI and collision-driven ragdolls are planned.
- Procedural Web Audio is used so the project has no external audio licensing or hotlink dependency.
- Ultra quality is intended for discrete GPUs; mobile devices should use Low or Medium.

## License and location note

The route is fictional and only inspired by the atmosphere of Araku Valley. It is not a geographic reconstruction.
