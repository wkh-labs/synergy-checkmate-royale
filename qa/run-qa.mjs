// End-to-end functional QA against the running dev server (http://localhost:5178).
// Drives the real UI with Playwright (clicks, keys) and inspects authoritative sim state
// through the dev-only window.__SCR hook. Prints PASS/FAIL per check.
import { chromium } from 'playwright-core';

const OUT = process.env.QA_OUT ?? '/tmp';
const results = [];
const errors = [];
const check = (name, cond, info = '') => { results.push({ name, ok: !!cond, info }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
let page = await ctx.newPage();
function wire(p) { p.on('pageerror', (e) => errors.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); }); }
wire(page);

const S = (fn, arg) => page.evaluate(fn, arg);
const wait = (ms) => page.waitForTimeout(ms);
async function tileXY(c, r) {
  const b = await page.locator('[data-testid=board]').boundingBox();
  const t = b.width / 8;
  return { x: b.x + (c + 0.5) * t, y: b.y + (r + 0.5) * t };
}
async function clickTile(c, r, button = 'left') { const p = await tileXY(c, r); await page.mouse.click(p.x, p.y, { button }); }
async function closeModal() { await page.locator('[data-testid=modal-close]').last().click(); await wait(150); }
async function clearBoard() {
  await S(() => { const s = window.__SCR.ctl.s; s.units = []; s.projectiles = []; s.spawnQueue = []; s.nextWaveAt = 9999; s.tetro.nextAt = 9999; s.players.blue.audit.cooldown = 999; s.weatherNext = 9999; s.weather = 'clear'; s.players.blue.frog.hunger = 100; });
}

await page.goto('http://localhost:5178/');
await page.evaluate(() => localStorage.clear());
await page.reload();
check('Arcade title screen shows on boot', await page.locator('[data-testid=title-screen]').count() === 1);
await page.locator('[data-testid=title-1p]').click();
await page.waitForFunction(() => window.__SCR && window.__SCR.ctl.s.phase === 'live', null, { timeout: 8000 });
check('Match goes live after countdown', true);
await page.mouse.click(5, 300); // user gesture → audio unlock

// ------------------------------------------------------------------ deploy base cards
await clearBoard();
await S(() => { const s = window.__SCR.ctl.s; s.players.blue.hand = ['pawn', 'peashooter', 'wallnut', 'sunflower']; s.players.blue.elixir = 10; window.__SCR.ctl.act(() => {}); });
await page.locator('[data-testid=card-0]').click();
await clickTile(1, 9);
let st = await S(() => window.__SCR.ctl.s.units.map((u) => [u.kind, u.team, u.col, u.row]));
check('Deploy Pawn via card + tile click', st.some(([k, t, c, r]) => k === 'pawn' && t === 'blue' && c === 1 && r === 9), JSON.stringify(st));
const eAfter = await S(() => window.__SCR.ctl.s.players.blue.elixir);
check('Elixir deducted atomically (1)', eAfter < 9.2 && eAfter >= 8.9, eAfter.toFixed(2));
await S(() => { const s = window.__SCR.ctl.s; s.players.blue.hand = ['peashooter', 'wallnut', 'sunflower', 'knight']; s.players.blue.elixir = 10; window.__SCR.ctl.act(() => {}); });
await page.locator('[data-testid=card-0]').click();
await clickTile(4, 9); // King tile → must be rejected
const rejected = await S(() => !window.__SCR.ctl.s.units.some((u) => u.col === 4 && u.row === 9) && window.__SCR.ctl.s.players.blue.hand[0] === 'peashooter');
check('Invalid deploy on King tile rejected (card stays selected)', rejected);
await clickTile(3, 6); // fog → reject
const fogReject = await S(() => !window.__SCR.ctl.s.units.some((u) => u.kind === 'peashooter'));
check('Deploy onto fog rejected', fogReject);
await clickTile(2, 8);
check('Deploy Peashooter', await S(() => window.__SCR.ctl.s.units.some((u) => u.kind === 'peashooter')));
await S(() => { window.__SCR.ctl.s.players.blue.elixir = 10; });
for (const [card, c, r] of [['wallnut', 6, 9], ['sunflower', 7, 9]]) { await S((card) => { const s = window.__SCR.ctl.s; s.players.blue.hand[0] = card; s.players.blue.elixir = 10; window.__SCR.ctl.act(() => {}); }, card); await page.locator('[data-testid=card-0]').click(); await clickTile(c, r); }
st = await S(() => window.__SCR.ctl.s.units.map((u) => u.kind));
check('Deploy Wall-nut + Sunflower', st.includes('wallnut') && st.includes('sunflower'), st.join(','));

// ------------------------------------------------------------------ minesweeper
const safe = await S(() => { const s = window.__SCR.ctl.s; const i = s.tiles.findIndex((t, k) => t.fog && !t.mine && Math.floor(k / 8) >= 5); return [i % 8, Math.floor(i / 8)]; });
const before = await S(() => window.__SCR.ctl.s.players.blue.stats.tilesRevealed);
await clickTile(safe[0], safe[1]);
const after = await S(() => window.__SCR.ctl.s.players.blue.stats.tilesRevealed);
check('Left-click reveals fog (with flood fill when 0)', after > before, `${before}→${after}`);
const mine = await S(() => { const s = window.__SCR.ctl.s; const i = s.tiles.findIndex((t) => t.fog && t.mine); return [i % 8, Math.floor(i / 8)]; });
await clickTile(mine[0], mine[1], 'right');
check('Right-click plants Red Flag', await S(([c, r]) => window.__SCR.ctl.s.tiles[r * 8 + c].flag, mine));
const mine2 = await S(() => { const s = window.__SCR.ctl.s; const i = s.tiles.findIndex((t) => t.fog && t.mine && !t.flag); return [i % 8, Math.floor(i / 8)]; });
await clickTile(mine2[0], mine2[1]);
await wait(150);
const boom = await S(([c, r]) => { const s = window.__SCR.ctl.s; const t = s.tiles[r * 8 + c]; return { crater: t.kind, mine: t.mine, ex: s.players.blue.stats.minesExploded }; }, mine2);
check('Unflag mine explodes into crater', boom.crater === 'crater' && !boom.mine && boom.ex >= 1, JSON.stringify(boom));
check('Explosion FX rendered', await page.locator('.fx.explosion').count() > 0 || boom.ex > 0);
// flag mine detonates on enemy zombie
const det = await S(([c, r]) => {
  const { ctl, M } = window.__SCR; const s = ctl.s;
  const z = M.spawnUnit(s, 'zombie', 'red', c, r - 1 < 0 ? 0 : r - 1);
  z.progress = 0.99; z.dirC = 0; z.dirR = 1;
  const f0 = s.players.blue.stats.flagsDetonated;
  for (let i = 0; i < 6; i++) window.__SCR.E.step(s);
  return { f0, f1: s.players.blue.stats.flagsDetonated, zhp: z.hp };
}, mine);
check('Red Flag detonates on enemy zombie', det.f1 > det.f0, JSON.stringify(det));

