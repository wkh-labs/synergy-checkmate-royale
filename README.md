# SYNERGY CHECKMATE ROYALE™: MINES, WHALES, GACHA & TAXES (Enterprise Edition v9.4-rc2)

Chess × Clash Royale × Plants vs. Zombies × Minesweeper × Balatro × UNO × Tetris × marine biology × federal tax law,
on one 8×10 board. Satire. Zero real-money billing, zero external image or audio files.

## Run
```bash
npm install
npm run dev        # http://localhost:5178
npm run build      # typecheck + production bundle in dist/
npm run preview    # serve dist/
```

## Architecture
| Layer | Path | Notes |
|---|---|---|
| Simulation | `src/sim/` | Deterministic, fixed 100 ms tick (`engine.ts`), seeded RNG, atomic actions (`actions.ts`), chess legality (`chess.ts`), poker eval (`poker.ts`), shared mutations (`mechanics.ts`). No DOM, no timers. |
| Content | `src/content/` | Unit stats, cards, gacha rates, 20 tech nodes (each `apply()` mutates a sim modifier), waves, weather, jokers, store, battle pass, 10-chapter manual. |
| Meta / persistence | `src/meta/` | Versioned `localStorage` envelope (`SCR-PROFILE` v3), sanitizer, migration, corrupt-save backup, synchronous all-or-nothing `transact()` (no double claims, no NaN, no negatives). |
| Audio | `src/audio/` | Web Audio synth for every SFX + elevator-music loop. Starts only after a user gesture. |
| Art | `src/art/` | Inline SVG for all units, towers (rotating cannons), currencies, cards, frog, weather. |
| UI | `src/ui/` | `controller.ts` drives the sim from `requestAnimationFrame` (accumulator) and drains sim events; React renders with CSS transitions for smooth motion. |
| Styles | `src/styles/` | Design tokens first (`tokens.css`), then base/layout/board/panels/modals. |

## Online play (2 players)
Peer-to-peer over WebRTC (PeerJS). The public PeerJS broker only introduces the two browsers; game traffic goes directly between them.
1. Host: **🌐 ONLINE PLAY → HOST A ROOM**, optional password, share the 6-character code.
2. Guest: **JOIN A ROOM**, enter code + password.
3. Host: **START ONLINE MATCH**. Host = Blue (authoritative simulation), guest = Red (board shown flipped).

The password is verified by the host via a salted SHA-256 proof, so it never crosses the wire. Dropped connections freeze the match until the guest
rejoins (or the host claims a forfeit). Strict NATs/VPNs can block direct WebRTC connections (no TURN relay is configured).

## Controls
L-click fog: reveal · R-click fog: Red Flag · click your chess piece → click a highlighted move · `1–4` or click a card → click a tile ·
click Ocean: fishing · click IRS agent: bribe · `← →` steer / `↑` rotate / `↓` drop the Tetromino · `Esc`: cancel / pause.
The manual (📖) hints at the rest.

## QA
* `node qa/run-qa.mjs` (dev server running): 95 end-to-end checks driving the real UI in headless Chromium.
* `node qa/run-online-qa.mjs` (dev server running): 36 two-browser checks over real WebRTC — rooms, passwords, play, disconnect/reconnect, results, rematch, forfeit.
* `npx esbuild qa/sim-smoke.ts --bundle --platform=node --outfile=/tmp/smoke.cjs && node /tmp/smoke.cjs`: full bot-played matches checking invariants (no NaN, no tile overlaps, elixir bounds).
* `VP=1280x720 QA_OUT=/tmp node qa/modals-small.mjs`: screenshots of the board and every modal at a given viewport.
