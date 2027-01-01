'use strict';
/* Nova Stream — production server
   TikTok LIVE events (username only, unofficial connector) -> WebSocket -> OBS overlays.
   No TikTok password is ever asked or stored.
   Robustness pass: no single bad event/client/request may hang, freeze or
   crash the process mid-stream. Everything unbounded is capped, throttled,
   timed out or coalesced; behavior/API shapes are preserved. */
const path = require('path');
const http = require('http');
const fs = require('fs');
const cryptoM = require('crypto');
const express = require('express');
const { WebSocketServer } = require('ws');

/* ---- last-resort guards: log and keep serving the stream ---- */
process.on('unhandledRejection', (e) => console.error('[guard] unhandledRejection:', e?.stack || e));
process.on('uncaughtException', (e) => console.error('[guard] uncaughtException:', e?.stack || e));

const PORT = process.env.PORT || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // Render proxy: req.ip = real client for rate limits
/* Body size: tiny everywhere except owner gallery uploads (alert media). */
const jsonSmall = express.json({ limit: '64kb' });
const jsonGallery = express.json({ limit: '16mb' });
app.use((req, res, next) => (
  req.method === 'POST' && req.path === '/api/gallery' ? jsonGallery : jsonSmall
)(req, res, next));
app.use((req, res, next) => { // CORS so the designed preview UI can drive this backend
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Headers', 'Content-Type, x-admin-token, x-session');
  res.set('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

/* ---- tiny fixed-window rate limiter (bounded, swept) ---- */
const rateMaps = [];
function makeRateMap() { const m = new Map(); rateMaps.push(m); return m; }
function rateLimited(map, key, limit, windowMs) { // returns retry-after seconds, 0 = allowed
  const now = Date.now();
  let rec = map.get(key);
  if (!rec || rec.reset <= now) {
    if (map.size > 5000) map.clear(); // hard bound; windows are short
    rec = { count: 0, reset: now + windowMs }; map.set(key, rec);
  }
  rec.count += 1;
  return rec.count > limit ? Math.max(1, Math.ceil((rec.reset - now) / 1000)) : 0;
}
const ipOf = (req) => String(req.ip || req.socket?.remoteAddress || 'unknown');

/* Design assets ship as base64 text (.webp.b64 / .png.b64) so the repo
   stays text-only; decode on the fly with a byte-capped LRU cache.
   Async reads so a multi-MB asset never blocks the event loop mid-stream.
   The exact preview frontend (nova-stream-export) is served from public/. */
const assetCache = new Map(); // name -> Buffer, insertion order = LRU
const assetInflight = new Map();
let assetCacheBytes = 0;
const ASSET_CACHE_MAX = 24 * 1024 * 1024;
async function loadAsset(name) {
  const dir = path.join(__dirname, 'public', 'assets');
  let b64;
  try { b64 = await fs.promises.readFile(path.join(dir, name + '.b64'), 'utf8'); }
  catch {
    const parts = (await fs.promises.readdir(dir)).filter(f => f.startsWith(name + '.b64.part')).sort();
    if (!parts.length) throw new Error('asset not found');
    b64 = (await Promise.all(parts.map(f => fs.promises.readFile(path.join(dir, f), 'utf8')))).join('');
  }
  return Buffer.from(b64, 'base64');
}
app.get('/assets/:name', async (req, res, next) => {
  const name = path.basename(req.params.name);
  if (!/^[A-Za-z0-9._-]+\.(webp|png)$/.test(name)) return next();
  let buf = assetCache.get(name);
  if (buf) { assetCache.delete(name); assetCache.set(name, buf); } // LRU touch
  else {
    try {
      if (!assetInflight.has(name)) assetInflight.set(name, loadAsset(name).finally(() => assetInflight.delete(name)));
      buf = await assetInflight.get(name);
    } catch { return next(); }
    if (buf.length <= ASSET_CACHE_MAX) {
      assetCache.set(name, buf); assetCacheBytes += buf.length;
      while (assetCacheBytes > ASSET_CACHE_MAX && assetCache.size > 1) {
        const [oldName, oldBuf] = assetCache.entries().next().value;
        assetCache.delete(oldName); assetCacheBytes -= oldBuf.length;
      }
    }
  }
  res.type(name.endsWith('.png') ? 'image/png' : 'image/webp')
    .set('Cache-Control', 'public, max-age=86400').send(buf);
});
app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1h',
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('index.html') || filePath.endsWith('overlay.html') || filePath.endsWith('overlay.js')) res.set('Cache-Control', 'no-cache');
  },
}));

/* ---------------- state ---------------- */
function freshState() {
  return {
    connected: false, connecting: false, username: null, roomId: null, error: null,
    mock: false, viewerCount: 0, totalLikes: 0,
    likers: {}, gifters: {}, sharers: {}, // key -> {name, avatar, value}
    latest: { like: null, follow: null, gift: null, share: null, comment: null, subscribe: null, viewer: null },
    recent: { like: [], follow: [], gift: [], share: [], comment: [], subscribe: [], viewer: [] },
    // goals counters fed by real events; donations mirrors coins (goal kind
    // in the UI is 'coins' labelled donations; alias kept in sync).
    goals: { likes: 0, follows: 0, gifts: 0, coins: 0, donations: 0, heartme: 0, shares: 0, comments: 0, subscribers: 0 },
    comments: [], startedAt: Date.now(), seq: 0,
  };
}
let state = freshState();

function top(map, n = 10) {
  return Object.values(map).sort((a, b) => b.value - a.value).slice(0, n);
}
const RECENT_TTL = 90 * 1000; // المتفاعل يبقى بالدور 90 ثانية من آخر تفاعل، بعدها يختفي
function pruneRecent() { // server-side expiry: actually drop, don't just hide
  const cutoff = Date.now() - RECENT_TTL;
  let changed = false;
  for (const k of Object.keys(state.recent)) {
    const before = state.recent[k].length;
    state.recent[k] = state.recent[k].filter(p => (p.at || 0) > cutoff);
    if (state.recent[k].length !== before) changed = true;
    if (state.latest[k] && (state.latest[k].at || 0) <= cutoff) { state.latest[k] = null; changed = true; }
  }
  return changed;
}
function publicState() {
  pruneRecent();
  return {
    connected: state.connected, connecting: state.connecting, username: state.username,
    roomId: state.roomId, error: state.error, mock: state.mock,
    viewerCount: state.viewerCount, totalLikes: state.totalLikes,
    topLikers: top(state.likers), topGifters: top(state.gifters), topSharers: top(state.sharers),
    latest: state.latest, recent: state.recent, goals: { ...state.goals }, comments: state.comments.slice(-30),
    startedAt: state.startedAt, seq: state.seq,
  };
}

