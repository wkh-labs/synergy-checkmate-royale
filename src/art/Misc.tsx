// Towers, icons, currencies, logos, spell art, poker cards, frog, weather glyphs.
import { memo } from 'react';
import type { CardId, PlayingCard, Team, WeatherKind } from '../sim/types';
import { CARD_DEFS } from '../content/cards';
import { UnitArt } from './UnitArt';

const NAVY = '#14284B';
const S = { stroke: NAVY, strokeWidth: 3, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };

export interface TowerArtProps { team: Team; angle: number; hpPct: number; firing: boolean; sunglasses?: boolean; hat?: boolean; tie?: boolean; lanyard?: boolean; monocle?: boolean; emoting?: boolean }

export const TowerArt = memo(function TowerArt({ team, angle, hpPct, firing, sunglasses, hat, tie, lanyard, monocle, emoting }: TowerArtProps) {
  const wall = team === 'blue' ? '#D8D2C2' : '#C9A3B5';
  const trim = team === 'blue' ? '#007A87' : '#B8296B';
  const robe = team === 'blue' ? '#1E5AA8' : '#8E1B4F';
  const cracked = hpPct < 0.5;
  return (
    <svg viewBox="0 0 200 200" width="100%" height="100%" aria-hidden overflow="visible">
      <defs>
        <pattern id={`brick-${team}`} width="24" height="14" patternUnits="userSpaceOnUse">
          <rect width="24" height="14" fill={wall} />
          <path d="M0 13.5 H24 M12 0 V7 M0 7 H24 M0 0 V0" stroke="rgba(20,40,75,.25)" strokeWidth="1.5" />
          <path d="M6 7 V14 M18 7 V14" stroke="rgba(20,40,75,.18)" strokeWidth="1.5" />
        </pattern>
      </defs>
      <ellipse cx="100" cy="190" rx="92" ry="9" fill="rgba(20,40,75,.3)" />
      <path d="M14 186 L20 70 L12 70 L12 40 L34 40 L34 54 L56 54 L56 40 L78 40 L78 54 L122 54 L122 40 L144 40 L144 54 L166 54 L166 40 L188 40 L188 70 L180 70 L186 186 Z" fill={`url(#brick-${team})`} {...S} strokeWidth={4} />
      <path d="M20 70 L180 70" stroke={NAVY} strokeWidth="4" />
      <rect x="14" y="150" width="172" height="10" fill={trim} stroke={NAVY} strokeWidth="3" />
      <path d="M80 186 L80 150 Q100 128 120 150 L120 186 Z" fill="#3A2A1A" {...S} />
      {cracked && <path d="M40 90 L52 108 L44 120 L58 136 M150 84 L140 100 L152 112" stroke={NAVY} strokeWidth="3" fill="none" />}
      {/* king */}
      <g className={emoting ? 'king-emote' : undefined}>
        <path d="M66 150 Q66 104 100 98 Q134 104 134 150 Z" fill={robe} {...S} />
        <path d="M92 104 L100 150 L108 104" fill="#F5F5F5" stroke={NAVY} strokeWidth="2" />
        {tie && <path d="M96 106 L104 106 L102 132 L100 138 L98 132 Z" fill="#F2C230" stroke={NAVY} strokeWidth="2" />}
        {lanyard && <g><path d="M86 104 L100 134 L114 104" stroke="#B8296B" strokeWidth="3" fill="none" /><rect x="92" y="132" width="16" height="12" fill="#FFF" stroke={NAVY} strokeWidth="2" /></g>}
        <circle cx="100" cy="84" r="22" fill="#F1CFA8" {...S} />
        <path d="M80 92 Q100 120 120 92 Q112 104 100 104 Q88 104 80 92 Z" fill="#F5F5F5" stroke={NAVY} strokeWidth="2" />
        {sunglasses ? (
          <g><rect x="82" y="76" width="16" height="9" rx="3" fill="#111" /><rect x="102" y="76" width="16" height="9" rx="3" fill="#111" /><path d="M98 79 L102 79" stroke="#111" strokeWidth="3" /><path d="M85 78 L90 78" stroke="#FFF" strokeWidth="1.5" /></g>
        ) : (
          <g><circle cx="92" cy="81" r="3" fill={NAVY} /><circle cx="108" cy="81" r="3" fill={NAVY} /></g>
        )}
        {monocle && !sunglasses && <g><circle cx="108" cy="81" r="7" fill="rgba(255,255,255,.3)" stroke="#E0A800" strokeWidth="2" /><path d="M115 83 Q118 96 112 104" stroke="#E0A800" strokeWidth="1.5" fill="none" /></g>}
        {emoting ? <ellipse cx="100" cy="95" rx="6" ry="5" fill="#7A1544" /> : <path d="M94 94 Q100 98 106 94" stroke={NAVY} strokeWidth="2" fill="none" />}
        {hat ? (
          <g><rect x="80" y="30" width="40" height="34" fill="#F2C230" {...S} /><rect x="70" y="60" width="60" height="8" rx="3" fill="#F2C230" {...S} /><rect x="80" y="52" width="40" height="6" fill="#14284B" /><text x="100" y="47" textAnchor="middle" fontFamily="Arial" fontWeight="900" fontSize="11" fill={NAVY}>CEO</text></g>
        ) : (
          <path d="M80 66 L78 44 L90 56 L100 38 L110 56 L122 44 L120 66 Z" fill="#E0A800" {...S} />
        )}
      </g>
      {/* cannon */}
      <g transform={`translate(100 160) rotate(${angle})`} className={firing ? 'cannon-recoil' : undefined}>
        <rect x="0" y="-9" width="52" height="18" rx="5" fill="#2E3440" {...S} />
        <rect x="44" y="-11" width="12" height="22" rx="3" fill="#4C566A" {...S} />
        <circle r="15" fill={trim} {...S} />
        <circle r="5" fill={NAVY} />
      </g>
    </svg>
  );
});

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------
export function GemIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d="M6 3 H18 L22 9 L12 22 L2 9 Z" fill="#B8296B" stroke={NAVY} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M2 9 H22 M8 3 L12 9 L16 3 M12 9 V22" stroke="#E46A9F" strokeWidth="1.2" fill="none" />
      <path d="M6 5 L8 8" stroke="#FFF" strokeWidth="1.4" />
    </svg>
  );
}
export function RpIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d="M9 2 H15 M10 2 V9 L4 19 Q3 22 6 22 H18 Q21 22 20 19 L14 9 V2" fill="#EAE6DC" stroke={NAVY} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M6.5 16 H17.5 L19 19 Q19.6 21 17.5 21 H6.5 Q4.4 21 5 19 Z" fill="#007A87" />
      <circle cx="10" cy="18" r="1" fill="#FFF" /><circle cx="14" cy="17" r="0.8" fill="#FFF" />
    </svg>
  );
}
export function ElixirIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d="M12 2 Q19 11 19 15 A7 7 0 0 1 5 15 Q5 11 12 2 Z" fill="#B8296B" stroke={NAVY} strokeWidth="1.6" />
      <path d="M9 13 Q8 16 10 18" stroke="#F3A6C8" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}
