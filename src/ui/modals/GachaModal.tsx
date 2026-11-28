import { useEffect, useState } from 'react';
import { Modal } from './Modal';
import { Btn } from '../common';
import { useGame } from '../context';
import { ASCEND_COST, CARD_DEFS, GACHA_POOL, MAX_EQUIPPED, PITY_LIMIT, PULL_COST, RATES, type Rarity } from '../../content/cards';
import { UNIT_DEFS } from '../../content/units';
import { ascend, pull, toggleEquip, type PullResult } from '../../meta/economy';
import { UnitArt } from '../../art/UnitArt';
import { GemIcon, ShardIcon, StarIcon } from '../../art/Misc';
import { audio } from '../../audio/audio';
import type { GachaId } from '../../sim/types';

function Stars({ n }: { n: number }) {
  return <span className="stars">{Array.from({ length: n }, (_, i) => <StarIcon key={i} size={12} color={n === 5 ? '#E0A800' : n === 4 ? '#9B4DCA' : '#1C5FD4'} />)}</span>;
}

function Reveal({ results, onDone }: { results: PullResult[]; onDone: () => void }) {
  const [shown, setShown] = useState(0);
  const [phase, setPhase] = useState<'orb' | 'cards'>('orb');
  const best = Math.max(...results.map((r) => r.rarity)) as Rarity;
  useEffect(() => {
    const timers: number[] = [];
    timers.push(window.setTimeout(() => { setPhase('cards'); audio.play(`gacha${best}`); }, best === 5 ? 1500 : 900));
    results.forEach((r, i) => timers.push(window.setTimeout(() => { setShown(i + 1); audio.play(`gacha${r.rarity}`, 0.5); }, (best === 5 ? 1600 : 1000) + i * 180)));
    return () => timers.forEach(clearTimeout);
  }, [results]); // eslint-disable-line
  return (
    <div className={`g-reveal r${best}`} data-testid="gacha-reveal">
      {phase === 'orb' ? (
        <div className={`g-orb r${best}`}><div className="g-orb-core" /><div className="g-orb-ring" /><span>{best === 5 ? 'SSR SIGNAL DETECTED' : 'PROCESSING PULL…'}</span></div>
      ) : (
        <div className={`g-cards n${results.length}`}>
          {results.map((r, i) => (
            <div key={i} className={`g-card r${r.rarity} ${i < shown ? 'in' : ''}`} data-rarity={r.rarity}>
              {r.rarity === 5 && <div className="rainbow" />}
              <div className="g-art"><UnitArt kind={UNIT_DEFS[r.id].kind} team="blue" /></div>
              <Stars n={r.rarity} />
              <div className="g-name">{UNIT_DEFS[r.id].name}</div>
              {r.dup ? <div className="g-dup">DUPLICATE → <ShardIcon size={11} /> +{r.shards}</div> : <div className="g-new">NEW!</div>}
              {r.pityHit && <div className="g-pity">PITY</div>}
            </div>
          ))}
        </div>
      )}
      {phase === 'cards' && shown >= results.length && <Btn className="teal lg g-done" onClick={onDone} testid="gacha-done">ACCEPT TERMS & CONTINUE</Btn>}
    </div>
  );
}

