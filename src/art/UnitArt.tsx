// Bespoke inline-SVG artwork for every unit. viewBox 0..100 per tile (whales 400x200).
import { memo } from 'react';
import type { Team, UnitKind } from '../sim/types';

const NAVY = '#14284B';
const S = { stroke: NAVY, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

interface Pal { body: string; shade: string; accent: string; hi: string }
const PAL: Record<Team, Pal> = {
  blue: { body: '#F6F1E3', shade: '#CFC6AE', accent: '#007A87', hi: '#FFFFFF' },
  red: { body: '#B8296B', shade: '#7A1544', accent: '#E0A800', hi: '#E46A9F' },
};
const GOLD: Pal = { body: '#F2C230', shade: '#B8860B', accent: '#FFF3B0', hi: '#FFF8D6' };

function Base({ p }: { p: Pal }) {
  return (
    <g>
      <ellipse cx="50" cy="90" rx="30" ry="6" fill="rgba(20,40,75,.25)" />
      <path d="M22 88 Q22 78 30 78 L70 78 Q78 78 78 88 Z" fill={p.shade} {...S} />
      <rect x="26" y="72" width="48" height="8" rx="2" fill={p.body} {...S} />
    </g>
  );
}

function Pawn({ p }: { p: Pal }) {
  return (
    <g>
      <Base p={p} />
      <path d="M36 74 Q38 56 44 48 L56 48 Q62 56 64 74 Z" fill={p.body} {...S} />
      <ellipse cx="50" cy="47" rx="12" ry="4.5" fill={p.shade} {...S} />
      <circle cx="50" cy="31" r="13" fill={p.body} {...S} />
      <path d="M43 26 Q47 21 52 22" stroke={p.hi} strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M40 66 L60 66" stroke={p.accent} strokeWidth="4" />
    </g>
  );
}
function Knight({ p }: { p: Pal }) {
  return (
    <g>
      <Base p={p} />
      <path d="M32 74 L35 60 Q28 48 36 36 L34 20 L45 28 Q62 22 71 40 Q76 52 70 57 Q66 60 60 54 L54 51 Q52 62 66 74 Z" fill={p.body} {...S} />
      <path d="M44 30 Q40 40 38 52" stroke={p.accent} strokeWidth="4" fill="none" />
      <circle cx="56" cy="37" r="3.2" fill={NAVY} />
      <path d="M66 50 L70 52" {...S} />
    </g>
  );
}
function Bishop({ p }: { p: Pal }) {
  return (
    <g>
      <Base p={p} />
      <path d="M38 74 Q33 58 41 44 Q47 30 50 24 Q53 30 59 44 Q67 58 62 74 Z" fill={p.body} {...S} />
      <path d="M53 34 L45 50" stroke={p.accent} strokeWidth="4" strokeLinecap="round" />
      <ellipse cx="50" cy="66" rx="13" ry="4" fill={p.shade} {...S} />
      <circle cx="50" cy="18" r="5" fill={p.body} {...S} />
    </g>
  );
}
function Rook({ p }: { p: Pal }) {
  return (
    <g>
      <Base p={p} />
      <path d="M33 74 L37 44 L30 44 L30 24 L39 24 L39 31 L46 31 L46 24 L54 24 L54 31 L61 31 L61 24 L70 24 L70 44 L63 44 L67 74 Z" fill={p.body} {...S} />
      <path d="M37 44 L63 44" {...S} fill="none" />
      <rect x="45" y="52" width="10" height="12" rx="5" fill={p.accent} {...S} />
    </g>
  );
}
function Queen({ p }: { p: Pal }) {
  return (
    <g>
      <Base p={p} />
      <path d="M34 74 L28 32 L40 50 L44 24 L50 46 L56 24 L60 50 L72 32 L66 74 Z" fill={p.body} {...S} />
      {[[28, 30], [44, 22], [56, 22], [72, 30]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="4.5" fill={p.accent} {...S} />)}
      <path d="M36 62 L64 62" stroke={p.accent} strokeWidth="4" />
    </g>
  );
}

function Sunflower({ striking, ceo }: { striking?: boolean; ceo?: boolean }) {
  const petals = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <g>
      <ellipse cx="50" cy="92" rx="22" ry="5" fill="rgba(20,40,75,.25)" />
      <path d="M50 92 Q48 72 50 58" stroke="#2F7D32" strokeWidth="6" fill="none" />
      <path d="M50 78 Q36 70 30 76 Q38 86 50 80" fill="#5FB236" {...S} />
      <path d="M50 74 Q64 64 72 70 Q64 82 50 76" fill="#5FB236" {...S} />
      <g transform="translate(50 38)">
        {petals.map((a) => <ellipse key={a} cx="0" cy="-21" rx="7" ry="12" fill="#E0A800" {...S} strokeWidth={2.4} transform={`rotate(${a})`} />)}
        <circle r="15" fill="#7A4A1E" {...S} />
        <circle cx="-5" cy="-3" r="2.4" fill={NAVY} />
        <circle cx="5" cy="-3" r="2.4" fill={NAVY} />
        <path d={striking ? 'M-6 7 Q0 2 6 7' : 'M-6 4 Q0 10 6 4'} stroke={NAVY} strokeWidth="2.4" fill="none" strokeLinecap="round" />
      </g>
      {ceo && (
        <g>
          <rect x="38" y="4" width="24" height="16" fill="#14284B" stroke={NAVY} strokeWidth="2" />
          <rect x="32" y="18" width="36" height="5" rx="2" fill="#14284B" />
          <rect x="38" y="14" width="24" height="4" fill="#E0A800" />
          <path d="M46 56 L54 56 L52 70 L50 74 L48 70 Z" fill="#B8296B" stroke={NAVY} strokeWidth="1.6" />
        </g>
      )}
      {striking && (
        <g>
          <path d="M74 92 L74 46" stroke="#7A4A1E" strokeWidth="3.4" />
          <rect x="58" y="30" width="38" height="22" fill="#FFF" {...S} strokeWidth={2.2} />
          <text x="77" y="40" textAnchor="middle" fontSize="8" fontFamily="Arial" fontWeight="900" fill="#C0141E">ON</text>
          <text x="77" y="49" textAnchor="middle" fontSize="8" fontFamily="Arial" fontWeight="900" fill="#C0141E">STRIKE</text>
        </g>
      )}
    </g>
  );
}

