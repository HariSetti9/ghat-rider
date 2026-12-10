import { useEffect, useRef, useState, type FormEvent } from 'react'
import { readMusicLink, type MusicLink } from './musicLink'

export function RideMusic({ open, onClose }: { open: boolean; onClose: () => void }) {
  const player = useRef<HTMLAudioElement>(null)
  const objectUrl = useRef<string | null>(null)
  const request = useRef(0)
  const [track, setTrack] = useState('')
  const [url, setUrl] = useState('')
  const [message, setMessage] = useState('')
  const [stream, setStream] = useState<Extract<MusicLink, { embed: unknown }>['embed'] | null>(null)
  const close = useRef<HTMLButtonElement>(null)
  useEffect(() => { if (open) close.current?.focus() }, [open])
  useEffect(() => () => { if (objectUrl.current) URL.revokeObjectURL(objectUrl.current) }, [])

  function loadTrack(source: string, title: string, isLocal = false) {
    const audio = player.current
    if (!audio) return
    audio.pause()
    setStream(null)
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    objectUrl.current = isLocal ? source : null
    const id = ++request.current
    setTrack(title)
    setMessage('')
    audio.src = source
    void audio.play().catch((error: DOMException) => {
      if (id !== request.current || error.name === 'AbortError') return
      setMessage(error.name === 'NotAllowedError'
        ? 'Press Play on the audio player to start listening.'
        : 'This audio could not be played. Try a supported file or a direct HTTPS audio link.')
    })
  }

  function useLink(event: FormEvent) {
    event.preventDefault()
    const result = readMusicLink(url)
    if ('error' in result) {
      setMessage(result.error)
    } else if ('audio' in result) {
      loadTrack(result.audio.href, result.audio.hostname)
    } else {
      clearTrack()
      setStream(result.embed)
    }
  }

  function clearTrack() {
    request.current++
    const audio = player.current
    audio?.pause()
    audio?.removeAttribute('src')
    audio?.load()
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    objectUrl.current = null
    setTrack('')
    setMessage('')
  }

  return <>
    <div className={stream ? 'feature-overlay music-overlay with-stream' : 'feature-overlay music-overlay'} hidden={!open}>
    <section className="feature-panel" role="dialog" aria-modal="true" aria-labelledby="music-title" onKeyDown={(event) => {
      if (event.key === 'Escape') onClose()
    }}>
      <header><h2 id="music-title">Ride music</h2><button ref={close} onClick={onClose}>Back to game</button></header>
      <p>Play music alongside the ride. Files from your device stay in your browser.</p>
      <label className="feature-label">Audio file from your device
        <input type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac" onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          if (file) loadTrack(URL.createObjectURL(file), file.name, true)
          event.currentTarget.value = ''
        }} />
      </label>
      <form onSubmit={useLink}>
        <label className="feature-label">YouTube, Spotify, or audio link
          <input type="url" inputMode="url" placeholder="Paste a video, playlist, or audio URL" value={url} onChange={(event) => setUrl(event.target.value)} required />
        </label>
        <button type="submit">Load link</button>
      </form>
      <p>Use the player’s Play button for YouTube or Spotify. If a source restricts embedded playback, open it in its own app.</p>
      <div className="music-transport" hidden={!track}>
        <b>{track}</b>
        <audio ref={player} controls preload="metadata" onError={() => {
          if (player.current?.getAttribute('src')) setMessage('The audio source is unavailable or uses an unsupported format.')
        }} />
        <label><input type="checkbox" onChange={(event) => { if (player.current) player.current.loop = event.target.checked }} /> Repeat track</label>
        <button onClick={clearTrack}>Clear track</button>
      </div>
      {message && <p className="feature-message" role="status">{message}</p>}
    </section>
    </div>
    {stream && <aside className={open ? 'stream-player stream-configuring' : 'stream-player'} aria-label={`${stream.service} player`}>
      <div className="stream-toolbar">
        <a href={stream.original} target="_blank" rel="noopener noreferrer">Open in {stream.service}</a>
        <button onClick={() => setStream(null)}>Close player</button>
      </div>
      <iframe src={stream.source} title={`${stream.service} ${stream.kind} player`}
        referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
    </aside>}
  </>
}
