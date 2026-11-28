import { useState } from 'react';
import { Modal } from './Modal';
import { Btn } from '../common';
import { useGame } from '../context';
import { BATTLE_PASS, BP_XP_PER_LEVEL, STORE_ITEMS, type StoreItem } from '../../content/monetization';
import { bpLevel, claimBP, purchase } from '../../meta/economy';
import { GemIcon, ShardIcon, RpIcon } from '../../art/Misc';
import { audio } from '../../audio/audio';

function Receipt({ item, onClose }: { item: StoreItem; onClose: () => void }) {
  const [txn] = useState(() => 'SYN-' + Math.random().toString(36).slice(2, 10).toUpperCase());
  return (
    <div className="receipt-ov" data-testid="receipt">
      <div className="receipt">
        <div className="rc-h">SYNERGY PAYMENTS (NOT REAL)</div>
        <div className="rc-stamp">CARD APPROVED</div>
        <table><tbody>
          <tr><td>Item</td><td>{item.name}</td></tr>
          <tr><td>Price</td><td className="num">{item.price}</td></tr>
          <tr><td>Charged</td><td className="num">$0.00</td></tr>
          <tr><td>Txn</td><td className="num">{txn}</td></tr>
          {item.gems > 0 && <tr><td>Credited</td><td className="num">{item.gems.toLocaleString()} Gems</td></tr>}
        </tbody></table>
        <div className="legal rc-fine">No money was charged. No money exists. Value is a social construct. {item.fine}</div>
        <Btn className="close-x" onClick={onClose} testid="receipt-close">Close [X]</Btn>
      </div>
    </div>
  );
}

export function StoreModal({ onClose }: { onClose: () => void }) {
  const { profile, ui } = useGame();
  const [receipt, setReceipt] = useState<StoreItem | null>(null);
  const buy = (it: StoreItem) => {
    if (it.id === 'fakeAd') { ui.openFakeAd('elixir'); return; }
    const r = purchase(it.id);
    if (!r.ok) { audio.play('deny'); ui.toast(r.reason, 'warn'); return; }
    audio.play('cash');
    setReceipt(it);
    if (it.id === 'removeAds') ui.toast('Ads removed! As a thank-you, ad frequency has been increased by 300%.', 'legal');
  };
  return (
    <Modal title="💳 SYNERGY STORE (800% VALUE!!)" pill="(LIMITED!!)" onClose={onClose} testid="store-modal" width={980}
      footer={<span className="wallet-inline"><GemIcon /> <b className="num">{profile.gems.toLocaleString()}</b></span>}>
      <div className="store">
        <div className="store-banner"><span className="blink-dot" />FLASH SALE ENDS IN <b className="num">00:00:0{(Date.now() / 1000 | 0) % 10}</b> (and then restarts)</div>
        <div className="store-grid">
          {STORE_ITEMS.map((it) => {
            const owned = it.id === 'execPass' && profile.bp.exec;
            return (
              <div key={it.id} className={`sku sku-${it.id}`} data-testid={`sku-${it.id}`}>
                {it.ribbon && <div className="ribbon">{it.ribbon}</div>}
                <div className="sku-value">{it.value}</div>
                <div className="sku-name">{it.name}</div>
                <div className="sku-art"><SkuArt id={it.id} /></div>
                <div className="sku-desc">{it.desc}</div>
                <div className="legal sku-fine">{it.fine}</div>
                <div className="sku-buy">
                  {it.price !== 'FREE' && <s className="num">${(parseFloat(it.price.replace(/[$,]/g, '')) * 8).toFixed(2)}</s>}
                  <Btn className={it.id === 'fakeAd' ? 'teal' : 'green'} disabled={owned} onClick={() => buy(it)} testid={`buy-${it.id}`}>
                    {owned ? 'OWNED' : <><span className="num">{it.price}</span> {it.id === 'fakeAd' ? 'WATCH' : 'BUY NOW'}</>}
                  </Btn>
                </div>
                {(profile.purchases[it.id] ?? 0) > 0 && <div className="sku-count num">Purchased ×{profile.purchases[it.id]}</div>}
              </div>
            );
          })}
        </div>
        <div className="legal store-fine">SynergyCheckers Corp. does not process payments, store payment details, or connect to any billing provider. Every "purchase" is a fictional local transaction. Please touch grass responsibly.</div>
      </div>
      {receipt && <Receipt item={receipt} onClose={() => setReceipt(null)} />}
    </Modal>
  );
}

