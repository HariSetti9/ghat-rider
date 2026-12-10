import { useEffect, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useGameStore } from '../store/useGameStore'
import { bikes } from '../game/track'
import type { BikeId, Quality, TyreId, Weather } from '../types'

const mountains = [
  { name: 'Araku Valley', state: 'READY', difficulty: 'EASY', distance: '4.8 KM', elevation: '1,180 M', weather: 'CLEAR / FOG / RAIN', copy: 'Coffee-green ridges, open valleys and a fast flowing descent.' },
  { name: 'Lambasingi', state: 'LOCKED', difficulty: 'MEDIUM', distance: '—', elevation: '—', weather: 'DENSE FOG', copy: 'Cold forest roads and reduced visibility. In development.' },
  { name: 'Kolli Hills', state: 'LOCKED', difficulty: 'HARD', distance: '—', elevation: '—', weather: 'DRY', copy: 'Seventy bends and uncompromising braking zones. In development.' },
  { name: 'Himalayan Escape', state: 'LOCKED', difficulty: 'EXTREME', distance: '—', elevation: '—', weather: 'UNSTABLE', copy: 'A narrow high-altitude route above the tree line. In development.' },
]

function Brand() {
  return <div className="brand"><span className="brand-mark" /> <span>GHAT RIDER</span></div>
}

function MenuScreen() {
  const setScreen = useGameStore((s) => s.setScreen)
  const startRide = useGameStore((s) => s.startRide)
  return (
    <main className="menu-screen screen-layer">
      <header className="topbar"><Brand /><div className="route-badge"><span>ARAKU ROUTE</span><b>LIVE BUILD 01</b></div></header>
      <section className="hero-copy">
        <div className="eyebrow">A REAL-TIME MOUNTAIN DESCENT</div>
        <h1>BEYOND<br /><span>THE EDGE</span></h1>
        <p>No engine. No shortcuts.<br />Just you and the mountain.</p>
        <div className="menu-actions">
          <button className="primary-action" onClick={startRide}><span>PLAY NOW</span><small>FREE RIDE · ARAKU</small></button>
          <button onClick={() => setScreen('mountains')}>MOUNTAIN SELECTION</button>
          <button onClick={() => setScreen('garage')}>BICYCLE GARAGE</button>
          <div className="menu-action-row"><button onClick={() => setScreen('settings')}>SETTINGS</button><button onClick={() => setScreen('howto')}>HOW TO PLAY</button></div>
        </div>
      </section>
      <footer className="menu-footer"><span>PROCEDURAL 3D TERRAIN</span><span>REAL-TIME WEATHER</span><span>PHYSICS DRIVEN</span></footer>
    </main>
  )
}

function BackButton({ label = 'BACK' }: { label?: string }) {
  const setScreen = useGameStore((s) => s.setScreen)
  const status = useGameStore((s) => s.status)
  return <button className="back-button" onClick={() => setScreen(status === 'paused' ? 'playing' : 'menu')}>{label}</button>
}

