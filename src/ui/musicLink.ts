type Service = 'YouTube' | 'Spotify'
type Embed = { source: string; service: Service; original: string; kind: string }
export type MusicLink = { embed: Embed } | { audio: URL } | { error: string }

const youtubeDomains = ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be', 'www.youtube-nocookie.com']
const videoIdPattern = /^[\w-]{11}$/
const listIdPattern = /^[\w-]{6,150}$/
const spotifyIdPattern = /^[a-zA-Z0-9]{22}$/

export function readMusicLink(value: string): MusicLink {
  let url: URL
  try {
    url = new URL(value.trim())
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error()
  } catch {
    return { error: 'Paste a complete HTTPS music link.' }
  }
  const path = url.pathname.split('/').filter(Boolean)
  if (youtubeDomains.includes(url.hostname)) {
    const candidate = url.hostname === 'youtu.be' ? path[0]
      : ['shorts', 'live', 'embed'].includes(path[0]) ? path[1]
      : url.searchParams.get('v')
    const video = candidate && videoIdPattern.test(candidate) ? candidate : null
    const list = url.searchParams.get('list')
    const playlist = list && listIdPattern.test(list) ? list : null
    if (!video && !playlist) return { error: 'Use the Share link for a YouTube video or playlist.' }
    const embed = new URL(video ? `https://www.youtube.com/embed/${video}` : 'https://www.youtube.com/embed')
    embed.searchParams.set('playsinline', '1')
    if (playlist) {
      embed.searchParams.set('listType', 'playlist')
      embed.searchParams.set('list', playlist)
    }
    const original = new URL(video ? 'https://www.youtube.com/watch' : 'https://www.youtube.com/playlist')
    if (video) original.searchParams.set('v', video)
    if (playlist) original.searchParams.set('list', playlist)
    return { embed: { source: embed.href, original: original.href, service: 'YouTube', kind: playlist ? 'playlist' : 'video' } }
  }
  if (url.hostname === 'open.spotify.com') {
    const segments = path.filter((part) => !part.startsWith('intl-') && part !== 'embed')
    const [kind, id] = segments
    if (!['track', 'playlist', 'album', 'show', 'episode', 'artist'].includes(kind) || !id || !spotifyIdPattern.test(id)) {
      return { error: 'Copy the Share link for a Spotify playlist, track, album, or show.' }
    }
    return { embed: { source: `https://open.spotify.com/embed/${kind}/${id}`,
      original: `https://open.spotify.com/${kind}/${id}`, service: 'Spotify', kind } }
  }
  if (url.hostname === 'spotify.link') return { error: 'Open the short Spotify link, then paste the full open.spotify.com link.' }
  return { audio: url }
}
