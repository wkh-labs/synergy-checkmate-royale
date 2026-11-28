import { memo, useEffect, useMemo, useRef, useState } from 'react';
import type { CardId, MatchState, Team, Unit } from '../../sim/types';
import { COLS, ROWS, idx, towerTeamAt, unitAt } from '../../sim/core';
import { legalMoves, type ChessMove } from '../../sim/chess';
import { validateCard, whaleFootprint, otterPair, inZone } from '../../sim/actions';
import { tetroCells } from '../../sim/engine';
import { CARD_DEFS } from '../../content/cards';
import { UNIT_DEFS, isOtter } from '../../content/units';
import { UnitArt } from '../../art/UnitArt';
import { TowerArt, MineIcon, FlagIcon } from '../../art/Misc';
import { FxLayer } from './FxLayer';
import { StockfishArrows } from './StockfishArrows';

export interface Cosmetics { sunglasses: boolean; hat: boolean; tie: boolean; lanyard: boolean; monocle: boolean }

interface Props {
  s: MatchState;
  tile: number;
  /** viewing team; Red sees the board rotated 180° so their King is at the bottom */
  team: Team;
  selectedCard: CardId | null;
  selectedUnit: number | null;
  onTile: (c: number, r: number, button: 'left' | 'right') => void;
  onHoverUnit: (u: Unit | null) => void;
  cosmetics: Cosmetics;
  stockfish: boolean;
  shakeKey: number;
  shakePower: number;
  shakeOrigin: { x: number; y: number };
}

const NUM_COLORS = ['', '#00F0FF', '#3DFF6E', '#FF2E4D', '#FFB8FF', '#FF8A1F', '#FFE600', '#FFFFFF', '#9AA3B5'];

