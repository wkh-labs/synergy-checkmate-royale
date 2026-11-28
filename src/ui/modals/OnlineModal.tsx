import { useState } from 'react';
import { Modal } from './Modal';
import { Btn } from '../common';
import { useGame } from '../context';
import { normalizeCode } from '../../net/room';
import { audio } from '../../audio/audio';

/** Room lobby: host a password-protected room or join one by code. */
export function OnlineModal({ onClose }: { onClose: () => void }) {
  const { ctl, s, ui } = useGame();
  const room = ctl.room;
  const [tab, setTab] = useState<'host' | 'join'>('host');
  const [name, setName] = useState(ctl.displayName);
  const [hostPw, setHostPw] = useState('');
  const [code, setCode] = useState('');
  const [joinPw, setJoinPw] = useState('');
  const [copied, setCopied] = useState(false);
  const commitName = () => { if (name.trim()) ctl.setDisplayName(name); };
  const busy = room && (room.status === 'opening' || room.status === 'connecting');
  const showForms = !room || room.status === 'error' || room.status === 'closed';

  const copy = async () => {
    if (!room) return;
    try { await navigator.clipboard.writeText(room.code); setCopied(true); window.setTimeout(() => setCopied(false), 1500); } catch { ui.toast('Clipboard unavailable. Read the code aloud, like a professional.', 'legal'); }
  };

  return (
    <Modal title="Multiplayer Synergy Lobby" pill="(P2P · BETA)" onClose={onClose} testid="online-modal" width={640}
      footer={room && !showForms ? <Btn className="magenta" onClick={() => { ctl.leaveRoom(); audio.play('click'); }} testid="leave-room">Leave Room</Btn> : undefined}>
      <div className="online">
        <label className="field ol-name">
          <span>Display Name</span>
          <input className="input" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} onBlur={commitName} disabled={!showForms} data-testid="display-name" />
        </label>

        {showForms && (
          <>
            {room?.status === 'error' && <div className="ol-error legal" data-testid="room-error">⚠ {room.detail}</div>}
            <div className="tabs modal-tabs ol-tabs">
              <button type="button" className={`tab ${tab === 'host' ? 'on' : ''}`} onClick={() => setTab('host')} data-testid="tab-host">HOST A ROOM</button>
              <button type="button" className={`tab ${tab === 'join' ? 'on' : ''}`} onClick={() => setTab('join')} data-testid="tab-join">JOIN A ROOM</button>
            </div>
            {tab === 'host' ? (
              <div className="ol-form">
                <p>You will play <b className="t-blue">BLUE</b> (bottom). Your browser runs the match; keep this tab open until the meeting ends.</p>
                <label className="field"><span>Room Password</span>
                  <input className="input" type="password" value={hostPw} maxLength={64} placeholder="optional (recommended)" onChange={(e) => setHostPw(e.target.value)} data-testid="host-password" />
                </label>
                <Btn className="teal lg" onClick={() => { commitName(); ctl.hostRoom(hostPw); }} testid="create-room"><span className="ico">🌐</span>CREATE ROOM</Btn>
              </div>
            ) : (
              <div className="ol-form">
                <p>You will play <b className="t-red">RED</b> (shown at the bottom of your screen). Ask the host for the 6-character room code and password.</p>
                <label className="field"><span>Room Code</span>
                  <input className="input code-input num" value={code} maxLength={6} placeholder="ABC123" onChange={(e) => setCode(normalizeCode(e.target.value))} data-testid="join-code" />
                </label>
                <label className="field"><span>Room Password</span>
                  <input className="input" type="password" value={joinPw} maxLength={64} placeholder="leave blank if none" onChange={(e) => setJoinPw(e.target.value)} data-testid="join-password" />
                </label>
                <Btn className="magenta lg" disabled={code.length !== 6} onClick={() => { commitName(); void ctl.joinRoom(code, joinPw); }} testid="join-room"><span className="ico">⇄</span>JOIN ROOM</Btn>
              </div>
            )}
          </>
        )}

        {room && !showForms && (
          <div className="ol-room" data-testid="room-card">
            <div className="ol-code-row">
              <div>
                <div className="lbl">ROOM CODE</div>
                <div className="ol-code num" data-testid="room-code">{room.code || '······'}</div>
              </div>
              {ctl.role === 'host' && <Btn className="sm" onClick={copy} disabled={!room.code}>{copied ? 'COPIED ✔' : 'COPY CODE'}</Btn>}
              <div className="ol-status">
                <span className={`dot ${room.status}`} />
                <span data-testid="room-status">{statusLabel(room.status)}</span>
                {room.connected && <span className="num">{room.rtt}ms</span>}
              </div>
            </div>
            <div className="ol-detail legal">{busy ? <span className="blink">●</span> : null} {room.detail}</div>
            <div className="ol-roster">
              <div className="ol-seat blue">
                <span className="seat-tag">BLUE · HOST</span>
                <b>{ctl.role === 'host' ? `${ctl.displayName} (You)` : room.peerName || '…'}</b>
              </div>
              <div className="ol-vs">VS</div>
              <div className={`ol-seat red ${ctl.role === 'host' && !room.connected ? 'empty' : ''}`}>
                <span className="seat-tag">RED · GUEST</span>
                <b>{ctl.role === 'guest' ? `${ctl.displayName} (You)` : room.connected ? room.peerName : 'Awaiting associate…'}</b>
              </div>
            </div>
            {ctl.role === 'host' ? (
              <Btn className="teal lg ol-start" disabled={!room.connected} onClick={() => ctl.startOnlineMatch()} testid="start-online">
                {s.mode === 'pvp' && s.phase !== 'ended' ? 'RESTART ONLINE MATCH' : 'START ONLINE MATCH'}
              </Btn>
            ) : room.status === 'disconnected' ? (
              <Btn className="teal lg ol-start" onClick={() => ctl.rejoin()} testid="rejoin">RECONNECT</Btn>
            ) : (
              <div className="ol-wait">{s.mode === 'pvp' ? 'Match in progress.' : 'Waiting for the host to start the match…'}</div>
            )}
            <div className="legal ol-fine">
              Your tech tree, equipped gacha units and ascensions apply to your side. Cheat codes, pausing and pop-up ads are disabled in online matches.
              Rewards (Gems, RP, Battle Pass XP) are earned normally.
            </div>
          </div>
        )}

        <div className="legal ol-how">
          How it works: browsers connect directly (WebRTC peer-to-peer). A public PeerJS switchboard only introduces you; game data never touches a server.
          The password is checked by the host using a salted hash, so it is never sent. Some strict corporate or mobile networks block direct connections — try another network or turn off the VPN.
        </div>
      </div>
    </Modal>
  );
}