/* ---------------- websocket ---------------- */
const server = http.createServer(app);
server.headersTimeout = 15000;
server.requestTimeout = 120000; // gallery upload on a slow connection
server.keepAliveTimeout = 5000;
const MAX_WS_CLIENTS = 200;
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024, perMessageDeflate: false });
wss.on('error', (e) => console.error('[ws] server error:', e?.message || e));
let droppedEvents = 0;
function broadcast(msg, droppable = false) {
  if (!wss.clients.size) return;
  let s;
  try { s = JSON.stringify(msg); } catch { return; }
  for (const c of wss.clients) {
    if (c.readyState !== 1) continue;
    // Backpressure: a dead/slow overlay must not buffer unboundedly.
    if (c.bufferedAmount > 4 * 1024 * 1024) { try { c.terminate(); } catch (_) {} continue; }
    if (droppable && c.bufferedAmount > 512 * 1024) continue; // next state supersedes this one
    try { c.send(s, (err) => { if (err) try { c.terminate(); } catch (_) {} }); }
    catch (_) { try { c.terminate(); } catch (_) {} }
  }
}
let stateTimer = null, lastStateJson = '';
function pushState(force = false) { // throttle state pushes to ~3/s, skip if unchanged
  if (stateTimer && !force) return;
  clearTimeout(stateTimer);
  const send = () => {
    stateTimer = null;
    if (!wss.clients.size) { lastStateJson = ''; return; }
    const s = JSON.stringify({ type: 'state', state: publicState() });
    if (!force && s === lastStateJson) return;
    lastStateJson = s;
    for (const c of wss.clients) {
      if (c.readyState !== 1 || c.bufferedAmount > 512 * 1024) continue;
      try { c.send(s, (err) => { if (err) try { c.terminate(); } catch (_) {} }); } catch (_) {}
    }
  };
  if (force) send();
  else { stateTimer = setTimeout(send, 300); stateTimer.unref?.(); }
}
wss.on('connection', (ws) => {
  if (wss.clients.size > MAX_WS_CLIENTS) { try { ws.close(1013, 'too many clients'); } catch (_) {} return; }
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.on('error', () => { try { ws.terminate(); } catch (_) {} });
  ws.on('message', () => {}); // overlays never need to send; ignore (maxPayload caps size)
  try { ws.send(JSON.stringify({ type: 'state', state: publicState() })); } catch (_) {}
});
setInterval(() => { // heartbeat: reap dead clients (OBS closed, network gone)
  for (const c of wss.clients) {
    if (c.isAlive === false) { try { c.terminate(); } catch (_) {} continue; }
    c.isAlive = false;
    try { c.ping(); } catch (_) { try { c.terminate(); } catch (_) {} }
  }
}, 30000).unref?.();
setInterval(() => { if (pruneRecent()) pushState(); }, 5000).unref?.(); // 90s expiry even when idle
setInterval(() => { if (wss.clients.size) pushState(); }, 10000).unref?.(); // unchanged states are skipped
/* تصفير كامل: عند قطع الاتصال أو الاتصال بحساب جديد لا تبقى أسماء/عدادات قديمة */
function resetAggregates(keep = {}) {
  const seq = state.seq; // cid/eid يبقى متزايداً حتى لا يتكرر نطق قديم
  state = { ...freshState(), seq, ...keep };
  likeBuffer.clear(); clearTimeout(likeTimer); likeTimer = null;
  lastStateJson = '';
  pushState(true);
}

/* ---------------- event normalization ---------------- */
const clampNum = (v, min, max, dflt = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : dflt;
};
function cleanUser(u) {
  u = (u && typeof u === 'object') ? u : {};
  const avatar = typeof u.avatar === 'string' && /^https?:\/\//.test(u.avatar) ? u.avatar.slice(0, 500) : '';
  return {
    id: String(u.id || '').slice(0, 80),
    name: String(u.name || 'مشاهد').slice(0, 80) || 'مشاهد',
    avatar,
  };
}
function pushRecent(kind, entry) {
  const q = state.recent[kind]; if (!q) return;
  const key = (entry.id || entry.name || '').toLowerCase();
  const i = q.findIndex(x => (x.id || x.name || '').toLowerCase() === key);
  if (i >= 0) q.splice(i, 1);
  q.unshift(entry); if (q.length > 20) q.length = 20;
}
const MAP_CAP = 1000, MAP_KEEP = 300; // long stream: bound user maps + sort cost
function bump(map, user, amount) {
  const key = (user.id || user.name || '؟').toLowerCase();
  if (!map[key]) {
    if (Object.keys(map).length >= MAP_CAP) { // prune to current top, rarely
      const keep = top(map, MAP_KEEP);
      for (const k of Object.keys(map)) delete map[k];
      for (const e of keep) map[(e.id || e.name || '؟').toLowerCase()] = e;
    }
    map[key] = { id: user.id, name: user.name, avatar: user.avatar || '', value: 0 };
  }
  map[key].value += amount;
  if (user.avatar) map[key].avatar = user.avatar;
  if (user.name) map[key].name = user.name;
}
/* Event broadcast flood control. Likes are the flood (thousands/min on a big
   stream): counters/latest update instantly, but the wire event is coalesced
   per user over 300ms. Other events pass immediately up to a high ceiling;
   beyond it they still count in state, only the broadcast is dropped. */