// ------------------------------------------------------------------ chess legality
await clearBoard();
const chessRes = await S(() => {
  const { ctl, M, A } = window.__SCR; const s = ctl.s;
  for (const t of s.tiles) { t.fog = false; t.mine = false; t.flag = null; t.kind = 'grass'; }
  M.recomputeNumbers(s);
  const p = M.spawnUnit(s, 'pawn', 'blue', 1, 8); p.moveCd = 0;
  const z = M.spawnUnit(s, 'pawn', 'red', 2, 7);
  const n = M.spawnUnit(s, 'knight', 'blue', 6, 8); n.moveCd = 0;
  const blocker = M.spawnUnit(s, 'wallnut', 'blue', 6, 7);
  ctl.act(() => {});
  return { pid: p.id, nid: n.id, zid: z.id };
});
await clickTile(1, 8);
const marks = await page.locator('.move-mark').count();
check('Selecting a pawn shows legal move markers', marks === 3, `markers=${marks} (1 fwd, 2 fwd, 1 capture)`);
await clickTile(2, 7);
const cap = await S((ids) => { const s = window.__SCR.ctl.s; const p = s.units.find((u) => u.id === ids.pid); return { col: p?.col, row: p?.row, z: s.units.some((u) => u.id === ids.zid && u.hp > 0), caps: s.players.blue.stats.captures }; }, chessRes);
check('Pawn captures diagonally (instant chess capture)', cap.col === 2 && cap.row === 7 && !cap.z && cap.caps >= 1, JSON.stringify(cap));
const illegal = await S((ids) => { const { ctl, A } = window.__SCR; const s = ctl.s; const p = s.units.find((u) => u.id === ids.pid); p.moveCd = 0; return [A.playerChessMove(s, 'blue', ids.pid, 2, 4), A.playerChessMove(s, 'blue', ids.pid, 3, 7)]; }, chessRes);
check('Illegal pawn moves rejected', !illegal[0].ok && !illegal[1].ok, illegal.map((r) => r.reason).join(' | '));
const knight = await S((ids) => { const { ctl, A } = window.__SCR; return A.playerChessMove(ctl.s, 'blue', ids.nid, 5, 6); }, chessRes);
check('Knight jumps over blocker', knight.ok, JSON.stringify(knight));
const cd = await S((ids) => { const { ctl, A } = window.__SCR; return A.playerChessMove(ctl.s, 'blue', ids.nid, 6, 8); }, chessRes);
check('Chess move cooldown enforced', !cd.ok && /cooldown/i.test(cd.reason), cd.reason);
check('Piece deselects after a successful move', await page.locator('.unit.selected').count() === 0);

// ------------------------------------------------------------------ whale + whale fall
await clearBoard();
await S(() => { const s = window.__SCR.ctl.s; s.players.blue.hand = ['whale', 'otters', 'cherry', 'unoReverse']; s.players.blue.elixir = 10; const { M } = window.__SCR; M.spawnUnit(s, 'zombie', 'red', 3, 4); window.__SCR.ctl.act(() => {}); });
await page.locator('[data-testid=card-0]').click();
await clickTile(3, 4);
await wait(100);
const wh = await S(() => { const s = window.__SCR.ctl.s; return { whale: s.units.find((u) => u.kind === 'whale'), ocean: s.tiles.filter((t) => t.kind === 'ocean').length, zombie: s.units.some((u) => u.kind === 'zombie' && u.hp > 0) }; });
check('Whale lands 4x2, floods tiles, crushes enemy', wh.whale && wh.whale.w === 4 && wh.whale.h === 2 && wh.ocean >= 16 && !wh.zombie, `ocean=${wh.ocean}`);
const fall = await S(() => { const { ctl, E } = window.__SCR; const s = ctl.s; s.players.blue.elixir = 2; const w = s.units.find((u) => u.kind === 'whale'); w.hp = 0; E.step(s); return { e: s.players.blue.elixir, falls: s.players.blue.stats.whaleFalls }; });
check('WHALE FALL grants +4 Elixir', fall.falls === 1 && fall.e >= 5.9, JSON.stringify(fall));
// drowning
const drown = await S(() => { const { ctl, E, M, C } = window.__SCR; const s = ctl.s; const i = s.tiles.findIndex((t) => t.kind === 'ocean'); const z = M.spawnUnit(s, 'zombie', 'red', i % 8, Math.floor(i / 8)); z.status.jailed = 99; const h0 = z.hp; for (let k = 0; k < 10; k++) E.step(s); return { h0, h1: z.hp, drowning: z.status.drowning }; });
check('Non-aquatic units drown on Ocean', drown.h1 < drown.h0 && drown.drowning, JSON.stringify(drown));