function Peashooter({ gold, intern }: { gold?: boolean; intern?: boolean }) {
  const g1 = gold ? '#F2C230' : '#5FB236', g2 = gold ? '#B8860B' : '#2F7D32';
  return (
    <g>
      <ellipse cx="50" cy="92" rx="22" ry="5" fill="rgba(20,40,75,.25)" />
      <path d="M50 92 Q46 78 50 66" stroke={g2} strokeWidth="6" fill="none" />
      <path d="M50 86 Q32 80 28 88 Q40 94 50 88" fill={g1} {...S} />
      <path d="M50 86 Q68 80 72 88 Q60 94 50 88" fill={g1} {...S} />
      <circle cx="50" cy="54" r="18" fill={g1} {...S} />
      <rect x="41" y="14" width="18" height="26" rx="4" fill={g1} {...S} />
      <ellipse cx="50" cy="14" rx="11" ry="5" fill={g2} {...S} />
      <ellipse cx="50" cy="14" rx="5" ry="2.4" fill={NAVY} />
      <circle cx="43" cy="56" r="3" fill={NAVY} />
      <circle cx="57" cy="56" r="3" fill={NAVY} />
      <path d="M34 46 Q26 40 30 34 Q36 38 36 44" fill={g2} {...S} strokeWidth={2} />
      {gold && <path d="M38 48 L44 44" stroke="#FFF8D6" strokeWidth="3" strokeLinecap="round" />}
      {intern && (
        <g>
          <path d="M40 64 L50 76 L60 64" stroke="#007A87" strokeWidth="2.2" fill="none" />
          <rect x="43" y="74" width="14" height="10" fill="#FFF" stroke={NAVY} strokeWidth="1.6" />
          <text x="50" y="81.5" textAnchor="middle" fontSize="4.6" fontFamily="Arial" fontWeight="900" fill={NAVY}>INTERN</text>
        </g>
      )}
    </g>
  );
}

