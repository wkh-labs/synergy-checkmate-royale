// Unit artwork: pixel sprites rendered from the sprite engine.
import { memo } from 'react';
import type { Team, UnitKind } from '../sim/types';
import { unitSprite, whaleSprite, type SpriteRef } from './sprites';

export function PixelSprite({ sprite, className = '', style }: { sprite: SpriteRef; className?: string; style?: React.CSSProperties }) {
  return (
    <div
      className={`px-sprite ${sprite.frames > 1 ? 'anim2' : ''} ${className}`}
      style={{ backgroundImage: `url(${sprite.url})`, backgroundSize: `${sprite.frames * 100}% 100%`, ...style }}
      aria-hidden
    />
  );
}

export function WhaleArt({ team, orbital }: { team: Team; orbital?: boolean; sad?: boolean }) {
  return <PixelSprite sprite={whaleSprite(team, !!orbital)} className="whale-sprite" />;
}

export interface UnitArtProps { kind: UnitKind; team: Team; promoted?: boolean; dmg?: number; striking?: boolean; bereaved?: boolean; hand?: 'l' | 'r' | null }

export const UnitArt = memo(function UnitArt({ kind, team, promoted, dmg = 0, striking, bereaved, hand }: UnitArtProps) {
  if (kind === 'whale' || kind === 'orbitalWhale') return <WhaleArt team={team} orbital={kind === 'orbitalWhale'} />;
  return <PixelSprite sprite={unitSprite(kind, team, { promoted, dmg, striking, bereaved, hand })} />;
});
