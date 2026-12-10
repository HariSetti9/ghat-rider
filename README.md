# GHAT RIDER — Beyond the Edge

A real-time browser-based 3D mountain bicycle simulator inspired by Indian ghat roads. Araku Valley has a timed descent and a continuous circuit for Endless Ride. Both pass the waterfall switchbacks.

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

Open **Music** from the menu or ride HUD, or press **M**. Add device audio files, direct HTTPS audio URLs, YouTube links, or Spotify Share links to the queue. The same embedded player moves between a corner and the handlebar mount as you change cameras. Use **Play** below the YouTube video to start playback while keeping the keyboard on the game. The corner player's close button hides and pauses the video. Device audio and direct streams play with the view clear.

Choose **Ride with Friends → Create room** and share the four-letter code or copy the invite link. Each rider chooses **Start Endless Ride** once connected. The host must keep the room open. Rooms are live sessions and disappear when the host leaves. Restrictive networks may prevent browsers from establishing a direct WebRTC connection.

Open **Weather** to preview and select the live 3D conditions, including **Aurora Night**. Open the route map from the ride HUD for distances, contours, hairpins, and friend locations.

## Controls

- Up Arrow: pedal / accelerate
- Down Arrow: brake
- Left Arrow: steer and lean left
- Right Arrow: steer and lean right
- Hold **Front lift**, or double-tap Up and hold the second press, to raise the front wheel.
- Hold **Rear lift**, or double-tap Down and hold the second press, to raise the rear wheel. Release to land. Lift on a straight, paved stretch at moderate speed.

**M** opens Music, **S** opens Settings, **F** toggles fullscreen, **C** changes camera, and **P** pauses or resumes a ride. Select the route map to view a close-up of the waterfall hairpins and their advisory speeds.

## Known limitations

- Araku Valley is the playable area. Endless Ride repeats its continuous circuit.
- The bicycle and rider use original procedural geometry and physics-linked rider animation.
- Traffic is environmental in this release. Vehicle avoidance AI and collision-driven ragdolls are planned.
- Ultra quality is intended for discrete GPUs; mobile devices should use Low or Medium.

## License and location note

The route is fictional and only inspired by the atmosphere of Araku Valley. It is not a geographic reconstruction.