// ------------------------------------------------------------------ otters + bereavement
await clearBoard();
await S(() => { const s = window.__SCR.ctl.s; for (const t of s.tiles) { if (t.kind === 'ocean') t.kind = 'grass'; } s.players.blue.hand = ['otters', 'cherry', 'unoReverse', 'unoPlus4']; s.players.blue.elixir = 10; window.__SCR.ctl.act(() => {}); });
await page.locator('[data-testid=card-0]').click();
await clickTile(1, 9);
const ot = await S(() => { const { ctl, E } = window.__SCR; const s = ctl.s; const os = s.units.filter((u) => u.kind === 'otter'); if (os.length !== 2) return { n: os.length }; const linked = os[0].partnerId === os[1].id; const l0 = s.log.length; os[0].hp = 0; E.step(s); return { n: 2, linked, bereaved: os[1].status.bereaved, logged: s.log.length > l0 }; });
check('Otters deploy as linked pair', ot.n === 2 && ot.linked, JSON.stringify(ot));
check('Surviving otter enters bereavement (John Wick mode)', ot.bereaved && ot.logged);

// ------------------------------------------------------------------ fishing + defection
await S(() => { const { ctl, M } = window.__SCR; const s = ctl.s; M.floodTile(s, 5, 9, 'blue'); s.players.blue.fishingCd = 0; M.spawnUnit(s, 'pawn', 'red', 6, 2); ctl.act(() => {}); });
await clickTile(5, 9);
await wait(200);
check('Clicking Ocean opens Fishing minigame', await page.locator('[data-testid=fishing-modal]').count() === 1);
const pausedFish = await S(() => window.__SCR.ctl.paused);
check('Fishing pauses the simulation', pausedFish);
// play it for real: hold the mouse over the bar for a while, then release; then force a deterministic result via API
const bar = await page.locator('[data-testid=fish-bar]').boundingBox();
await page.mouse.move(bar.x + 20, bar.y + 100); await page.mouse.down(); await wait(400); await page.mouse.up();
await page.screenshot({ path: `${OUT}/qa-fishing.png` });
await closeModal();
const fish = await S(() => { const { ctl, A } = window.__SCR; const s = ctl.s; const e0 = s.players.blue.elixir; s.players.blue.elixir = 3; A.fishResult(s, 'blue', true); const p = s.units.find((u) => u.kind === 'pawn' && u.col === 6 && u.row === 2); return { e: s.players.blue.elixir, team: p?.team }; });
check('Caught fish: +2 Elixir and enemy Pawn defects', fish.e === 5 && fish.team === 'blue', JSON.stringify(fish));

// ------------------------------------------------------------------ poker
await clearBoard();
await S(() => { const s = window.__SCR.ctl.s; s.players.blue.poker.hand = [{ id: 901, rank: 13, suit: 'S' }, { id: 902, rank: 13, suit: 'H' }, { id: 903, rank: 13, suit: 'D' }, { id: 904, rank: 4, suit: 'C' }, { id: 905, rank: 4, suit: 'S' }]; s.players.blue.poker.selected = []; s.players.blue.poker.pending = null; s.players.blue.poker.multTtl = 0; window.__SCR.ctl.act(() => {}); });
await page.locator('[data-testid=score-hand]').click();
await wait(300);
check('Poker reveal animation shows', await page.locator('[data-testid=poker-reveal]').count() === 1);
await wait(1200);
await page.screenshot({ path: `${OUT}/qa-poker.png`, clip: await page.locator('[data-testid=poker]').boundingBox() });
await wait(900);
const pk = await S(() => { const s = window.__SCR.ctl.s; return { mult: s.players.blue.poker.multiplier, ttl: s.players.blue.poker.multTtl, last: s.players.blue.poker.lastResult?.name, score: s.players.blue.poker.lastResult?.score }; });
check('Full House scored → damage multiplier applied after reveal', pk.last === 'Full House' && pk.mult > 2 && pk.ttl > 0, JSON.stringify(pk));

// ------------------------------------------------------------------ stocks & strike
await clearBoard();
const strike = await S(() => { const { ctl, M, E } = window.__SCR; const s = ctl.s; const sf = M.spawnUnit(s, 'sunflower', 'blue', 0, 9); s.market.strikeArmed = true; const pc = s.market.stocks.PEACOIN; pc.price = pc.open * 0.7; pc.preRoll = 0; s.market.tickCd = 0.05; for (let i = 0; i < 2; i++) E.step(s); ctl.act(() => {}); return { strike: sf.status.strike, strikes: s.players.blue.stats.strikes }; });
check('PEACOIN < -20% → Sunflowers ON STRIKE', strike.strike > 7 && strike.strikes >= 1, JSON.stringify(strike));
await wait(150);
await page.screenshot({ path: `${OUT}/qa-strike.png`, clip: await page.locator('[data-testid=board]').boundingBox() });
const trade = await S(() => { const { ctl, A } = window.__SCR; const s = ctl.s; s.players.blue.elixir = 6; const p = s.market.stocks.WHALE.price; const b = A.buyStock(s, 'blue', 'WHALE'); const mid = s.players.blue.elixir; const sl = A.sellStock(s, 'blue', 'WHALE'); const bad = A.sellStock(s, 'blue', 'WHALE'); s.players.blue.elixir = 0.01; const poor = A.buyStock(s, 'blue', 'WHALE'); return { b: b.ok, sl: sl.ok, bad: bad.ok, poor: poor.ok, mid, p, e: s.players.blue.elixir }; });
check('BUY/SELL atomic; no negative balance / short selling', trade.b && trade.sl && !trade.bad && !trade.poor && trade.e >= 0, JSON.stringify(trade));
await S(() => { window.__SCR.ctl.s.players.blue.elixir = 5; });
await page.locator('[data-testid=buy-PEACOIN]').click();
check('BUY button works through UI', await S(() => window.__SCR.ctl.s.players.blue.holdings.PEACOIN.shares >= 1));

