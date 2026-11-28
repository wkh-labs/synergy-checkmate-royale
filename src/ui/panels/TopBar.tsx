import { useGame } from '../context';
import { AnimatedNumber, Btn, fmtTime } from '../common';
import { GemIcon, LogoMark, RpIcon, ShardIcon, WeatherIcon } from '../../art/Misc';
import { WAVES, WEATHER, BLUE_EMOTES } from '../../content/world';
import { DOUBLE_ELIXIR_AT } from '../../sim/core';

export function TopBar() {
  const { ctl, s, profile, ui, me, team } = useGame();
  const remaining = Math.max(0, s.duration - s.time);
  const dbl = remaining <= DOUBLE_ELIXIR_AT && s.phase === 'live';
  const waveProg = Math.min(1, s.waveIndex / WAVES.length);
  const nextWaveIn = Math.max(0, s.nextWaveAt - s.time);
  const curWave = s.waveIndex > 0 ? WAVES[Math.min(WAVES.length, s.waveIndex) - 1] : null;
  const w = WEATHER[s.weather];
  const paused = ctl.pauses.has('manual');
  const room = ctl.room;
  const foe = s.players[team === 'blue' ? 'red' : 'blue'];
  return (
    <header className="topbar" data-testid="topbar">
      <div className="nav1">
        <div className="brand">
          <LogoMark size={20} />
          <span className="brand-t">SYNERGY CHECKMATE ROYALE™</span>
          <span className="brand-s">MINES, WHALES, GACHA &amp; TAXES</span>
          <span className="pill grey">Enterprise v9.4-rc2</span>
        </div>
        <nav className="crumbs" aria-label="breadcrumb">
          {['Portal', 'Games', 'Board_Prod', `Match_#${ctl.matchNo}`, s.phase === 'ended' ? 'Archived' : 'Live'].map((c, i, a) => (
            <span key={c}><a className={i === a.length - 1 ? 'cur' : ''}>{c}</a>{i < a.length - 1 && <b>›</b>}</span>
          ))}
        </nav>
        <span className="flex1" />
        <button type="button" className="uptime" onClick={ui.onUptimeClick} data-testid="uptime" title="Status page (internal)">
          <i className="dot" /><span>Board Status: <b>Operational</b> (<span className="num">{profile.uptime}%</span> Uptime)</span>
        </button>
        {room ? (
          <button type="button" className={`net-chip ${room.status}`} onClick={() => ui.openModal('online')} data-testid="net-chip" title="Online room">
            <i className="dot" /><span>ROOM <b className="num">{room.code || '······'}</b></span>
            <span>{room.connected ? `vs ${room.peerName}` : room.status === 'disconnected' ? 'DISCONNECTED' : room.status === 'error' ? 'ERROR' : 'waiting…'}</span>
            {room.connected && <span className="num">{room.rtt}ms</span>}
          </button>
        ) : (
          <Btn className="sm mustard" onClick={() => ui.openModal('online')} testid="online-btn" badge><span className="ico">🌐</span>ONLINE PLAY</Btn>
        )}
        <Btn className="sm teal" disabled={ctl.inOnlineMatch} onClick={() => ctl.setPaused('manual', !paused)} testid="pause-btn" title={ctl.inOnlineMatch ? 'Online matches cannot be paused' : 'Pause (Esc)'}>
          <span className="ico">{paused ? '▶' : '❚❚'}</span>{paused ? 'RESUME' : 'PAUSE'}
        </Btn>
        <Btn className="sm" onClick={() => ui.openModal('settings')} testid="settings-btn"><span className="ico">⚙</span>Settings</Btn>
      </div>
      <div className="nav2">
        <div className="wave-box" data-testid="wave">
          <div className="lbl">WAVE <span className="num">{Math.min(s.waveIndex, WAVES.length)}/{WAVES.length}</span><span className="pill mag">(BETA)</span></div>
          <div className="wave-bar"><div style={{ width: `${waveProg * 100}%` }} />{WAVES.map((_, i) => <i key={i} style={{ left: `${((i + 1) / WAVES.length) * 100}%` }} />)}</div>
          <div className="sub">{curWave ? `"${curWave.name}"` : 'Pre-onboarding'} · next in <span className="num">{s.waveIndex >= WAVES.length ? 'OT' : fmtTime(nextWaveIn)}</span></div>
        </div>
        <div className={`clock ${dbl ? 'dbl' : ''} ${remaining < 30 && s.phase === 'live' ? 'urgent' : ''}`} data-testid="clock">
          <div className="lbl">{dbl ? 'DOUBLE ELIXIR' : 'FISCAL TIME REMAINING'}</div>
          <div className="t num">{fmtTime(remaining)}</div>
        </div>
        <div className="weather-box" title={w.desc} data-testid="weather">
          <WeatherIcon kind={s.weather} size={30} />
          <div>
            <div className="lbl">WEATHER <span className="pill teal">(v9.4-legacy)</span></div>
            <div className="wn">{w.name}</div>
            <div className="sub">{w.desc} · <span className="num">{fmtTime(s.weatherNext - s.time)}</span></div>
          </div>
        </div>
        <div className="emote-box">
          <Btn className="mustard sm" onClick={() => void ui.run('kingEmote', BLUE_EMOTES[Math.floor(Math.random() * BLUE_EMOTES.length)])} disabled={me.emoteCd > 0} testid="emote-btn" sound={null}>
            <span className="ico">👑</span>HEE HEE HEE HAW
          </Btn>
          <div className="sub">{(() => { const oe = s.players[team === 'blue' ? 'red' : 'blue'].emote; return oe && s.time - oe.at < 4 ? <>{s.mode === 'pvp' ? s.players[team === 'blue' ? 'red' : 'blue'].name : 'Red King'}: <i>"{oe.text}"</i></> : 'King Emote Relations: Nominal'; })()}</div>
        </div>
        <span className="flex1" />
        <div className="kings">
          <div className="k red" title={s.mode === 'pvp' ? foe.name : 'Red King'}><span className="lbl">{s.mode === 'pvp' ? 'THEIR KING' : 'RED KING'}</span><span className="num">{Math.ceil(s.towers[team === 'blue' ? 'red' : 'blue'].hp)}</span></div>
          <div className="k blue"><span className="lbl">{s.mode === 'pvp' ? 'YOUR KING' : 'BLUE KING'}</span><span className="num">{Math.ceil(s.towers[team].hp)}</span></div>
        </div>
        <div className="wallet" data-testid="wallet">
          <div className="cur" title="Synergy Gems"><GemIcon /><AnimatedNumber value={profile.gems} /><span className="lbl">GEMS</span></div>
          <div className="cur" title="Research Points"><RpIcon /><AnimatedNumber value={profile.rp} /><span className="lbl">RP</span></div>
          <div className="cur" title="Duplicate Shards"><ShardIcon /><AnimatedNumber value={profile.shards} /><span className="lbl">SHARDS</span></div>
        </div>
      </div>
    </header>
  );
}
