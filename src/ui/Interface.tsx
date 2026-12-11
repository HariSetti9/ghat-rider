import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useGameStore } from '../store/useGameStore'
import { bikes, ROUTE_KM, routeDetails, routeDistanceKm, routeName, switchbacks, trackLength } from '../game/track'
import { useFriends } from '../game/friends'
import { FriendRoom, inviteFromLocation } from './FriendRoom'
import { RideMusic } from './RideMusic'
import { WeatherPanel } from './WeatherPanel'
import { RouteMap, upcomingHairpin } from './RouteMap'
import type { BikeId, Quality, RouteId, TyreId, WheelLift } from '../types'

function Brand() {
  return <div className="brand"><span className="brand-mark" /> <span>GHAT RIDER</span></div>
}

type Panel = 'music' | 'friends' | 'weather' | 'map'

function KeyHint({ children }: { children: string }) {
  return <kbd className="shortcut-key" aria-hidden="true">{children}</kbd>
}

function toggleSettings() {
  const game = useGameStore.getState()
  if (game.screen === 'settings') {
    game.setScreen(game.status === 'idle' ? 'menu' : 'playing')
  } else if (game.screen === 'menu' || game.screen === 'playing') {
    game.pause()
    game.setScreen('settings')
  }
}

function togglePause() {
  const game = useGameStore.getState()
  if (game.status === 'paused') game.resume()
  else game.pause()
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
  } catch { /* The browser may deny fullscreen. */ }
}

function MenuScreen({ openPanel }: { openPanel: (panel: Panel) => void }) {
  const setScreen = useGameStore((s) => s.setScreen)
  const startRide = useGameStore((s) => s.startRide)
  const routeId = useGameStore((s) => s.routeId)
  return (
    <main className="menu-screen screen-layer">
      <header className="topbar"><Brand /><div className="menu-tools">
        <button className="back-button" onClick={() => openPanel('weather')}>WEATHER</button>
        <button className="back-button" aria-keyshortcuts="M" onClick={() => openPanel('music')}>MUSIC <KeyHint>M</KeyHint></button>
        <FullscreenButton className="back-button" />
      </div></header>
      <section className="hero-copy">
        <div className="eyebrow">A REAL-TIME MOUNTAIN DESCENT</div>
        <h1>BEYOND<br /><span>THE EDGE</span></h1>
        <p>No engine. No shortcuts.<br />Just you and the mountain.</p>
        <div className="menu-actions">
          <button className="primary-action" onClick={() => startRide()}><span>PLAY NOW</span><small>FREE RIDE · {routeName(routeId).toUpperCase()}</small></button>
          <button className="full-speed-action" onClick={() => startRide('full-speed')}>FULL SPEED MODE</button>
          <div className="menu-action-row">
            <button onClick={() => startRide('endless')}>ENDLESS RIDE</button>
            <button onClick={() => openPanel('friends')}>RIDE WITH FRIENDS</button>
          </div>
          <button onClick={() => setScreen('mountains')}>MOUNTAIN SELECTION</button>
          <button onClick={() => setScreen('garage')}>BICYCLE GARAGE</button>
          <div className="menu-action-row"><button aria-keyshortcuts="S" onClick={toggleSettings}>SETTINGS <KeyHint>S</KeyHint></button><button onClick={() => setScreen('howto')}>HOW TO PLAY</button></div>
        </div>
      </section>
    </main>
  )
}

function BackButton({ label = 'BACK', shortcut }: { label?: string, shortcut?: string }) {
  const setScreen = useGameStore((s) => s.setScreen)
  const status = useGameStore((s) => s.status)
  return <button className="back-button" aria-keyshortcuts={shortcut} onClick={() => setScreen(status === 'idle' ? 'menu' : 'playing')}>{label}{shortcut && <KeyHint>{shortcut}</KeyHint>}</button>
}

