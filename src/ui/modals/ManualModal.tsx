import { useMemo, useState, type ReactNode } from 'react';
import { Modal } from './Modal';
import { Btn } from '../common';
import { MANUAL, TLDR, type ManualSection } from '../../content/manual';
import { UnitArt } from '../../art/UnitArt';
import { FlagIcon, MineIcon } from '../../art/Misc';

function hl(text: string, q: string): ReactNode {
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return <>{text.slice(0, i)}<mark>{text.slice(i, i + q.length)}</mark>{hl(text.slice(i + q.length), q)}</>;
}

function Diagram({ kind }: { kind: NonNullable<ManualSection['diagram']> }) {
  if (kind === 'board') {
    return (
      <svg viewBox="0 0 240 300" className="man-svg" aria-label="board diagram">
        {Array.from({ length: 80 }, (_, i) => {
          const c = i % 8, r = Math.floor(i / 8);
          const fog = r >= 2 && r <= 7;
          return <rect key={i} x={c * 30} y={r * 30} width="30" height="30" fill={fog ? '#00000A' : (c + r) % 2 ? '#06061F' : '#000'} stroke={fog ? '#2121DE' : 'none'} strokeWidth={fog ? 2 : 0} />;
        })}
        <rect x="90" y="0" width="60" height="60" fill="#3A0A1E" stroke="#FF2E4D" strokeWidth="3" /><text x="120" y="35" textAnchor="middle" fontWeight="900" fontSize="12" fill="#fff">RED KING</text>
        <rect x="90" y="240" width="60" height="60" fill="#002A3A" stroke="#00F0FF" strokeWidth="3" /><text x="120" y="275" textAnchor="middle" fontWeight="900" fontSize="12" fill="#fff">BLUE KING</text>
        <text x="120" y="150" textAnchor="middle" fontWeight="900" fontSize="13" fill="#FFE600">MINESWEEPER FOG</text>
        <text x="120" y="166" textAnchor="middle" fontSize="10" fill="#FFB8AE">(ranks 3–8, ~14 mines)</text>
        <rect x="0" y="150" width="240" height="150" fill="none" stroke="#E0A800" strokeWidth="3" strokeDasharray="6 4" />
        <text x="6" y="296" fontSize="9" fontWeight="700" fill="#00F0FF">your deploy zone: ranks 1–5</text>
      </svg>
    );
  }
  if (kind === 'chess') {
    return (
      <div className="man-row">
        {(['pawn', 'knight', 'bishop', 'rook'] as const).map((k) => (
          <div key={k} className="man-piece"><div style={{ width: 54, height: 54 }}><UnitArt kind={k} team="blue" /></div><span>{k.toUpperCase()}</span></div>
        ))}
        <pre className="ascii">{'  . x .     N: ┌┐ L-shape\n  . P .     B: ╲ ╱ diagonal\n  . . .     R: ─ │ orthogonal'}</pre>
      </div>
    );
  }
  if (kind === 'poker') {
    return <pre className="ascii">{'HAND               CHIPS  MULT\nRoyal/Str. Flush     100 ×  8\nFour of a Kind        60 ×  7\nFull House            40 ×  4\nFlush                 35 ×  4\nStraight              30 ×  4\nThree of a Kind       30 ×  3\nTwo Pair              20 ×  2\nPair                  10 ×  2\nHigh Card              5 ×  1\n+ card chips (2–10 face, JQK 10, A 11)'}</pre>;
  }
  if (kind === 'whale') {
    return <pre className="ascii">{'~ ~ ~ ~ ~ ~\n~ ┌───────┐ ~     ~ = Flooded Ocean (drowning DoT)\n~ │ WHALE │ ~     ┌┐ = 4×2 footprint (crush zone)\n~ └───────┘ ~\n~ ~ ~ ~ ~ ~'}</pre>;
  }
  if (kind === 'tetris') {
    return <pre className="ascii">{'rank 1: [■][■][■][K][K][■][W][■]  ← FULL → TETRIS!\n        ■ = Tetris block  W = Wall-nut  K = King tile'}</pre>;
  }
  return (
    <div className="man-row">
      <div className="man-piece"><div style={{ width: 40, height: 40 }}><MineIcon size={40} /></div><span>MINE</span></div>
      <div className="man-piece"><div style={{ width: 40, height: 40 }}><FlagIcon size={40} /></div><span>RED FLAG</span></div>
      <pre className="ascii">{'5★  ███ 3%\n4★  ██████████████████ 18%\n3★  ███████████████████████████████████… 79%'}</pre>
    </div>
  );
}