function Wallnut({ dmg, compliant }: { dmg: number; compliant?: boolean }) {
  return (
    <g>
      <ellipse cx="50" cy="92" rx="26" ry="5" fill="rgba(20,40,75,.25)" />
      <ellipse cx="50" cy="54" rx="28" ry="36" fill="#B5793A" {...S} />
      <path d="M32 40 Q34 30 42 24" stroke="#E2B07A" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="41" cy="50" r="4.5" fill="#FFF" {...S} strokeWidth={2} />
      <circle cx="59" cy="50" r="4.5" fill="#FFF" {...S} strokeWidth={2} />
      <circle cx="42" cy="51" r="2" fill={NAVY} />
      <circle cx="60" cy="51" r="2" fill={NAVY} />
      <path d={dmg > 0.5 ? 'M42 68 Q50 62 58 68' : 'M42 66 L58 66'} stroke={NAVY} strokeWidth="2.6" fill="none" strokeLinecap="round" />
      {dmg > 0.33 && <path d="M66 30 L58 40 L64 46 L56 56" stroke={NAVY} strokeWidth="2" fill="none" />}
      {dmg > 0.66 && <path d="M30 70 L38 74 L36 82" stroke={NAVY} strokeWidth="2" fill="none" />}
      {compliant && (
        <g>
          <circle cx="41" cy="50" r="7" fill="none" stroke={NAVY} strokeWidth="2" />
          <circle cx="59" cy="50" r="7" fill="none" stroke={NAVY} strokeWidth="2" />
          <path d="M48 50 L52 50" stroke={NAVY} strokeWidth="2" />
          <rect x="62" y="64" width="18" height="22" fill="#FFF" stroke={NAVY} strokeWidth="2" />
          <path d="M65 70 L77 70 M65 74 L77 74 M65 78 L73 78" stroke="#007A87" strokeWidth="1.6" />
          <rect x="67" y="62" width="8" height="4" fill="#E0A800" stroke={NAVY} strokeWidth="1.2" />
        </g>
      )}
    </g>
  );
}

function Zombie({ hat, team }: { hat: 'none' | 'cone' | 'bucket'; team: Team }) {
  const skin = '#8FB38A', suit = team === 'red' ? '#3B4A63' : '#007A87';
  return (
    <g>
      <ellipse cx="50" cy="92" rx="24" ry="5" fill="rgba(20,40,75,.25)" />
      <path d="M32 90 L34 60 Q50 54 66 60 L68 90 Z" fill={suit} {...S} />
      <path d="M46 60 L54 60 L52 78 L50 82 L48 78 Z" fill={team === 'red' ? '#B8296B' : '#E0A800'} stroke={NAVY} strokeWidth="2" />
      <path d="M34 66 Q20 74 22 84" stroke={suit} strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M66 66 Q80 74 78 84" stroke={suit} strokeWidth="9" fill="none" strokeLinecap="round" />
      <circle cx="22" cy="86" r="5" fill={skin} {...S} strokeWidth={2} />
      <circle cx="78" cy="86" r="5" fill={skin} {...S} strokeWidth={2} />
      <circle cx="50" cy="40" r="17" fill={skin} {...S} />
      <circle cx="43" cy="38" r="4.5" fill="#FFF" {...S} strokeWidth={1.6} />
      <circle cx="57" cy="40" r="3" fill="#FFF" {...S} strokeWidth={1.6} />
      <circle cx="43" cy="39" r="1.6" fill={NAVY} />
      <circle cx="57" cy="40.5" r="1.2" fill={NAVY} />
      <path d="M42 49 L46 47 L50 50 L54 47 L58 49" stroke={NAVY} strokeWidth="2" fill="none" />
      {hat === 'cone' && <path d="M36 32 L50 2 L64 32 Z" fill="#F28C28" {...S} />}
      {hat === 'cone' && <path d="M41 22 L59 22" stroke="#FFF" strokeWidth="3" />}
      {hat === 'bucket' && (
        <g>
          <path d="M33 30 L37 8 L63 8 L67 30 Z" fill="#9AA4AF" {...S} />
          <path d="M36 16 L64 16" stroke="#C9D1D9" strokeWidth="2.4" />
          <path d="M38 28 L36 36" stroke={NAVY} strokeWidth="1.6" />
        </g>
      )}
      {hat === 'none' && <path d="M40 24 Q46 20 52 26" stroke="#5E7B59" strokeWidth="3" fill="none" />}
    </g>
  );
}