function MountainScreen() {
  const startRide = useGameStore((s) => s.startRide)
  const routeId = useGameStore((s) => s.routeId)
  const selectRoute = useGameStore((s) => s.selectRoute)
  const routes: Array<{ id: RouteId; name: string; state: string; difficulty: string; distance: string; elevation: string; weather: string; copy: string }> = [
    { id: 'araku', ...routeDetails.araku, state: 'READY', distance: `${routeDistanceKm('araku').toFixed(2)} KM` },
    { id: 'falls', ...routeDetails.falls, state: 'READY', distance: `${routeDistanceKm('falls').toFixed(2)} KM` },
  ]
  const mountain = routes.find((route) => route.id === routeId) ?? routes[0]
  return (
    <main className="selection-screen screen-layer">
      <header className="topbar"><Brand /><BackButton /></header>
      <section className="selection-content">
        <div className="section-heading"><span>CHOOSE YOUR DESCENT</span><h2>MOUNTAIN<br />ROUTES</h2></div>
        <div className="route-list" role="list">
          {routes.map((route, i) => <button key={route.id} className={routeId === route.id ? 'route-row selected' : 'route-row'} onClick={() => selectRoute(route.id)}><span className="route-index">0{i + 1}</span><span><b>{route.name}</b><small>{route.difficulty} · {route.distance}</small></span><em>{route.state}</em></button>)}
        </div>
        <aside className="route-details">
          <div className="route-status">{mountain.state}</div>
          <h3>{mountain.name}</h3><p>{mountain.copy}</p>
          <dl><div><dt>DIFFICULTY</dt><dd>{mountain.difficulty}</dd></div><div><dt>ROUTE</dt><dd>{mountain.distance}</dd></div><div><dt>ELEVATION</dt><dd>{mountain.elevation}</dd></div><div><dt>CONDITIONS</dt><dd>{mountain.weather}</dd></div></dl>
          <button className="primary-action compact" onClick={() => startRide()}><span>RIDE {mountain.name.toUpperCase()}</span><small>START FREE RIDE</small></button>
        </aside>
      </section>
    </main>
  )
}

function StatBar({ label, value }: { label: string, value: number }) {
  return <div className="stat"><span>{label}</span><i><b style={{ width: `${value}%` }} /></i></div>
}

function GarageScreen() {
  const selectedBike = useGameStore((s) => s.selectedBike)
  const selectBike = useGameStore((s) => s.selectBike)
  const color = useGameStore((s) => s.bikeColor)
  const setColor = useGameStore((s) => s.setBikeColor)
  const tyre = useGameStore((s) => s.tyre)
  const setTyre = useGameStore((s) => s.setTyre)
  const spec = bikes[selectedBike]
  const colors = ['#d7a447', '#8b2f2b', '#2e5860', '#c6cac3', '#202523']
  return (
    <main className="garage-screen screen-layer">
      <header className="topbar"><Brand /><BackButton /></header>
      <section className="garage-panel">
        <div className="section-heading"><span>BICYCLE WORKSHOP</span><h2>CHOOSE<br />YOUR RIG</h2></div>
        <div className="bike-tabs">{Object.values(bikes).map((bike) => <button key={bike.id} onClick={() => selectBike(bike.id as BikeId)} className={bike.id === selectedBike ? 'active' : ''}><span>{bike.name}</span><small>{bike.role}</small></button>)}</div>
        <div className="garage-config">
          <h3>{spec.name}</h3><p>{spec.role}. Physics values change mass, braking, speed, stability and grip on the road.</p>
          <div className="stats"><StatBar label="BRAKING" value={spec.braking * 10} /><StatBar label="GRIP" value={spec.grip * 82} /><StatBar label="STABILITY" value={spec.stability * 78} /><StatBar label="SPEED" value={spec.maxSpeed * 3.6} /></div>
          <label className="config-label">FRAME COLOUR</label><div className="swatches">{colors.map((c) => <button key={c} aria-label={`Choose ${c}`} onClick={() => setColor(c)} className={color === c ? 'selected' : ''} style={{ backgroundColor: c }} />)}</div>
          <label className="config-label">TYRE COMPOUND</label><div className="segmented">{(['all-terrain', 'grip', 'road'] as TyreId[]).map((item) => <button key={item} className={tyre === item ? 'active' : ''} onClick={() => setTyre(item)}>{item.replace('-', ' ')}</button>)}</div>
        </div>
        <div className="orbit-hint">DRAG TO ROTATE · SCROLL TO ZOOM</div>
      </section>
    </main>
  )
}

