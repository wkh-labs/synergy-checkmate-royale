import { createContext, useContext } from 'react';
import type { GameController } from './controller';
import type { Profile } from '../meta/profile';
import type { CardId, LogEntry, MatchState } from '../sim/types';

export type ModalId = 'manual' | 'tech' | 'gacha' | 'store' | 'bp' | 'settings' | 'reset' | 'review' | null;

export interface Toast { id: number; text: string; tone: LogEntry['tone']; actions?: { label: string; onClick: () => void; tone?: string }[]; sticky?: boolean; title?: string }

export interface UiApi {
  openModal: (m: ModalId) => void;
  toast: (text: string, tone?: LogEntry['tone'], extra?: Partial<Toast>) => number;
  dismissToast: (id: number) => void;
  selectCard: (i: number | null) => void;
  selectedCard: number | null;
  selectedCardId: CardId | null;
  selectedUnit: number | null;
  openFishing: () => void;
  openFakeAd: (reason: 'elixir' | 'hourly') => void;
  compact: boolean;
  stockfish: boolean;
  ceoMode: boolean;
  onUptimeClick: () => void;
  onCopyrightClick: () => void;
  hovered: { kind: string; id: number } | null;
}

export interface Ctx { ctl: GameController; s: MatchState; profile: Profile; ui: UiApi }
export const GameCtx = createContext<Ctx | null>(null);
export function useGame(): Ctx {
  const c = useContext(GameCtx);
  if (!c) throw new Error('GameCtx missing');
  return c;
}
