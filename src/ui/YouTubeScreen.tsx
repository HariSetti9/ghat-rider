import { useEffect, useRef, useState } from 'react'

interface YouTubePlayer {
  nextVideo(): void
  previousVideo(): void
  playVideoAt(index: number): void
  playVideo(): void
  pauseVideo(): void
  destroy(): void
  getPlaylist(): string[] | undefined
  getPlaylistIndex(): number
  getCurrentTime(): number
  getVideoUrl(): string
}

type PlayerEvent = { target: YouTubePlayer; data: number }
type YouTubeAPI = {
  Player: new (iframe: HTMLIFrameElement, options: { events: {
    onReady: (event: PlayerEvent) => void
    onStateChange: (event: PlayerEvent) => void
    onError: (event: PlayerEvent) => void
  } }) => YouTubePlayer
}

type YouTubeWindow = Window & {
  YT?: YouTubeAPI
  onYouTubeIframeAPIReady?: () => void
}

let pending: Promise<YouTubeAPI> | null = null

function playerApi(): Promise<YouTubeAPI> {
  const root = window as YouTubeWindow
  if (root.YT?.Player) return Promise.resolve(root.YT)
  if (pending) return pending
  pending = new Promise<YouTubeAPI>((resolve, reject) => {
    const script = document.createElement('script')
    const previous = root.onYouTubeIframeAPIReady
    const timer = window.setTimeout(failed, 12000)
    function failed() {
      window.clearTimeout(timer)
      root.onYouTubeIframeAPIReady = previous
      script.remove()
      reject(new Error('YouTube controls did not load.'))
    }
    root.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timer)
      root.onYouTubeIframeAPIReady = previous
      previous?.()
      if (root.YT?.Player) resolve(root.YT)
      else failed()
    }
    script.src = 'https://www.youtube.com/iframe_api'
    script.async = true
    script.onerror = failed
    document.head.appendChild(script)
  }).catch((error: unknown) => {
    pending = null
    throw error
  })
  return pending
}

export interface VideoPosition { video?: string; seconds: number }

export function YouTubeScreen({ source, playlist, position, onPosition, onNextSource, onPreviousSource }: {
  source: string
  playlist: boolean
  position?: VideoPosition
  onPosition: (position: VideoPosition) => void
  onNextSource?: () => void
  onPreviousSource?: () => void
}) {
  const mount = useRef<HTMLDivElement>(null)
  const player = useRef<YouTubePlayer | null>(null)
  const callbacks = useRef({ onNextSource, onPreviousSource, onPosition, position })
  const [ready, setReady] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [warning, setWarning] = useState('')
  useEffect(() => { callbacks.current = { onNextSource, onPreviousSource, onPosition, position } }, [onNextSource, onPreviousSource, onPosition, position])

  useEffect(() => {
    const node = mount.current
    if (!node) return
    let cancelled = false
    setReady(false)
    setPlaying(false)
    setWarning('')
    const embed = new URL(source)
    const saved = callbacks.current.position
    if (saved?.video && /^[\w-]{11}$/.test(saved.video)) embed.pathname = `/embed/${saved.video}`
    if (saved?.seconds && saved.seconds > 0) embed.searchParams.set('start', String(Math.floor(saved.seconds)))
    embed.searchParams.set('enablejsapi', '1')
    embed.searchParams.set('autoplay', '1')
    embed.searchParams.set('origin', window.location.origin)
    embed.searchParams.set('rel', '0')

    const iframe = document.createElement('iframe')
    iframe.src = embed.href
    iframe.title = playlist ? 'YouTube playlist player' : 'YouTube video player'
    iframe.referrerPolicy = 'strict-origin-when-cross-origin'
    iframe.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'
    iframe.allowFullscreen = true
    node.appendChild(iframe)

    function remember(current: YouTubePlayer) {
      try {
        const videoUrl = current.getVideoUrl()
        const video = videoUrl ? new URL(videoUrl).searchParams.get('v') ?? undefined : undefined
        const seconds = current.getCurrentTime()
        if (Number.isFinite(seconds)) callbacks.current.onPosition({ video, seconds })
      } catch { /* The iframe may be navigating or waiting for its API. */ }
    }

    void playerApi().then((api) => {
      if (cancelled) return
      player.current = new api.Player(iframe, {
        events: {
          onReady: ({ target }) => {
            if (cancelled) return
            setReady(true)
            target.playVideo()
          },
          onStateChange: ({ target, data }) => {
            if (cancelled) return
            if (data === 1) setPlaying(true)
            if (data === 2 || data === 5 || data === 0) setPlaying(false)
            if (data !== 0) return
            const list = playlist ? target.getPlaylist() : undefined
            if (!playlist || (list?.length && target.getPlaylistIndex() >= list.length - 1)) {
              remember(target)
              callbacks.current.onNextSource?.()
            }
          },
          onError: () => {
            if (!cancelled) setWarning('This video is unavailable for embedded playback.')
          },
        },
      })
    }).catch(() => {
      if (!cancelled) setWarning('Use the controls inside the YouTube player.')
    })

    return () => {
      cancelled = true
      const instance = player.current
      if (instance) {
        remember(instance)
        instance.pauseVideo?.()
        instance.destroy?.()
      }
      player.current = null
      node.replaceChildren()
    }
  }, [playlist, source])

  function navigate(direction: -1 | 1) {
    const instance = player.current
    if (!ready || !playlist || !instance) {
      if (direction < 0) onPreviousSource?.()
      else onNextSource?.()
      return
    }
    const entries = instance.getPlaylist()
    const current = instance.getPlaylistIndex()
    if (entries?.length && current >= 0) {
      instance.playVideoAt((current + direction + entries.length) % entries.length)
    } else if (direction < 0) {
      instance.previousVideo()
    } else {
      instance.nextVideo()
    }
  }

  return <>
    <div className="phone-embed" ref={mount} />
    <div className="phone-transport">
      <button disabled={!(ready && playlist) && !onPreviousSource} onClick={() => navigate(-1)}>Previous</button>
      <button disabled={!ready} onClick={() => {
        if (playing) player.current?.pauseVideo()
        else player.current?.playVideo()
      }}>{playing ? 'Pause' : 'Play'}</button>
      <button disabled={!(ready && playlist) && !onNextSource} onClick={() => navigate(1)}>Next</button>
    </div>
    {warning && <small className="phone-status" role="status">{warning}</small>}
  </>
}