function statusLabel(st: string) {
  switch (st) {
    case 'opening': return 'Opening room…';
    case 'waiting': return 'Waiting for opponent';
    case 'connecting': return 'Connecting…';
    case 'connected': return 'Connected';
    case 'disconnected': return 'Disconnected';
    case 'error': return 'Error';
    default: return st;
  }
}

/** Persistent strip shown when an online match has lost its connection. */
export function NetBanner() {
  const { ctl, s } = useGame();
  const room = ctl.room;
  if (!room || s.mode !== 'pvp' || s.phase === 'ended' || room.status !== 'disconnected') return null;
  return (
    <div className="net-banner" data-testid="net-banner">
      <span className="nb-dot" />
      {ctl.role === 'host' ? (
        <>
          <span><b>{room.peerName || 'Opponent'}</b> disconnected. Match frozen while they reconnect with the same code &amp; password.</span>
          <Btn className="xs mustard" onClick={() => ctl.claimForfeit()} testid="claim-forfeit">Claim Forfeit Victory</Btn>
        </>
      ) : (
        <>
          <span>Connection to the host was lost. The match is frozen on their side.</span>
          <Btn className="xs teal" onClick={() => ctl.rejoin()} testid="banner-rejoin">Reconnect</Btn>
        </>
      )}
      <Btn className="xs magenta" onClick={() => ctl.leaveRoom()}>Leave Room</Btn>
    </div>
  );
}