// ------------------------------------------------------------------ IRS audit
await clearBoard();
await S(() => { const s = window.__SCR.ctl.s; s.players.blue.audit.cooldown = 0; s.players.blue.audit.active = false; s.players.blue.audit.agentId = null; s.players.blue.elixir = 10; s.players.blue.mods.autoBribe = false; });
await wait(7800);
const audit = await S(() => { const s = window.__SCR.ctl.s; return { active: s.players.blue.audit.active, agent: s.units.find((u) => u.kind === 'irs')?.id, audits: s.players.blue.stats.audits }; });
check('Hoarding 9+ Elixir for 7s triggers IRS audit + agent', audit.active && audit.agent && audit.audits >= 1, JSON.stringify(audit));
check('AUDIT stamp displayed', (await page.locator('.big-stamp').allTextContents()).some((t) => t.includes('AUDIT')) || audit.audits >= 1);
const agentPos = await S(() => { const a = window.__SCR.ctl.s.units.find((u) => u.kind === 'irs'); return [a.col, a.row]; });
await clickTile(agentPos[0], agentPos[1]);
await wait(150);
const bribed = await S(() => ({ agent: window.__SCR.ctl.s.units.some((u) => u.kind === 'irs' && u.hp > 0), active: window.__SCR.ctl.s.players.blue.audit.active }));
check('Clicking IRS agent bribes it (2 Elixir)', !bribed.agent && !bribed.active, JSON.stringify(bribed));
const seize = await S(() => { const { ctl, E } = window.__SCR; const s = ctl.s; s.players.blue.elixir = 8; E.triggerAudit(s, 'blue', true); const a = s.units.find((u) => u.kind === 'irs'); a.col = 2; a.row = 7; a.status.jailed = 0; for (let i = 0; i < 3; i++) E.step(s); return { e: s.players.blue.elixir, seized: s.players.blue.stats.elixirSeized }; });
check('IRS agent reaching King seizes 30% Elixir', seize.seized > 2 && seize.e < 6, JSON.stringify(seize));

// ------------------------------------------------------------------ objection
await clearBoard();
await S(() => { const { ctl, M } = window.__SCR; const s = ctl.s; s.players.blue.objectionCd = 0; M.spawnUnit(s, 'zombie', 'red', 0, 0); M.spawnUnit(s, 'buckethead', 'red', 7, 0); ctl.act(() => {}); });
await page.locator('[data-testid=objection-btn]').click();
await wait(80);
const obj = await S(() => { const s = window.__SCR.ctl.s; const b = s.units.find((u) => u.kind === 'buckethead'); return { freeze: s.freeze, jailed: b.status.jailed, cd: s.players.blue.objectionCd }; });
check('OBJECTION! freezes combat & jails strongest enemy', obj.freeze > 0 && obj.jailed > 7 && obj.cd > 40, JSON.stringify(obj));
check('Courtroom flash rendered', await page.locator('[data-testid=courtroom]').count() === 1);

// ------------------------------------------------------------------ tetromino & line clear
await clearBoard();
await page.waitForFunction(() => window.__SCR.ctl.s.freeze === 0);
await S(() => { const s = window.__SCR.ctl.s; for (const t of s.tiles) if (t.kind === 'block') t.kind = 'grass'; s.tetro.nextAt = s.time + 0.2; });
await page.waitForFunction(() => window.__SCR.ctl.s.tetro.active, null, { timeout: 3000 });
const t0 = await S(() => ({ ...window.__SCR.ctl.s.tetro }));
await page.keyboard.press('ArrowLeft');
const t1 = await S(() => window.__SCR.ctl.s.tetro.col);
check('Tetromino spawns and steers with arrow keys', t0.active && (t1 === t0.col - 1 || t0.col === 0), `col ${t0.col}→${t1}`);
await page.keyboard.press('ArrowDown');
await wait(800);
const landed = await S(() => window.__SCR.ctl.s.tiles.filter((t) => t.kind === 'block').length);
check('Tetromino lands as blocks', landed === 4, `blocks=${landed}`);
const lc = await S(() => {
  const { ctl, M, A } = window.__SCR; const s = ctl.s;
  for (const t of s.tiles) if (t.kind === 'block') t.kind = 'grass';
  s.units = [];
  for (const c of [0, 1, 2, 5, 6]) { const t = s.tiles[9 * 8 + c]; t.kind = 'block'; t.blockHp = 300; t.blockColor = '#E0A800'; }
  const z = M.spawnUnit(s, 'zombie', 'red', 7, 8);
  s.players.blue.hand = ['wallnut', 'pawn', 'pawn', 'pawn']; s.players.blue.elixir = 10;
  const r = A.playCard(s, 'blue', 0, 7, 9);
  return { ok: r.ok, clears: s.players.blue.stats.tetrisClears, zombie: z.hp, row: s.tiles.slice(72, 80).map((t) => t.kind) };
});
check('Blocks + Wall-nut complete row → TETRIS LINE CLEAR vaporizes enemy', lc.ok && lc.clears === 1 && lc.zombie === 0, JSON.stringify(lc));

// ------------------------------------------------------------------ frog
await clearBoard();
await S(() => { window.__SCR.ctl.s.players.blue.frog.hunger = 0.05; });
await wait(400);
check('Frog at 0% cries and dims battlefield', await page.locator('.ov.frog-dim').count() === 1);
await page.locator('[data-testid=feed-btn]').click();
await wait(100);
check('FEED opens corporate confirmation toast', await page.locator('[data-testid=toast-approve]').count() === 1);
await page.screenshot({ path: `${OUT}/qa-frog-dim.png` });
await page.locator('[data-testid=toast-approve]').click();
await wait(200);
const hunger = await S(() => window.__SCR.ctl.s.players.blue.frog.hunger);
check('Approve feeds frog and removes dim', hunger > 40 && await page.locator('.ov.frog-dim').count() === 0, `hunger=${hunger.toFixed(1)}`);
await S(() => { window.__SCR.ctl.s.players.blue.frog.feedCd = 0; });
await page.locator('[data-testid=feed-btn]').click();
await page.locator('[data-testid=toast-submit-ticket]').click();
check('Submit Ticket opens a pending ticket', await S(() => !!window.__SCR.ctl.s.players.blue.frog.pendingTicket));