export function ShardIcon({ size = 18 }: { size?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d="M12 2 L17 9 L13 22 L7 10 Z" fill="#9B4DCA" stroke={NAVY} strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M12 2 L12 14 L7 10 M12 14 L17 9" stroke="#D6B3F0" strokeWidth="1" fill="none" />
    </svg>
  );
}
export function StarIcon({ size = 14, color = '#E0A800' }: { size?: number; color?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden>
      <path d="M12 2 L15 9 L22 9.5 L16.5 14 L18.5 21.5 L12 17.5 L5.5 21.5 L7.5 14 L2 9.5 L9 9 Z" fill={color} stroke={NAVY} strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
export function MineIcon({ size = 100 }: { size?: number | string }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      {[0, 45, 90, 135].map((a) => <rect key={a} x="46" y="14" width="8" height="72" fill="#111" transform={`rotate(${a} 50 50)`} />)}
      <circle cx="50" cy="50" r="24" fill="#111" />
      <rect x="40" y="38" width="8" height="8" fill="#FFF" />
    </svg>
  );
}
export function FlagIcon({ size = 100, foe = false }: { size?: number | string; foe?: boolean }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden>
      <rect x="28" y="78" width="44" height="8" fill="#111" />
      <rect x="38" y="70" width="24" height="9" fill="#111" />
      <rect x="48" y="18" width="6" height="56" fill="#111" />
      <path d="M54 18 L22 32 L54 46 Z" fill={foe ? '#14284B' : '#E01E1E'} stroke={foe ? '#000' : '#7A0000'} strokeWidth="2" />{foe && <text x="38" y="36" textAnchor="middle" fontSize="11" fontWeight="900" fontFamily="Arial" fill="#E0A800">!</text>}
    </svg>
  );
}

export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden>
      <rect x="1" y="1" width="30" height="30" rx="3" fill="#EAE6DC" stroke={NAVY} strokeWidth="2" />
      <path d="M7 22 Q7 9 16 9 Q25 9 25 22" fill="none" stroke="#007A87" strokeWidth="4" />
      <path d="M16 5 L19 11 L13 11 Z" fill="#E0A800" stroke={NAVY} strokeWidth="1.2" />
      <rect x="6" y="22" width="20" height="5" fill="#B8296B" stroke={NAVY} strokeWidth="1.2" />
    </svg>
  );
}

