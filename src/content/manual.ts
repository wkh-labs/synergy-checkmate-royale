// "THE 400-PAGE OFFICIAL SURVIVAL & COMPLIANCE MANUAL" (abridged to 10 chapters for legal reasons)
export interface ManualSection { h: string; p: string[]; ascii?: string; diagram?: 'board' | 'chess' | 'poker' | 'whale' | 'tetris' | 'rates' }
export interface ManualChapter { id: string; title: string; pages: string; sections: ManualSection[] }

export const MANUAL: ManualChapter[] = [
  {
    id: 'onboarding', title: '1. Onboarding & Core Values', pages: 'pp. 1–38',
    sections: [
      { h: '1.1 Welcome, Associate', p: ['Congratulations on your placement at SynergyCheckers Corp. You have been assigned to Board_Prod, an 8×10 battlefield where Chess, Clash Royale, Plants vs. Zombies, Minesweeper, Balatro, UNO, Tetris, marine biology and federal tax law have been merged for maximum shareholder value.', 'Your objective: decommission the Red King Tower (2000 HP, top center) before the Blue King Tower (2000 HP, bottom center) is decommissioned. If the 4:00 fiscal clock expires, the King with the higher HP percentage is promoted. Ties are sent to mediation.'] },
      { h: '1.2 Core Values', p: ['SYNERGY. LEVERAGE. FROG WELLNESS. Every system interlocks: captures and mine clears draw Poker cards; Poker multiplies all damage; whales flood tiles, which enable fishing, which bribes Pawns; Elixir hoarding triggers the IRS; PEACOIN crashes cause Sunflower strikes.'] },
      { h: '1.4 Online Synergy (Multiplayer)', p: ['Press 🌐 ONLINE PLAY in the top bar. The host picks HOST A ROOM, sets an optional password, and shares the 6-character room code. The guest picks JOIN A ROOM and enters the code and password. When both associates are present, the host presses START ONLINE MATCH.', 'The host plays Blue, the guest plays Red; each sees their own King at the bottom of the screen. Each side has its own Elixir, deck, poker hand, Jokers, frog, stock portfolio, IRS file and tech tree. Zombie waves are issued to both Kings equally. The falling Tetromino alternates steering rights between players. Online matches cannot be paused, and cheat codes are disabled. If a connection drops, the match freezes until the guest rejoins with the same code and password; the host may instead claim a forfeit victory.'] },
      { h: '1.3 Controls at a Glance', p: [], ascii: 'L-CLICK  fog tile ........ reveal (Minesweeper)\nR-CLICK  fog tile ........ plant / remove Red Flag\nL-CLICK  your chess piece  select → click a highlighted move\n1–4 / click card ........ select card → click a tile to deploy\nL-CLICK  ocean tile ...... open Fishing Minigame\nL-CLICK  IRS agent ....... bribe (2 Elixir)\n← → ↑(rotate) ↓(drop) ... steer the falling Tetromino\nESC ..................... cancel / close / pause' },
    ],
  },
  {
    id: 'battlefield', title: '2. The Battlefield', pages: 'pp. 39–77',
    sections: [
      { h: '2.1 Topography', p: ['Rows are ranked 10 (top, enemy) to 1 (bottom, you). The middle six ranks (3–8) begin under Windows 95 Minesweeper fog containing ~14 mines. Your deployment jurisdiction is ranks 1–5 on revealed, unoccupied tiles.', 'Tile states: Grass (nominal), Fog (unrevealed), Crater (scorched by a mine; slows walkers 40%), Flooded Ocean (drowns non-aquatic units for 10 HP/s), Tetris Block (wall, 300 HP, edible by zombies).'], diagram: 'board' },
      { h: '2.2 King Towers', p: ['Both Kings carry an auto-cannon (range 4 tiles, Chebyshev). The Red cannon deals 62 per shot to your units; the Blue cannon deals 58 per shot to theirs. Cannons rotate toward their current target. The HEE HEE HEE HAW button operates the Blue King\'s emote apparatus. It has no tactical value and is therefore our most-used feature.'] },
      { h: '2.3 Minesweeper Compliance', p: ['Numbers report adjacent mines. Revealing a 0 flood-fills automatically. Unflagged mines explode on ANY unit (3×3, 260 dmg) and leave a crater. Red Flags convert a mine into a friendly trap: it detonates only on enemy Zombies and enemy chess pieces (240 dmg to enemies only). Your pieces cannot move onto flagged tiles. Flag budget: 16.', 'Enemies cannot see mines. This is the single most important competitive advantage the company has.'] },
    ],
  },
  {
    id: 'chess', title: '3. Chess Compliance (FIDE-SYNERGY)', pages: 'pp. 78–131',
    sections: [
      { h: '3.1 Legal Moves', p: ['Pawn (1⚗): 1 forward (2 from ranks 1–2), captures diagonally forward, promotes to Queen on rank 10. Knight (3⚗): L-leaps over everything — mines, walls, whales. Bishop (3⚗): diagonals. Rook (5⚗): orthogonals. Every piece has a 2.5s move cooldown, shown as a ring.', 'Fog does not block sliding. Landing on an unrevealed tile reveals it — and if it was a mine, you have just learned something.'], diagram: 'chess' },
      { h: '3.2 Captures vs. Auto-Combat', p: ['Chess-on-chess captures are instant (rules are rules). Capturing a non-chess unit (e.g., a Buckethead) deals the piece\'s Capture Power instead; if the target survives, your piece stays home. Moving onto an enemy King tile deals 30% of Capture Power to the tower ("check") and doubles that piece’s next cooldown (recoil). Plants and otters fight automatically; chess pieces never move without you. Enemy chess pieces are moved by an AI that is confident but cannot see mines.'] },
    ],
  },
  {
    id: 'botany', title: '4. Botanical Assets (PvZ)', pages: 'pp. 132–170',
    sections: [
      { h: '4.1 Plants', p: ['Sunflower (2⚗, Deprecated): +1 Elixir every 6s. Unionized. Peashooter (3⚗): fires up its column; peas striking the Red King\'s columns (d–e) damage the tower. Wall-nut (2⚗): 520 HP blocker; counts toward Tetris line clears. Cherry Bomb (4⚗): 3×3 blast for 320, and safely defuses any mines in radius (each defusal draws a Poker card).'] },
      { h: '4.2 Hostile Workforce', p: ['The Red King spawns Basic, Conehead and Buckethead Zombies plus enemy Pawns, Knights and Bishops across 12 scheduled waves, followed by unscheduled overtime. Zombies walk down their lane, chew through anything in front of them, then pivot toward your King.'] },
    ],
  },
  {
    id: 'marine', title: '5. Marine Resources', pages: 'pp. 171–214',
    sections: [
      { h: '5.1 Tactical Blue Whale (8⚗)', p: ['Lands on a 4×2 area anywhere except a King. Enemies underneath are crushed; your units are relocated; mines and blocks are destroyed. The footprint and its 1-tile ring become Flooded Ocean. On death: WHALE FALL (+4 Elixir).'], diagram: 'whale' },
      { h: '5.2 River Otters (2⚗)', p: ['Deploy as a hand-holding pair on two adjacent tiles. Aquatic (drown-immune). Every 4s each otter flags one mine within 2 tiles. If one otter dies, the survivor enters an Unscheduled Bereavement Period (John Wick Mode): 3× attack speed, red eyes, no HR follow-up.'] },
      { h: '5.3 Fishing', p: ['Click any Ocean tile to open the vertical fishing bar. Hold to raise the catch zone, keep the fish inside until the meter fills. Success: +2 Elixir and the most advanced enemy Pawn is bribed with the fish and defects to your side. 8s cooldown.'] },
    ],
  },
  {
    id: 'cards', title: '6. Card-Shark Division', pages: 'pp. 215–262',
    sections: [
      { h: '6.1 Balatro Poker', p: ['Your 5-card hand draws on captures, tile clears, mine defusals and flag detonations. Select cards (or none = all) and press SCORE HAND. The hand is evaluated, then CHIPS × MULT is tallied sequentially. Damage multiplier = 1 + score/150 (cap ×8) applied to ALL friendly damage for 10s, starting after the reveal completes (~1.9s).'], diagram: 'poker' },
      { h: '6.2 UNO Division', p: ['UNO Reverse (3⚗): swaps ownership of 2 random units — one of yours, one of theirs. UNO +4 (4⚗): hires 4 Pawns for you and 4 Zombies for them. HR could not tell them apart.'] },
      { h: '6.3 Jokers (4⚗ each, 3 slots)', p: ['Soggy Bishop: +1 Mult per 3 Ocean tiles; your Bishops become aquatic. Offshore Sunflower: Sunflowers immune to strikes; every 3rd cycle pays +1 bonus Elixir. Otter Union: +20 Chips per living otter; otters +50% attack. Lay off a Joker for +2 Elixir severance.'] },
    ],
  },
  {
    id: 'treasury', title: '7. Treasury, Law & Uninvited Guests', pages: 'pp. 263–301',
    sections: [
      { h: '7.1 Stock Exchange', p: ['PEACOIN, WHALE and BRAINZ trade in Elixir. BUY at the ask, SELL at the bid. If PEACOIN falls below -20% of its open, all Sunflowers go ON STRIKE (8s, picket signs provided). Whale deployments pump WHALE; Whale Falls dump it. Zombie spawns pump BRAINZ; zombie deaths dump it. Sale proceeds above the 10 Elixir cap are wired offshore as Gems.'] },
      { h: '7.2 IRS Tax Audit', p: ['Holding 9+ Elixir for 7 consecutive seconds stamps a giant AUDIT and dispatches an IRS Agent toward your King. On arrival it seizes 30% of your Elixir. Defeat it, or click it to bribe it for 2 Elixir. A Tax-Compliant Wall-nut on the board prevents audits entirely.'] },
      { h: '7.3 OBJECTION!', p: ['45s cooldown. A courtroom flash freezes combat for 1 second and jails the highest-HP enemy for 8 seconds. Jailed units cannot move or attack.'] },
    ],
  },
  {
    id: 'facilities', title: '8. Facilities: Tetris, Frog & Weather', pages: 'pp. 302–339',
    sections: [
      { h: '8.1 Falling Tetrominoes', p: ['Every 25s a Tetromino falls from the top. Steer it with ← → (rotate ↑, hard-drop ↓) or the HUD buttons. It lands on Kings, blocks, whales or the bottom edge — not on units. Enemies underneath are compacted; your units are relocated. Complete a full horizontal row of Tetris blocks and Wall-nuts (King tiles count as filled) for a TETRIS LINE CLEAR: enemies and mines in that row and its neighbours are vaporized, +3 Elixir, +200 Gems.'], diagram: 'tetris' },
      { h: '8.2 Emotional Support Frog', p: ['Hunger drains continuously. FEED opens a corporate confirmation: [Approve] feeds immediately; [Submit Ticket] feeds in 10 business seconds. At 0% the frog cries and the battlefield dims 35% until fed. This is not a metaphor.'] },
      { h: '8.3 Weather (rotates every 30s)', p: ['Clear Skies → High Tide (edge columns flood, aquatic +25%) → Solar Eclipse (Sunflowers produce nothing, zombies +25% speed) → Acid Rain (all units -3 HP/s, blocks erode, PEACOIN volatile).'] },
    ],
  },
  {
    id: 'rnd', title: '9. Research & Development', pages: 'pp. 340–371',
    sections: [
      { h: '9.1 Tech Tree', p: ['20 nodes across Warfare, Marine, Finance and Forbidden. Each costs Research Points (30/60/100/160/250 by tier) and requires its predecessor. Every node modifies a live simulation parameter the moment it is unlocked — e.g., Tactical Rook Wheels sets the Rook cooldown to 1.2s, Too Big To Fail lets the Blue King survive one lethal hit at 1 HP, Minesweeper X-Ray renders mines through fog.'] },
      { h: '9.2 Research Funding', p: ['RP sources: Per-Second Reward (+1/s), enemy kills (+1), defusals & flag detonations (+2), Tetris clears (+10), match completion (+15 to +50), Battle Pass rewards.'] },
    ],
  },
  {
    id: 'ethics', title: '10. Monetization Ethics & Appendices', pages: 'pp. 372–400',
    sections: [
      { h: '10.1 Gacha Drop-Rate Disclosure', p: ['3★ 79.0% (Soggy Pawn, Intern Peashooter, Tax-Compliant Wall-nut, Mildly Annoyed Otter) · 4★ 18.0% (CEO Sunflower, Tactical Dolphin, Lawyer Bishop, Crypto-Bro Knight) · 5★ SSR 3.0% (Cyber-Otter Prime, Tax-Exempt Empress Queen, Orbital Blue Whale EX, Golden Giga-Peashooter). Pity: the 10th consecutive pull without a 5★ is guaranteed 5★. Duplicates convert to Shards (5/20/100) used for Ascension. Up to 3 units may be equipped into your deck.'], diagram: 'rates' },
      { h: '10.2 Rewards & Store', p: ['Per-Second (+5 Gems, +1 RP, resets every second), Per-Minute (+150 Gems + a Poker card), Hourly (+800 Gems, or skip via a 3-second fake ad), Daily Login (Day 1: 1,600 Gems — exactly one 10-pull). The SYNERGY STORE sells fictional packs with fictional receipts. No real money can be charged. "Remove Ads" increases ads. This is disclosed here, on page 391, where nobody reads.'] },
      { h: 'Appendix Q: Unexplained Phenomena (Do Not Investigate)', p: ['Employees report that typing the name of a certain fish-themed chess engine — or the most irresponsible opening in chess — summons an evaluation bar of questionable integrity.', 'Typing the name of a large marine mammal has, on occasion, resulted in one arriving. Typing a common description of tax crimes is strongly discouraged and will be reported. Typing a certain French pawn capture invokes "holy hell".', 'Status-page uptime is not a button. Please stop clicking it (five times). The copyright notice is likewise not a button (three times).'] },
    ],
  },
];

export const TLDR = 'TL;DR: Click stuff & pray. Reveal fog, flag mines, deploy cards, move chess pieces, score poker hands, feed the frog, don\'t hoard Elixir, click OBJECTION! when scared. Destroy the Red King.';