function RangeSetting({ label, value, onChange, min = 0, max = 1, step = 0.01 }: { label: string, value: number, onChange: (value: number) => void, min?: number, max?: number, step?: number }) {
  return <label className="setting-row"><span>{label}<small>{Math.round(value * (max <= 1 ? 100 : 1))}{max <= 1 ? '%' : ''}</small></span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} /></label>
}

function SettingsScreen({ openPanel }: { openPanel: (panel: Panel) => void }) {
  const settings = useGameStore((s) => s.settings)
  const setSettings = useGameStore((s) => s.setSettings)
  const reset = useGameStore((s) => s.resetProgress)
  return (
    <main className="settings-screen screen-layer">
      <header className="topbar"><Brand /><BackButton label="APPLY & BACK" shortcut="S" /></header>
      <section className="settings-content">
        <div className="section-heading"><span>RIDE CONFIGURATION</span><h2>SYSTEM<br />SETTINGS</h2></div>
        <div className="settings-columns">
          <div className="settings-group"><h3>GRAPHICS & WEATHER</h3><label className="select-row"><span>QUALITY</span><select value={settings.quality} onChange={(e) => setSettings({ quality: e.target.value as Quality })}>{['low', 'medium', 'high', 'ultra'].map((v) => <option key={v}>{v}</option>)}</select></label><div className="select-row"><span>WEATHER</span><button className="back-button" onClick={() => openPanel('weather')}>Choose preset</button></div><label className="toggle-row"><span>MOTION EFFECTS</span><input type="checkbox" checked={settings.motionEffects} onChange={(e) => setSettings({ motionEffects: e.target.checked })} /></label><RangeSetting label="ROAD FEEDBACK" value={settings.cameraShake} onChange={(cameraShake) => setSettings({ cameraShake })} /></div>
          <div className="settings-group"><h3>CONTROLS</h3><RangeSetting label="STEERING" value={settings.steeringSensitivity} min={0.65} max={1.35} step={0.05} onChange={(steeringSensitivity) => setSettings({ steeringSensitivity })} /><p className="settings-note">Press Up and Down together or double tap Up to hop over logs. Double tap and hold Down to lift the rear wheel. Press M for music, S for settings, F for fullscreen, C for camera, or P to pause and resume.</p><button className="danger-button" onClick={reset}>RESET SAVED PROGRESS</button></div>
        </div>
      </section>
    </main>
  )
}

function HowToScreen() {
  return (
    <main className="howto-screen screen-layer"><header className="topbar"><Brand /><BackButton /></header><section className="howto-content"><div className="section-heading"><span>FOUR KEYS. ONE MOUNTAIN.</span><h2>HOW TO<br />RIDE</h2></div><div className="key-layout"><div><kbd>↑</kbd><span><b>PEDAL</b>Build speed uphill. Gravity keeps you rolling downhill.</span></div><div><kbd>←</kbd><kbd>→</kbd><span><b>STEER & LEAN</b>Hold an arrow to choose your line through a bend.</span></div><div><kbd>↓</kbd><span><b>BRAKE</b>Wet roads and loose shoulders need earlier braking.</span></div></div><div className="ride-tips"><p><b>MOMENTUM MATTERS</b>Releasing accelerate does not stop the bicycle.</p><p><b>READ THE ROAD</b>Press Up and Down together or double tap Up to hop logs. Brake for deer and steer around fallen trees.</p><p><b>RECOVER</b>After a crash, restart from your latest checkpoint.</p></div></section></main>
  )
}

function MapPanel({ onClose }: { onClose: () => void }) {
  const endless = useGameStore((s) => s.endless)
  const routeId = useGameStore((s) => s.routeId)
  const progress = useGameStore((s) => s.telemetry.progress)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => { close.current?.focus() }, [])
  return <div className="feature-overlay">
    <section className="feature-panel map-panel" role="dialog" aria-modal="true" aria-labelledby="map-title"
      onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
      <header><h2 id="map-title">{routeName(routeId)} {endless ? 'circuit' : 'descent'}</h2>
        <button ref={close} onClick={onClose}>Back to ride</button></header>
      <div className="map-overview">
        <RouteMap progress={progress} endless={endless} routeId={routeId} />
        <div><h3>{routeName(routeId)} route</h3>
          <p>{(endless ? trackLength / 1000 : ROUTE_KM).toFixed(2)} km · Contours show elevation</p>
          <RouteMap progress={progress} endless={endless} routeId={routeId} zoom />
          <ol>{switchbacks.map(({ progress: corner, turn, speed }) =>
            <li key={corner}>{(corner * trackLength / 1000).toFixed(2)} km · {turn} hairpin · {speed} km/h</li>
          )}</ol>
          <p>Amber marks your position. Blue lines mark waterfalls on this route.</p>
        </div>
      </div>
    </section>
  </div>
}