function IRS() {
  return (
    <g>
      <ellipse cx="50" cy="92" rx="24" ry="5" fill="rgba(20,40,75,.25)" />
      <path d="M30 90 L33 58 Q50 52 67 58 L70 90 Z" fill="#1A1A1A" {...S} />
      <path d="M44 58 L50 70 L56 58" fill="#FFF" stroke={NAVY} strokeWidth="1.6" />
      <path d="M48.5 62 L51.5 62 L51 76 L50 78 L49 76 Z" fill="#14284B" />
      <circle cx="50" cy="38" r="15" fill="#E9C9A6" {...S} />
      <path d="M35 34 Q50 18 65 34 L65 30 Q50 14 35 30 Z" fill="#2B2B2B" />
      <rect x="38" y="35" width="10" height="6" rx="2" fill="#111" />
      <rect x="52" y="35" width="10" height="6" rx="2" fill="#111" />
      <path d="M48 38 L52 38" stroke="#111" strokeWidth="2" />
      <path d="M45 47 L55 47" stroke={NAVY} strokeWidth="2" />
      <rect x="62" y="72" width="22" height="16" rx="2" fill="#6B4E2A" {...S} strokeWidth={2.2} />
      <path d="M69 72 L69 68 L77 68 L77 72" fill="none" stroke={NAVY} strokeWidth="2" />
      <rect x="35" y="64" width="12" height="7" fill="#E0A800" stroke={NAVY} strokeWidth="1.4" />
      <text x="41" y="70" textAnchor="middle" fontSize="5.4" fontFamily="Arial" fontWeight="900" fill={NAVY}>IRS</text>
    </g>
  );
}

function Otter({ team, bereaved, variant, hand }: { team: Team; bereaved?: boolean; variant: 'otter' | 'annoyed' | 'cyber'; hand?: 'l' | 'r' | null }) {
  const fur = variant === 'cyber' ? '#5B6B7F' : '#8A5A35', belly = '#F1DDBF';
  const eye = bereaved ? '#FF1E1E' : NAVY;
  return (
    <g>
      <ellipse cx="50" cy="92" rx="22" ry="5" fill="rgba(20,40,75,.25)" />
      <path d="M62 86 Q84 84 86 66" stroke={fur} strokeWidth="9" fill="none" strokeLinecap="round" />
      <ellipse cx="50" cy="68" rx="19" ry="22" fill={fur} {...S} />
      <ellipse cx="50" cy="72" rx="11" ry="15" fill={belly} />
      <circle cx="50" cy="38" r="17" fill={fur} {...S} />
      <ellipse cx="50" cy="44" rx="11" ry="8" fill={belly} />
      <circle cx="36" cy="26" r="4.5" fill={fur} {...S} strokeWidth={2} />
      <circle cx="64" cy="26" r="4.5" fill={fur} {...S} strokeWidth={2} />
      <circle cx="43" cy="36" r="3" fill={eye} />
      <circle cx="57" cy="36" r="3" fill={eye} />
      {bereaved && <g><circle cx="43" cy="36" r="6" fill="rgba(255,30,30,.35)" /><circle cx="57" cy="36" r="6" fill="rgba(255,30,30,.35)" /></g>}
      <ellipse cx="50" cy="42" rx="3.4" ry="2.4" fill={NAVY} />
      <path d="M38 44 L28 42 M38 47 L28 48 M62 44 L72 42 M62 47 L72 48" stroke={NAVY} strokeWidth="1.2" />
      {variant === 'annoyed' && <path d="M38 29 L46 32 M62 29 L54 32" stroke={NAVY} strokeWidth="2.6" strokeLinecap="round" />}
      {variant === 'cyber' && (
        <g>
          <rect x="34" y="31" width="32" height="9" rx="4" fill="#00E5FF" stroke={NAVY} strokeWidth="2" />
          <path d="M36 35 L64 35" stroke="#FFF" strokeWidth="1.4" />
          <circle cx="50" cy="66" r="5" fill="#00E5FF" stroke={NAVY} strokeWidth="1.6" />
        </g>
      )}
      {hand === 'r' && <path d="M66 62 L96 60" stroke={fur} strokeWidth="7" strokeLinecap="round" />}
      {hand === 'l' && <path d="M34 62 L4 60" stroke={fur} strokeWidth="7" strokeLinecap="round" />}
      {team === 'red' && <rect x="40" y="52" width="20" height="5" fill="#B8296B" stroke={NAVY} strokeWidth="1.4" />}
    </g>
  );
}