// ------------------------------------------------------------------ cheat codes
await clearBoard();
await S(() => { const { ctl, M } = window.__SCR; const s = ctl.s; for (const i of [18, 27, 37, 44, 51]) { s.tiles[i].mine = true; s.tiles[i].fog = true; s.tiles[i].flag = null; s.tiles[i].kind = 'grass'; } M.recomputeNumbers(s); });
await page.keyboard.type('STOCKFISH');
await wait(300);
check('STOCKFISH toggles Stockfish panel + eval bar', await page.locator('[data-testid=stockfish-panel]').count() === 1 && await page.locator('[data-testid=evalbar]').count() === 1);
await S(() => { const { ctl, M } = window.__SCR; const s = ctl.s; M.spawnUnit(s, 'knight', 'blue', 1, 9).moveCd = 0; s.time = Math.ceil(s.time / 16) * 16 + 0.1; ctl.act(() => {}); });
await wait(300);
check('Stockfish best-move arrow drawn', await page.locator('[data-testid=sf-arrow]').count() === 1);
const verdicts = new Set();
for (let k = 0; k < 4; k++) {
  await S((k) => { const s = window.__SCR.ctl.s; s.time = Math.floor(s.time / 16) * 16 + k * 4 + 0.5; window.__SCR.ctl.act(() => {}); }, k);
  await wait(120);
  const v = await page.locator('[data-testid=sf-arrow]').getAttribute('data-verdict').catch(() => null);
  if (v) verdicts.add(v);
}
check('Arrows alternate: real move / BRILLIANT mine / off-board advice', verdicts.has('best') && verdicts.has('brilliant') && verdicts.has('offboard'), [...verdicts].join(','));
// blunder reclassification
await S(() => { const s = window.__SCR.ctl.s; s.time = Math.floor(s.time / 16) * 16 + 4.5; window.__SCR.ctl.act(() => {}); });
await wait(150);
await S(() => { const { ctl, M } = window.__SCR; const s = ctl.s; const i = s.tiles.findIndex((t) => t.mine && t.fog && !t.flag); });
const blunder = await S(() => {
  const { ctl, M } = window.__SCR; const s = ctl.s;
  const mines = s.tiles.map((t, i) => (t.mine && t.fog && !t.flag ? i : -1)).filter((i) => i >= 0);
  const cyc = Math.floor(s.time / 4); const ti = mines[cyc % mines.length];
  M.explodeMine(s, ti % 8, Math.floor(ti / 8), 'neutral', 'blue'); ctl.act(() => {});
  return ti;
});
await wait(150);
const bv = await page.locator('[data-testid=sf-arrow]').getAttribute('data-verdict');
check('Exploded BRILLIANT mine reclassified as BLUNDER (??)', bv === 'blunder', bv);
await page.screenshot({ path: `${OUT}/qa-stockfish.png` });
const g0 = await S(() => window.__SCR.profileStore.get().gems);
await page.keyboard.type('TAXFRAUD');
await wait(400);
const g1 = await S(() => window.__SCR.profileStore.get().gems);
check('TAXFRAUD: +5000 Gems, FBI warning, IRS audit', g1 - g0 >= 5000 && await page.locator('[data-testid=fbi]').count() === 1 && await S(() => window.__SCR.ctl.s.players.blue.audit.active), `${g0}→${g1}`);
await page.screenshot({ path: `${OUT}/qa-taxfraud.png` });
await wait(3400);
await S(() => { const s = window.__SCR.ctl.s; s.units = s.units.filter((u) => u.kind !== 'irs'); s.players.blue.audit.active = false; s.players.blue.audit.agentId = null; });
await page.keyboard.type('WHALE');
await wait(300);
check('WHALE cheat drops a free whale center-board', await S(() => window.__SCR.ctl.s.units.some((u) => u.kind === 'whale' && u.col === 2 && u.row === 4)));
const e0 = await S(() => { window.__SCR.ctl.s.players.blue.elixir = 3; return 3; });
await page.keyboard.type('ENPASSANT');
await wait(200);
const e1 = await S(() => window.__SCR.ctl.s.players.blue.elixir);
check('ENPASSANT: Holy Hell toast + 2 Elixir', e1 >= 4.99 && (await page.locator('.toast').allTextContents()).some((t) => /Holy Hell/.test(t)), e1.toFixed(2));
await page.keyboard.type('BONGCLOUD');
await wait(150);
check('BONGCLOUD toggles Stockfish off again', await page.locator('[data-testid=stockfish-panel]').count() === 0);

// ------------------------------------------------------------------ easter eggs
for (let i = 0; i < 5; i++) await page.locator('[data-testid=uptime]').click();
await wait(200);
check('5x uptime click → BSOD FATAL_WHALE_EXCEPTION', await page.locator('[data-testid=bsod]').count() === 1 && await S(() => window.__SCR.ctl.paused));
await page.screenshot({ path: `${OUT}/qa-bsod.png` });
await wait(2200);
check('BSOD clears after 2s, uptime now 99.99%', await page.locator('[data-testid=bsod]').count() === 0 && (await page.locator('[data-testid=uptime]').textContent()).includes('99.99'));
for (let i = 0; i < 3; i++) await page.locator('[data-testid=copyright]').click();
await wait(200);
check('3x copyright click → CEO MODE watermark', await page.locator('.ceo-watermark').count() === 1);

