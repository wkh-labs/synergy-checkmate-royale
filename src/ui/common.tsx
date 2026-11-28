import { useEffect, useRef, useState, type ReactNode } from 'react';
import { audio } from '../audio/audio';

/** Counter that tweens toward its target (fixed width via tabular-nums). */
export function AnimatedNumber({ value, decimals = 0, className = '', prefix = '', suffix = '', duration = 380 }: { value: number; decimals?: number; className?: string; prefix?: string; suffix?: string; duration?: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  const target = useRef(value);
  const raf = useRef<number | null>(null);
  const [flash, setFlash] = useState<'' | 'up' | 'down'>('');
  useEffect(() => {
    if (!Number.isFinite(value)) return;
    if (value === target.current) return;
    setFlash(value > target.current ? 'up' : 'down');
    from.current = shown;
    target.current = value;
    const t0 = performance.now();
    if (raf.current) cancelAnimationFrame(raf.current);
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(from.current + (target.current - from.current) * e);
      if (k < 1) raf.current = requestAnimationFrame(tick);
      else { raf.current = null; setFlash(''); }
    };
    raf.current = requestAnimationFrame(tick);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [value]); // eslint-disable-line
  const txt = decimals > 0 ? shown.toFixed(decimals) : Math.round(shown).toLocaleString('en-US');
  return <span className={`num anum ${flash} ${className}`}>{prefix}{txt}{suffix}</span>;
}

export function Panel({ title, pill, pillTone = '', children, className = '', bodyClass = '', right, testid }: { title: ReactNode; pill?: string; pillTone?: string; children: ReactNode; className?: string; bodyClass?: string; right?: ReactNode; testid?: string }) {
  return (
    <section className={`panel ${className}`} data-testid={testid}>
      <header className="panel-h">
        <span>{title}</span>
        {pill && <span className={`pill ${pillTone}`}>{pill}</span>}
        <span className="spacer" />
        {right}
        <span className="wc"><i /><i /></span>
      </header>
      <div className={`panel-b ${bodyClass}`}>{children}</div>
    </section>
  );
}

export function Btn({ children, onClick, className = '', disabled, title, badge, testid, sound = 'click' }: { children: ReactNode; onClick?: (e: React.MouseEvent) => void; className?: string; disabled?: boolean; title?: string; badge?: boolean; testid?: string; sound?: string | null }) {
  return (
    <button
      type="button"
      className={`btn ${className}`}
      disabled={disabled}
      title={title}
      data-testid={testid}
      onClick={(e) => { if (sound) audio.play(sound); onClick?.(e); }}
    >
      {children}
      {badge && <span className="badge99">99+</span>}
    </button>
  );
}

export function Sparkline({ data, w = 120, h = 30, color = '#007A87', open }: { data: number[]; w?: number; h?: number; color?: string; open?: number }) {
  const min = Math.min(...data, open ?? Infinity), max = Math.max(...data, open ?? -Infinity);
  const span = max - min || 1;
  const pts = data.map((v, i) => `${((i / (data.length - 1)) * w).toFixed(1)},${(h - 2 - ((v - min) / span) * (h - 4)).toFixed(1)}`).join(' ');
  const oy = open !== undefined ? h - 2 - ((open - min) / span) * (h - 4) : null;
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className="spark" aria-hidden>
      {oy !== null && <line x1="0" x2={w} y1={oy} y2={oy} stroke="#5A78FF" strokeDasharray="2 3" strokeWidth="1" opacity=".8" />}
      <polyline points={`0,${h} ${pts} ${w},${h}`} fill={color} opacity=".18" />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.8" />
    </svg>
  );
}

export function useInterval(fn: () => void, ms: number | null) {
  const saved = useRef(fn);
  saved.current = fn;
  useEffect(() => {
    if (ms == null) return;
    const id = window.setInterval(() => saved.current(), ms);
    return () => clearInterval(id);
  }, [ms]);
}

/** Wall-clock that re-renders at the given cadence (for real-time reward timers). */
export function useNow(ms = 250) {
  const [now, setNow] = useState(Date.now());
  useInterval(() => setNow(Date.now()), ms);
  return now;
}

export function fmtTime(sec: number) {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
export function fmtDur(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`;
}