function Dolphin({ team }: { team: Team }) {
  return (
    <g>
      <ellipse cx="50" cy="90" rx="30" ry="5" fill="rgba(20,40,75,.25)" />
      <path d="M12 60 Q30 30 62 36 Q82 40 90 52 L78 54 Q70 66 46 70 Q28 72 18 66 L8 76 L10 60 Z" fill="#6F9FC8" {...S} />
      <path d="M48 36 L56 22 L62 38" fill="#4F7FAA" {...S} strokeWidth={2.4} />
      <path d="M24 62 Q46 66 70 56" stroke="#D9E9F5" strokeWidth="4" fill="none" />
      <circle cx="74" cy="46" r="3" fill={NAVY} />
      <path d="M82 52 Q86 54 90 52" stroke={NAVY} strokeWidth="2" fill="none" />
      <path d="M20 26 Q26 20 32 26 M14 18 Q24 6 36 18" stroke="#00B4D8" strokeWidth="2.4" fill="none" />
      <rect x="54" y="28" width="12" height="5" rx="2" fill="#14284B" />
      {team === 'red' && <circle cx="46" cy="52" r="4" fill="#B8296B" />}
    </g>
  );
}

export function WhaleArt({ team, orbital, sad }: { team: Team; orbital?: boolean; sad?: boolean }) {
  const b = orbital ? '#3C6FD8' : '#2A5DA8', belly = '#CFE3F5';
  return (
    <svg viewBox="0 0 400 200" width="100%" height="100%" preserveAspectRatio="none" aria-hidden>
      <ellipse cx="200" cy="186" rx="170" ry="10" fill="rgba(20,40,75,.25)" />
      <path d="M40 110 Q60 40 190 38 Q300 36 340 80 L380 46 Q392 60 378 96 Q392 132 380 146 L340 112 Q320 168 190 170 Q70 170 40 110 Z" fill={b} {...S} strokeWidth={5} />
      <path d="M60 128 Q120 168 250 160 Q300 154 330 124" fill={belly} stroke={NAVY} strokeWidth="4" />
      {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${90 + i * 36} ${138 + Math.sin(i) * 4} L${100 + i * 36} 160`} stroke="#9BBCD9" strokeWidth="4" />)}
      <circle cx="96" cy="96" r="8" fill="#FFF" stroke={NAVY} strokeWidth="3" />
      <circle cx="98" cy="97" r="4" fill={NAVY} />
      {sad && <path d="M88 82 L104 88" stroke={NAVY} strokeWidth="4" />}
      <path d="M58 118 Q72 126 88 120" stroke={NAVY} strokeWidth="4" fill="none" />
      <path d="M180 120 Q200 150 232 138" fill="#1E4B8C" stroke={NAVY} strokeWidth="4" />
      <path d="M150 38 Q148 10 136 4 M150 38 Q156 8 170 6 M150 38 Q150 12 152 0" stroke="#7FD3F7" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M120 60 Q170 46 230 52" stroke="#5B8CD0" strokeWidth="6" fill="none" strokeLinecap="round" />
      {orbital && (
        <g>
          <ellipse cx="200" cy="100" rx="190" ry="30" fill="none" stroke="#E0A800" strokeWidth="5" strokeDasharray="14 10" />
          <rect x="250" y="64" width="40" height="22" rx="4" fill="#E0A800" stroke={NAVY} strokeWidth="3" />
          <text x="270" y="81" textAnchor="middle" fontFamily="Arial" fontWeight="900" fontSize="17" fill={NAVY}>EX</text>
        </g>
      )}
      {team === 'red' && <rect x="160" y="70" width="60" height="16" fill="#B8296B" stroke={NAVY} strokeWidth="3" />}
    </svg>
  );
}

function Accessory({ kind }: { kind: UnitKind }) {
  switch (kind) {
    case 'soggyPawn':
      return <g fill="#00B4D8" stroke={NAVY} strokeWidth="1.4">{[[32, 30], [66, 40], [40, 60]].map(([x, y]) => <path key={x} d={`M${x} ${y} q3 6 0 8 q-3 -2 0 -8`} />)}<path d="M37 20 Q50 12 63 20" stroke="#00B4D8" strokeWidth="3" fill="none" /></g>;
    case 'lawyerBishop':
      return <g>{[34, 42, 58, 66].map((x) => <circle key={x} cx={x} cy={44} r={6} fill="#F5F5F5" stroke={NAVY} strokeWidth="2" />)}<rect x="40" y="56" width="20" height="14" fill="#6B4E2A" stroke={NAVY} strokeWidth="2" /></g>;
    case 'cryptoKnight':
      return <g><path d="M58 37 L96 30" stroke="#FF1E1E" strokeWidth="3" /><path d="M58 37 L96 44" stroke="#FF1E1E" strokeWidth="2" opacity=".7" /><path d="M36 60 Q50 72 64 60" stroke="#F2C230" strokeWidth="4" fill="none" /><circle cx="50" cy="69" r="4.5" fill="#F2C230" stroke={NAVY} strokeWidth="1.6" /><text x="50" y="71" textAnchor="middle" fontSize="5" fontWeight="900" fontFamily="Arial" fill={NAVY}>₿</text></g>;
    case 'empress':
      return <g><circle cx="50" cy="58" r="5" fill="#B8296B" stroke={NAVY} strokeWidth="2" /><path d="M30 70 L70 70" stroke="#FFF8D6" strokeWidth="3" /><text x="50" y="98" textAnchor="middle" fontSize="7" fontFamily="Arial" fontWeight="900" fill={NAVY}>TAX-EXEMPT</text></g>;
    default: return null;
  }
}

export interface UnitArtProps { kind: UnitKind; team: Team; promoted?: boolean; dmg?: number; striking?: boolean; bereaved?: boolean; hand?: 'l' | 'r' | null }

export const UnitArt = memo(function UnitArt({ kind, team, promoted, dmg = 0, striking, bereaved, hand }: UnitArtProps) {
  if (kind === 'whale' || kind === 'orbitalWhale') return <WhaleArt team={team} orbital={kind === 'orbitalWhale'} sad={dmg > 0.6} />;
  let p = PAL[team];
  if (kind === 'empress' || kind === 'gigaPea') p = GOLD;
  let inner: JSX.Element;
  const chessOf = promoted ? 'Q' : null;
  switch (chessOf ?? kind) {
    case 'pawn': case 'soggyPawn': inner = <Pawn p={kind === 'soggyPawn' && team === 'blue' ? { ...p, accent: '#00B4D8', body: '#E3F2F4' } : p} />; break;
    case 'knight': case 'cryptoKnight': inner = <Knight p={p} />; break;
    case 'bishop': case 'lawyerBishop': inner = <Bishop p={p} />; break;
    case 'rook': inner = <Rook p={p} />; break;
    case 'Q': case 'queen': case 'empress': inner = <Queen p={kind === 'empress' ? GOLD : p} />; break;
    case 'sunflower': inner = <Sunflower striking={striking} />; break;
    case 'ceoSunflower': inner = <Sunflower ceo />; break;
    case 'peashooter': inner = <Peashooter />; break;
    case 'internPea': inner = <Peashooter intern />; break;
    case 'gigaPea': inner = <Peashooter gold />; break;
    case 'wallnut': inner = <Wallnut dmg={dmg} />; break;
    case 'taxWallnut': inner = <Wallnut dmg={dmg} compliant />; break;
    case 'zombie': inner = <Zombie hat="none" team={team} />; break;
    case 'conehead': inner = <Zombie hat="cone" team={team} />; break;
    case 'buckethead': inner = <Zombie hat="bucket" team={team} />; break;
    case 'irs': inner = <IRS />; break;
    case 'otter': inner = <Otter team={team} bereaved={bereaved} variant="otter" hand={hand} />; break;
    case 'annoyedOtter': inner = <Otter team={team} bereaved={bereaved} variant="annoyed" />; break;
    case 'cyberOtter': inner = <Otter team={team} variant="cyber" />; break;
    case 'dolphin': inner = <Dolphin team={team} />; break;
    default: inner = <circle cx="50" cy="50" r="30" fill={p.body} {...S} />;
  }
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden overflow="visible">
      {inner}
      <Accessory kind={kind} />
      {kind === 'empress' && <path d="M30 30 L40 14 L50 26 L60 14 L70 30" fill="none" stroke="#B8296B" strokeWidth="2" />}
    </svg>
  );
});