function FullscreenButton({ className }: { className?: string }) {
  const [active, setActive] = useState(Boolean(document.fullscreenElement))
  useEffect(() => { const update = () => setActive(Boolean(document.fullscreenElement)); document.addEventListener('fullscreenchange', update); return () => document.removeEventListener('fullscreenchange', update) }, [])
  return <button className={className} aria-keyshortcuts="F" aria-pressed={active} disabled={!document.fullscreenEnabled} onClick={toggleFullscreen}>{active ? 'EXIT FULL' : 'FULLSCREEN'} <KeyHint>F</KeyHint></button>
}

function LiftButton({ wheel, active }: { wheel: WheelLift, active: boolean }) {
  const setLift = useGameStore((s) => s.setWheelLift)
  const isActionKey = (key: string) => key === ' ' || key === 'Enter'
  return <button data-lift-active={active} title={wheel === 'front' ? 'Hold to lift the front wheel' : 'Hold here or double tap and hold Down'}
    onPointerDown={(event) => {
      if (event.button !== 0) return
      event.currentTarget.setPointerCapture(event.pointerId)
      setLift(wheel, true)
    }}
    onLostPointerCapture={() => setLift(wheel, false)}
    onKeyDown={(event) => {
      if (!isActionKey(event.key)) return
      event.preventDefault()
      if (!event.repeat) setLift(wheel, true)
    }}
    onKeyUp={(event) => {
      if (!isActionKey(event.key)) return
      event.preventDefault()
      setLift(wheel, false)
    }}
    onBlur={() => setLift(wheel, false)}
    onClick={(event) => {
      if (event.detail !== 0) return
      setLift(wheel, true)
      setLift(wheel, false)
    }}>{wheel === 'front' ? 'Front lift' : 'Rear lift'}</button>
}