const likeBuffer = new Map(); // key -> event with summed count
let likeTimer = null;
function flushLikes() {
  likeTimer = null;
  for (const ev of likeBuffer.values()) broadcast({ type: 'event', event: ev });
  likeBuffer.clear();
}
let eventWindowStart = 0, eventWindowCount = 0;
function broadcastEvent(ev) {
  if (ev.type === 'like') {
    const key = (ev.user.id || ev.user.name || '').toLowerCase();
    const prev = likeBuffer.get(key);
    if (prev) { prev.count += ev.count; prev.at = ev.at; prev.eid = ev.eid; }
    else if (likeBuffer.size < 200) likeBuffer.set(key, { ...ev });
    else droppedEvents += 1; // state/counters already include it
    if (!likeTimer) { likeTimer = setTimeout(flushLikes, 300); likeTimer.unref?.(); }
    return;
  }
  if (ev.type === 'viewers' || ev.type === 'join') return; // state carries viewerCount
  const now = Date.now();
  if (now - eventWindowStart >= 1000) { eventWindowStart = now; eventWindowCount = 0; }
  if (++eventWindowCount > 100) { droppedEvents += 1; return; }
  broadcast({ type: 'event', event: ev });
}
function handleEvent(rawEv) {
  try {
    const ev = (rawEv && typeof rawEv === 'object') ? rawEv : {};
    const user = cleanUser(ev.user);
    const now = Date.now();
    const eid = ++state.seq;
    let out = null;
    switch (ev.type) {
      case 'like': {
        const n = Math.round(clampNum(ev.count, 1, 100000, 1));
        state.totalLikes += n; state.goals.likes += n;
        bump(state.likers, user, n);
        state.latest.like = { ...user, count: n, at: now, eid }; pushRecent('like', state.latest.like);
        out = { type: 'like', user, count: n, at: now, eid };
        break;
      }
      case 'gift': {
        const count = Math.round(clampNum(ev.count, 1, 100000, 1));
        const coinsEach = clampNum(ev.coins, 0, 10000000, 0);
        const coins = coinsEach * count;
        const giftName = String(ev.giftName || 'هدية').slice(0, 80);
        state.goals.gifts += count; state.goals.coins += coins; state.goals.donations = state.goals.coins;
        bump(state.gifters, user, coins || count);
        if (/heart\s*me|team\s*heart|أحبني|قلب\s*الفريق/i.test(giftName)) state.goals.heartme += count;
        state.latest.gift = { ...user, giftName, coins: coinsEach, count, at: now, eid }; pushRecent('gift', state.latest.gift);
        out = { type: 'gift', user, giftName, coins: coinsEach, count, at: now, eid };
        break;
      }
      case 'follow':
        state.goals.follows += 1;
        state.latest.follow = { ...user, at: now, eid }; pushRecent('follow', state.latest.follow);
        out = { type: 'follow', user, at: now, eid };
        break;
      case 'share':
        state.goals.shares += 1;
        bump(state.sharers, user, 1);
        state.latest.share = { ...user, at: now, eid }; pushRecent('share', state.latest.share);
        out = { type: 'share', user, at: now, eid };
        break;
      case 'comment': {
        const text = String(ev.text || '').slice(0, 200);
        state.goals.comments += 1;
        state.comments.push({ ...user, text, at: now, cid: eid });
        if (state.comments.length > 60) state.comments.splice(0, state.comments.length - 60);
        state.latest.comment = { ...user, text, at: now, eid }; pushRecent('comment', state.latest.comment);
        out = { type: 'comment', user, text, at: now, eid };
        break;
      }
      case 'subscribe':
        state.goals.heartme += 1; state.goals.subscribers += 1;
        state.latest.subscribe = { ...user, at: now, eid }; pushRecent('subscribe', state.latest.subscribe);
        out = { type: 'subscribe', user, at: now, eid };
        break;
      case 'viewers':
        state.viewerCount = Math.round(clampNum(ev.count, 0, 100000000, 0));
        out = { type: 'viewers', user, count: state.viewerCount, at: now, eid };
        break;
      case 'join':
        state.latest.viewer = { ...user, at: now, eid }; pushRecent('viewer', state.latest.viewer);
        out = { type: 'join', user, at: now, eid };
        break;
      default:
        return;
    }
    if (out) broadcastEvent(out);
    pushState();
  } catch (e) { console.error('[event] dropped malformed event:', e?.message || e); }
}

