import { useEffect } from 'react';
import { Btn } from './common';
import { UnitArt } from '../art/UnitArt';
import { LogoMark } from '../art/Misc';

/** Arcade attract screen: shown on boot. Also unlocks audio via the first click. */
export function TitleScreen({ onSolo, onOnline, onManual, hiScore }: { onSolo: () => void; onOnline: () => void; onManual: () => void; hiScore: number }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSolo(); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onSolo]);
  const word = 'CHECKMATE ROYALE';
  return (
    <div className="title-screen" data-testid="title-screen">
      <div className="title-maze" />
      <div className="title-foot"><span>1UP <b className="num">00</b></span><span>HI-SCORE <b className="num">{hiScore.toLocaleString()}</b></span><span>2UP <b className="num">00</b></span></div>
      <div className="title-logo">
        <div className="l1"><LogoMark size={34} /> SYNERGY</div>
        <div className="l2">{word.split('').map((ch, i) => <span key={i}>{ch === ' ' ? ' ' : ch}</span>)}</div>
        <div className="l3">MINES · WHALES · GACHA · TAXES</div>
      </div>
      <div className="title-chase" aria-hidden>
        <div className="dots" />
        <div className="runner">
          <div><UnitArt kind="zombie" team="red" /></div>
          <div><UnitArt kind="conehead" team="red" /></div>
          <div><UnitArt kind="irs" team="red" /></div>
          <div><UnitArt kind="buckethead" team="red" /></div>
          <div style={{ width: 70 }} />
          <div><UnitArt kind="knight" team="blue" /></div>
          <div style={{ width: 88, height: 44 }}><UnitArt kind="whale" team="blue" /></div>
          <div><UnitArt kind="otter" team="blue" hand="r" /></div>
          <div><UnitArt kind="otter" team="blue" hand="l" /></div>
        </div>
      </div>
      <div className="title-press">PRESS START</div>
      <div className="title-buttons">
        <Btn className="mustard lg" onClick={onSolo} testid="title-1p"><span className="ico">▶</span>1 PLAYER</Btn>
        <Btn className="teal lg" onClick={onOnline} testid="title-2p"><span className="ico">⇄</span>2 PLAYERS ONLINE</Btn>
        <Btn className="lg" onClick={onManual}><span className="ico">?</span>HOW TO PLAY</Btn>
      </div>
      <div className="legal title-legal">© 2026 SynergyCheckers Corp. Insert coin to continue (coins are fictional; so is the value of your time). Enterprise Edition v9.4-rc2.</div>
    </div>
  );
}
