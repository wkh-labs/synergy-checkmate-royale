import { useState } from 'react';
import { Modal } from './Modal';
import { Btn } from '../common';
import { useGame } from '../context';
import { BRANCHES, TECH, prereqOf, type TechNode } from '../../content/tech';
import { unlockTech } from '../../meta/economy';
import { RpIcon } from '../../art/Misc';
import { audio } from '../../audio/audio';

const COL_W = 210, ROW_H = 92, NODE_W = 178, NODE_H = 70, PAD_X = 16, PAD_Y = 30;

export function TechTreeModal({ onClose }: { onClose: () => void }) {
  const { profile, ui } = useGame();
  const [sel, setSel] = useState<TechNode>(TECH[0]);
  const pos = (n: TechNode) => ({ x: PAD_X + BRANCHES.findIndex((b) => b.id === n.branch) * COL_W, y: PAD_Y + n.tier * ROW_H });
  const state = (n: TechNode) => {
    if (profile.tech.includes(n.id)) return 'unlocked';
    const pre = prereqOf(n);
    if (pre && !profile.tech.includes(pre.id)) return 'locked';
    return profile.rp >= n.cost ? 'available' : 'unaffordable';
  };
  const W = PAD_X * 2 + COL_W * 4 - (COL_W - NODE_W), H = PAD_Y + ROW_H * 5;
  const doUnlock = (n: TechNode) => {
    const r = unlockTech(n.id);
    if (r.ok) { audio.play('promote'); ui.toast(r.msg + ' Simulation parameters updated live.', 'good'); } else { audio.play('deny'); ui.toast(r.reason, 'warn'); }
  };
  const ss = state(sel);
  return (
    <Modal title="Research & Development: Tech Tree" pill="(20 Nodes · BETA)" onClose={onClose} testid="tech-modal" width={1180}
      footer={<span className="rp-wallet"><RpIcon /> <b className="num">{profile.rp.toLocaleString()}</b> Research Points · <span className="num">{profile.tech.length}</span>/20 unlocked</span>}>
      <div className="tech">
        <div className="tech-tree" style={{ width: W, height: H }}>
          <svg className="tech-lines" width={W} height={H}>
            {TECH.map((n) => {
              const pre = prereqOf(n);
              if (!pre) return null;
              const a = pos(pre), b = pos(n);
              const on = profile.tech.includes(n.id);
              const ready = profile.tech.includes(pre.id);
              return <path key={n.id} d={`M${a.x + NODE_W / 2} ${a.y + NODE_H} C ${a.x + NODE_W / 2} ${a.y + NODE_H + 14}, ${b.x + NODE_W / 2} ${b.y - 14}, ${b.x + NODE_W / 2} ${b.y}`}
                className={`tl ${on ? 'on' : ready ? 'ready' : ''}`} />;
            })}
          </svg>
          {BRANCHES.map((b, i) => (
            <div key={b.id} className="tech-branch-h" style={{ left: PAD_X + i * COL_W, width: NODE_W, borderColor: b.color }}>
              {b.name}<span className="pill grey">{b.badge}</span>
            </div>
          ))}
          {TECH.map((n) => {
            const p = pos(n);
            const st = state(n);
            const color = BRANCHES.find((b) => b.id === n.branch)!.color;
            return (
              <button key={n.id} type="button" className={`tnode ${st} ${sel.id === n.id ? 'sel' : ''}`} style={{ left: p.x, top: p.y, width: NODE_W, height: NODE_H, '--bc': color } as React.CSSProperties}
                onClick={() => { audio.play('click'); setSel(n); }} onDoubleClick={() => st === 'available' && doUnlock(n)} data-testid={`tech-${n.id}`}>
                <span className="tn-tier num">T{n.tier + 1}</span>
                <span className="tn-name">{n.name}</span>
                <span className="tn-cost">{st === 'unlocked' ? '✔ DEPLOYED' : <><RpIcon size={12} /> <b className="num">{n.cost}</b></>}</span>
              </button>
            );
          })}
        </div>
        <div className="tech-detail">
          <div className="td-h">{sel.name}</div>
          <div className="td-branch">{BRANCHES.find((b) => b.id === sel.branch)!.name} · Tier <span className="num">{sel.tier + 1}</span></div>
          <div className="td-effect"><b>SIMULATION EFFECT</b><div>{sel.effect}</div></div>
          <div className="td-lore legal">"{sel.lore}"</div>
          {prereqOf(sel) && <div className="td-pre">Prerequisite: <b>{prereqOf(sel)!.name}</b></div>}
          <Btn className={`teal lg ${ss === 'unaffordable' ? 'unaffordable' : ''}`} disabled={ss !== 'available'} onClick={() => doUnlock(sel)} testid="tech-unlock">
            {ss === 'unlocked' ? 'UNLOCKED' : ss === 'locked' ? 'LOCKED (prerequisite)' : <>UNLOCK · <span className="num">{sel.cost}</span> RP</>}
          </Btn>
          <div className="legal td-fine">Research Points accrue from the Per-Second Reward, kills, defusals and victories. Unlocks apply instantly to the running match.</div>
        </div>
      </div>
    </Modal>
  );
}
