// HUSH: multiplayer networking, up to 10 players, peer to peer.
//
// Everyone is always in a room: your own private one (its 4-letter code is
// made when the game loads, and reused next time if it's free). Up to 9 others JOIN with it
// (MAX_PLAYERS = 10 including the host). Everyone connects to the host only
// (WebRTC); the host passes messages on to everyone else. A free public
// PeerJS server is only used to find each other. Uses lib/peerjs (index.html).
//
// Messages are small objects: { t: 'type', ...data }. Every message that
// arrives carries `f`: the id of the player who sent it. `to` (optional)
// sends a message to one player only.
// Poses (20 a second from everyone) are bundled by the host: it sends each
// guest one 'poses' message with everyone else's latest pose, 15 times a second.

export const MAX_PLAYERS = 10;
const PREFIX = 'hush-vr-game-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O (look like 1 and 0)
const BUNDLE_EVERY = 1 / 15;

function peerOptions() {
  // ?peer=host:port lets automated tests use a local server instead.
  const p = new URLSearchParams(location.search).get('peer');
  const opts = { debug: 0 }; // problems show up in the status instead
  if (p) {
    const [host, port] = p.split(':');
    Object.assign(opts, { host, port: Number(port) || 9000, path: '/', secure: false });
  }
  return opts;
}

export class Net {
  constructor() {
    this.peer = null;
    this.conns = new Map();  // host: guest id -> connection. guest: 'host' -> connection
    this.isHost = false;
    this.code = '';
    this.id = '';            // my player id
    this.hostId = '';
    this.roster = [];        // ids of everyone in the room (me included)
    this.status = 'off';     // off | connecting | waiting | connected | error
    this.message = '';
    this.handlers = new Map();
    this.poses = new Map();  // host: latest pose of each player (for bundling)
    this.bundleTimer = 0;
  }

  get connected() { return this.status === 'connected'; }
  get count() { return this.roster.length || 1; } // players in the room
  get others() { return this.roster.filter((id) => id !== this.id); }

  // fn(msg) for one message type; 'open' / 'close' / 'status' / 'join' / 'leave' are local events.
  on(type, fn) { this.handlers.set(type, fn); }
  emit(type, msg) { this.handlers.get(type)?.(msg); }

  setStatus(status, message = '') {
    this.status = status;
    this.message = message;
    this.emit('status', { status, message });
  }

  // To everyone else (or just `to`).
  send(msg, to = null) {
    if (!this.peer) return;
    if (to) msg = { ...msg, to };
    if (this.isHost) {
      msg = { ...msg, f: this.id };
      if (msg.t === 'pose') { this.poses.set(this.id, msg); return; } // bundled in tick()
      for (const [id, c] of this.conns) if (c.open && (!to || to === id)) c.send(msg);
    } else {
      const c = this.conns.get('host');
      if (c?.open) c.send(msg);
    }
  }
  sendTo(id, msg) { this.send(msg, id); }

  // Host: send the bundled poses. Call every frame.
  tick(dt) {
    if (!this.isHost || !this.conns.size || (this.bundleTimer -= dt) > 0) return;
    this.bundleTimer = BUNDLE_EVERY;
    for (const [id, c] of this.conns) {
      if (!c.open) continue;
      const p = {};
      for (const [who, pose] of this.poses) if (who !== id) p[who] = pose;
      if (Object.keys(p).length) c.send({ t: 'poses', p });
    }
  }

  leave() {
    const had = this.conns.size > 0;
    const conns = [...this.conns.values()];
    this.conns.clear();
    for (const c of conns) c.close();
    this.peer?.destroy();
    this.peer = null;
    this.roster = [];
    this.poses.clear();
    this.setStatus('off');
    if (had) this.emit('close');
  }

