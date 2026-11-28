// Two-browser online QA: two isolated Chromium contexts (separate storage) connect
// through the real PeerJS broker + WebRTC and play an online match.
import { chromium } from 'playwright-core';

const URL = process.env.QA_URL ?? 'http://localhost:5178/';
const OUT = process.env.QA_OUT ?? '/tmp';
const results = [];
const errors = [];
const check = (name, cond, info = '') => { results.push({ name, ok: !!cond }); console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? '  — ' + info : ''}`); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream'] });
async function newPlayer(label) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${label} pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/peerjs|WebSocket|ERR_/i.test(m.text())) errors.push(`${label} console: ${m.text()}`); });
  await page.goto(URL);
  await page.waitForFunction(() => window.__SCR);
  await page.locator('[data-testid=title-1p]').click();
  return { ctx, page, S: (fn, a) => page.evaluate(fn, a) };
}
async function tileClick(p, c, r) {
  const b = await p.page.locator('[data-testid=board]').boundingBox();
  const flipped = await p.page.locator('[data-testid=board].flipped').count();
  const t = b.width / 8;
  const sc = flipped ? 7 - c : c, sr = flipped ? 9 - r : r;
  await p.page.mouse.click(b.x + (sc + 0.5) * t, b.y + (sr + 0.5) * t);
}

const host = await newPlayer('host');
const guest = await newPlayer('guest');

// ------------------------------------------------------------- host creates a room
await host.page.locator('[data-testid=online-btn]').click();
await host.page.locator('[data-testid=display-name]').fill('HostAlice');
await host.page.locator('[data-testid=host-password]').fill('hunter2');
await host.page.locator('[data-testid=create-room]').click();
await host.page.waitForFunction(() => window.__SCR.ctl.room?.status === 'waiting', null, { timeout: 20000 });
const code = await host.page.locator('[data-testid=room-code]').textContent();
check('Host creates room with a 6-char code', /^[A-Z2-9]{6}$/.test(code), code);
await host.page.screenshot({ path: `${OUT}/online-host-lobby.png` });

// ------------------------------------------------------------- wrong password rejected
await guest.page.locator('[data-testid=online-btn]').click();
await guest.page.locator('[data-testid=display-name]').fill('GuestBob');
await guest.page.locator('[data-testid=tab-join]').click();
await guest.page.locator('[data-testid=join-code]').fill(code.toLowerCase());
await guest.page.locator('[data-testid=join-password]').fill('wrong');
await guest.page.locator('[data-testid=join-room]').click();
await guest.page.waitForFunction(() => window.__SCR.ctl.room?.status === 'error', null, { timeout: 25000 });
const err = await guest.page.locator('[data-testid=room-error]').textContent();
check('Wrong password is rejected by host', /password/i.test(err), err);
check('Host still waiting after rejection', await host.S(() => window.__SCR.ctl.room.status === 'waiting'));

// ------------------------------------------------------------- unknown room code
await guest.page.locator('[data-testid=tab-join]').click();
await guest.page.locator('[data-testid=join-code]').fill('ZZZZZ9');
await guest.page.locator('[data-testid=join-password]').fill('x');
await guest.page.locator('[data-testid=join-room]').click();
await guest.page.waitForFunction(() => window.__SCR.ctl.room?.status === 'error', null, { timeout: 25000 });
check('Unknown room code reports "not found"', /not found|did not answer/i.test(await guest.page.locator('[data-testid=room-error]').textContent()));

// ------------------------------------------------------------- correct join
await guest.page.locator('[data-testid=tab-join]').click();
await guest.page.locator('[data-testid=join-code]').fill(code);
await guest.page.locator('[data-testid=join-password]').fill('hunter2');
await guest.page.locator('[data-testid=join-room]').click();
await guest.page.waitForFunction(() => window.__SCR.ctl.room?.status === 'connected', null, { timeout: 30000 });
await host.page.waitForFunction(() => window.__SCR.ctl.room?.status === 'connected', null, { timeout: 15000 });
check('Guest joins with code + password', true);
check('Host roster shows guest name', (await host.page.locator('[data-testid=room-card]').textContent()).includes('GuestBob'));
check('Guest roster shows host name', (await guest.page.locator('[data-testid=room-card]').textContent()).includes('HostAlice'));
await guest.page.screenshot({ path: `${OUT}/online-guest-lobby.png` });

// ------------------------------------------------------------- start match
await host.page.locator('[data-testid=start-online]').click();
await guest.page.waitForFunction(() => window.__SCR.ctl.s.mode === 'pvp', null, { timeout: 10000 });
check('Guest receives the online match', true);
const meta = await guest.S(() => ({ team: window.__SCR.ctl.team, blue: window.__SCR.ctl.s.players.blue.name, red: window.__SCR.ctl.s.players.red.name }));
check('Guest is Red, names propagated', meta.team === 'red' && meta.blue === 'HostAlice' && meta.red === 'GuestBob', JSON.stringify(meta));
check('Guest board is flipped (own King at bottom)', await guest.page.locator('[data-testid=board].flipped').count() === 1);
check('Lobby closes when match starts', await guest.page.locator('[data-testid=online-modal]').count() === 0 && await host.page.locator('[data-testid=online-modal]').count() === 0);
await host.page.waitForFunction(() => window.__SCR.ctl.s.phase === 'live', null, { timeout: 8000 });
await guest.page.waitForFunction(() => window.__SCR.ctl.s.phase === 'live', null, { timeout: 8000 });

// ------------------------------------------------------------- guest deploys in Red zone through the UI
await host.S(() => { const s = window.__SCR.ctl.s; s.players.red.hand = ['pawn', 'wallnut', 'peashooter', 'knight']; s.players.red.elixir = 10; s.players.blue.hand = ['pawn', 'wallnut', 'peashooter', 'knight']; s.players.blue.elixir = 10; s.nextWaveAt = 9999; s.reinforceAt = 9999; s.tetro.nextAt = 9999; });
await wait(400);
await guest.page.locator('[data-testid=card-0]').click();
await tileClick(guest, 1, 0);
await wait(600);
const gUnit = await host.S(() => window.__SCR.ctl.s.units.find((u) => u.kind === 'pawn' && u.team === 'red' && u.col === 1 && u.row === 0));
check('Guest card play executes on host as Red', !!gUnit);
check('Guest sees its own unit via snapshot', await guest.S(() => window.__SCR.ctl.s.units.some((u) => u.kind === 'pawn' && u.team === 'red')));
const gEl = await host.S(() => window.__SCR.ctl.s.players.red.elixir);
check('Guest elixir deducted on its own side only', gEl < 9.3 && (await host.S(() => window.__SCR.ctl.s.players.blue.elixir)) > 9.5, gEl.toFixed(2));
await guest.page.locator('[data-testid=card-1]').click();
await tileClick(guest, 1, 9);
await wait(500);
check('Guest cannot deploy in Blue territory', !(await host.S(() => window.__SCR.ctl.s.units.some((u) => u.team === 'red' && u.row === 9))) && (await guest.page.locator('.toast').allTextContents()).some((t) => /jurisdiction/i.test(t)));
await guest.page.keyboard.press('Escape');
// host deploys
await host.page.locator('[data-testid=card-0]').click();
await tileClick(host, 6, 9);
await wait(500);
check('Host deploys as Blue; guest sees it', await guest.S(() => window.__SCR.ctl.s.units.some((u) => u.kind === 'pawn' && u.team === 'blue' && u.col === 6)));

// ------------------------------------------------------------- guest chess move, reveal, flag, poker
await wait(900);
await tileClick(guest, 1, 0);
await wait(200);
const marks = await guest.page.locator('.move-mark').count();
check('Guest sees legal moves for its pawn', marks >= 1, `marks=${marks}`);
await tileClick(guest, 1, 1);
await wait(600);
check('Guest chess move executes (red pawn moves down)', await host.S(() => window.__SCR.ctl.s.units.some((u) => u.kind === 'pawn' && u.team === 'red' && u.col === 1 && u.row === 1)));
const safe = await host.S(() => { const s = window.__SCR.ctl.s; const i = s.tiles.findIndex((t, k) => t.fog && !t.mine && !t.flag && Math.floor(k / 8) <= 4); return [i % 8, Math.floor(i / 8)]; });
const rev0 = await host.S(() => window.__SCR.ctl.s.players.red.stats.tilesRevealed);
await tileClick(guest, safe[0], safe[1]);
await wait(600);
check('Guest reveals fog (credited to Red)', (await host.S(() => window.__SCR.ctl.s.players.red.stats.tilesRevealed)) > rev0);
const mine = await host.S(() => { const s = window.__SCR.ctl.s; const i = s.tiles.findIndex((t) => t.fog && t.mine && !t.flag); return [i % 8, Math.floor(i / 8)]; });
const fb = await guest.page.locator('[data-testid=board]').boundingBox();
await guest.page.mouse.click(fb.x + (7 - mine[0] + 0.5) * fb.width / 8, fb.y + (9 - mine[1] + 0.5) * fb.height / 10, { button: 'right' });
await wait(600);
check('Guest right-click plants a Red-owned flag', await host.S(([c, r]) => window.__SCR.ctl.s.tiles[r * 8 + c].flag === 'red', mine));
check('Host sees opponent flag styled as foe', await host.page.locator('.flag.foe').count() >= 1);
await host.S(() => { const s = window.__SCR.ctl.s; s.players.red.poker.hand = [{ id: 7001, rank: 9, suit: 'S' }, { id: 7002, rank: 9, suit: 'H' }]; });
await wait(300);
await guest.page.locator('[data-testid=rtab-poker]').click();
await guest.page.locator('[data-testid=score-hand]').click();
await wait(500);
check('Guest poker reveal animates on guest only', await guest.page.locator('[data-testid=poker-reveal]').count() === 1 && await host.page.locator('[data-testid=poker-reveal]').count() === 0);
await wait(2000);
check('Guest damage multiplier applied to Red', (await host.S(() => window.__SCR.ctl.s.players.red.poker.multiplier)) > 1);
await guest.page.screenshot({ path: `${OUT}/online-guest-match.png` });
await host.page.screenshot({ path: `${OUT}/online-host-match.png` });

// ------------------------------------------------------------- rules: no pause, no cheats
await guest.page.keyboard.type('WHALE');
await wait(500);
check('Cheat codes disabled online', !(await host.S(() => window.__SCR.ctl.s.units.some((u) => u.kind === 'whale'))));
const t0 = await host.S(() => window.__SCR.ctl.s.time);
await host.page.locator('[data-testid=open-manual]').click();
await wait(700);
check('Opening a modal does not pause an online match', (await host.S(() => window.__SCR.ctl.s.time)) > t0);
await host.page.locator('[data-testid=modal-close]').click();
check('Pause button disabled online', await host.page.locator('[data-testid=pause-btn]').isDisabled());

// ------------------------------------------------------------- disconnect & reconnect
await guest.page.close();
await host.page.waitForFunction(() => window.__SCR.ctl.room?.status === 'disconnected', null, { timeout: 30000 });
await wait(300);
const tFrozen = await host.S(() => window.__SCR.ctl.s.time);
await wait(700);
check('Guest drop freezes match on host + banner', (await host.S(() => window.__SCR.ctl.s.time)) === tFrozen && await host.page.locator('[data-testid=net-banner]').count() === 1);
const guest2 = await newPlayer('guest2');
await guest2.page.locator('[data-testid=online-btn]').click();
await guest2.page.locator('[data-testid=display-name]').fill('GuestBob');
await guest2.page.locator('[data-testid=tab-join]').click();
await guest2.page.locator('[data-testid=join-code]').fill(code);
await guest2.page.locator('[data-testid=join-password]').fill('hunter2');
await guest2.page.locator('[data-testid=join-room]').click();
await guest2.page.waitForFunction(() => window.__SCR.ctl.s.mode === 'pvp', null, { timeout: 30000 });
await wait(500);
check('Reconnected guest receives the running match state', await guest2.S(() => window.__SCR.ctl.s.units.some((u) => u.kind === 'pawn' && u.team === 'red')));
check('Host resumes after reconnect', (await host.S(() => window.__SCR.ctl.s.time)) > tFrozen && await host.page.locator('[data-testid=net-banner]').count() === 0);

// ------------------------------------------------------------- end + review + rematch
await host.S(() => { window.__SCR.ctl.s.players.blue.mods.tooBigToFail = false; window.__SCR.ctl.s.towers.red.hp = 0; });
await host.page.waitForSelector('[data-testid=review-modal]', { timeout: 6000 });
await guest2.page.waitForSelector('[data-testid=review-modal]', { timeout: 6000 });
check('Host sees VICTORY, guest sees DEFEAT', (await host.page.locator('.rv-stamp').textContent()) === 'VICTORY' && (await guest2.page.locator('.rv-stamp').textContent()) === 'DEFEAT');
check('Each side records its own result', (await host.S(() => window.__SCR.profileStore.get().record.wins)) === 1 && (await guest2.S(() => window.__SCR.profileStore.get().record.losses)) === 1);
check('Guest cannot rematch (host controls it)', await guest2.page.locator('[data-testid=rematch-btn]').count() === 0);
await guest2.page.screenshot({ path: `${OUT}/online-guest-review.png` });
const seed0 = await guest2.S(() => window.__SCR.ctl.s.seed);
await host.page.locator('[data-testid=rematch-btn]').click();
await guest2.page.waitForFunction((sd) => window.__SCR.ctl.s.seed !== sd && window.__SCR.ctl.s.phase !== 'ended', seed0, { timeout: 8000 });
check('Online rematch starts a fresh match for both', await guest2.page.locator('[data-testid=review-modal]').count() === 0);

// ------------------------------------------------------------- leaving forfeits
await guest2.page.locator('[data-testid=net-chip]').click();
await guest2.page.locator('[data-testid=leave-room]').click();
await host.page.waitForFunction(() => window.__SCR.ctl.s.phase === 'ended', null, { timeout: 15000 });
check('Guest leaving mid-match = host forfeit victory', await host.S(() => window.__SCR.ctl.s.winner === 'blue'));
check('Leaver returns to a solo match', await guest2.S(() => window.__SCR.ctl.role === 'solo' && window.__SCR.ctl.s.mode === 'solo'));

check('No page errors in any browser', errors.length === 0, errors.slice(0, 4).join(' | '));
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} online checks passed.`);
await browser.close();
process.exit(failed.length ? 1 : 0);
