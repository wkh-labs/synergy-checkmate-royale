// Peer-to-peer rooms over WebRTC (PeerJS). The public PeerJS broker is only used
// to introduce the two browsers; all game traffic then flows directly between them.
//
// Roles: the HOST owns the authoritative simulation (Blue). The GUEST (Red) sends
// actions and renders host snapshots. Rooms are addressed by a 6-character code;
// an optional password is verified by the host via a salted SHA-256 hash, so the
// password itself never leaves the guest's browser.
import Peer, { type DataConnection } from 'peerjs';

export const PROTOCOL = 1;
const PREFIX = 'synergy-checkmate-royale-v1-';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type Role = 'host' | 'guest';
export type RoomStatus = 'idle' | 'opening' | 'waiting' | 'connecting' | 'connected' | 'disconnected' | 'closed' | 'error';

export interface GuestProfile { tech: string[]; equipped: string[]; ascension: Record<string, number> }

export type NetMsg =
  | { t: 'hello'; v: number; name: string; auth: string; profile: GuestProfile }
  | { t: 'welcome'; hostName: string; code: string }
  | { t: 'reject'; reason: string }
  | { t: 'act'; id: number; name: string; args: unknown[] }
  | { t: 'res'; id: number; r: { ok: boolean; msg?: string; reason?: string } }
  | { t: 'snap'; s: unknown; ev: unknown[]; rtt: number }
  | { t: 'profile'; profile: GuestProfile }
  | { t: 'ping'; ts: number }
  | { t: 'pong'; ts: number }
  | { t: 'bye' };

export function makeCode(): string {
  const a = new Uint32Array(6);
  crypto.getRandomValues(a);
  return Array.from(a, (x) => ALPHABET[x % ALPHABET.length]).join('');
}
export const normalizeCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