function MountainScreen() {
  const startRide = useGameStore((s) => s.startRide)
  const [selected, setSelected] = useState(0)
  const mountain = mountains[selected]
  return (
    <main className="selection-screen screen-layer">
      <header className="topbar"><Brand /><BackButton /></header>
      <section className="selection-content">
        <div className="section-heading"><span>CHOOSE YOUR DESCENT</span><h2>MOUNTAIN<br />ROUTES</h2></div>
        <div className="route-list" role="list">
          {mountains.map((route, i) => <button key={route.name} className={selected === i ? 'route-row selected' : 'route-row'} onClick={() => setSelected(i)}><span className="route-index">0{i + 1}</span><span><b>{route.name}</b><small>{route.difficulty} · {route.distance}</small></span><em>{route.state}</em></button>)}
        </div>
        <aside className="route-details">
          <div className="route-status">{mountain.state}</div>
          <h3>{mountain.name}</h3><p>{mountain.copy}</p>
          <dl><div><dt>DIFFICULTY</dt><dd>{mountain.difficulty}</dd></div><div><dt>ROUTE</dt><dd>{mountain.distance}</dd></div><div><dt>ELEVATION</dt><dd>{mountain.elevation}</dd></div><div><dt>CONDITIONS</dt><dd>{mountain.weather}</dd></div></dl>
          {selected === 0 ? <button className="primary-action compact" onClick={startRide}><span>RIDE ARAKU</span><small>START FREE RIDE</small></button> : <button className="locked-action" disabled>ROUTE IN DEVELOPMENT</button>}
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

function SettingsScreen() {
  const settings = useGameStore((s) => s.settings)
  const setSettings = useGameStore((s) => s.setSettings)
  const reset = useGameStore((s) => s.resetProgress)
  return (
    <main className="settings-screen screen-layer">
      <header className="topbar"><Brand /><BackButton label="APPLY & BACK" /></header>
      <section className="settings-content">
        <div className="section-heading"><span>RIDE CONFIGURATION</span><h2>SYSTEM<br />SETTINGS</h2></div>
        <div className="settings-columns">
          <div className="settings-group"><h3>GRAPHICS & WEATHER</h3><label className="select-row"><span>QUALITY</span><select value={settings.quality} onChange={(e) => setSettings({ quality: e.target.value as Quality })}>{['low', 'medium', 'high', 'ultra'].map((v) => <option key={v}>{v}</option>)}</select></label><label className="select-row"><span>WEATHER</span><select value={settings.weather} onChange={(e) => setSettings({ weather: e.target.value as Weather })}>{['clear', 'fog', 'rain', 'sunset', 'night'].map((v) => <option key={v}>{v}</option>)}</select></label><label className="toggle-row"><span>MOTION EFFECTS</span><input type="checkbox" checked={settings.motionEffects} onChange={(e) => setSettings({ motionEffects: e.target.checked })} /></label><RangeSetting label="CAMERA SHAKE" value={settings.cameraShake} onChange={(cameraShake) => setSettings({ cameraShake })} /></div>
          <div className="settings-group"><h3>AUDIO</h3><label className="toggle-row"><span>MUTE ALL</span><input type="checkbox" checked={settings.muted} onChange={(e) => setSettings({ muted: e.target.checked })} /></label><RangeSetting label="MASTER" value={settings.masterVolume} onChange={(masterVolume) => setSettings({ masterVolume })} /><RangeSetting label="ENVIRONMENT" value={settings.environmentVolume} onChange={(environmentVolume) => setSettings({ environmentVolume })} /><RangeSetting label="RIDE EFFECTS" value={settings.effectsVolume} onChange={(effectsVolume) => setSettings({ effectsVolume })} /></div>
          <div className="settings-group"><h3>CONTROLS</h3><RangeSetting label="STEERING" value={settings.steeringSensitivity} min={0.65} max={1.35} step={0.05} onChange={(steeringSensitivity) => setSettings({ steeringSensitivity })} /><p className="settings-note">Riding always uses only the four arrow keys. Camera, pause, restart and fullscreen stay on-screen.</p><button className="danger-button" onClick={reset}>RESET SAVED PROGRESS</button></div>
        </div>
      </section>
    </main>
  )
}

function HowToScreen() {
  return (
    <main className="howto-screen screen-layer"><header className="topbar"><Brand /><BackButton /></header><section className="howto-content"><div className="section-heading"><span>FOUR KEYS. ONE MOUNTAIN.</span><h2>HOW TO<br />RIDE</h2></div><div className="key-layout"><div><kbd>↑</kbd><span><b>PEDAL</b>Build speed uphill. Gravity keeps you rolling downhill.</span></div><div><kbd>←</kbd><kbd>→</kbd><span><b>STEER & LEAN</b>Brake before hard turns. Fast steering can break traction.</span></div><div><kbd>↓</kbd><span><b>BRAKE</b>Wet roads and loose shoulders need earlier braking.</span></div></div><div className="ride-tips"><p><b>MOMENTUM MATTERS</b>Releasing accelerate does not stop the bicycle.</p><p><b>READ THE ROAD</b>Guardrails mark severe drops. Gravel shoulders slow the tyres.</p><p><b>RECOVER</b>After a crash, restart from your latest checkpoint.</p></div></section></main>
  )
}

function RouteIndicator({ progress }: { progress: number }) {
  const y = 96 - progress * 82
  return <svg className="route-map" viewBox="0 0 60 106" aria-label="Route progress"><path d="M38 100 C8 88 52 73 25 59 C7 47 51 35 28 18 C20 12 31 8 33 5" /><circle cx={progress < 0.2 ? 38 : progress < 0.45 ? 22 : progress < 0.7 ? 36 : 30} cy={y} r="4" /></svg>
}

function FullscreenButton() {
  const [active, setActive] = useState(Boolean(document.fullscreenElement))
  useEffect(() => { const update = () => setActive(Boolean(document.fullscreenElement)); document.addEventListener('fullscreenchange', update); return () => document.removeEventListener('fullscreenchange', update) }, [])
  const toggle = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else await document.documentElement.requestFullscreen() } catch { /* Browser may deny fullscreen. */ } }
  return <button onClick={toggle}>{active ? 'EXIT FULL' : 'FULLSCREEN'}</button>
}