/* ---------------- TikTok connector ---------------- */
let conn = null, reconnectTimer = null, wantConnected = false;
let connGen = 0;        // generation guard: stale connections can never mutate state
let reconnectAttempt = 0;
function pickUser(d) {
  d = (d && typeof d === 'object') ? d : {};
  const u = (d.user && typeof d.user === 'object') ? d.user : d;
  const avatar =
    u.profilePictureUrl || u.profilePicture?.url?.[0] || u.avatarThumb?.urlList?.[0] ||
    d.profilePictureUrl || '';
  return cleanUser({
    id: u.uniqueId || u.displayId || u.userId || d.uniqueId || '',
    name: u.nickname || u.uniqueId || u.displayId || d.nickname || d.uniqueId || 'مشاهد',
    avatar: typeof avatar === 'string' ? avatar : '',
  });
}
async function connectTikTok(username, fresh = true) {
  if (fresh && mockTimer) setMock(false); // التجريبي لا يختلط بالبث الحقيقي
  disconnectTikTok(false);
  const gen = ++connGen;
  wantConnected = true;
  if (fresh) { reconnectAttempt = 0; resetAggregates({ connecting: true, username }); } // حساب جديد/إعادة اتصال يدوية: ابدأ من الصفر
  state.connecting = true; state.error = null; state.username = username; pushState(true);
  let TikTokLiveConnection, WebcastEvent, ControlEvent;
  try {
    ({ TikTokLiveConnection, WebcastEvent, ControlEvent } = require('tiktok-live-connector'));
  } catch (e) {
    if (gen === connGen) { state.connecting = false; state.error = 'مكتبة الربط غير مثبتة: ' + e.message; pushState(true); }
    throw e;
  }
  const opts = {};
  if (process.env.TIKTOK_SIGN_API_KEY) opts.apiKey = process.env.TIKTOK_SIGN_API_KEY;
  const myConn = new TikTokLiveConnection(username.replace(/^@/, ''), opts);
  conn = myConn;
  const live = () => gen === connGen && conn === myConn; // ignore events from replaced/dead connections
  const on = (names, fn) => {
    for (const n of names) {
      const ev = (WebcastEvent && WebcastEvent[n]) || (ControlEvent && ControlEvent[n]) || n.toLowerCase();
      try { myConn.on(ev, (d) => { if (live()) fn(d || {}); }); } catch (_) {}
    }
  };
  on(['CHAT'], d => handleEvent({ type: 'comment', user: pickUser(d), text: d.comment || d.content || '' }));
  on(['LIKE'], d => handleEvent({ type: 'like', user: pickUser(d), count: d.likeCount || d.count || 1, total: d.totalLikeCount }));
  on(['GIFT'], d => {
    const g = d.gift || d.extendedGiftInfo || {};
    const type = g.type ?? d.giftType;
    if (type === 1 && !d.repeatEnd) return; // streak gift: count once at end
    handleEvent({
      type: 'gift', user: pickUser(d),
      giftName: g.name || d.giftName || 'هدية',
      coins: g.diamondCount ?? g.cost ?? d.diamondCount ?? 0,
      count: d.repeatCount || 1,
    });
  });
  on(['FOLLOW'], d => handleEvent({ type: 'follow', user: pickUser(d) }));
  on(['SHARE'], d => handleEvent({ type: 'share', user: pickUser(d) }));
  on(['MEMBER', 'JOIN'], d => handleEvent({ type: 'join', user: pickUser(d) }));
  on(['SUBSCRIBE', 'SUPER_FAN'], d => handleEvent({ type: 'subscribe', user: pickUser(d) }));
  on(['ROOM_USER', 'VIEWERS'], d => handleEvent({ type: 'viewers', count: d.viewerCount ?? d.count ?? 0 }));
  on(['DISCONNECTED', 'STREAM_END'], () => {
    if (!live()) return;
    state.connected = false; pushState(true);
    if (wantConnected) scheduleReconnect(username, gen);
  });
  myConn.on('error', (e) => { if (live()) console.error('[tiktok] error:', e?.info || e?.message || e); });
  try {
    const s = await Promise.race([
      myConn.connect(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('connect timeout')), 45000).unref?.()),
    ]);
    if (!live()) { try { myConn.disconnect(); } catch (_) {} return; } // superseded while connecting
    state.connected = true; state.connecting = false; state.roomId = s?.roomId || null; state.error = null;
    reconnectAttempt = 0;
    console.log(`[tiktok] connected @${username} room=${state.roomId}`);
  } catch (e) {
    try { myConn.disconnect(); } catch (_) {}
    if (!live()) return;
    if (conn === myConn) conn = null;
    state.connected = false; state.connecting = false;
    state.error = 'تعذّر الاتصال — تأكد أن البث مباشر الآن وأن اسم المستخدم صحيح. (' + (e?.info || e?.message || e) + ')';
    console.error('[tiktok] connect failed:', state.error);
    if (wantConnected) scheduleReconnect(username, gen);
  }
  if (live()) pushState(true);
}
function scheduleReconnect(username, gen) {
  if (reconnectTimer) return; // DISCONNECTED + STREAM_END + connect-fail collapse into one
  // Exponential backoff with jitter: 20s -> 40s -> 80s ... capped 5min.
  // إعادة اتصال تلقائية بنفس الجلسة: لا تصفير
  const delay = Math.min(300000, 5000 * 2 ** reconnectAttempt) + Math.floor(Math.random() * 5000);
  reconnectAttempt += 1;
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    if (wantConnected && gen === connGen) connectTikTok(username, false).catch(() => {});
  }, delay);
  reconnectTimer.unref?.();
}
function disconnectTikTok(clearWant = true) {
  if (clearWant) wantConnected = false;
  connGen += 1; // invalidate every handler of the outgoing connection
  clearTimeout(reconnectTimer); reconnectTimer = null;
  if (conn) { try { conn.disconnect(); } catch (_) {} conn = null; }
  state.connected = false; state.connecting = false;
}

/* ---------------- mock mode ---------------- */
let mockTimer = null;
const MOCK_NAMES = ['سارة', 'أحمد', 'نورة', 'خالد', 'ليان', 'عمر', 'ريم', 'يوسف', 'هيا', 'فارس', 'دانا', 'سامي'];
const MOCK_GIFTS = [['وردة', 1], ['قلب أحبني', 1], ['عطر', 20], ['دونات', 30], ['تاج صغير', 99], ['قلب اليد', 100], ['مجرة', 1000], ['أسد', 29999]];
const MOCK_COMMENTS = ['بث جميل 🌟', 'شكراً لدعمكم 💙', 'أهلاً بالجميع 👋', 'منوّرين!', 'كبّسوا يا جماعة 🔥', 'أحلى بث', 'تابعوا المضيف ❤️'];
function mockUser() {
  const name = MOCK_NAMES[Math.floor(Math.random() * MOCK_NAMES.length)];
  return { id: name, name, avatar: '' };
}
const MOCK_KINDS = new Set(['like', 'gift', 'follow', 'share', 'comment', 'subscribe', 'heartme']);
function mockEvent(kind) {
  const user = mockUser();
  if (!MOCK_KINDS.has(kind)) kind = ['like', 'like', 'like', 'gift', 'follow', 'share', 'comment'][Math.floor(Math.random() * 7)];
  if (kind === 'like') handleEvent({ type: 'like', user, count: 1 + Math.floor(Math.random() * 40) });
  else if (kind === 'gift') { const [g, c] = MOCK_GIFTS[Math.floor(Math.random() * MOCK_GIFTS.length)]; handleEvent({ type: 'gift', user, giftName: g, coins: c, count: 1 }); }
  else if (kind === 'follow') handleEvent({ type: 'follow', user });
  else if (kind === 'share') handleEvent({ type: 'share', user });
  else if (kind === 'comment') handleEvent({ type: 'comment', user, text: MOCK_COMMENTS[Math.floor(Math.random() * MOCK_COMMENTS.length)] });
  else if (kind === 'subscribe') handleEvent({ type: 'subscribe', user });
  else if (kind === 'heartme') handleEvent({ type: 'gift', user, giftName: 'قلب أحبني', coins: 1, count: 1 });
}
function setMock(onOff) {
  state.mock = !!onOff;
  clearInterval(mockTimer); mockTimer = null;
  if (state.mock) {
    state.viewerCount = 128;
    mockTimer = setInterval(() => { mockEvent(); if (Math.random() < .3) state.viewerCount = Math.max(10, state.viewerCount + Math.floor(Math.random() * 21) - 8); }, 1400);
    mockTimer.unref?.();
  }
  pushState(true);
}

/* ---------------- REST ---------------- */
/* Test/mock/reset: admin token OR a signed-in session. Previously these were
   wide open whenever ADMIN_TOKEN was unset — anyone could inject fake
   gifts/comments into a live overlay + TTS. */
