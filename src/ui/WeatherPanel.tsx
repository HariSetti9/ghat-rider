import { useEffect, useRef } from 'react'
import { useGameStore } from '../store/useGameStore'
import type { Weather } from '../types'

const presets: { id: Weather; title: string; detail: string; photos?: string[] }[] = [
  { id: 'clear', title: 'Forest morning', detail: 'Warm sunlight and dry asphalt', photos: ['clear'] },
  { id: 'fog', title: 'Valley mist', detail: 'Low cloud and shorter sightlines', photos: ['fog'] },
  { id: 'sunset', title: 'Golden hour', detail: 'Amber light, pink clouds and long shadows', photos: ['sunset'] },
  { id: 'snow', title: 'Alpine snow', detail: 'Snowbanks, falling snow and slippery asphalt', photos: ['snow', 'peaks'] },
  { id: 'rain', title: 'Mountain rain', detail: 'Heavy clouds, rain and reduced grip' },
  { id: 'aurora', title: 'Aurora night', detail: 'Green, teal and violet light over the falls' },
  { id: 'night', title: 'After dark', detail: 'Moonlight and a bicycle headlamp' },
]

export function WeatherPanel({ onClose }: { onClose: () => void }) {
  const weather = useGameStore((state) => state.settings.weather)
  const setSettings = useGameStore((state) => state.setSettings)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => { close.current?.focus() }, [])
  return <div className="feature-overlay weather-overlay">
    <section className="feature-panel weather-panel" role="dialog" aria-modal="true" aria-labelledby="weather-title"
      onKeyDown={(event) => { if (event.key === 'Escape') onClose() }}>
      <header><h2 id="weather-title">Mountain weather</h2><button ref={close} onClick={onClose}>Back to game</button></header>
      <div className="weather-grid">
        {presets.map(({ id, title, detail, photos }) => <button className={`weather-choice weather-${id}`} type="button" key={id}
          aria-pressed={weather === id} onClick={() => setSettings({ weather: id })}>
          {photos ? <div className="weather-photos">{photos.map((photo) =>
            <img key={photo} src={`/weather/${photo}.jpg`} alt="" decoding="async" />
          )}</div> : <div className="weather-swatch" aria-hidden="true" />}
          <span className="weather-caption"><strong>{title}</strong><small>{detail}</small></span>
        </button>)}
      </div>
    </section>
  </div>
}
