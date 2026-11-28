import { memo } from 'react';
import type { MatchState } from '../../sim/types';

/** Every FX is mounted once (keyed by id) and animated by CSS for its ttl. */
export const FxLayer = memo(function FxLayer({ s, tile }: { s: MatchState; tile: number }) {
  return (
    <div className="fx-layer">
      {s.fx.map((f) => {
        const style: React.CSSProperties & Record<string, string | number> = {
          left: f.x * tile, top: f.y * tile, '--ttl': `${f.ttl}s`, '--c': f.color ?? '#14284B',
        };
        switch (f.kind) {
          case 'float':
            return <div key={f.id} className="fx float num" style={style}>{f.text}</div>;
          case 'explosion':
            return <div key={f.id} className="fx explosion" style={{ ...style, width: tile * 3, height: tile * 3 }}><i /><b /><em /></div>;
          case 'cherry':
            return <div key={f.id} className="fx explosion cherry" style={{ ...style, width: tile * 3.2, height: tile * 3.2 }}><i /><b /><em /></div>;
          case 'nuke':
            return <div key={f.id} className="fx nuke" style={{ ...style, width: tile * 4, height: tile * 4 }}><i /><b /></div>;
          case 'shockwave':
            return <div key={f.id} className="fx shockwave" style={{ ...style, width: (f.w ?? 3) * tile, height: (f.h ?? 3) * tile }} />;
          case 'sonar':
            return <div key={f.id} className="fx sonar" style={{ ...style, width: tile * 6, height: tile * 6 }}><i /><i /><i /></div>;
          case 'splash':
            return <div key={f.id} className="fx splash" style={{ ...style, width: tile * 4, height: tile * 3 }}>{Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--a': `${i * 36}deg` } as React.CSSProperties} />)}</div>;
          case 'laser':
            return <div key={f.id} className={`fx laser ${f.dy && f.dy > 0 ? 'down' : 'up'}`} style={{ ...style, width: tile * 0.35, height: (f.dy && f.dy > 0 ? 10 - f.y : f.y) * tile }} />;
          case 'lineclear':
            return <div key={f.id} className="fx lineclear" style={{ left: 0, top: (f.y - 1.5) * tile, width: tile * 8, height: tile * 3, '--ttl': `${f.ttl}s` } as React.CSSProperties}><span>TETRIS!</span></div>;
          case 'capture':
            return <div key={f.id} className="fx capture" style={{ ...style, width: tile, height: tile }} />;
          case 'hit':
            return <div key={f.id} className="fx hitspark" style={{ ...style, width: tile * 0.6, height: tile * 0.6 }} />;
          case 'deploy':
            return <div key={f.id} className="fx deploy" style={{ ...style, width: (f.w ?? 1) * tile * 1.3, height: (f.h ?? 1) * tile * 1.3 }} />;
          case 'smoke':
            return <div key={f.id} className="fx smoke" style={{ ...style, width: (f.w ?? 1) * tile * 1.2, height: (f.h ?? 1) * tile * 1.2 }}><i /><i /><i /></div>;
          case 'promote':
            return <div key={f.id} className="fx promote" style={style}>{f.text}</div>;
          case 'reveal':
            return <div key={f.id} className="fx reveal" style={{ ...style, width: tile, height: tile }} />;
          case 'coin':
            return <div key={f.id} className="fx coin" style={style} />;
          case 'fall':
            return <div key={f.id} className="fx fall" style={{ ...style, width: tile, height: tile }} />;
          case 'jail':
            return null; // rendered on the unit
          default:
            return null;
        }
      })}
    </div>
  );
});