function auth(req, res, next) {
  const t = req.headers['x-admin-token'] || req.query.token;
  if (ADMIN_TOKEN && t === ADMIN_TOKEN) return next();
  if (sessionUser(req)) return next();
  res.status(401).json({ ok: false, error: 'سجّل دخولك أولاً' });
}
app.get('/healthz', (req, res) => res.json({
  ok: true, uptime: process.uptime(), connected: state.connected, mock: state.mock,
  wsClients: wss.clients.size, droppedEvents,
  rssMB: Math.round(process.memoryUsage().rss / 1048576),
  tts: { active: ttsActive, queued: ttsQueue.length, cache: ttsCache.size },
}));
app.get('/api/status', (req, res) => res.json({ ok: true, connected: state.connected, connecting: state.connecting, username: state.username, mock: state.mock, error: state.error, viewerCount: state.viewerCount }));
app.get('/api/state', (req, res) => res.json({ ok: true, state: publicState() }));
const connectRate = makeRateMap(), disconnectRate = makeRateMap(), testRate = makeRateMap();
app.post('/api/connect', async (req, res) => { // public: username + connect only, per owner
  const username = String(req.body?.username || '').trim().replace(/^@/, '');
  if (!/^[A-Za-z0-9._]{1,64}$/.test(username)) return res.status(400).json({ ok: false, error: 'اكتب اسم مستخدم TikTok صحيح' });
  // Idempotent: double-click / second tab for the same account is a no-op,
  // never a reconnect storm or a counter reset.
  if (wantConnected && state.username === username && (state.connected || state.connecting)) {
    return res.json({ ok: true, connecting: state.connecting, connected: state.connected, username });
  }
  const retry = rateLimited(connectRate, ipOf(req), 12, 60000);
  if (retry) return res.status(429).json({ ok: false, error: 'محاولات اتصال كثيرة، انتظر قليلاً', retryAfter: retry });
  connectTikTok(username).catch(() => {});
  res.json({ ok: true, connecting: true, username });
});
app.post('/api/disconnect', (req, res) => {
  const retry = rateLimited(disconnectRate, ipOf(req), 30, 60000);
  if (retry) return res.status(429).json({ ok: false, error: 'طلبات كثيرة، انتظر قليلاً', retryAfter: retry });
  disconnectTikTok();
  setMock(false);
  resetAggregates(); // العدادات والأسماء تصفّر فوراً عند قطع الاتصال
  res.json({ ok: true });
});
app.post('/api/reset', auth, (req, res) => {
  const keep = { connected: state.connected, username: state.username, mock: state.mock, roomId: state.roomId };
  resetAggregates(keep);
  res.json({ ok: true });
});
app.post('/api/test-event', auth, (req, res) => {
  const retry = rateLimited(testRate, ipOf(req), 600, 60000);
  if (retry) return res.status(429).json({ ok: false, error: 'أحداث تجريبية كثيرة', retryAfter: retry });
  mockEvent(req.body?.kind); res.json({ ok: true });
});
app.post('/api/mock', auth, (req, res) => { setMock(!!req.body?.on); res.json({ ok: true, mock: state.mock }); });


/* ---------------- email auth (passwordless code) ---------------- */
const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'hhmmh8194@gmail.com').toLowerCase();
const usersFile = path.join(__dirname, 'users.json');
let users = {};
try { const p = JSON.parse(fs.readFileSync(usersFile, 'utf8')); if (p && typeof p === 'object' && !Array.isArray(p)) users = p; } catch {}
/* Async, debounced, atomic writes — a sync write of a growing file blocks
   the event loop (stream freeze) exactly when someone signs in. */
function makeSaver(file, getData) {
  let timer = null, writing = false, dirty = false;
  const run = async () => {
    if (writing) { dirty = true; return; }
    writing = true;
    try {
      const tmp = file + '.tmp';
      await fs.promises.writeFile(tmp, JSON.stringify(getData()));
      await fs.promises.rename(tmp, file);
    } catch (e) { console.error('[save]', path.basename(file), e?.message || e); }
    writing = false;
    if (dirty) { dirty = false; run(); }
  };
  const save = () => { clearTimeout(timer); timer = setTimeout(run, 500); timer.unref?.(); };
  save.flushSync = () => { try { fs.writeFileSync(file + '.tmp', JSON.stringify(getData())); fs.renameSync(file + '.tmp', file); } catch (_) {} };
  return save;
}
const saveUsers = makeSaver(usersFile, () => users);
const codes = {}; // email -> {code, exp, name, attempts}
const sessions = {}; // legacy token -> email (signed tokens are primary)
const MAIL_TIMEOUT = 8000;
async function sendCodeEmail(email, code) {
  const html = '<div dir="rtl" style="font-family:sans-serif"><h2>Nova Stream</h2><p>رمز التأكيد تبعك:</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px">' + code + '</p><p>بينتهي بعد 10 دقائق.</p></div>';
  if (process.env.BREVO_API_KEY) {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST',
      signal: AbortSignal.timeout(MAIL_TIMEOUT),
      headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'Nova Stream', email: process.env.BREVO_SENDER || 'hhmmh8194@gmail.com' }, to: [{ email }],
        subject: 'رمز تأكيد Nova Stream: ' + code, htmlContent: html }) });
    global.__mailErr = r.ok ? '' : (r.status + ' ' + (await r.text().catch(()=>'')).slice(0,300));
    return r.ok;
  }
  if (process.env.SMTP_USER && process.env.SMTP_PASS && !process.env.RESEND_API_KEY) {
    const nodemailer = require('nodemailer');
    const tr = nodemailer.createTransport({ service: 'gmail',
      connectionTimeout: MAIL_TIMEOUT, greetingTimeout: MAIL_TIMEOUT, socketTimeout: MAIL_TIMEOUT,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
    await tr.sendMail({ from: 'Nova Stream <' + process.env.SMTP_USER + '>', to: email,
      subject: 'رمز تأكيد Nova Stream: ' + code, html });
    return true;
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.log('MAIL not configured; code for', email, code); return false; }
  const r = await fetch('https://api.resend.com/emails', { method: 'POST',
    signal: AbortSignal.timeout(MAIL_TIMEOUT),
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'Nova Stream <onboarding@resend.dev>', to: [email],
      subject: 'رمز تأكيد Nova Stream: ' + code, html }) });
  return r.ok;
}
/* Code requests: per-email cooldown + hourly cap, per-IP cap (mail-bomb /
   Brevo-quota protection). A failed send shortens the cooldown so a real
   user is not locked out by a provider hiccup. */
