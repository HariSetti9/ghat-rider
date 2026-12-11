import { useEffect, useRef, useState, type FormEvent } from 'react'
import { leaveRoom, normalizeCode, openRoom, readRoomCode, ROOM_CAPACITY, useFriends, validCode } from '../game/friends'
import { useGameStore } from '../store/useGameStore'

export function inviteFromLocation() {
  return normalizeCode(new URLSearchParams(window.location.search).get('ride') ?? '')
}

export function FriendRoom({ onClose }: { onClose: () => void }) {
  const { phase, code, issue, riders } = useFriends()
  const [joinCode, setJoinCode] = useState(inviteFromLocation)
  const [name, setName] = useState('')
  const [clipboardStatus, setClipboardStatus] = useState('')
  const startRide = useGameStore((state) => state.startRide)
  const riding = useGameStore((state) => state.screen === 'playing' && state.rideRoomCode === code)
  const close = useRef<HTMLButtonElement>(null)
  const linkInput = useRef<HTMLInputElement>(null)
  useEffect(() => { close.current?.focus() }, [])
  const connected = phase === 'hosting' || phase === 'joined'
  const invite = new URL(window.location.pathname, window.location.origin)
  if (connected) invite.searchParams.set('ride', code)

  function join(event: FormEvent) {
    event.preventDefault()
    void openRoom(name, joinCode)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(invite.href)
      setClipboardStatus('Invite link copied.')
    } catch {
      linkInput.current?.select()
      setClipboardStatus('Select and copy the invite link.')
    }
  }

  return <div className="feature-overlay">
    <section className="feature-panel" role="dialog" aria-modal="true" aria-labelledby="friends-title" onKeyDown={(event) => {
      if (event.key === 'Escape') onClose()
    }}>
      <header><h2 id="friends-title">Ride with friends</h2><button ref={close} onClick={onClose}>Back to game</button></header>
      {connected ? <>
        <div className="room-heading"><div><small>Room code</small><strong>{code}</strong></div><span>{riders.length + 1}/{ROOM_CAPACITY} riders</span></div>
        <label className="feature-label">Invite link<input ref={linkInput} value={invite.href} readOnly onFocus={(event) => event.target.select()} /></label>
        <button onClick={() => void copy()}>Copy invite link</button>
        {clipboardStatus && <p role="status">{clipboardStatus}</p>}
        <ul className="room-riders"><li>You {phase === 'hosting' ? '(host)' : ''}</li>
          {riders.map((rider) => <li key={rider.id}><i style={{ background: rider.color }} />{rider.name}</li>)}</ul>
        <p>{phase === 'hosting' ? 'Keep the host tab open so friends can stay connected.' : 'Meet your friends on the Endless Ride circuit.'}</p>
        <div className="feature-actions">
          <button className="feature-primary" onClick={() => { if (!riding) startRide('endless', code); onClose() }}>{riding ? 'Back to ride' : 'Start Endless Ride'}</button>
          <button onClick={() => { leaveRoom(); setClipboardStatus('') }}>Leave room</button>
        </div>
      </> : phase === 'connecting' ? <>
        <p role="status">Connecting to the room…</p><button onClick={() => leaveRoom()}>Cancel</button>
      </> : <>
        <p>Share a four-letter code or invite link to ride the Araku circuit together. Up to four riders per room.</p>
        <label className="feature-label">Rider name<input value={name} maxLength={18} placeholder="Rider" onChange={(event) => setName(event.target.value)} /></label>
        <button className="feature-primary" onClick={() => void openRoom(name)}>Create room</button>
        <form onSubmit={join}>
          <label className="feature-label">Room code<input autoCapitalize="characters" maxLength={4} placeholder="4 letters or paste invite link" value={joinCode}
            onChange={(event) => setJoinCode(normalizeCode(event.target.value))}
            onPaste={(event) => {
              event.preventDefault()
              setJoinCode(readRoomCode(event.clipboardData.getData('text')))
            }} /></label>
          <button disabled={!validCode(joinCode)} type="submit">Join room</button>
        </form>
        {issue && <p className="feature-message" role="alert">{issue}</p>}
      </>}
    </section>
  </div>
}