function SkuArt({ id }: { id: StoreItem['id'] }) {
  const gemStack = (n: number) => Array.from({ length: n }, (_, i) => <g key={i} transform={`translate(${20 + (i % 4) * 22} ${46 - Math.floor(i / 4) * 14})`}><path d="M6 3 H18 L22 9 L12 22 L2 9 Z" fill="#B8296B" stroke="#14284B" strokeWidth="1.6" /></g>);
  return (
    <svg viewBox="0 0 120 80" width="100%" height="100%" aria-hidden>
      <rect width="120" height="80" fill={id === 'company' ? '#FFF3C4' : id === 'removeAds' ? '#F3C6DA' : '#E3F2F4'} />
      {id === 'starter' && gemStack(3)}
      {id === 'whalePack' && <g><path d="M14 44 Q24 18 62 18 Q92 18 100 34 L114 22 Q118 30 112 42 Q118 54 114 60 L100 48 Q92 68 60 68 Q24 68 14 44 Z" fill="#2A5DA8" stroke="#14284B" strokeWidth="2.5" /><circle cx="32" cy="38" r="3" fill="#fff" /><text x="60" y="50" textAnchor="middle" fontWeight="900" fontFamily="Arial" fontSize="14" fill="#fff">$$$</text></g>}
      {id === 'company' && <g><rect x="38" y="14" width="44" height="40" fill="#F2C230" stroke="#14284B" strokeWidth="2.5" /><rect x="26" y="50" width="68" height="10" rx="4" fill="#F2C230" stroke="#14284B" strokeWidth="2.5" /><rect x="38" y="42" width="44" height="7" fill="#14284B" /><text x="60" y="35" textAnchor="middle" fontWeight="900" fontFamily="Arial" fontSize="12" fill="#14284B">CEO</text></g>}
      {id === 'execPass' && <g><rect x="30" y="12" width="60" height="56" rx="6" fill="#14284B" stroke="#E0A800" strokeWidth="3" /><text x="60" y="38" textAnchor="middle" fontWeight="900" fontFamily="Arial" fontSize="11" fill="#E0A800">EXECUTIVE</text><text x="60" y="54" textAnchor="middle" fontWeight="900" fontFamily="Arial" fontSize="11" fill="#fff">PASS</text></g>}
      {id === 'removeAds' && <g><rect x="22" y="14" width="76" height="50" fill="#fff" stroke="#14284B" strokeWidth="2.5" /><text x="60" y="44" textAnchor="middle" fontWeight="900" fontFamily="Arial" fontSize="16" fill="#B8296B">AD</text><path d="M18 70 L102 10" stroke="#C0141E" strokeWidth="6" /><text x="96" y="76" fontWeight="900" fontFamily="Arial" fontSize="10" fill="#14284B">×3</text></g>}
      {id === 'fakeAd' && <g><rect x="22" y="12" width="76" height="50" rx="4" fill="#14284B" /><path d="M52 26 L74 37 L52 48 Z" fill="#E0A800" /><text x="60" y="74" textAnchor="middle" fontWeight="900" fontFamily="Arial" fontSize="10" fill="#14284B">3s → +3⚗</text></g>}
    </svg>
  );
}

export function BattlePassModal({ onClose }: { onClose: () => void }) {
  const { profile, ui } = useGame();
  const lvl = bpLevel(profile.bp.xp);
  const into = profile.bp.xp - lvl * BP_XP_PER_LEVEL;
  const claim = (l: number, t: 'free' | 'exec') => {
    const r = claimBP(l, t);
    if (r.ok) { audio.play('cash'); ui.toast(r.msg, 'good'); } else { audio.play('deny'); ui.toast(r.reason, 'warn'); }
  };
  const icon = (k: string) => k === 'gems' ? <GemIcon size={16} /> : k === 'rp' ? <RpIcon size={16} /> : k === 'shards' ? <ShardIcon size={16} /> : <span className="bp-ic">★</span>;
  return (
    <Modal title="Executive Battle Pass — Season 9.4" pill="(SEASON NEVER ENDS)" onClose={onClose} testid="bp-modal" width={1100}
      footer={!profile.bp.exec ? <Btn className="mustard" onClick={() => { const r = purchase('execPass'); if (r.ok) { audio.play('cash'); ui.toast('CARD APPROVED — Executive track unlocked. $0.00 charged.', 'good'); } }} testid="bp-upgrade">Upgrade to Executive ($14.99, fictional)</Btn> : <span className="pill">EXECUTIVE ACTIVE</span>}>
      <div className="bp">
        <div className="bp-top">
          <div>Level <b className="num">{lvl}</b>/10 · XP <b className="num">{profile.bp.xp.toLocaleString()}</b></div>
          <div className="bp-bar"><div style={{ width: `${lvl >= 10 ? 100 : (into / BP_XP_PER_LEVEL) * 100}%` }} /></div>
          <div className="legal">XP sources: kills, captures, scored hands, per-minute claims, match completion. Titles: {profile.titles.join(', ')}</div>
        </div>
        <div className="bp-track">
          <div className="bp-labels"><span>FREE</span><span className="exec">EXECUTIVE</span></div>
          {BATTLE_PASS.map((L) => {
            const reached = lvl >= L.level;
            const fc = profile.bp.claimedFree.includes(L.level), ec = profile.bp.claimedExec.includes(L.level);
            return (
              <div key={L.level} className={`bp-col ${reached ? 'reached' : ''}`} data-testid={`bp-${L.level}`}>
                <div className="bp-lv num">{L.level}</div>
                <div className={`bp-cell ${fc ? 'claimed' : ''}`}>
                  {icon(L.free.kind)}<span>{L.free.label}</span>
                  <Btn className="xs teal" disabled={!reached || fc} onClick={() => claim(L.level, 'free')} testid={`bp-claim-free-${L.level}`} sound={null}>{fc ? '✔' : 'CLAIM'}</Btn>
                </div>
                <div className={`bp-cell exec ${ec ? 'claimed' : ''} ${profile.bp.exec ? '' : 'locked'}`}>
                  {icon(L.exec.kind)}<span>{L.exec.label}</span>
                  <Btn className="xs mustard" disabled={!reached || ec || !profile.bp.exec} onClick={() => claim(L.level, 'exec')} testid={`bp-claim-exec-${L.level}`} sound={null}>{ec ? '✔' : profile.bp.exec ? 'CLAIM' : '🔒'}</Btn>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
