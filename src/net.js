// HUSH: two-player networking (you + a friend), peer to peer.
//
// One player HOSTS and gets a 4-letter room code; the other JOINS with it.
// The two headsets then talk directly (WebRTC). A free public PeerJS server
// is only used to find each other. Uses lib/peerjs (loaded in index.html).
//
// Messages are small objects: { t: 'type', ...data }.

const PREFIX = 'hush-vr-game-';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O (look like 1 and 0)

function peerOptions() {
  // ?peer=host:port lets automated tests use a local server instead.
  const p = new URLSearchParams(location.search).get('peer');
  const opts = { debug: 1 };
  if (p) {
    const [host, port] = p.split(':');
    Object.assign(opts, { host, port: Number(port) || 9000, path: '/', secure: false });
  }
  return opts;
}

export class Net {
  constructor() {
    this.peer = null;
    this.conn = null;
    this.isHost = false;
    this.code = '';
    this.status = 'off'; // off | connecting | waiting | connected | error
    this.message = '';
    this.handlers = new Map();
  }

  get connected() { return this.status === 'connected'; }

  // fn(msg) for one message type; 'open' / 'close' / 'status' are local events.
  on(type, fn) { this.handlers.set(type, fn); }
  emit(type, msg) { this.handlers.get(type)?.(msg); }

  setStatus(status, message = '') {
    this.status = status;
    this.message = message;
    this.emit('status', { status, message });
  }

  send(msg) {
    if (this.conn && this.connected) this.conn.send(msg);
  }

  leave() {
    const had = this.conn;
    this.conn = null;
    had?.close();
    this.peer?.destroy();
    this.peer = null;
    this.setStatus('off');
    if (had) this.emit('close');
  }

  host(tries = 0) {
    this.leave();
    const Peer = window.Peer;
    if (!Peer) return this.setStatus('error', 'Network library did not load');
    this.isHost = true;
    this.code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
    this.setStatus('connecting', 'Making a room...');
    const peer = this.peer = new Peer(PREFIX + this.code, peerOptions());
    peer.on('open', () => this.setStatus('waiting', `Room code: ${this.code}`));
    peer.on('connection', (c) => {
      if (this.conn) { c.on('open', () => c.close()); return; } // only 2 players for now
      this.attach(c);
    });
    peer.on('error', (e) => {
      if (e.type === 'unavailable-id' && tries < 5) return this.host(tries + 1); // code taken: new code
      this.setStatus('error', `Network error: ${e.type || e.message}`);
    });
    peer.on('disconnected', () => { if (!this.conn) peer.reconnect(); });
  }

  join(code) {
    this.leave();
    const Peer = window.Peer;
    if (!Peer) return this.setStatus('error', 'Network library did not load');
    this.isHost = false;
    this.code = code.trim().toUpperCase();
    this.setStatus('connecting', `Joining ${this.code}...`);
    const peer = this.peer = new Peer(undefined, peerOptions());
    peer.on('open', () => this.attach(peer.connect(PREFIX + this.code, { reliable: true })));
    peer.on('error', (e) => {
      const why = e.type === 'peer-unavailable' ? `No room called ${this.code}` : `Network error: ${e.type || e.message}`;
      this.setStatus('error', why);
    });
  }

  attach(c) {
    this.conn = c;
    c.on('open', () => {
      this.setStatus('connected', this.isHost ? 'Your friend joined!' : 'Connected to your friend!');
      this.emit('open');
    });
    c.on('data', (msg) => { if (msg && msg.t) this.emit(msg.t, msg); });
    const closed = () => {
      if (this.conn !== c) return;
      this.conn = null;
      this.setStatus(this.isHost ? 'waiting' : 'error', this.isHost ? `Friend left. Room code: ${this.code}` : 'Lost connection to host');
      this.emit('close');
    };
    c.on('close', closed);
    c.on('error', closed);
  }
}
