import { useState } from 'react';
import { Modal } from './Modal';
import { Btn } from '../common';
import { useGame } from '../context';
import { BATTLE_PASS, BP_XP_PER_LEVEL, STORE_ITEMS, type StoreItem } from '../../content/monetization';
import { bpLevel, claimBP, purchase } from '../../meta/economy';
import { GemIcon, ShardIcon, RpIcon } from '../../art/Misc';
import { PixelSprite, WhaleArt } from '../../art/UnitArt';
import { iconSprite, towerSprite } from '../../art/sprites';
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
  if (id === 'whalePack') return <div style={{ width: 128, height: 64 }}><WhaleArt team="blue" /></div>;
  if (id === 'company') return <div style={{ width: 72, height: 72 }}><PixelSprite sprite={towerSprite('blue', { hat: true, sunglasses: true, tie: true })} /></div>;
  const icon = { starter: 'gem', execPass: 'star', removeAds: 'mine', fakeAd: 'coin' }[id as 'starter'] ?? 'gem';
  return <span className="px-icon" style={{ width: 64, height: 64 }}><PixelSprite sprite={iconSprite(icon)} /></span>;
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