function HUD({ openPanel }: { openPanel: (panel: Panel) => void }) {
  const endless = useGameStore((s) => s.endless)
  const fullSpeed = useGameStore((s) => s.rideMode === 'full-speed')
  const requestHop = useGameStore((s) => s.requestHop)
  const routeId = useGameStore((s) => s.routeId)
  const phase = useFriends((s) => s.phase)
  const riderCount = useFriends((s) => s.riders.length)
  const roomActive = phase === 'hosting' || phase === 'joined'
  const telemetry = useGameStore((s) => s.telemetry)
  const cameraMode = useGameStore((s) => s.cameraMode)
  const toggleCamera = useGameStore((s) => s.toggleCamera)
  const [cinematic, setCinematic] = useState(false)
  const warning = upcomingHairpin(telemetry.progress, endless)
  const cameraLabel = { first: 'RIDER', third: 'CHASE', phone: 'PHONE' }[cameraMode]
  return (
    <div className={cinematic ? 'hud cinematic' : 'hud'}>
      <div className="hud-top"><Brand /><div className="hud-controls">
        <button onClick={toggleCamera} aria-keyshortcuts="C" title="Cycle Rider, Chase, and Phone views">CAM: {cameraLabel} <KeyHint>C</KeyHint></button>
        <button onClick={() => openPanel('music')} aria-keyshortcuts="M">MUSIC <KeyHint>M</KeyHint></button>
        <button onClick={() => openPanel('friends')}>{roomActive ? `RIDERS ${riderCount + 1}` : 'FRIENDS'}</button>
        <button onClick={toggleSettings} aria-keyshortcuts="S">SETTINGS <KeyHint>S</KeyHint></button><FullscreenButton /><button onClick={togglePause} aria-keyshortcuts="P">PAUSE <KeyHint>P</KeyHint></button>
      </div></div>
      {!cinematic && <>
        <div className="speed-cluster"><span className="speed-value">{Math.round(telemetry.speed)}</span>
          <div><b>KM/H</b>{fullSpeed && <b>FULL SPEED</b>}<small>{telemetry.gradient >= 0 ? 'DESCENT' : 'CLIMB'} {Math.abs(telemetry.gradient).toFixed(1)}%</small></div>
        </div>
        <button className="progress-cluster route-widget" onClick={() => openPanel('map')} aria-label="Open route map">
          <RouteMap progress={telemetry.progress} endless={endless} routeId={routeId} />
          <span className="route-widget-text">
            <span>{endless ? `${routeName(routeId).toUpperCase()} · ENDLESS` : routeName(routeId).toUpperCase()}</span>
            <b>{(endless ? telemetry.distance : telemetry.remaining).toFixed(2)} KM</b>
            <small>{endless ? `LAP ${telemetry.lap}` : `CHECKPOINT ${telemetry.checkpoint + 1} / 5`}</small>
          </span>
        </button>
        <div className="ride-progress"><i style={{ width: `${telemetry.progress * 100}%` }} /></div>
        <div className="lift-controls" aria-label="Bike tricks">
          <LiftButton wheel="front" active={telemetry.lift > 0.09} />
          <LiftButton wheel="rear" active={telemetry.lift < -0.09} />
          <button className="keyboard-hop" onClick={requestHop} title="Press Up and Down together or double tap Up to jump">Hop <KeyHint>↑+↓</KeyHint></button>
        </div>
      </>}
      {telemetry.hazardWarning
        ? <div className="hairpin-warning hazard-warning">{telemetry.hazardWarning}</div>
        : !cinematic && warning && <div className="hairpin-warning">{warning.turn} hairpin <b>{warning.metres} m</b> · {warning.speed} km/h</div>}
      {cameraMode !== 'phone' && <button className="cinematic-toggle" onClick={() => setCinematic((v) => !v)}>{cinematic ? 'SHOW HUD' : 'CINEMATIC'}</button>}
    </div>
  )
}

type InputName = 'left' | 'right' | 'accelerate' | 'brake'
function TouchButton({ input, label }: { input: InputName, label: string }) {
  const setInput = useGameStore((s) => s.setInput)
  const activate = (event: ReactPointerEvent<HTMLButtonElement>) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); setInput(input, true) }
  const release = (event: ReactPointerEvent<HTMLButtonElement>) => { event.preventDefault(); setInput(input, false) }
  return <button className={`touch-${input}`} onPointerDown={activate} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>{label}</button>
}

function TouchControls() {
  const requestHop = useGameStore((s) => s.requestHop)
  return <div className="touch-controls">
    <div><TouchButton input="left" label="LEFT" /><TouchButton input="right" label="RIGHT" /></div>
    <div>
      <TouchButton input="brake" label="BRAKE" />
      <div className="touch-pedal-stack">
        <button className="touch-hop" onPointerDown={(event) => {
          if (event.button !== 0) return
          event.preventDefault()
          requestHop()
        }} onClick={(event) => { if (event.detail === 0) requestHop() }}>HOP</button>
        <TouchButton input="accelerate" label="PEDAL" />
      </div>
    </div>
  </div>
}