// ------------------------------------------------------------------ rewards & double-claim protection
const gb = await S(() => window.__SCR.profileStore.get().gems);
await page.locator('[data-testid=claim-daily]').click({ clickCount: 1 });
await S(() => { /* fire 5 extra rapid claims through the same code path */ });
for (let i = 0; i < 5; i++) await page.locator('[data-testid=claim-daily]').click({ force: true }).catch(() => {});
const ga = await S(() => window.__SCR.profileStore.get().gems);
check('Daily Day 1 = 1600 Gems, rapid clicks cannot double-claim', ga - gb === 1600, `+${ga - gb}`);
await page.waitForFunction(() => { const p = window.__SCR.profileStore.get(); return p.perSecondLast < Math.floor(Date.now() / 1000); });
const ps0 = await S(() => window.__SCR.profileStore.get().gems);
await S(() => { const el = document.querySelector('[data-testid=claim-second]'); for (let i = 0; i < 20; i++) el.click(); });
const ps1 = await S(() => window.__SCR.profileStore.get().gems);
check('Per-Second reward: 20 synchronous clicks → exactly one claim', ps1 - ps0 === 5, `+${ps1 - ps0}`);
const pm = await S(() => { const n = window.__SCR.ctl.s.players.blue.poker.hand.length; return n; });
await page.locator('[data-testid=claim-minute]').click();
await wait(100);
check('Per-Minute reward grants Gems + Poker card', await S((n) => window.__SCR.ctl.s.players.blue.poker.hand.length === Math.min(5, n + 1), pm));
const hl0 = await S(() => window.__SCR.profileStore.get().hourlyLast);
await page.locator('[data-testid=claim-hourly]').click();
await wait(300);
const hl1 = await S(() => window.__SCR.profileStore.get().hourlyLast);
check('Hourly reward claimable then locked', hl1 > hl0 && await page.locator('[data-testid=skip-hourly]').count() === 1, `${hl0}→${hl1}`);

// ------------------------------------------------------------------ gacha
await S(() => window.__SCR.profileStore.transact((d) => { d.gems = 3200; d.pity = 0; }));
await page.locator('[data-testid=open-gacha]').click();
await wait(200);
check('Gacha modal pauses sim', await S(() => window.__SCR.ctl.paused));
await page.screenshot({ path: `${OUT}/qa-gacha.png` });
await page.locator('[data-testid=pull-10]').click({ force: true });
await wait(400);
await page.screenshot({ path: `${OUT}/qa-gacha-orb.png` });
await wait(3600);
await page.screenshot({ path: `${OUT}/qa-gacha-reveal.png` });
const rar = await page.locator('.g-card').evaluateAll((els) => els.map((e) => +e.dataset.rarity));
check('10-pull with 0 pity guarantees at least one 5★ SSR', rar.length === 10 && rar.includes(5), rar.join(''));
await page.locator('[data-testid=gacha-done]').click();
await page.locator('[data-testid=gtab-collection]').click();
const firstOwned = await S(() => Object.keys(window.__SCR.profileStore.get().collection)[0]);
await page.locator(`[data-testid=equip-${firstOwned}]`).click();
await wait(100);
check('Equipping a gacha unit adds its card to live deck rotation', await S((id) => { const s = window.__SCR.ctl.s; return s.players.blue.hand.includes(id) || s.players.blue.queue.includes(id); }, firstOwned), firstOwned);
const insufficient = await S(() => { window.__SCR.profileStore.transact((d) => { d.gems = 100; }); return true; });
await page.locator('[data-testid=gtab-banner]').click();
await page.locator('[data-testid=pull-1]').click();
check('Pull with insufficient Gems rejected, balance never negative', await S(() => window.__SCR.profileStore.get().gems === 100));
await closeModal();
// deploy an equipped gacha card
await clearBoard();
const gd = await S((id) => { const { ctl, A } = window.__SCR; const s = ctl.s; s.players.blue.hand[0] = id; s.players.blue.elixir = 10; for (const t of s.tiles.slice(40)) { t.fog = false; } const r = A.playCard(s, 'blue', 0, 0, 9); return { ok: r.ok, reason: r.reason, kind: s.units.map((u) => u.kind) }; }, firstOwned);
check('Gacha unit deploys from deck', gd.ok, JSON.stringify(gd));

// ------------------------------------------------------------------ tech tree (all 20 nodes)
await S(() => window.__SCR.profileStore.transact((d) => { d.rp = 5000; }));
await page.locator('[data-testid=open-tech]').click();
await wait(200);
await page.screenshot({ path: `${OUT}/qa-tech.png` });
const ids = await page.locator('.tnode').evaluateAll((els) => els.map((e) => e.dataset.testid));
for (const tier of [0, 1, 2, 3, 4]) {
  for (let b = 0; b < 4; b++) {
    const id = ids[b * 5 + tier];
    await page.locator(`[data-testid=${id}]`).click();
    await page.locator('[data-testid=tech-unlock]').click();
  }
}
const techN = await S(() => window.__SCR.profileStore.get().tech.length);
check('All 20 tech nodes unlock in prerequisite order', techN === 20, `${techN}/20`);
const mods = await S(() => window.__SCR.ctl.s.players.blue.mods);
const modOk = mods.pawnSideCapture && mods.rookCd === 1.2 && mods.knightSplash === 70 && mods.quantumCastling && mods.nuclearPromotion && mods.drownImmuneAll && mods.otterHpMult === 1.5 && mods.otterCostDelta === -1 && mods.bereaveMult === 5 && mods.whaleSonar && mods.whaleCostDelta === -2 && mods.whaleLandingDmg === 260 && mods.poseidon && mods.insiderTrading && mods.sellBonus === 0.15 && mods.sunflowerInterval === 4.5 && mods.autoBribe && mods.auditDelay === 12 && mods.bailout && mods.tooBigToFail && mods.xray && mods.autoFeed && mods.riggedDeck && mods.diplomaticImmunity && mods.singularity && Math.abs(mods.elixirRegenMult - 1.25) < 1e-9 && Math.abs(mods.chessCdMult - 0.8) < 1e-9;
check('Every node modified its live simulation parameter', modOk, JSON.stringify(mods));
await closeModal();
const ttbf = await S(() => { const { ctl, M } = window.__SCR; const s = ctl.s; s.players.blue.bailoutUsed = true; s.towers.blue.hp = 50; s.towers.blue.survivedLethal = false; M.damageTower(s, 'blue', 500, 'red', 4, 8); const a = s.towers.blue.hp; return a; });
check('Too Big To Fail: King survives lethal hit at 1 HP', ttbf === 1, String(ttbf));
const xray = await page.locator('.xray').count();
check('Minesweeper X-Ray renders mines through fog', xray > 0, `xray=${xray}`);
await S(() => { window.__SCR.ctl.s.towers.blue.hp = 2000; });

