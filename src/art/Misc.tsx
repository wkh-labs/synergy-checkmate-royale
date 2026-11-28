// Towers, icons, currencies, logos, spell art, poker suits and the frog — all pixel art.
import { memo } from 'react';
import type { CardId, PlayingCard, Team, WeatherKind } from '../sim/types';
import { CARD_DEFS } from '../content/cards';
import { PixelSprite, UnitArt } from './UnitArt';
import { cannonSprite, frogSprite, iconSprite, logoSprite, suitSprite, SUIT_COLOR, towerSprite } from './sprites';

export interface TowerArtProps { team: Team; angle: number; hpPct: number; firing: boolean; sunglasses?: boolean; hat?: boolean; tie?: boolean; lanyard?: boolean; monocle?: boolean; emoting?: boolean }

export const TowerArt = memo(function TowerArt({ team, angle, hpPct, firing, sunglasses, hat, tie, lanyard, monocle, emoting }: TowerArtProps) {
  const sp = towerSprite(team, { hat, sunglasses, tie, lanyard, monocle, cracked: hpPct < 0.5, emoting });
  return (
    <div className="tower-art">
      <PixelSprite sprite={sp} className={emoting ? 'king-emote' : ''} />
      <div className="cannon-pivot" style={{ transform: `rotate(${angle}deg)` }}>
        <PixelSprite sprite={cannonSprite(team)} className={`cannon ${firing ? 'cannon-recoil' : ''}`} />
      </div>
    </div>
  );
});

const Icon = ({ name, size }: { name: string; size: number | string }) => (
  <span className="px-icon" style={{ width: size, height: size }}><PixelSprite sprite={iconSprite(name)} /></span>
);
export const GemIcon = ({ size = 18 }: { size?: number }) => <Icon name="gem" size={size} />;
export const RpIcon = ({ size = 18 }: { size?: number }) => <Icon name="rp" size={size} />;
export const ElixirIcon = ({ size = 18 }: { size?: number }) => <Icon name="elixir" size={size} />;
export const ShardIcon = ({ size = 18 }: { size?: number }) => <Icon name="shard" size={size} />;
export const StarIcon = ({ size = 14, color }: { size?: number; color?: string }) => (
  <span className="px-icon star" style={{ width: size, height: size, filter: color && color !== '#E0A800' ? `drop-shadow(0 0 0 ${color})` : undefined }}>
    <PixelSprite sprite={iconSprite('star')} style={color ? { filter: color === '#9B4DCA' ? 'hue-rotate(220deg) saturate(1.4)' : color === '#1C5FD4' ? 'hue-rotate(160deg) saturate(1.6) brightness(.9)' : undefined } : undefined} />
  </span>
);
export const MineIcon = ({ size = 100 }: { size?: number | string }) => <Icon name="mine" size={size} />;
export const FlagIcon = ({ size = 100, foe = false }: { size?: number | string; foe?: boolean }) => <Icon name={foe ? 'flagFoe' : 'flag'} size={size} />;
export const LogoMark = ({ size = 22 }: { size?: number }) => <span className="px-icon logo" style={{ width: size * 1.33, height: size }}><PixelSprite sprite={logoSprite()} /></span>;

export function WeatherIcon({ kind, size = 26 }: { kind: WeatherKind; size?: number }) {
  return <Icon name={{ clear: 'sun', tide: 'wave', eclipse: 'eclipse', acid: 'acid' }[kind]} size={size} />;
}

export function FrogArt({ hunger, crying, eating }: { hunger: number; crying: boolean; eating?: boolean }) {
  const mood = hunger > 60 ? 'happy' : hunger > 25 ? 'meh' : 'sad';
  return (
    <div className={`frog-screen ${crying ? 'crying' : ''}`}>
      <PixelSprite sprite={frogSprite(mood, crying, !!eating)} />
      <span className="frog-tag">ESF-01</span>
    </div>
  );
}

export function SpellArt({ id }: { id: CardId }) {
  const name = id === 'cherry' ? 'cherry' : id === 'unoPlus4' ? 'uno4' : id === 'unoReverse' ? 'uno' : null;
  if (!name) return null;
  return <div className="spell-art"><PixelSprite sprite={iconSprite(name)} /></div>;
}

export function CardArt({ id }: { id: CardId }) {
  const def = CARD_DEFS[id];
  if (id === 'cherry' || id === 'unoReverse' || id === 'unoPlus4') return <SpellArt id={id} />;
  if (id === 'otters') {
    return (
      <div className="otter-pair">
        <div><UnitArt kind="otter" team="blue" hand="r" /></div>
        <div><UnitArt kind="otter" team="blue" hand="l" /></div>
      </div>
    );
  }
  if (def.unit) return <UnitArt kind={def.unit} team="blue" />;
  return null;
}

export function SuitGlyph({ suit, size = 14 }: { suit: PlayingCard['suit']; size?: number }) {
  return <span className="px-icon suit" style={{ width: size, height: size }}><PixelSprite sprite={suitSprite(suit)} /></span>;
}
export const suitColor = (s: PlayingCard['suit']) => SUIT_COLOR[s];