function RideModal() {
  const rideMode = useGameStore((s) => s.rideMode)
  const routeId = useGameStore((s) => s.routeId)
  const status = useGameStore((s) => s.status)
  const reason = useGameStore((s) => s.crashReason)
  const recover = useGameStore((s) => s.recover)
  const resume = useGameStore((s) => s.resume)
  const setScreen = useGameStore((s) => s.setScreen)
  const startRide = useGameStore((s) => s.startRide)
  const finishTime = useGameStore((s) => s.finishTime)
  const bestTime = useGameStore((s) => s.bestTime)
  const crashes = useGameStore((s) => s.crashCount)
  const telemetry = useGameStore((s) => s.telemetry)
  if (status === 'riding') return null
  const format = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
  if (status === 'crashed') return <div className="ride-modal"><span>RIDE INTERRUPTED</span><h2>YOU LOST<br />THE LINE</h2><p>{reason}</p><div className="modal-actions"><button className="primary-action compact" onClick={recover}><span>RECOVER</span><small>CHECKPOINT {telemetry.checkpoint + 1}</small></button><button onClick={() => setScreen('menu')}>RETURN TO MENU</button></div></div>
  if (status === 'paused') return <div className="ride-modal"><span>RIDE PAUSED</span><h2>MOUNTAIN<br />WAITS</h2><div className="modal-actions"><button className="primary-action compact" aria-keyshortcuts="P" onClick={resume}><span>RESUME <KeyHint>P</KeyHint></span><small>CONTINUE DESCENT</small></button><button onClick={recover}>RESTART CHECKPOINT</button><button onClick={() => setScreen('menu')}>RETURN TO MENU</button></div></div>
  if (status === 'complete') return <div className="ride-modal complete"><span>{routeName(routeId).toUpperCase()} · COMPLETE</span><h2>EDGE<br />CONQUERED</h2><dl><div><dt>TIME</dt><dd>{format(finishTime)}</dd></div><div><dt>BEST</dt><dd>{format(bestTime)}</dd></div><div><dt>MAX SPEED</dt><dd>{Math.round(telemetry.peakSpeed)} KM/H</dd></div><div><dt>CRASHES</dt><dd>{crashes}</dd></div></dl><div className="modal-actions"><button className="primary-action compact" onClick={() => startRide(rideMode)}><span>RIDE AGAIN</span><small>{rideMode === 'full-speed' ? 'FULL SPEED' : 'FREE RIDE'}</small></button><button onClick={() => setScreen('menu')}>RETURN TO MENU</button></div></div>
  return null
}

export function Interface() {
  const screen = useGameStore((s) => s.screen)
  const [panel, setPanel] = useState<Panel | null>(() => inviteFromLocation() ? 'friends' : null)
  const resumeOnClose = useRef(false)
  const openPanel = useCallback((next: Panel) => {
    const game = useGameStore.getState()
    game.clearInputs()
    resumeOnClose.current = game.screen === 'playing' && game.status === 'riding'
    if (resumeOnClose.current) game.pause()
    setPanel(next)
  }, [])
  const closePanel = useCallback(() => {
    setPanel(null)
    if (resumeOnClose.current) useGameStore.getState().resume()
    resumeOnClose.current = false
  }, [])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return
      const el = event.target
      if (el instanceof HTMLElement && (el.isContentEditable || el.closest('input, textarea, select, [role="textbox"]'))) return
      const key = event.key.toLowerCase()
      const game = useGameStore.getState()
      if (key === 'f') {
        event.preventDefault()
        void toggleFullscreen()
      } else if (key === 'm' && (panel === 'music' || (!panel && (game.screen === 'menu' || game.screen === 'playing')))) {
        event.preventDefault()
        if (panel === 'music') closePanel()
        else openPanel('music')
      } else if (!panel && key === 's' && ['menu', 'settings', 'playing'].includes(game.screen)) {
        event.preventDefault()
        toggleSettings()
      } else if (!panel && game.screen === 'playing' && (game.status === 'riding' || game.status === 'paused')) {
        if (key === 'c') { event.preventDefault(); game.toggleCamera() }
        if (key === 'p') { event.preventDefault(); togglePause() }
      }
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [panel, openPanel, closePanel])
  return <div className="interface">
    <div inert={panel !== null}>
      {screen === 'menu' && <MenuScreen openPanel={openPanel} />}
      {screen === 'mountains' && <MountainScreen />}
      {screen === 'garage' && <GarageScreen />}
      {screen === 'settings' && <SettingsScreen openPanel={openPanel} />}
      {screen === 'howto' && <HowToScreen />}
      {screen === 'playing' && <>
        <HUD openPanel={openPanel} />
        <TouchControls />
        <RideModal />
        <div className="rotate-device"><span>ROTATE TO LANDSCAPE</span><small>GHAT RIDER is designed for a wide view.</small></div>
      </>}
    </div>
    <RideMusic open={panel === 'music'} blocked={panel !== null && panel !== 'music'} onClose={closePanel} />
    {panel === 'friends' && <FriendRoom onClose={closePanel} />}
    {panel === 'weather' && <WeatherPanel onClose={closePanel} />}
    {panel === 'map' && <MapPanel onClose={closePanel} />}
  </div>
}