export function WeatherIcon({ kind, size = 26 }: { kind: WeatherKind; size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden>
      {kind === 'clear' && <g><circle cx="16" cy="16" r="7" fill="#E0A800" stroke={NAVY} strokeWidth="1.6" />{Array.from({ length: 8 }, (_, i) => <path key={i} d="M16 3 V6.5" stroke="#E0A800" strokeWidth="2.4" strokeLinecap="round" transform={`rotate(${i * 45} 16 16)`} />)}</g>}
      {kind === 'tide' && <g><path d="M2 14 Q7 9 12 14 T22 14 T32 14 V30 H2 Z" fill="#2A8CC4" stroke={NAVY} strokeWidth="1.6" /><path d="M2 21 Q7 17 12 21 T22 21 T32 21" stroke="#BEE6FA" strokeWidth="1.6" fill="none" /></g>}
      {kind === 'eclipse' && <g><circle cx="16" cy="16" r="10" fill="#E0A800" stroke={NAVY} strokeWidth="1.6" /><circle cx="19" cy="14" r="9" fill="#14284B" /></g>}
      {kind === 'acid' && <g><path d="M6 14 Q6 6 14 7 Q17 2 23 5 Q29 6 28 13 Q30 18 24 18 H9 Q4 18 6 14 Z" fill="#9AA4AF" stroke={NAVY} strokeWidth="1.6" />{[9, 15, 21].map((x) => <path key={x} d={`M${x} 21 l-2 6`} stroke="#7BEA3A" strokeWidth="2.4" strokeLinecap="round" />)}</g>}
    </svg>
  );
}

