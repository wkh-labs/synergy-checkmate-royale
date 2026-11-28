import { createContext, useContext } from 'react';
import type { GameController } from './controller';
import type { Profile } from '../meta/profile';
import type { CardId, LogEntry, MatchState, PlayerState, Team } from '../sim/types';
import type { ActionResult } from '../sim/actions';

export type ModalId = 'manual' | 'tech' | 'gacha' | 'store' | 'bp' | 'settings' | 'reset' | 'review' | 'online' | null;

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
  /** dispatch a sim action for the local player; failures are toasted automatically */
  run: (name: string, ...args: unknown[]) => Promise<ActionResult>;
}

export interface Ctx { ctl: GameController; s: MatchState; profile: Profile; ui: UiApi; team: Team; me: PlayerState }
export const GameCtx = createContext<Ctx | null>(null);
export function useGame(): Ctx {
  const c = useContext(GameCtx);
  if (!c) throw new Error('GameCtx missing');
  return c;
}
