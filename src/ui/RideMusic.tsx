import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { phoneMount } from '../game/riderPose'
import { useGameStore } from '../store/useGameStore'
import { readMusicLink, type Embed } from './musicLink'
import { YouTubeScreen, type VideoPosition } from './YouTubeScreen'

type Track = { title: string; source: string; embed?: Embed }

export function RideMusic({ open, blocked, onClose }: { open: boolean; blocked: boolean; onClose: () => void }) {
  const player = useRef<HTMLAudioElement>(null)
  const localUrls = useRef(new Set<string>())
  const videoPositions = useRef(new Map<Track, VideoPosition>())
  const [queue, setQueue] = useState<Track[]>([])
  const [index, setIndex] = useState(0)
  const [url, setUrl] = useState('')
  const [message, setMessage] = useState('')
  const [repeat, setRepeat] = useState(false)
  const [hiddenPlayer, setHiddenPlayer] = useState(false)
  const [pageVisible, setPageVisible] = useState(!document.hidden)
  const close = useRef<HTMLButtonElement>(null)
  const screen = useGameStore((state) => state.screen)
  const camera = useGameStore((state) => state.cameraMode)
  const track = queue[index]
  const stream = track?.embed
  const mounted = screen === 'playing' && camera === 'phone' && !blocked && !open
  const showEmbed = pageVisible && Boolean(stream) && !blocked && (open || (!hiddenPlayer && (screen === 'playing' || screen === 'menu')))
  const playerMode = open ? 'configuring' : mounted ? 'mounted' : 'docked'
  const setPhoneMount = useCallback((element: HTMLElement | null) => {
    if (mounted) phoneMount.element = element
  }, [mounted])

  useEffect(() => {
    if (!open) return
    close.current?.focus()
    setHiddenPlayer(false)
  }, [open])
  useEffect(() => {
    const sources = localUrls.current
    const onVisibility = () => setPageVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      sources.forEach((source) => URL.revokeObjectURL(source))
      sources.clear()
    }
  }, [])

  useEffect(() => {
    const audio = player.current
    if (!audio) return
    audio.pause()
    if (!track || track.embed) {
      audio.removeAttribute('src')
      audio.load()
      return
    }
    let active = true
    audio.src = track.source
    void audio.play().catch((error: DOMException) => {
      if (!active || error.name === 'AbortError') return
      setMessage(error.name === 'NotAllowedError'
        ? 'Press Play to start this track.'
        : 'This audio could not be played. Try a supported file or a direct audio URL.')
    })
    return () => { active = false }
  }, [track])

  function addTracks(tracks: Track[]) {
    if (!tracks.length) return
    setQueue((existing) => [...existing, ...tracks])
    setMessage(tracks.length === 1 ? `${tracks[0].title} added.` : `${tracks.length} tracks added.`)
  }

  function select(next: number) {
    setIndex(next)
    setMessage('')
    setHiddenPlayer(false)
  }

  function addLink(event: FormEvent) {
    event.preventDefault()
    const result = readMusicLink(url)
    if ('error' in result) {
      setMessage(result.error)
      return
    }
    if ('embed' in result) {
      const { embed } = result
      addTracks([{ title: `${embed.service} ${embed.kind}`, source: embed.source, embed }])
    } else {
      const path = result.audio.pathname.split('/').pop()
      let title = result.audio.hostname
      if (path) {
        try { title = decodeURIComponent(path) } catch { title = path }
      }
      addTracks([{ source: result.audio.href, title }])
    }
    setUrl('')
  }

  function clearQueue() {
    player.current?.pause()
    player.current?.removeAttribute('src')
    player.current?.load()
    localUrls.current.forEach((source) => URL.revokeObjectURL(source))
    localUrls.current.clear()
    videoPositions.current.clear()
    setQueue([])
    setIndex(0)
    setMessage('')
  }

  const previous = index > 0 ? () => select(index - 1) : undefined
  const next = index + 1 < queue.length ? () => select(index + 1) : undefined
  return <div role={open ? 'dialog' : undefined} aria-modal={open || undefined} aria-labelledby={open ? 'music-title' : undefined}
    onKeyDown={(event) => { if (open && event.key === 'Escape') onClose() }}>
    <div className={stream ? 'feature-overlay music-overlay with-stream' : 'feature-overlay music-overlay'} hidden={!open}>
      <section className="feature-panel">
        <header><h2 id="music-title">Ride music</h2><button ref={close} onClick={onClose}>Back to game</button></header>
        <label className="feature-label">Audio files from your device
          <input type="file" multiple accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac" onChange={(event) => {
            const tracks = Array.from(event.currentTarget.files ?? [], (file) => {
              const source = URL.createObjectURL(file)
              localUrls.current.add(source)
              return { source, title: file.name }
            })
            addTracks(tracks)
            event.currentTarget.value = ''
          }} />
        </label>
        <form onSubmit={addLink}>
          <label className="feature-label">YouTube, Spotify, or audio link
            <input type="url" inputMode="url" placeholder="Paste a video, playlist, or audio URL" value={url} onChange={(event) => setUrl(event.target.value)} required />
          </label>
          <button type="submit">Add link</button>
        </form>
        <p>Music continues as you change cameras. YouTube and Spotify stay visible at the edge of the screen. Choose Phone to move the player to the handlebars.</p>
        {queue.length > 0 && <div className="music-transport">
          <label className="feature-label">Play queue
            <select value={index} onChange={(event) => select(Number(event.target.value))}>
              {queue.map((item, i) => <option value={i} key={i}>{i + 1}. {item.title}</option>)}
            </select>
          </label>
          <div className="feature-actions">
            <button onClick={previous} disabled={!previous}>Previous source</button>
            <button onClick={next} disabled={!next}>Next source</button>
            <button onClick={clearQueue}>Clear queue</button>
          </div>
          {stream && screen === 'playing' && <button className="feature-primary" onClick={() => {
            useGameStore.getState().setCamera('phone')
            onClose()
          }}>View on handlebars</button>}
          {track && !stream && <label className="music-repeat"><input type="checkbox" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} /> Repeat track</label>}
        </div>}
        <audio ref={player} className="music-audio" hidden={!track || Boolean(stream)} controls preload="metadata"
          loop={repeat} onEnded={next} onError={() => {
            if (player.current?.getAttribute('src')) setMessage('The audio source is unavailable or uses an unsupported format.')
          }} />
        {message && <p className="feature-message" role="status">{message}</p>}
      </section>
    </div>
    {showEmbed && track && stream && (
      <aside className={`handlebar-player phone-${playerMode}`}
        aria-label={`${stream.service} ride player`} ref={setPhoneMount}>
        <div className="phone-title">
          <span>{stream.service}</span>
          {mounted && <button onClick={() => useGameStore.getState().setCamera('first')}>Ride view</button>}
          {!open && !mounted && screen === 'playing' && <button onClick={() => useGameStore.getState().setCamera('phone')}>Phone view</button>}
          {!open && !mounted && <button aria-label="Hide player and pause music" title="Hide player and pause music" onClick={() => setHiddenPlayer(true)}>×</button>}
        </div>
        {stream.service === 'YouTube' ? <YouTubeScreen key={index}
          source={stream.source} playlist={stream.kind === 'playlist'} position={videoPositions.current.get(track)}
          onPosition={(position) => videoPositions.current.set(track, position)}
          onPreviousSource={previous} onNextSource={next} />
          : <div className="phone-embed">
            <iframe src={stream.source} title={`Spotify ${stream.kind} player`} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
          </div>}
      </aside>
    )}
    {mounted && !showEmbed && <div className="handlebar-player phone-mounted phone-empty" ref={setPhoneMount}>
      <span>HANDLEBAR PHONE</span>
      {stream && hiddenPlayer ? <button onClick={() => setHiddenPlayer(false)}>Show player</button>
        : <small>{track ? track.title : 'Press Music to load a video or playlist'}</small>}
    </div>}
  </div>
}