export function FrogArt({ hunger, crying, eating }: { hunger: number; crying: boolean; eating?: boolean }) {
  const mood = hunger > 60 ? 'happy' : hunger > 25 ? 'meh' : 'sad';
  return (
    <svg viewBox="0 0 120 100" width="100%" height="100%" aria-hidden>
      <rect x="6" y="6" width="108" height="88" rx="14" fill={crying ? '#A8B4A0' : '#C8E6B0'} stroke={NAVY} strokeWidth="3" />
      <rect x="12" y="12" width="96" height="76" rx="8" fill="rgba(255,255,255,.35)" stroke="rgba(20,40,75,.4)" strokeWidth="1.5" />
      <ellipse cx="60" cy="68" rx="34" ry="18" fill="#5FB236" stroke={NAVY} strokeWidth="3" />
      <ellipse cx="60" cy="74" rx="20" ry="9" fill="#BFE39A" />
      <circle cx="42" cy="46" r="12" fill="#5FB236" stroke={NAVY} strokeWidth="3" />
      <circle cx="78" cy="46" r="12" fill="#5FB236" stroke={NAVY} strokeWidth="3" />
      <circle cx="42" cy="46" r="7" fill="#FFF" stroke={NAVY} strokeWidth="1.5" />
      <circle cx="78" cy="46" r="7" fill="#FFF" stroke={NAVY} strokeWidth="1.5" />
      <circle cx={mood === 'sad' ? 42 : 43} cy={mood === 'sad' ? 49 : 46} r="3.4" fill={NAVY} />
      <circle cx={mood === 'sad' ? 78 : 77} cy={mood === 'sad' ? 49 : 46} r="3.4" fill={NAVY} />
      {mood === 'happy' && <path d="M44 64 Q60 76 76 64" stroke={NAVY} strokeWidth="3" fill="none" strokeLinecap="round" />}
      {mood === 'meh' && <path d="M46 67 L74 67" stroke={NAVY} strokeWidth="3" strokeLinecap="round" />}
      {mood === 'sad' && <path d="M46 70 Q60 60 74 70" stroke={NAVY} strokeWidth="3" fill="none" strokeLinecap="round" />}
      {eating && <ellipse cx="60" cy="68" rx="7" ry="5" fill="#B8296B" stroke={NAVY} strokeWidth="2" />}
      {crying && (
        <g className="frog-tears">
          <path d="M38 56 q-3 8 0 12 q3 -4 0 -12" fill="#4FC3F7" stroke={NAVY} strokeWidth="1" />
          <path d="M82 56 q-3 8 0 12 q3 -4 0 -12" fill="#4FC3F7" stroke={NAVY} strokeWidth="1" />
        </g>
      )}
      <rect x="14" y="14" width="24" height="9" fill="#14284B" />
      <text x="26" y="21" textAnchor="middle" fontSize="6.5" fontFamily="Arial" fontWeight="700" fill="#EAE6DC">ESF-01</text>
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Spell card art
// ---------------------------------------------------------------------------
export function SpellArt({ id }: { id: CardId }) {
  if (id === 'cherry') {
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden>
        <path d="M50 20 Q42 40 34 52 M50 20 Q60 38 66 52" stroke="#2F7D32" strokeWidth="4" fill="none" />
        <path d="M50 20 Q62 12 70 18 Q60 26 50 20" fill="#5FB236" {...S} strokeWidth={2} />
        <circle cx="34" cy="64" r="18" fill="#D6213B" {...S} />
        <circle cx="66" cy="64" r="18" fill="#D6213B" {...S} />
        <path d="M26 58 L30 54 M58 58 L62 54" stroke="#FFF" strokeWidth="3" strokeLinecap="round" />
        <path d="M28 68 L32 66 L36 68 M60 68 L64 66 L68 68" stroke={NAVY} strokeWidth="2.4" fill="none" />
        <path d="M27 61 L33 63 M41 61 L35 63 M59 61 L65 63 M73 61 L67 63" stroke={NAVY} strokeWidth="2.4" />
      </svg>
    );
  }
  if (id === 'unoReverse' || id === 'unoPlus4') {
    const four = id === 'unoPlus4';
    return (
      <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden>
        <rect x="18" y="8" width="64" height="84" rx="8" fill={four ? '#14284B' : '#D6213B'} {...S} />
        <ellipse cx="50" cy="50" rx="26" ry="36" fill="#FFF" transform="rotate(30 50 50)" />
        {four ? (
          <g>
            {[['#D6213B', 36, 40], ['#1C5FD4', 50, 34], ['#2F9E44', 44, 54], ['#E0A800', 58, 48]].map(([c, x, y]) => <rect key={c as string} x={x as number} y={y as number} width="10" height="15" rx="2" fill={c as string} stroke={NAVY} strokeWidth="1.5" />)}
            <text x="50" y="86" textAnchor="middle" fontFamily="Arial" fontWeight="900" fontSize="14" fill="#FFF" stroke={NAVY} strokeWidth="1">+4</text>
          </g>
        ) : (
          <g>
            <path d="M36 44 L50 30 L50 38 Q64 38 64 50 L56 50 Q56 44 50 44 L50 52 Z" fill="#D6213B" stroke={NAVY} strokeWidth="1.6" />
            <path d="M64 56 L50 70 L50 62 Q36 62 36 50 L44 50 Q44 56 50 56 L50 48 Z" fill="#D6213B" stroke={NAVY} strokeWidth="1.6" />
          </g>
        )}
      </svg>
    );
  }
  return null;
}

export function CardArt({ id }: { id: CardId }) {
  const def = CARD_DEFS[id];
  if (id === 'cherry' || id === 'unoReverse' || id === 'unoPlus4') return <SpellArt id={id} />;
  if (id === 'otters') {
    return (
      <div style={{ display: 'flex', width: '100%', height: '100%', alignItems: 'flex-end' }}>
        <div style={{ width: '50%', height: '72%' }}><UnitArt kind="otter" team="blue" hand="r" /></div>
        <div style={{ width: '50%', height: '72%' }}><UnitArt kind="otter" team="blue" hand="l" /></div>
      </div>
    );
  }
  if (def.unit) return <UnitArt kind={def.unit} team="blue" />;
  return null;
}

// ---------------------------------------------------------------------------
// Poker card
// ---------------------------------------------------------------------------
const SUIT_COLOR: Record<PlayingCard['suit'], string> = { S: '#14284B', C: '#007A87', H: '#B8296B', D: '#E0590C' };
export function SuitGlyph({ suit, size = 14 }: { suit: PlayingCard['suit']; size?: number }) {
  const c = SUIT_COLOR[suit];
  const d = {
    S: 'M12 2 C12 2 3 10 3 14 a4.5 4.5 0 0 0 8 2.6 L9.5 22 H14.5 L13 16.6 A4.5 4.5 0 0 0 21 14 C21 10 12 2 12 2 Z',
    H: 'M12 21 C12 21 2 14 2 8 A5 5 0 0 1 12 6 A5 5 0 0 1 22 8 C22 14 12 21 12 21 Z',
    D: 'M12 2 L20 12 L12 22 L4 12 Z',
    C: 'M12 3 a4 4 0 0 1 3.6 5.8 a4 4 0 1 1 -1.2 6.4 L15.5 22 H8.5 L9.6 15.2 a4 4 0 1 1 -1.2 -6.4 A4 4 0 0 1 12 3 Z',
  }[suit];
  return <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden><path d={d} fill={c} stroke={NAVY} strokeWidth="1" /></svg>;
}
export const suitColor = (s: PlayingCard['suit']) => SUIT_COLOR[s];