const codeCooldown = new Map(); // email -> until ts
const codeEmailRate = makeRateMap(), codeIpRate = makeRateMap(), verifyIpRate = makeRateMap();
app.post('/api/auth/request-code', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 254);
  const name = String(req.body?.name || '').trim().slice(0, 60);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ ok: false, error: 'بريد غير صحيح' });
  const now = Date.now();
  const until = codeCooldown.get(email) || 0;
  if (until > now) return res.status(429).json({ ok: false, error: 'انتظر قليلاً قبل طلب رمز جديد', retryAfter: Math.ceil((until - now) / 1000) });
  let retry = rateLimited(codeEmailRate, email, 5, 3600000);
  if (!retry) retry = rateLimited(codeIpRate, ipOf(req), 20, 3600000);
  if (retry) return res.status(429).json({ ok: false, error: 'طلبات رموز كثيرة، حاول لاحقاً', retryAfter: retry });
  if (Object.keys(codes).length > 1000) { // bound pending codes
    for (const [e, r] of Object.entries(codes)) if (r.exp < now) delete codes[e];
    if (Object.keys(codes).length > 1000) return res.status(429).json({ ok: false, error: 'حاول لاحقاً', retryAfter: 60 });
  }
  const code = String(cryptoM.randomInt(100000, 1000000));
  codes[email] = { code, exp: now + 10 * 60 * 1000, name, attempts: 0 };
  codeCooldown.set(email, now + 45000);
  const sent = await sendCodeEmail(email, code).catch((e) => { console.error('[mail]', e?.message || e); return false; });
  if (!sent) codeCooldown.set(email, Date.now() + 15000);
  res.json({ ok: true, sent, exists: !!users[email] });
});
app.post('/api/auth/verify', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 254);
  const code = String(req.body?.code || '').trim().slice(0, 12);
  const retry = rateLimited(verifyIpRate, ipOf(req), 30, 600000);
  if (retry) return res.status(429).json({ ok: false, error: 'محاولات كثيرة، حاول لاحقاً', retryAfter: retry });
  const rec = codes[email];
  const match = rec && rec.code.length === code.length &&
    cryptoM.timingSafeEqual(Buffer.from(rec.code), Buffer.from(code));
  if (!rec || rec.exp < Date.now() || !match) {
    if (rec && ++rec.attempts >= 5) delete codes[email]; // brute-force cap: 5 guesses per code
    return res.status(400).json({ ok: false, error: 'الرمز غير صحيح أو منتهي' });
  }
  delete codes[email];
  if (!users[email]) users[email] = { email, name: rec.name || email.split('@')[0], createdAt: Date.now() };
  if (rec.name) users[email].name = rec.name;
  saveUsers();
  const token = signToken({ email, name: users[email].name, exp: Date.now() + 90*24*3600*1000 });
  res.json({ ok: true, token, user: { email, name: users[email].name, owner: email === OWNER_EMAIL } });
});
/* Token secret: env, else a generated+persisted random secret. The old
   fallback was a public constant — anyone could forge an owner token. */
function loadAuthSecret() {
  if (process.env.AUTH_SECRET) return process.env.AUTH_SECRET;
  /* Stable across restarts/redeploys: derive from an existing env secret
     (Render env persists; the disk does not — a file secret was regenerated
     on every redeploy, logging everyone out). Hash so the raw key is never
     the signing key itself. */
  const envSecret = process.env.BREVO_API_KEY || process.env.RESEND_API_KEY
    || process.env.SMTP_PASS || process.env.ADMIN_TOKEN;
  if (envSecret) return cryptoM.createHash('sha256').update('nova-stream-auth:' + envSecret).digest('hex');
  const file = path.join(__dirname, '.auth-secret');
  try { const s = fs.readFileSync(file, 'utf8').trim(); if (s.length >= 32) return s; } catch {}
  const s = cryptoM.randomBytes(32).toString('hex');
  try { fs.writeFileSync(file, s, { mode: 0o600 }); } catch {}
  console.warn('[auth] AUTH_SECRET not set: using generated secret. Set AUTH_SECRET in Render env so logins survive redeploys.');
  return s;
}
const AUTH_SECRET = loadAuthSecret();
function signToken(p){ const b=Buffer.from(JSON.stringify(p)).toString('base64url'); const sig=cryptoM.createHmac('sha256',AUTH_SECRET).update(b).digest('base64url'); return b+'.'+sig; }
function readToken(t){ try{ const [b,sig]=String(t||'').split('.'); if(!b||!sig) return null; const exp=cryptoM.createHmac('sha256',AUTH_SECRET).update(b).digest('base64url'); if(sig.length!==exp.length||!cryptoM.timingSafeEqual(Buffer.from(sig),Buffer.from(exp))) return null; const p=JSON.parse(Buffer.from(b,'base64url').toString()); if(!p.email||typeof p.exp!=='number'||p.exp<Date.now()) return null; return p; }catch{ return null; } }
function sessionUser(req){ const p=readToken(req.headers['x-session']); if(p) return { email:p.email, name:(users[p.email]&&users[p.email].name)||p.name||p.email.split('@')[0], owner:p.email===OWNER_EMAIL }; const email=sessions[String(req.headers['x-session']||'')]; if(email&&users[email]) return {email,name:users[email].name,owner:email===OWNER_EMAIL}; return null; }
app.get('/api/auth/me', (req, res) => { const u=sessionUser(req); if(!u) return res.status(401).json({ok:false}); res.json({ok:true,user:u}); });
/* ---- shared alert store (owner publishes, everyone sees) ---- */
const galleryFile = path.join(__dirname,'gallery.json');
let gallery=[];
try{ const p=JSON.parse(fs.readFileSync(galleryFile,'utf8')); if(Array.isArray(p)) gallery=p; }catch{}
const saveGallery=makeSaver(galleryFile, () => gallery);
const GALLERY_MAX_ALERTS = 100;
const GALLERY_MAX_ALERT_BYTES = 12 * 1024 * 1024;
const GALLERY_MAX_TOTAL_BYTES = 48 * 1024 * 1024;
let galleryBytes = 0;
try { galleryBytes = Buffer.byteLength(JSON.stringify(gallery)); } catch {}
/* Built-in shared alerts shipped in code/assets: visible+usable by every
   logged-in user, survive redeploys (ephemeral gallery.json does not).
   Media is a same-origin asset URL; the frontend fetches it into its
   local mirror so the normal use/action/overlay flow works unchanged. */