export async function passwordProof(code: string, password: string): Promise<string> {
  const data = new TextEncoder().encode(`synergy-room:${code}:${password}`);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

interface Handlers {
  onStatus?: (st: RoomStatus, detail?: string) => void;
  onGuestHello?: (msg: Extract<NetMsg, { t: 'hello' }>) => void; // host: guest admitted
  onMessage?: (msg: NetMsg) => void;
}

export class NetRoom {
  role: Role;
  code = '';
  status: RoomStatus = 'idle';
  detail = '';
  myName: string;
  peerName = '';
  rtt = 0;
  private password = '';
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private h: Handlers;
  private pingTimer: number | null = null;
  private closedByUs = false;
  private lastHeard = 0;
  /** silence longer than this counts as a dropped connection */
  static TIMEOUT_MS = 7000;

  constructor(role: Role, name: string, handlers: Handlers) {
    this.role = role;
    this.myName = name;
    this.h = handlers;
  }

  private set(st: RoomStatus, detail = '') {
    this.status = st;
    this.detail = detail;
    this.h.onStatus?.(st, detail);
  }

  get connected() { return this.status === 'connected' && !!this.conn?.open; }

  // ------------------------------------------------------------------ host
  host(password: string, attempt = 0) {
    this.password = password;
    this.code = makeCode();
    this.set('opening', 'Registering room with the switchboard…');
    const peer = new Peer(PREFIX + this.code, { debug: 0 });
    this.peer = peer;
    peer.on('open', () => this.set('waiting', 'Waiting for an associate to join.'));
    peer.on('error', (err: Error & { type?: string }) => {
      if (err.type === 'unavailable-id' && attempt < 4) { peer.destroy(); this.host(password, attempt + 1); return; }
      if (this.closedByUs) return;
      this.set('error', describe(err));
    });
    peer.on('disconnected', () => { if (!this.closedByUs && !peer.destroyed) peer.reconnect(); });
    peer.on('connection', (c) => this.admit(c));
  }

  private admit(c: DataConnection) {
    let greeted = false;
    const timer = window.setTimeout(() => { if (!greeted) c.close(); }, 12000);
    c.on('data', async (raw) => {
      const msg = raw as NetMsg;
      if (!greeted) {
        if (msg?.t !== 'hello') return;
        greeted = true;
        clearTimeout(timer);
        if (msg.v !== PROTOCOL) return this.refuse(c, 'Version mismatch. Both players must reload the page.');
        if (this.conn && this.conn.open && this.conn !== c) return this.refuse(c, 'Room is full (2/2 associates).');
        const expected = await passwordProof(this.code, this.password);
        if (msg.auth !== expected) return this.refuse(c, 'Incorrect room password.');
        if (this.conn && this.conn !== c) { try { this.conn.close(); } catch { /* stale */ } }
        this.conn = c;
        this.peerName = String(msg.name || 'Associate').slice(0, 24);
        c.send({ t: 'welcome', hostName: this.myName, code: this.code } satisfies NetMsg);
        this.set('connected', `${this.peerName} joined.`);
        this.startPing();
        this.h.onGuestHello?.(msg);
        return;
      }
      if (c !== this.conn) return;
      this.lastHeard = performance.now();
      this.receive(msg);
    });
    c.on('close', () => { if (c === this.conn) this.lost(); });
    c.on('error', (e) => console.warn('[room] data channel error', e)); // non-fatal; 'close' decides
  }

  private refuse(c: DataConnection, reason: string) {
    try { c.send({ t: 'reject', reason } satisfies NetMsg); } catch { /* ignore */ }
    window.setTimeout(() => c.close(), 400);
  }

  // ------------------------------------------------------------------ guest
  async join(code: string, password: string, profile: GuestProfile) {
    this.code = normalizeCode(code);
    this.password = password;
    if (this.code.length !== 6) { this.set('error', 'Room codes are 6 characters.'); return; }
    this.set('connecting', 'Contacting the switchboard…');
    const auth = await passwordProof(this.code, password);
    const peer = this.peer && !this.peer.destroyed ? this.peer : new Peer({ debug: 0 });
    this.peer = peer;
    const go = () => {
      this.set('connecting', `Dialing room ${this.code}…`);
      // 'binary' (BinaryPack) auto-chunks large snapshots; the JSON channel caps messages at ~16 KB.
      const c = peer.connect(PREFIX + this.code, { reliable: true, serialization: 'binary' });
      const timer = window.setTimeout(() => { if (this.status === 'connecting') { this.set('error', 'The room did not answer. Check the code, or ask the host to keep their tab open.'); c.close(); } }, 15000);
      c.on('open', () => c.send({ t: 'hello', v: PROTOCOL, name: this.myName, auth, profile } satisfies NetMsg));
      c.on('data', (raw) => {
        const msg = raw as NetMsg;
        if (msg.t === 'welcome') {
          clearTimeout(timer);
          this.conn = c;
          this.peerName = msg.hostName;
          this.set('connected', `Joined ${msg.hostName}'s room.`);
          this.startPing();
          return;
        }
        if (msg.t === 'reject') { clearTimeout(timer); this.set('error', msg.reason); this.closedByUs = true; c.close(); this.closedByUs = false; return; }
        if (c === this.conn) { this.lastHeard = performance.now(); this.receive(msg); }
      });
      c.on('close', () => { if (c === this.conn) this.lost(); });
      c.on('error', (e) => console.warn('[room] data channel error', e));
    };
    if (peer.open) go(); else peer.once('open', go);
    peer.on('error', (err: Error & { type?: string }) => {
      if (this.closedByUs) return;
      this.set('error', err.type === 'peer-unavailable' ? `Room ${this.code} not found. Check the code (or the host closed it).` : describe(err));
    });
  }

  /** Guest: re-dial the same room after a dropped connection. */
  rejoin(profile: GuestProfile) { this.conn = null; void this.join(this.code, this.password, profile); }

  // ------------------------------------------------------------------ shared
  private receive(msg: NetMsg) {
    if (msg.t === 'ping') { this.send({ t: 'pong', ts: msg.ts }); return; }
    if (msg.t === 'pong') { this.rtt = Math.round(performance.now() - msg.ts); return; }
    if (msg.t === 'bye') { this.closedByUs = false; this.lost('left'); return; }
    this.h.onMessage?.(msg);
  }

  private startPing() {
    this.stopPing();
    this.lastHeard = performance.now();
    this.pingTimer = window.setInterval(() => {
      if (performance.now() - this.lastHeard > NetRoom.TIMEOUT_MS && this.conn) {
        const c = this.conn;
        this.lost();
        try { c.close(); } catch { /* already gone */ }
        return;
      }
      this.send({ t: 'ping', ts: performance.now() });
    }, 1500);
  }
  private stopPing() { if (this.pingTimer != null) clearInterval(this.pingTimer); this.pingTimer = null; }

  private lost(why: 'left' | 'drop' = 'drop') {
    this.stopPing();
    this.conn = null;
    if (this.closedByUs) return;
    this.set('disconnected', why === 'left' ? `${this.peerName || 'Opponent'} left the room.` : 'Connection lost.');
  }

  send(msg: NetMsg): boolean {
    if (!this.conn || !this.conn.open) return false;
    try { this.conn.send(msg); return true; } catch { return false; }
  }

  close() {
    this.closedByUs = true;
    this.stopPing();
    try { if (this.conn?.open) this.conn.send({ t: 'bye' } satisfies NetMsg); } catch { /* ignore */ }
    const c = this.conn, p = this.peer;
    this.conn = null;
    this.peer = null;
    window.setTimeout(() => { try { c?.close(); } catch { /* ignore */ } try { p?.destroy(); } catch { /* ignore */ } }, 150);
    this.set('closed');
  }
}

function describe(err: Error & { type?: string }): string {
  switch (err.type) {
    case 'browser-incompatible': return 'This browser does not support WebRTC data channels.';
    case 'network': case 'server-error': case 'socket-error': case 'socket-closed': return 'Could not reach the PeerJS switchboard. Check your internet connection and try again.';
    case 'peer-unavailable': return 'Room not found.';
    case 'webrtc': return 'Direct connection failed (strict NAT/firewall). Try another network or disable the VPN.';
    default: return err.message || 'Unknown network error.';
  }
}