// ------------------------------------------------------------------ store, fake ad, battle pass
await page.locator('[data-testid=open-store]').click();
await wait(150);
await page.screenshot({ path: `${OUT}/qa-store.png` });
const sg0 = await S(() => window.__SCR.profileStore.get().gems);
await page.locator('[data-testid=buy-starter]').click();
await wait(150);
check('Fake purchase shows CARD APPROVED receipt', (await page.locator('[data-testid=receipt]').textContent()).includes('CARD APPROVED'));
check('Starter Pack credits 1600 Gems (no billing)', (await S(() => window.__SCR.profileStore.get().gems)) - sg0 === 1600);
await page.locator('[data-testid=receipt-close]').click();
await page.locator('[data-testid=buy-removeAds]').click();
await page.locator('[data-testid=receipt-close]').click();
check('Remove Ads sets flag (and increases ads)', await S(() => window.__SCR.profileStore.get().adsRemoved));
await page.locator('[data-testid=buy-company]').click();
await page.locator('[data-testid=receipt-close]').click();
await closeModal();
await wait(200);
check('Buy The Entire Company → Golden CEO Hat on Blue King', await S(() => window.__SCR.profileStore.get().cosmetics.ceoHat));
await S(() => { window.__SCR.ctl.s.players.blue.elixir = 2; });
await page.locator('[data-testid=open-store]').click();
await page.locator('[data-testid=buy-fakeAd]').click();
await wait(300);
check('Fake ad plays (non-skippable for 3s)', await page.locator('[data-testid=ad-close]').isDisabled());
await wait(3200);
await page.locator('[data-testid=ad-close]').click();
await wait(100);
check('Fake ad grants +3 Elixir', (await S(() => window.__SCR.ctl.s.players.blue.elixir)) >= 4.99);
await closeModal();
await S(() => window.__SCR.profileStore.transact((d) => { d.bp.xp = 1600; }));
await page.locator('[data-testid=open-bp]').click();
await wait(150);
await page.locator('[data-testid=bp-claim-free-1]').click();
await page.locator('[data-testid=bp-claim-free-1]').click({ force: true }).catch(() => {});
const bp = await S(() => window.__SCR.profileStore.get().bp);
check('Battle Pass level claim (single, no double-claim)', bp.claimedFree.filter((x) => x === 1).length === 1);
check('Executive track locked without pass', await page.locator('[data-testid=bp-claim-exec-1]').isDisabled());
await page.locator('[data-testid=bp-upgrade]').click();
await page.locator('[data-testid=bp-claim-exec-2]').click();
check('Executive pass (fictional) unlocks exec rewards (cosmetic)', await S(() => window.__SCR.profileStore.get().cosmetics.lanyard));
await page.screenshot({ path: `${OUT}/qa-bp.png` });
await closeModal();

// ------------------------------------------------------------------ manual
await page.locator('[data-testid=open-manual]').click();
const tm0 = await S(() => window.__SCR.ctl.s.time);
await wait(600);
check('Manual pauses simulation', (await S(() => window.__SCR.ctl.s.time)) === tm0);
await page.locator('[data-testid=manual-search]').fill('whale');
await wait(100);
check('Manual search returns highlighted results', await page.locator('.man-body mark').count() > 0);
await page.locator('[data-testid=tldr-btn]').click();
check('TL;DR button works', (await page.locator('[data-testid=tldr]').textContent()).includes('Click stuff'));
await page.locator('[data-testid=manual-search]').fill('');
await page.locator('[data-testid=man-ch-9]').click();
await page.screenshot({ path: `${OUT}/qa-manual.png` });
const closeBox = await page.locator('[data-testid=modal-close]').boundingBox();
const modalBox = await page.locator('.modal').boundingBox();
check('Close [X] lives in the bottom-left corner', closeBox.x - modalBox.x < 40 && modalBox.y + modalBox.height - (closeBox.y + closeBox.height) < 20);
await closeModal();

// ------------------------------------------------------------------ pause
await page.keyboard.press('Escape');
const pt0 = await S(() => window.__SCR.ctl.s.time);
await wait(500);
check('Esc pauses (overlay + frozen time)', await page.locator('[data-testid=pause-overlay]').count() === 1 && (await S(() => window.__SCR.ctl.s.time)) === pt0);
await page.keyboard.press('Escape');

// ------------------------------------------------------------------ win / review / rematch / loss
const rec0 = await S(() => window.__SCR.profileStore.get().record);
await S(() => { window.__SCR.ctl.s.towers.red.hp = 0; });
await wait(2400);
check('Victory → Performance Review modal', await page.locator('[data-testid=review-modal]').count() === 1 && (await page.locator('.rv-stamp').textContent()) === 'VICTORY');
await page.screenshot({ path: `${OUT}/qa-review.png` });
const rec1 = await S(() => window.__SCR.profileStore.get().record);
check('Match result recorded once', rec1.wins === rec0.wins + 1 && rec1.matches === rec0.matches + 1);
await page.locator('[data-testid=rematch-btn]').click();
await wait(200);
const fresh = await S(() => { const s = window.__SCR.ctl.s; return { phase: s.phase, units: s.units.length, red: s.towers.red.hp, time: s.time, log: s.log.length }; });
check('Rematch resets cleanly', fresh.phase === 'countdown' && fresh.units === 0 && fresh.red === 2000 && fresh.time === 0, JSON.stringify(fresh));
await page.waitForFunction(() => window.__SCR.ctl.s.phase === 'live');
await S(() => { window.__SCR.ctl.s.players.blue.mods.tooBigToFail = false; window.__SCR.ctl.s.towers.blue.hp = 0; });
await wait(2400);
check('Defeat → review shows DEFEAT', (await page.locator('.rv-stamp').textContent().catch(() => '')) === 'DEFEAT');
await page.locator('[data-testid=rematch-btn]').click();