const BUILTIN_ALERTS = [{
  id: '2027001', name: 'أليرت رأس السنة 2027',
  description: 'تاج ذهبي وألعاب نارية — كل عام وأنتم بخير 2027، بخلفية شفافة جاهز للبث.',
  category: 'شباب', tags: 'رأس السنة 2027 كل عام وأنتم بخير', isVip: false, price: 0,
  durationSec: 6, mediaUrl: '/assets/alert-newyear-2027.webp',
  mediaContentType: 'image/webp', mediaFileName: 'alert-newyear-2027.webp',
  mediaSize: 663596, soundUrl: null, soundFileName: '', hasSound: false,
  published: true, keyColor: '', usesCount: 0, createdAt: '2026-12-31T00:00:00.000Z',
}];
const BUILTIN_IDS = new Set(BUILTIN_ALERTS.map(a => a.id));
app.get('/api/gallery',(req,res)=>{ const u=sessionUser(req); if(!u) return res.status(401).json({ok:false}); res.set('Cache-Control','private, no-cache'); res.json({ok:true,alerts:[...BUILTIN_ALERTS, ...gallery.filter(x=>!BUILTIN_IDS.has(String(x.id))&&(u.owner||x.published!==false))]}); });
app.post('/api/gallery',(req,res)=>{
  const u=sessionUser(req); if(!u||!u.owner) return res.status(403).json({ok:false,error:'لصاحب الموقع فقط'});
  const a=req.body&&req.body.alert;
  if(!a||typeof a!=='object'||Array.isArray(a)||a.id==null||!a.name) return res.status(400).json({ok:false});
  a.id=String(a.id).slice(0,120); a.name=String(a.name).slice(0,200);
  if(BUILTIN_IDS.has(a.id)) return res.status(403).json({ok:false,error:'أليرت مدمج في الموقع لا يُعدَّل من المتجر'});
  let size; try{ size=Buffer.byteLength(JSON.stringify(a)); }catch{ return res.status(400).json({ok:false}); }
  if(size>GALLERY_MAX_ALERT_BYTES) return res.status(413).json({ok:false,error:'الأليرت كبير جداً'});
  const i=gallery.findIndex(x=>String(x.id)===a.id);
  let oldSize=0; if(i>=0){ try{ oldSize=Buffer.byteLength(JSON.stringify(gallery[i])); }catch{} }
  if(i<0&&gallery.length>=GALLERY_MAX_ALERTS) return res.status(413).json({ok:false,error:'المعرض ممتلئ'});
  if(galleryBytes-oldSize+size>GALLERY_MAX_TOTAL_BYTES) return res.status(413).json({ok:false,error:'المعرض ممتلئ'});
  if(i>=0) gallery[i]=a; else gallery.unshift(a);
  galleryBytes=galleryBytes-oldSize+size;
  saveGallery(); res.json({ok:true,count:gallery.length});
});
app.delete('/api/gallery/:id',(req,res)=>{ const u=sessionUser(req); if(!u||!u.owner) return res.status(403).json({ok:false}); if(BUILTIN_IDS.has(req.params.id)) return res.status(403).json({ok:false,error:'أليرت مدمج في الموقع لا يُحذف من المتجر'}); gallery=gallery.filter(x=>String(x.id)!==req.params.id); try{ galleryBytes=Buffer.byteLength(JSON.stringify(gallery)); }catch{} saveGallery(); res.json({ok:true,count:gallery.length}); });
app.post('/api/auth/logout', (req, res) => { delete sessions[String(req.headers['x-session'] || '')]; res.json({ ok: true }); });

/* ---- server-side neural TTS: Edge voices via msedge-tts, Google fallback ----
   Allowlisted 20 voices (each truly distinct), LRU cache, in-flight dedupe,
   bounded concurrency+queue, hard timeouts everywhere, per-IP rate limit.
   Google fallback only when Edge actually fails, is never cached (so it can
   never permanently mask the chosen voice), and is labelled via header. */