export function ManualModal({ onClose }: { onClose: () => void }) {
  const [ch, setCh] = useState(0);
  const [q, setQ] = useState('');
  const [tldr, setTldr] = useState(false);
  const hits = useMemo(() => {
    if (q.trim().length < 2) return null;
    const out: { ci: number; si: number }[] = [];
    MANUAL.forEach((c, ci) => c.sections.forEach((s, si) => {
      const blob = (s.h + ' ' + s.p.join(' ') + ' ' + (s.ascii ?? '')).toLowerCase();
      if (blob.includes(q.toLowerCase())) out.push({ ci, si });
    }));
    return out;
  }, [q]);
  const chapter = MANUAL[ch];
  return (
    <Modal title="📖 THE 400-PAGE OFFICIAL SURVIVAL & COMPLIANCE MANUAL" pill="(Rev. 9.4 · Simulation Paused)" onClose={onClose} testid="manual-modal" width={1100}
      footer={<Btn className="mustard" onClick={() => setTldr(!tldr)} testid="tldr-btn">TL;DR: Just Click Stuff &amp; Pray</Btn>}>
      <div className="manual">
        <nav className="man-toc">
          <input className="input" placeholder="Search 400 pages…" value={q} onChange={(e) => setQ(e.target.value)} data-testid="manual-search" />
          {MANUAL.map((c, i) => (
            <button key={c.id} type="button" className={`man-tab ${i === ch && !hits ? 'on' : ''}`} onClick={() => { setCh(i); setQ(''); }} data-testid={`man-ch-${i}`}>
              <span>{c.title}</span><small className="num">{c.pages}</small>
            </button>
          ))}
        </nav>
        <article className="man-body">
          {tldr && <div className="tldr legal" data-testid="tldr">{TLDR}</div>}
          {hits ? (
            <>
              <div className="man-h">Search results for “{q}” — <span className="num">{hits.length}</span> section(s)</div>
              {hits.length === 0 && <p className="legal">No results. Have you tried reading all 400 pages?</p>}
              {hits.map(({ ci, si }) => {
                const s = MANUAL[ci].sections[si];
                return (
                  <section key={ci + '-' + si} className="man-sec">
                    <h4>{hl(s.h, q)} <small>— {MANUAL[ci].title}</small></h4>
                    {s.p.map((t, i) => <p key={i}>{hl(t, q)}</p>)}
                    {s.ascii && <pre className="ascii">{s.ascii}</pre>}
                  </section>
                );
              })}
            </>
          ) : (
            <>
              <div className="man-h">{chapter.title} <span className="pill grey">{chapter.pages}</span></div>
              {chapter.sections.map((s) => (
                <section key={s.h} className="man-sec">
                  <h4>{s.h}</h4>
                  {s.p.map((t, i) => <p key={i} className={chapter.id === 'ethics' && s.h.startsWith('Appendix') ? 'legal' : ''}>{t}</p>)}
                  {s.ascii && <pre className="ascii">{s.ascii}</pre>}
                  {s.diagram && <Diagram kind={s.diagram} />}
                </section>
              ))}
              <div className="man-pager">
                <Btn className="sm" disabled={ch === 0} onClick={() => setCh(ch - 1)}>◄ Previous Chapter</Btn>
                <span className="num">Chapter {ch + 1} / {MANUAL.length}</span>
                <Btn className="sm" disabled={ch === MANUAL.length - 1} onClick={() => setCh(ch + 1)}>Next Chapter ►</Btn>
              </div>
            </>
          )}
        </article>
      </div>
    </Modal>
  );
}
