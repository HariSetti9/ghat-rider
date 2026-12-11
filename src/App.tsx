import { useEffect, useState } from 'react'
import { GameScene } from './game/GameScene'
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
  const screen = useGameStore((s) => s.screen)

  useEffect(() => {
    const keyMap: Record<string, 'accelerate' | 'brake' | 'left' | 'right'> = { ArrowUp: 'accelerate', ArrowDown: 'brake', ArrowLeft: 'left', ArrowRight: 'right' }
    const tapped = { accelerate: -1000, brake: -1000 }
    let rearLiftHeld = false
    let hopChord = false
    const pedalKeys = { accelerate: false, brake: false }
    const onKey = (active: boolean) => (event: KeyboardEvent) => {
      const input = keyMap[event.key]
      if (!input || screen !== 'playing') return
      if (active && (useGameStore.getState().status !== 'riding' || (event.target instanceof Element && event.target.closest('.feature-panel')))) return
      event.preventDefault()
      const game = useGameStore.getState()
      if (input === 'accelerate' || input === 'brake') {
        pedalKeys[input] = active
        if (hopChord) {
          if (!active) {
            hopChord = false
            game.setInput('accelerate', pedalKeys.accelerate)
            game.setInput('brake', pedalKeys.brake)
          }
          return
        }
        if (pedalKeys.accelerate && pedalKeys.brake) {
          hopChord = true
          tapped.accelerate = tapped.brake = -1000
          game.setWheelLift('rear', false)
          rearLiftHeld = false
          game.setInput('accelerate', false)
          game.setInput('brake', false)
          game.requestHop()
          return
        }
      }
      if (active && !event.repeat && (input === 'accelerate' || input === 'brake')) {
        if (event.timeStamp - tapped[input] < 310) {
          if (input === 'accelerate') game.requestHop()
          else {
            rearLiftHeld = true
            game.setWheelLift('rear', true)
          }
          tapped[input] = -1000
        } else {
          tapped[input] = event.timeStamp
        }
      }
      if (!active && input === 'brake' && rearLiftHeld) {
        game.setWheelLift('rear', false)
        rearLiftHeld = false
      }
      game.setInput(input, active)
    }
    const down = onKey(true)
    const up = onKey(false)
    const clear = () => {
      useGameStore.getState().clearInputs()
      tapped.accelerate = tapped.brake = -1000
      rearLiftHeld = false
      hopChord = false
      pedalKeys.accelerate = pedalKeys.brake = false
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