export const Board = memo(function Board(p: Props) {
  const { s, tile, team: me } = p;
  const flip = me === 'red';
  const [hover, setHover] = useState<{ c: number; r: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = wrapRef.current;
    if (!el || p.shakePower <= 0 || !el.animate) return;
    const a = Math.min(14, p.shakePower);
    const ox = ((p.shakeOrigin.x / COLS) - 0.5) * 2, oy = ((p.shakeOrigin.y / ROWS) - 0.5) * 2;
    const frames = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const k = a * (1 - i / 6);
      const sx = (i % 2 ? 1 : -1) * k * (0.6 + Math.abs(ox) * 0.4), sy = (i % 3 === 0 ? 1 : -1) * k * (0.6 + Math.abs(oy) * 0.4);
      return { transform: `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px) rotate(${(ox * k * 0.05).toFixed(2)}deg)` };
    });
    frames.push({ transform: 'translate(0,0)' });
    el.animate(frames, { duration: 360, easing: 'ease-out' });
  }, [p.shakeKey]); // eslint-disable-line

  const selUnit = p.selectedUnit != null ? s.units.find((u) => u.id === p.selectedUnit && u.hp > 0) ?? null : null;
  const moves: ChessMove[] = useMemo(() => (selUnit && selUnit.team === me ? legalMoves(s, selUnit) : []), [selUnit, s, s.tick]); // eslint-disable-line

  const locate = (e: React.MouseEvent) => {
    const rect = ref.current!.getBoundingClientRect();
    let c = Math.floor(((e.clientX - rect.left) / rect.width) * COLS);
    let r = Math.floor(((e.clientY - rect.top) / rect.height) * ROWS);
    if (flip) { c = COLS - 1 - c; r = ROWS - 1 - r; }
    return c >= 0 && c < COLS && r >= 0 && r < ROWS ? { c, r } : null;
  };

  // deploy preview footprint
  let preview: { cells: [number, number][]; ok: boolean; reason: string | null } | null = null;
  if (p.selectedCard && hover) {
    const def = CARD_DEFS[p.selectedCard];
    const err = validateCard(s, me, p.selectedCard, hover.c, hover.r);
    let cells: [number, number][] = [[hover.c, hover.r]];
    if (def.target === 'whale') {
      const f = whaleFootprint(hover.c, hover.r);
      cells = [];
      for (let dr = 0; dr < 2; dr++) for (let dc = 0; dc < 4; dc++) cells.push([f.c0 + dc, f.r0 + dr]);
    } else if (def.target === 'ownPair') {
      const pr = otterPair(s, me, hover.c, hover.r);
      cells = pr ? [[pr[0], hover.r], [pr[1], hover.r]] : [[hover.c, hover.r]];
    } else if (p.selectedCard === 'cherry') {
      cells = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) if (hover.c + dc >= 0 && hover.c + dc < COLS && hover.r + dr >= 0 && hover.r + dr < ROWS) cells.push([hover.c + dc, hover.r + dr]);
    } else if (def.target === 'none') {
      cells = [];
    }
    preview = { cells, ok: !err, reason: err };
  }
  const deployZone = p.selectedCard && CARD_DEFS[p.selectedCard].target.startsWith('own');

  const tiles = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const t = s.tiles[idx(c, r)];
      const light = (c + r) % 2 === 0;
      const tower = towerTeamAt(c, r);
      const cls = ['tile', light ? 'l' : 'd', t.kind];
      if (t.fog) cls.push('fog');
      if (deployZone && !tower && !t.fog && inZone(me, r) && t.kind !== 'block' && !unitAt(s, c, r)) cls.push('zone');
      if (t.tideTtl > 0) cls.push('tide');
      tiles.push(
        <div key={r * COLS + c} className={cls.join(' ')} style={t.kind === 'block' ? ({ '--bc': t.blockColor, '--bhp': Math.max(0.25, t.blockHp / 300) } as React.CSSProperties) : undefined}>
          {!t.fog && t.number > 0 && t.kind !== 'block' && t.kind !== 'ocean' && !tower && <span className="mnum num" style={{ color: NUM_COLORS[t.number] }}>{t.number}</span>}
          {t.fog && t.flag && <span className={`flag ${t.flag === me ? 'own' : 'foe'}`}><FlagIcon size="70%" foe={t.flag !== me} /></span>}
          {t.fog && !t.flag && t.mine && s.players[me].mods.xray && <span className="xray"><MineIcon size="62%" /></span>}
          {t.kind === 'crater' && <span className="crater-mark" />}
          {!t.fog && t.kind === 'grass' && t.number === 0 && !tower && <span className="pacdot" />}
          {r === ROWS - 1 && <span className="coord f">{'abcdefgh'[c]}</span>}
          {c === 0 && <span className="coord rk">{ROWS - r}</span>}
        </div>,
      );
    }
  }

  const tetroGhost = s.tetro.active ? tetroCells(s) : [];
  // landing shadow
  let landing: [number, number][] = [];
  if (s.tetro.active) {
    let row = s.tetro.row;
    const fits = (rr: number) => tetroCells(s, s.tetro.shape, s.tetro.col, rr).every(([c, r2]) => c >= 0 && c < COLS && r2 < ROWS && (r2 < 0 || (towerTeamAt(c, r2) !== 'blue' && s.tiles[idx(c, r2)].kind !== 'block' && !(unitAt(s, c, r2)?.w === 4))));
    while (fits(row + 1)) row++;
    landing = tetroCells(s, s.tetro.shape, s.tetro.col, row);
  }

  return (
    <div className="board-wrap" ref={wrapRef}>
      <div
        ref={ref}
        className={`board weather-${s.weather} ${p.selectedCard ? 'placing' : ''} ${flip ? 'flipped' : ''}`}
        style={{ width: tile * COLS, height: tile * ROWS, '--tile': `${tile}px` } as React.CSSProperties}
        onMouseMove={(e) => { const l = locate(e); if (!l || !hover || l.c !== hover.c || l.r !== hover.r) setHover(l); const u = l ? unitAt(s, l.c, l.r) : null; p.onHoverUnit(u); }}
        onMouseLeave={() => { setHover(null); p.onHoverUnit(null); }}
        onClick={(e) => { const l = locate(e); if (l) p.onTile(l.c, l.r, 'left'); }}
        onContextMenu={(e) => { e.preventDefault(); const l = locate(e); if (l) p.onTile(l.c, l.r, 'right'); }}
        data-testid="board"
      >
        <div className="tiles">{tiles}</div>

        {/* legal move markers */}
        {moves.map((m) => (
          <div key={`${m.c}-${m.r}-${m.type}`} className={`move-mark ${m.type}`} style={{ left: m.c * tile, top: m.r * tile, width: tile, height: tile }} />
        ))}

        {/* deploy preview */}
        {preview && preview.cells.map(([c, r]) => (
          <div key={`pv${c}-${r}`} className={`preview ${preview!.ok ? 'ok' : 'bad'}`} style={{ left: c * tile, top: r * tile, width: tile, height: tile }} />
        ))}
        {preview && !preview.ok && hover && (
          <div className="preview-reason legal" style={{ left: Math.min(hover.c * tile, tile * COLS - 190), top: Math.max(0, hover.r * tile - 30) }}>{preview.reason}</div>
        )}

        {/* towers */}
        {(['red', 'blue'] as const).map((team) => {
          const t = s.towers[team];
          const pct = t.hp / t.maxHp;
          const emote = s.players[team].emote;
          const mine = team === me;
          const emoting = !!emote && s.time - emote.at < 2.6;
          return (
            <div key={team} className={`tower ${team} ${s.time - t.hitAt < 0.2 ? 'hit' : ''} ${t.hp <= 0 ? 'dead' : ''}`} style={{ left: t.col * tile, top: t.row * tile, width: tile * 2, height: tile * 2 }}>
              <TowerArt team={team} angle={t.angle + (flip ? 180 : 0)} hpPct={pct} firing={s.time - t.firedAt < 0.15}
                sunglasses={mine && p.cosmetics.sunglasses} hat={mine && p.cosmetics.hat}
                tie={mine && p.cosmetics.tie} lanyard={mine && p.cosmetics.lanyard} monocle={mine && p.cosmetics.monocle} emoting={emoting} />
              {s.mode === 'pvp' && <div className={`tower-name ${mine ? 'mine' : 'foe'}`}>{s.players[team].name}{mine ? ' (You)' : ''}</div>}
              <div className="tower-hp">
                <div className="lag" style={{ width: `${pct * 100}%` }} />
                <div className="fill" style={{ width: `${pct * 100}%` }} />
                <span className="num">{Math.ceil(t.hp)}</span>
              </div>
              {emoting && <div className={`emote-bubble ${mine ? 'mine' : 'foe'}`}>{emote!.text}</div>}
            </div>
          );
        })}

        {/* units */}
        {s.units.map((u) => <UnitView key={u.id} u={u} s={s} tile={tile} me={me} selected={u.id === p.selectedUnit} />)}

        {/* projectiles */}
        {s.projectiles.map((pr) => (
          <div key={pr.id} className={`proj ${pr.kind} ${pr.team}`} style={{ transform: `translate(${pr.x * tile}px, ${pr.y * tile}px) rotate(${Math.atan2(pr.vy, pr.vx)}rad)` }} />
        ))}

        {/* tetromino */}
        {landing.map(([c, r], i) => r >= 0 && <div key={'ld' + i} className="tetro-land" style={{ left: c * tile, top: r * tile, width: tile, height: tile, borderColor: s.tetro.color }} />)}
        {tetroGhost.map(([c, r], i) => r >= 0 && <div key={'tg' + i} className="tetro-cell" style={{ left: c * tile, top: r * tile, width: tile, height: tile, '--bc': s.tetro.color } as React.CSSProperties} />)}

        <FxLayer s={s} tile={tile} />
        {p.stockfish && <StockfishArrows s={s} tile={tile} team={me} />}

        {/* environmental overlays */}
        {s.weather === 'eclipse' && <div className="ov eclipse" />}
        {s.weather === 'acid' && <div className="ov acid" />}
        {s.weather === 'tide' && <div className="ov tide" />}
        {s.players[me].frog.crying && <div className="ov frog-dim"><span className="legal">Battlefield dimmed 35% pending Emotional Support Frog compliance.</span></div>}
        {s.freeze > 0 && <div className="ov freeze" />}
        {s.phase === 'countdown' && (
          <div className="ov countdown">
            <div className="cd-card">
              <div className="cd-h">{s.mode === 'pvp' ? (me === 'blue' ? 'PLAYER ONE' : 'PLAYER TWO') : 'PLAYER ONE'}</div>
              <div className="cd-ready">READY!</div>
              <div className="cd-n num">{Math.max(1, Math.ceil(s.countdown))}</div>
              <div className="legal cd-f">By participating you agree to the Terms of Synergy (400 pages).</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

const UnitView = memo(function UnitView({ u, s, tile, selected, me }: { u: Unit; s: MatchState; tile: number; selected: boolean; me: Team }) {
  const def = UNIT_DEFS[u.kind];
  const lunge = s.time - u.attackAt < 0.15 ? 0.16 : 0;
  const x = (u.col + u.dirC * u.progress + u.attackDx * lunge) * tile;
  const y = (u.row + u.dirR * u.progress + u.attackDy * lunge) * tile;
  const hit = s.time - u.hitAt < 0.22;
  const pct = u.hp / u.maxHp;
  const isChess = !!def.chess || u.promoted;
  const cdPct = isChess && u.team === me && u.moveCd > 0 ? u.moveCd / Math.max(0.1, u.moveCdMax || 2.5) : 0;
  let hand: 'l' | 'r' | null = null;
  if (u.kind === 'otter' && u.partnerId != null) {
    const partner = s.units.find((o) => o.id === u.partnerId);
    if (partner) hand = (partner.col > u.col) !== (me === 'red') ? 'r' : 'l';
  }
  const cls = ['unit', u.team, u.team === me ? 'ally' : 'foe', def.role, u.w > 1 ? 'big' : ''];
  if (isChess) cls.push('chess');
  if (selected) cls.push('selected');
  if (hit) cls.push('hit');
  if (u.status.jailed > 0) cls.push('jailed');
  if (u.status.drowning) cls.push('drowning');
  if (u.status.bereaved) cls.push('bereaved');
  if (u.leaving) cls.push('leaving');
  if (u.kind === 'irs') cls.push('irs');
  return (
    <div
      className={cls.join(' ')}
      style={{
        width: u.w * tile, height: u.h * tile,
        transform: `translate(${x}px, ${y}px)`,
        '--hx': u.hitDx.toFixed(2), '--hy': u.hitDy.toFixed(2), '--delay': `${(u.id % 7) * -0.23}s`,
      } as React.CSSProperties}
      data-kind={u.kind}
      data-team={u.team}
    >
      <div className="unit-inner">
      <div className="unit-art">
        <UnitArt kind={u.kind} team={u.team} promoted={u.promoted && !!def.chess && def.chess === 'P'} dmg={1 - pct} striking={u.status.strike > 0} bereaved={u.status.bereaved} hand={hand} />
      </div>
      {u.team !== me && !u.leaving && <div className="team-chip red" />}
      <div className={`hpbar ${u.team === me ? 'blue' : 'red'}`}>
        <div className="lag" style={{ width: `${pct * 100}%` }} />
        <div className="fill" style={{ width: `${pct * 100}%` }} />
      </div>
      {cdPct > 0 && <svg className="cd-ring" viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" pathLength="100" strokeDasharray={`${cdPct * 100} 100`} /></svg>}
      {u.status.jailed > 0 && <div className="jail-bars"><span className="num">{Math.ceil(u.status.jailed)}</span></div>}
      {u.status.drowning && <div className="bubbles"><i /><i /><i /></div>}
      {u.status.shield > 0 && <div className="shield-chip">⚖</div>}
      {isOtter(u.kind) && u.status.bereaved && <div className="bereave-tag">BEREAVED</div>}
      </div>
    </div>
  );
});