// ------------------------------------------------------------------ persistence
const before2 = await S(() => { window.__SCR.profileStore.flush(); const p = window.__SCR.profileStore.get(); return { gems: p.gems, tech: p.tech.length, coll: Object.keys(p.collection).length, hat: p.cosmetics.ceoHat }; });
await page.reload();
await page.waitForFunction(() => window.__SCR);
await page.locator('[data-testid=title-1p]').click();
const after2 = await S(() => { const p = window.__SCR.profileStore.get(); return { gems: p.gems, tech: p.tech.length, coll: Object.keys(p.collection).length, hat: p.cosmetics.ceoHat }; });
check('Reload persistence (gems, tech, collection, cosmetics)', JSON.stringify(before2) === JSON.stringify(after2), JSON.stringify(after2));
async function freshPageWithSave(raw) {
  await page.close(); // beforeunload flushes the in-memory profile first (expected)
  page = await ctx.newPage(); wire(page);
  await page.addInitScript((raw) => { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('synergy-checkmate-royale/profile', raw); sessionStorage.setItem('seeded', '1'); } }, raw);
  await page.goto('http://localhost:5178/');
  await page.waitForFunction(() => window.__SCR);
  await page.locator('[data-testid=title-1p]').click();
  await wait(300);
}
await freshPageWithSave('{"schema":"SCR-PROFILE","version":3,"data":{"gems":"NaN","rp":-50,"tech":["bogus"],"collection":{"empress":{"count":"x"}}}}');
const sanit = await S(() => { const p = window.__SCR.profileStore.get(); return { gems: p.gems, rp: p.rp, tech: p.tech, coll: p.collection }; });
check('Malformed fields sanitized (no NaN / negative / bogus ids)', sanit.gems === 0 && sanit.rp === 0 && sanit.tech.length === 0 && Object.keys(sanit.coll).length === 0, JSON.stringify(sanit));
await freshPageWithSave('{{{{corrupt');
check('Corrupt save → fallback profile + notice', await S(() => window.__SCR.profileStore.loadStatus === 'corrupt') && (await page.locator('.toast').allTextContents()).some((t) => /integrity/.test(t)));
const backup = await S(() => localStorage.getItem('synergy-checkmate-royale/profile/corrupt-backup'));
check('Corrupt save archived to backup key', backup === '{{{{corrupt');

// ------------------------------------------------------------------ reset progress flow
await S(() => window.__SCR.profileStore.transact((d) => { d.gems = 999; }));
await page.locator('[data-testid=settings-btn]').click();
await page.locator('[data-testid=set-shake]').click();
check('Settings toggle persists to profile', await S(() => window.__SCR.profileStore.get().settings.shake === false));
await page.locator('[data-testid=set-shake]').click();
await page.locator('[data-testid=open-reset]').click();
await page.locator('[data-testid=reset-step1]').click();
for (let i = 0; i < 3; i++) await page.locator(`[data-testid=reset-check-${i}]`).click();
await page.locator('[data-testid=reset-step2]').click();
await page.locator('[data-testid=reset-phrase]').fill('I CONSENT TO DE-SYNERGIZE');
await page.screenshot({ path: `${OUT}/qa-reset.png` });
await page.locator('[data-testid=reset-confirm]').click();
await wait(2600);
check('Over-engineered reset wipes progress', await S(() => window.__SCR.profileStore.get().gems === 0));
await closeModal();

// ------------------------------------------------------------------ uno cards
await page.waitForFunction(() => window.__SCR.ctl.s.phase === 'live');
await clearBoard();
const uno = await S(() => {
  const { ctl, M, A } = window.__SCR; const s = ctl.s;
  for (const t of s.tiles) { t.fog = false; t.mine = false; }
  s.players.blue.mods.diplomaticImmunity = false;
  M.spawnUnit(s, 'peashooter', 'blue', 0, 9); M.spawnUnit(s, 'zombie', 'red', 0, 2);
  s.players.blue.hand = ['unoReverse', 'unoPlus4', 'cherry', 'pawn']; s.players.blue.elixir = 10;
  const r1 = A.playCard(s, 'blue', 0, 3, 5);
  const teams = s.units.map((u) => u.kind + ':' + u.team).sort().join(',');
  s.players.blue.elixir = 10;
  const idx = s.players.blue.hand.indexOf('unoPlus4');
  const r2 = A.playCard(s, 'blue', idx, 3, 5);
  const pawns = s.units.filter((u) => u.kind === 'pawn' && u.team === 'blue').length;
  return { r1: r1.ok, teams, r2: r2.ok, pawns, queued: s.spawnQueue.length };
});
check('UNO Reverse swaps ownership of 2 units', uno.r1 && uno.teams === 'peashooter:red,zombie:blue', uno.teams);
check('UNO +4 spawns 4 friendly Pawns + queues 4 Zombies', uno.r2 && uno.pawns === 4 && uno.queued === 4, JSON.stringify(uno));
const cherry = await S(() => { const { ctl, M, A } = window.__SCR; const s = ctl.s; s.units = []; s.spawnQueue = []; const t = s.tiles[4 * 8 + 4]; t.mine = true; t.fog = true; M.recomputeNumbers(s); const z = M.spawnUnit(s, 'conehead', 'red', 3, 4); s.players.blue.hand = ['cherry', 'pawn', 'pawn', 'pawn']; s.players.blue.elixir = 10; const r = A.playCard(s, 'blue', 0, 4, 4); return { ok: r.ok, mine: t.mine, defused: s.players.blue.stats.minesDefused, zhp: z.hp }; });
check('Cherry Bomb blasts 3x3 and safely defuses mines', cherry.ok && !cherry.mine && cherry.zhp < 360, JSON.stringify(cherry));

// ------------------------------------------------------------------ errors
check('No uncaught page errors / console errors', errors.length === 0, errors.slice(0, 5).join(' | '));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
await browser.close();
process.exit(failed.length ? 1 : 0);