  host(tries = 0) {
    this.leave();
    const Peer = window.Peer;
    if (!Peer) return this.setStatus('error', 'Network library did not load');
    this.isHost = true;
    let saved = '';
    try { saved = localStorage.getItem('hush.roomCode') || ''; } catch { /* no storage */ }
    this.code = tries === 0 && /^[A-HJ-NP-Z]{4}$/.test(saved) ? saved
      : Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
    this.id = this.hostId = PREFIX + this.code;
    this.roster = [this.id];
    this.setStatus('connecting', 'Making a room...');
    const peer = this.peer = new Peer(this.id, peerOptions());
    peer.on('open', () => {
      try { localStorage.setItem('hush.roomCode', this.code); } catch { /* no storage */ }
      this.setStatus('waiting', `Room code: ${this.code}`);
    });
    peer.on('connection', (c) => this.addGuest(c));
    peer.on('call', (call) => this.emit('call', call));   // voice chat (src/voice.js)
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id' && tries < 5) return this.host(tries + 1); // code taken: new code
      this.setStatus('error', `Network error: ${e.type || e.message}`);
    });
    // Lost the matchmaking server (the room still works for players already in):
    // try again calmly, only if the room had opened.
    peer.on('disconnected', () => {
      if (this.peer !== peer || peer.destroyed || !['waiting', 'connected'].includes(this.status)) return;
      setTimeout(() => { if (this.peer === peer && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 5000);
    });
  }

  // Host: a guest is calling.
  addGuest(c) {
    if (this.conns.size >= MAX_PLAYERS - 1) {
      // Room full: tell them, then hang up.
      c.on('open', () => { c.send({ t: 'full', max: MAX_PLAYERS }); setTimeout(() => c.close(), 1500); });
      return;
    }
    const id = c.peer;
    this.conns.set(id, c);
    c.on('open', () => {
      if (this.conns.get(id) !== c) return;
      this.roster = [this.id, ...this.conns.keys()];
      this.sendRoster();
      this.setStatus('connected', `${this.count} of ${MAX_PLAYERS} players`);
      this.emit('open');
      this.emit('join', { f: id });
    });
    c.on('data', (msg) => {
      if (!msg || !msg.t) return;
      msg.f = id;
      if (msg.t === 'pose') { this.poses.set(id, msg); this.emit('pose', msg); return; }
      // Pass it on (to one player, or everyone else), then handle it here too.
      for (const [gid, gc] of this.conns) if (gid !== id && gc.open && (!msg.to || msg.to === gid)) gc.send(msg);
      if (!msg.to || msg.to === this.id) this.emit(msg.t, msg);
    });
    const closed = () => {
      if (this.conns.get(id) !== c) return;
      this.conns.delete(id);
      this.poses.delete(id);
      this.roster = [this.id, ...this.conns.keys()];
      this.sendRoster();
      if (this.conns.size) this.setStatus('connected', `${this.count} of ${MAX_PLAYERS} players`);
      else this.setStatus('waiting', `Everyone left. Room code: ${this.code}`);
      this.emit('leave', { f: id });
    };
    c.on('close', closed);
    c.on('error', closed);
  }

  sendRoster() {
    for (const c of this.conns.values()) if (c.open) c.send({ t: 'roster', ids: this.roster, f: this.id });
  }

  join(code) {
    this.leave();
    const Peer = window.Peer;
    if (!Peer) return this.setStatus('error', 'Network library did not load');
    this.isHost = false;
    this.code = code.trim().toUpperCase();
    this.hostId = PREFIX + this.code;
    this.setStatus('connecting', `Joining ${this.code}...`);
    const peer = this.peer = new Peer(undefined, peerOptions());
    peer.on('call', (call) => this.emit('call', call));   // voice chat (src/voice.js)
    peer.on('open', (id) => {
      this.id = id;
      const c = peer.connect(this.hostId, { reliable: true });
      this.conns.set('host', c);
      c.on('data', (msg) => this.guestData(msg));
      const closed = () => {
        if (this.conns.get('host') !== c) return;
        this.conns.delete('host');
        this.roster = [];
        if (this.status !== 'error') this.setStatus('error', 'Lost connection to host');
        this.emit('close');
      };
      c.on('close', closed);
      c.on('error', closed);
    });
    peer.on('error', (e) => {
      const why = e.type === 'peer-unavailable' ? `No room called ${this.code}` : `Network error: ${e.type || e.message}`;
      this.setStatus('error', why);
    });
  }

  guestData(msg) {
    if (!msg || !msg.t) return;
    if (msg.t === 'full') {
      this.setStatus('error', `Room ${this.code} is full (${msg.max} players max)`);
      const peer = this.peer;
      this.conns.clear();
      this.peer = null;
      setTimeout(() => peer?.destroy(), 100);
      return;
    }
    if (msg.t === 'roster') {
      const before = this.roster;
      const first = !this.connected;
      this.roster = msg.ids;
      this.setStatus('connected', `${this.count} of ${MAX_PLAYERS} players`);
      if (first) this.emit('open');
      for (const id of msg.ids) if (id !== this.id && !before.includes(id) && !first) this.emit('join', { f: id });
      for (const id of before) if (!msg.ids.includes(id)) this.emit('leave', { f: id });
      return;
    }
    if (msg.t === 'poses') {
      for (const [id, pose] of Object.entries(msg.p)) { pose.f = id; this.emit('pose', pose); }
      return;
    }
    this.emit(msg.t, msg);
  }
}
