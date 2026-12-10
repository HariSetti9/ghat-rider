import { useEffect, useState } from 'react'
import { GameScene } from './game/GameScene'
import { rideAudio } from './game/audio'
import { useGameStore } from './store/useGameStore'
import { Interface } from './ui/Interface'

function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch { return false }
}

export default function App() {
  const [ready, setReady] = useState(false)
  const [supported] = useState(supportsWebGL)
  const settings = useGameStore((s) => s.settings)
  const screen = useGameStore((s) => s.screen)

  useEffect(() => {
    const activateAudio = () => {
      const config = useGameStore.getState().settings
      void rideAudio.init().then(() => {
        rideAudio.configure(config.masterVolume, config.environmentVolume, config.effectsVolume, config.muted)
      }).catch(() => { /* The ride is available even if Web Audio is blocked. */ })
    }
    window.addEventListener('pointerdown', activateAudio, { once: true })
    window.addEventListener('keydown', activateAudio, { once: true })
    return () => { window.removeEventListener('pointerdown', activateAudio); window.removeEventListener('keydown', activateAudio) }
  }, [])

  useEffect(() => {
    rideAudio.configure(settings.masterVolume, settings.environmentVolume, settings.effectsVolume, settings.muted)
  }, [settings.masterVolume, settings.environmentVolume, settings.effectsVolume, settings.muted])

  useEffect(() => {
    const keyMap: Record<string, 'accelerate' | 'brake' | 'left' | 'right'> = { ArrowUp: 'accelerate', ArrowDown: 'brake', ArrowLeft: 'left', ArrowRight: 'right' }
    const tapped = { accelerate: -1000, brake: -1000 }
    const onKey = (active: boolean) => (event: KeyboardEvent) => {
      const input = keyMap[event.key]
      if (!input || screen !== 'playing') return
      if (active && (useGameStore.getState().status !== 'riding' || (event.target instanceof Element && event.target.closest('.feature-panel')))) return
      event.preventDefault()
      const game = useGameStore.getState()
      if (active && !event.repeat && (input === 'accelerate' || input === 'brake')) {
        if (event.timeStamp - tapped[input] < 310) {
          game.liftWheel(input === 'accelerate' ? 'front' : 'rear')
          tapped[input] = -1000
        } else {
          tapped[input] = event.timeStamp
        }
      }
      game.setInput(input, active)
    }
    const down = onKey(true)
    const up = onKey(false)
    const clear = () => {
      useGameStore.getState().clearInputs()
      tapped.accelerate = tapped.brake = -1000
    }
    window.addEventListener('keydown', down, { passive: false })
    window.addEventListener('keyup', up, { passive: false })
    window.addEventListener('blur', clear)
    document.addEventListener('visibilitychange', clear)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear); document.removeEventListener('visibilitychange', clear) }
  }, [screen])

  useEffect(() => {
    document.body.dataset.riding = screen === 'playing' ? 'true' : 'false'
  }, [screen])

  if (!supported) return <div className="fatal-screen"><span>WEBGL UNAVAILABLE</span><h1>THIS MOUNTAIN NEEDS<br />HARDWARE ACCELERATION.</h1><p>Enable WebGL2 or try an up-to-date version of Chrome, Edge, Firefox or Safari.</p></div>

  return <div className="app"><GameScene onReady={() => setReady(true)} /><Interface />{!ready && <div className="loading-screen"><div className="loader-mark" /><span>BUILDING THE MOUNTAIN</span><b>GENERATING TERRAIN · ROAD · WEATHER</b></div>}</div>
}