function HUD() {
  const telemetry = useGameStore((s) => s.telemetry)
  const cameraMode = useGameStore((s) => s.cameraMode)
  const toggleCamera = useGameStore((s) => s.toggleCamera)
  const pause = useGameStore((s) => s.pause)
  const setScreen = useGameStore((s) => s.setScreen)
  const [cinematic, setCinematic] = useState(false)
  return (
    <div className={cinematic ? 'hud cinematic' : 'hud'}>
      <div className="hud-top"><Brand /><div className="hud-controls"><button onClick={toggleCamera}>{cameraMode === 'first' ? 'CAM: RIDER' : 'CAM: CHASE'}</button><button onClick={() => { pause(); setScreen('settings') }}>SETTINGS</button><FullscreenButton /><button onClick={pause}>PAUSE</button></div></div>
      {!cinematic && <><div className="speed-cluster"><span className="speed-value">{Math.round(telemetry.speed)}</span><div><b>KM/H</b><small>{telemetry.gradient >= 0 ? 'DESCENT' : 'CLIMB'} {Math.abs(telemetry.gradient).toFixed(1)}%</small></div></div><div className="progress-cluster"><RouteIndicator progress={telemetry.progress} /><div><span>ARAKU VALLEY</span><b>{telemetry.remaining.toFixed(2)} KM</b><small>CHECKPOINT {telemetry.checkpoint + 1} / 5</small></div></div><div className="ride-progress"><i style={{ width: `${telemetry.progress * 100}%` }} /></div></>}
      <button className="cinematic-toggle" onClick={() => setCinematic((v) => !v)}>{cinematic ? 'SHOW HUD' : 'CINEMATIC'}</button>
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
  return <div className="touch-controls"><div><TouchButton input="left" label="LEFT" /><TouchButton input="right" label="RIGHT" /></div><div><TouchButton input="brake" label="BRAKE" /><TouchButton input="accelerate" label="PEDAL" /></div></div>
}

function RideModal() {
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
  if (status === 'paused') return <div className="ride-modal"><span>RIDE PAUSED</span><h2>MOUNTAIN<br />WAITS</h2><div className="modal-actions"><button className="primary-action compact" onClick={resume}><span>RESUME</span><small>CONTINUE DESCENT</small></button><button onClick={recover}>RESTART CHECKPOINT</button><button onClick={() => setScreen('menu')}>RETURN TO MENU</button></div></div>
  if (status === 'complete') return <div className="ride-modal complete"><span>ARAKU VALLEY · COMPLETE</span><h2>EDGE<br />CONQUERED</h2><dl><div><dt>TIME</dt><dd>{format(finishTime)}</dd></div><div><dt>BEST</dt><dd>{format(bestTime)}</dd></div><div><dt>MAX SPEED</dt><dd>{Math.round(telemetry.speed)} KM/H</dd></div><div><dt>CRASHES</dt><dd>{crashes}</dd></div></dl><div className="modal-actions"><button className="primary-action compact" onClick={startRide}><span>RIDE AGAIN</span><small>FREE RIDE</small></button><button onClick={() => setScreen('menu')}>RETURN TO MENU</button></div></div>
  return null
}

export function Interface() {
  const screen = useGameStore((s) => s.screen)
  return <div className="interface">{screen === 'menu' && <MenuScreen />}{screen === 'mountains' && <MountainScreen />}{screen === 'garage' && <GarageScreen />}{screen === 'settings' && <SettingsScreen />}{screen === 'howto' && <HowToScreen />}{screen === 'playing' && <><HUD /><TouchControls /><RideModal /><div className="rotate-device"><span>ROTATE TO LANDSCAPE</span><small>GHAT RIDER is designed for a wide view.</small></div></>}</div>
}