export function GachaModal({ onClose }: { onClose: () => void }) {
  const { profile, ui } = useGame();
  const [results, setResults] = useState<PullResult[] | null>(null);
  const [tab, setTab] = useState<'banner' | 'collection' | 'rates'>('banner');
  const doPull = (n: 1 | 10) => {
    const { res, results: rs } = pull(n);
    if (!res.ok) { audio.play('deny'); ui.toast(res.reason, 'warn'); return; }
    setResults(rs);
  };
  const owned = (id: GachaId) => profile.collection[id];
  return (
    <Modal title="Synergy Gacha: Limited-Forever Banner" pill="(99+ NEW)" onClose={onClose} testid="gacha-modal" width={1040}
      footer={<span className="wallet-inline"><GemIcon /> <b className="num">{profile.gems.toLocaleString()}</b> · <ShardIcon /> <b className="num">{profile.shards}</b> · Pity <b className="num">{profile.pity}/{PITY_LIMIT}</b></span>}>
      <div className="tabs modal-tabs">
        {(['banner', 'collection', 'rates'] as const).map((t) => <button key={t} type="button" className={`tab ${tab === t ? 'on' : ''}`} onClick={() => setTab(t)} data-testid={`gtab-${t}`}>{{ banner: 'BANNER', collection: `COLLECTION (${Object.keys(profile.collection).length}/12)`, rates: 'DROP RATES' }[t]}</button>)}
      </div>
      {tab === 'banner' && (
        <div className="g-banner">
          <div className="gb-hero">
            <div className="gb-title">✦ EXECUTIVE SYNERGY FESTIVAL ✦</div>
            <div className="gb-sub">Featuring all 12 units, at all times, forever. Limited time only.</div>
            <div className="gb-ssr">
              {GACHA_POOL.filter((g) => g.rarity === 5).map((g) => (
                <div key={g.id} className="gb-unit"><div className="gb-art"><UnitArt kind={UNIT_DEFS[g.id].kind} team="blue" /></div><Stars n={5} /><span>{UNIT_DEFS[g.id].name}</span></div>
              ))}
            </div>
            <div className="pity-meter">
              <span className="lbl">PITY COUNTER</span>
              <div className="pm-bar">{Array.from({ length: PITY_LIMIT }, (_, i) => <i key={i} className={i < profile.pity ? 'on' : ''} />)}</div>
              <span className="num">{profile.pity}/{PITY_LIMIT}</span>
              <span className="legal">5★ SSR guaranteed on pull #{PITY_LIMIT}</span>
            </div>
          </div>
          <div className="gb-actions">
            <Btn className={`teal lg ${profile.gems < PULL_COST ? 'unaffordable' : ''}`} onClick={() => doPull(1)} testid="pull-1">[PULL 1x (<span className="num">160</span>)]</Btn>
            <Btn className={`magenta lg best ${profile.gems < PULL_COST * 10 ? 'unaffordable' : ''}`} onClick={() => doPull(10)} testid="pull-10">[PULL 10x (<span className="num">1600</span>) - BEST VALUE!!]</Btn>
          </div>
          <div className="legal g-fine">Pulls consume Synergy Gems, which have no monetary value and cannot be purchased with real money (you can only pretend). Duplicate units convert to Shards. Ascension costs {ASCEND_COST} Shards (+15% HP/DMG per level, max A5).</div>
        </div>
      )}
      {tab === 'collection' && (
        <div className="g-coll">
          <div className="g-coll-h">Equipped: <b className="num">{profile.equipped.length}/{MAX_EQUIPPED}</b> — equipped units join your deck rotation immediately.</div>
          <div className="g-grid">
            {GACHA_POOL.map((g) => {
              const o = owned(g.id);
              const eq = profile.equipped.includes(g.id);
              return (
                <div key={g.id} className={`g-slot r${g.rarity} ${o ? 'own' : 'locked'} ${eq ? 'eq' : ''}`} data-testid={`coll-${g.id}`}>
                  <div className="gs-art">{o ? <UnitArt kind={UNIT_DEFS[g.id].kind} team="blue" /> : <span className="gs-q">?</span>}</div>
                  <Stars n={g.rarity} />
                  <div className="gs-name">{o ? UNIT_DEFS[g.id].name : 'Unrecruited'}</div>
                  <div className="gs-desc legal">{o ? CARD_DEFS[g.id].desc : g.blurb}</div>
                  {o && <div className="gs-meta num">x{o.count} · A{o.ascension} · {CARD_DEFS[g.id].cost}⚗</div>}
                  {o && (
                    <div className="gs-btns">
                      <Btn className={`xs ${eq ? 'magenta' : 'teal'}`} onClick={() => { const r = toggleEquip(g.id); ui.toast(r.ok ? r.msg : r.reason, r.ok ? 'good' : 'warn'); }} testid={`equip-${g.id}`}>{eq ? 'UNEQUIP' : 'EQUIP'}</Btn>
                      <Btn className="xs mustard" disabled={o.ascension >= 5 || profile.shards < ASCEND_COST} onClick={() => { const r = ascend(g.id); ui.toast(r.ok ? r.msg : r.reason, r.ok ? 'good' : 'warn'); }}>ASCEND ({ASCEND_COST})</Btn>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      {tab === 'rates' && (
        <div className="g-rates">
          <table className="kv rates"><thead><tr><th>Rarity</th><th>Base Rate</th><th>Units</th><th>Per-unit</th><th>Duplicate</th></tr></thead><tbody>
            {([5, 4, 3] as Rarity[]).map((r) => (
              <tr key={r}><td><Stars n={r} /></td><td className="num">{(RATES[r] * 100).toFixed(1)}%</td><td>{GACHA_POOL.filter((g) => g.rarity === r).map((g) => UNIT_DEFS[g.id].name).join(', ')}</td><td className="num">{((RATES[r] / 4) * 100).toFixed(2)}%</td><td className="num">+{r === 5 ? 100 : r === 4 ? 20 : 5} Shards</td></tr>
            ))}
          </tbody></table>
          <p className="legal">Pity: every {PITY_LIMIT}th consecutive pull without a 5★ is guaranteed 5★ SSR. Counter resets on any 5★. Rates are disclosed in accordance with regulations we are aware of. Total pulls lifetime: <span className="num">{profile.totalPulls}</span>.</p>
        </div>
      )}
      {results && <Reveal results={results} onDone={() => setResults(null)} />}
    </Modal>
  );
}