const TTS_VOICES = new Set([
  'ar-EG-SalmaNeural','ar-EG-ShakirNeural','ar-SA-HamedNeural','ar-SA-ZariyahNeural',
  'ar-LB-LaylaNeural','ar-LB-RamiNeural','ar-SY-AmanyNeural','ar-AE-FatimaNeural',
  'ar-AE-HamdanNeural','ar-IQ-RanaNeural','ar-IQ-BasselNeural','ar-JO-SanaNeural',
  'ar-QA-AmalNeural','ar-QA-MoazNeural','ar-DZ-AminaNeural','ar-DZ-IsmaelNeural',
  'en-US-AriaNeural','en-US-GuyNeural','en-US-JennyNeural','en-US-ChristopherNeural',
]);
const ttsCache = new Map(); // key -> Buffer (LRU)
let ttsCacheBytes = 0;
const TTS_CACHE_MAX_BYTES = 20 * 1024 * 1024, TTS_CACHE_MAX_ENTRIES = 120;
const ttsInflight = new Map(); // key -> Promise<{buf, provider}>
const ttsRate = makeRateMap();
let ttsActive = 0;
const ttsQueue = []; // waiters {resolve, reject, timer}
const TTS_MAX_ACTIVE = 4, TTS_MAX_QUEUE = 24;
function ttsAcquire() {
  if (ttsActive < TTS_MAX_ACTIVE) { ttsActive += 1; return Promise.resolve(); }
  if (ttsQueue.length >= TTS_MAX_QUEUE) return Promise.reject(new Error('tts busy'));
  return new Promise((resolve, reject) => {
    const waiter = { resolve, reject, timer: null };
    waiter.timer = setTimeout(() => {
      const i = ttsQueue.indexOf(waiter);
      if (i >= 0) ttsQueue.splice(i, 1);
      reject(new Error('tts queue timeout'));
    }, 10000);
    waiter.timer.unref?.();
    ttsQueue.push(waiter);
  });
}
function ttsRelease() {
  const next = ttsQueue.shift();
  if (next) { clearTimeout(next.timer); next.resolve(); } // slot handed over, ttsActive unchanged
  else ttsActive = Math.max(0, ttsActive - 1);
}
function ttsCachePut(key, buf) {
  if (buf.length > TTS_CACHE_MAX_BYTES) return;
  const old = ttsCache.get(key);
  if (old) { ttsCacheBytes -= old.length; ttsCache.delete(key); }
  ttsCache.set(key, buf); ttsCacheBytes += buf.length;
  while ((ttsCacheBytes > TTS_CACHE_MAX_BYTES || ttsCache.size > TTS_CACHE_MAX_ENTRIES) && ttsCache.size > 1) {
    const [k, v] = ttsCache.entries().next().value;
    ttsCache.delete(k); ttsCacheBytes -= v.length;
  }
}
async function edgeTTS(text, voice, rate, pitch) {
  const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 8000, synthesisTimeoutMs: 12000 });
  try {
    await Promise.race([
      tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3),
      new Promise((_, reject) => setTimeout(() => reject(new Error('edge connect timeout')), 10000).unref?.()),
    ]);
    const prosody = {};
    if (rate) prosody.rate = (rate > 0 ? '+' : '') + rate + '%';
    if (pitch) prosody.pitch = (pitch > 0 ? '+' : '') + pitch + '%';
    const { audioStream } = tts.toStream(text, prosody);
    const chunks = []; let bytes = 0;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('edge timeout')), 15000);
      timer.unref?.();
      audioStream.on('data', c => {
        bytes += c.length;
        if (bytes > 3 * 1024 * 1024) { clearTimeout(timer); reject(new Error('edge audio too large')); return; }
        chunks.push(c);
      });
      audioStream.on('end', () => { clearTimeout(timer); resolve(); });
      audioStream.on('error', e => { clearTimeout(timer); reject(e); });
    });
    if (!chunks.length || bytes < 200) throw new Error('edge empty audio');
    return Buffer.concat(chunks);
  } finally { try { tts.close(); } catch (_) {} }
}
async function googleTTS(text, voice) {
  const tl = voice.startsWith('en') ? 'en' : 'ar';
  const parts = [];
  let rest = text;
  while (rest.length > 180 && parts.length < 2) { // google caps ~200 chars/request
    let cut = rest.lastIndexOf(' ', 180);
    if (cut < 60) cut = 180;
    parts.push(rest.slice(0, cut)); rest = rest.slice(cut).trim();
  }
  parts.push(rest.slice(0, 200));
  const bufs = [];
  for (const part of parts) {
    const r = await fetch('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + tl + '&q=' + encodeURIComponent(part),
      { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error('google ' + r.status);
    bufs.push(Buffer.from(await r.arrayBuffer()));
  }
  const buf = Buffer.concat(bufs);
  if (buf.length < 200) throw new Error('google empty audio');
  return buf;
}
let edgeDownUntil = 0; // circuit breaker: an Edge outage must not stall every comment
async function synthTTS(text, voice, rate, pitch) {
  await ttsAcquire();
  try {
    if (Date.now() >= edgeDownUntil) {
      try { return { buf: await edgeTTS(text, voice, rate, pitch), provider: 'edge' }; }
      catch (e) {
        edgeDownUntil = Date.now() + 30000;
        console.log('[tts] edge failed, google fallback for 30s:', e?.message || e);
      }
    }
    return { buf: await googleTTS(text, voice), provider: 'google' };
  } finally { ttsRelease(); }
}
app.get('/api/tts', async (req, res) => {
  const text = String(req.query.text || '').slice(0, 400).trim();
  if (!text) return res.status(400).json({ ok: false, error: 'no text' });
  const voice = req.query.voice ? String(req.query.voice) : 'ar-EG-SalmaNeural';
  if (!TTS_VOICES.has(voice)) return res.status(400).json({ ok: false, error: 'unknown voice' });
  const rate = Math.round(clampNum(req.query.rate, -50, 50, 0));
  const pitch = Math.round(clampNum(req.query.pitch, -50, 50, 0));
  const key = voice + '|' + rate + '|' + pitch + '|' + text;
  const cached = ttsCache.get(key);
  if (cached) {
    ttsCache.delete(key); ttsCache.set(key, cached); // LRU touch
    return res.type('audio/mpeg').set({ 'Cache-Control': 'public, max-age=3600', 'X-TTS-Provider': 'edge', 'X-TTS-Cache': 'hit', 'X-TTS-Voice': voice }).send(cached);
  }
  const retry = rateLimited(ttsRate, ipOf(req), 120, 60000);
  if (retry) return res.status(429).json({ ok: false, error: 'tts rate limited', retryAfter: retry });
  try {
    if (!ttsInflight.has(key)) {
      ttsInflight.set(key, synthTTS(text, voice, rate, pitch).finally(() => ttsInflight.delete(key)));
    }
    const { buf, provider } = await ttsInflight.get(key);
    if (provider === 'edge') ttsCachePut(key, buf); // never cache the fallback voice
    if (res.destroyed) return;
    return res.type('audio/mpeg').set({ 'Cache-Control': provider==='edge'?'public, max-age=3600':'no-store', 'X-TTS-Provider': provider, 'X-TTS-Cache': 'miss', 'X-TTS-Voice': voice }).send(buf);
  } catch (e) {
    const busy = /busy|queue timeout/.test(e?.message || '');
    if (!res.destroyed) return res.status(busy ? 503 : 502).json({ ok: false, error: busy ? 'tts busy, retry' : 'tts failed' });
  }
});

/* overlay routes -> single overlay page, mode from path */
app.get('/overlay/:mode', (req, res) => res.sendFile(path.join(__dirname, 'public', 'overlay.html')));
app.use('/api', (req, res) => res.status(404).json({ ok: false, error: 'not found' }));
/* JSON errors (bad body / too large) as JSON, never an HTML stack page */
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err?.type === 'entity.too.large' ? 413 : (err?.status || 500);
  if (status >= 500) console.error('[http]', err?.stack || err);
  res.status(status).json({ ok: false, error: status === 413 ? 'الطلب كبير جداً' : status === 400 ? 'طلب غير صحيح' : 'خطأ في الخادم' });
});

/* periodic sweep: expired codes/cooldowns/rate windows never accumulate */
setInterval(() => {
  const now = Date.now();
  for (const [e, r] of Object.entries(codes)) if (r.exp < now) delete codes[e];
  for (const [e, until] of codeCooldown) if (until < now) codeCooldown.delete(e);
  for (const m of rateMaps) for (const [k, r] of m) if (r.reset <= now) m.delete(k);
}, 60000).unref?.();

server.listen(PORT, () => {
  console.log(`Nova Stream production listening on :${PORT}`);
  if (process.env.TIKTOK_USERNAME) connectTikTok(process.env.TIKTOK_USERNAME).catch(() => {});
});
/* Render redeploy/restart: close cleanly instead of hanging sockets */
let shuttingDown = false;
function shutdown(signal) {
  if (shuttingDown) return; shuttingDown = true;
  console.log('[shutdown]', signal);
  try { disconnectTikTok(); } catch (_) {}
  clearInterval(mockTimer);
  try { saveUsers.flushSync(); saveGallery.flushSync(); } catch (_) {}
  for (const c of wss.clients) { try { c.close(1001); } catch (_) {} }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 8000).unref?.();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
