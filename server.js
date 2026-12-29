'use strict';
/* Nova Stream — production server
   TikTok LIVE events (username only, unofficial connector) -> WebSocket -> OBS overlays.
   No TikTok password is ever asked or stored. */
const path = require('path');
const http = require('http');
const express = require('express');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000;
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const app = express();
app.use(express.json({ limit: '30mb' }));
app.use((req, res, next) => { // CORS so the designed preview UI can drive this backend
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Headers', 'Content-Type, x-admin-token');
  res.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
/* Design assets ship as base64 text (.webp.b64 / .png.b64) so the repo
   stays text-only; decode on the fly with an in-memory cache. The exact
   preview frontend (nova-stream-export) is served from public/. */
const fs = require('fs');
const assetCache = new Map();
app.get('/assets/:name', (req, res, next) => {
  const name = path.basename(req.params.name);
  if (!name.endsWith('.webp') && !name.endsWith('.png')) return next();
  if (!assetCache.has(name)) {
    try {
      const dir = path.join(__dirname, 'public', 'assets');
      let b64;
      try { b64 = fs.readFileSync(path.join(dir, name + '.b64'), 'utf8'); }
      catch {
        b64 = fs.readdirSync(dir).filter(f => f.startsWith(name + '.b64.part')).sort()
          .map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('');
        if (!b64) throw new Error('asset not found');
      }
      assetCache.set(name, Buffer.from(b64, 'base64'));
    } catch { return next(); }
  }
  res.type(name.endsWith('.png') ? 'image/png' : 'image/webp')
    .set('Cache-Control', 'public, max-age=86400').send(assetCache.get(name));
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
    latest: { like: null, follow: null, gift: null, share: null, comment: null, subscribe: null },
    recent: { like: [], follow: [], gift: [], share: [], comment: [], subscribe: [] },
    goals: { likes: 0, follows: 0, gifts: 0, coins: 0, heartme: 0, shares: 0 },
    comments: [], startedAt: Date.now(), seq: 0,
  };
}
let state = freshState();

function top(map, n = 10) {
  return Object.values(map).sort((a, b) => b.value - a.value).slice(0, n);
}
const RECENT_TTL = 90 * 1000; // المتفاعل يبقى بالدور 90 ثانية من آخر تفاعل، بعدها يختفي
function freshRecent() {
  const cutoff = Date.now() - RECENT_TTL;
  const recent = {}, latest = {};
  for (const k of Object.keys(state.recent)) {
    recent[k] = state.recent[k].filter(p => (p.at || 0) > cutoff);
    latest[k] = state.latest[k] && (state.latest[k].at || 0) > cutoff ? state.latest[k] : null;
  }
  return { recent, latest };
}
function publicState() {
  const fr = freshRecent();
  return {
    connected: state.connected, connecting: state.connecting, username: state.username,
    roomId: state.roomId, error: state.error, mock: state.mock,
    viewerCount: state.viewerCount, totalLikes: state.totalLikes,
    topLikers: top(state.likers), topGifters: top(state.gifters), topSharers: top(state.sharers),
    latest: fr.latest, recent: fr.recent, goals: state.goals, comments: state.comments.slice(-30),
    startedAt: state.startedAt,
  };
}

/* ---------------- websocket ---------------- */
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
function broadcast(msg) {
  const s = JSON.stringify(msg);
  for (const c of wss.clients) if (c.readyState === 1) c.send(s);
}
let stateTimer = null;
function pushState() { // throttle state pushes to 4/s
  if (stateTimer) return;
  stateTimer = setTimeout(() => { stateTimer = null; broadcast({ type: 'state', state: publicState() }); }, 250);
}
wss.on('connection', (ws) => ws.send(JSON.stringify({ type: 'state', state: publicState() })));
setInterval(() => { if (wss.clients.size) broadcast({ type: 'state', state: publicState() }); }, 10000);
/* تصفير كامل: عند قطع الاتصال أو الاتصال بحساب جديد لا تبقى أسماء/عدادات قديمة */
function resetAggregates(keep = {}) {
  const seq = state.seq; // cid/eid يبقى متزايداً حتى لا يتكرر نطق قديم
  state = { ...freshState(), seq, ...keep };
  broadcast({ type: 'state', state: publicState() });
}

/* ---------------- event normalization ---------------- */
function pushRecent(kind, entry) {
  const q = state.recent[kind]; if (!q) return;
  const key = (entry.id || entry.name || '').toLowerCase();
  const i = q.findIndex(x => (x.id || x.name || '').toLowerCase() === key);
  if (i >= 0) q.splice(i, 1);
  q.unshift(entry); if (q.length > 20) q.length = 20;
}
function bump(map, user, amount) {
  const key = (user.id || user.name || '؟').toLowerCase();
  if (!map[key]) map[key] = { name: user.name, avatar: user.avatar || '', value: 0 };
  map[key].value += amount;
  if (user.avatar) map[key].avatar = user.avatar;
  if (user.name) map[key].name = user.name;
}
function handleEvent(ev) {
  const now = Date.now();
  const eid = ++state.seq;
  switch (ev.type) {
    case 'like': {
      const n = Math.max(1, ev.count || 1);
      state.totalLikes += n; state.goals.likes += n;
      bump(state.likers, ev.user, n);
      state.latest.like = { ...ev.user, count: n, at: now, eid }; pushRecent('like', state.latest.like);
      break;
    }
    case 'gift': {
      const coins = (ev.coins || 0) * (ev.count || 1);
      state.goals.gifts += ev.count || 1; state.goals.coins += coins;
      bump(state.gifters, ev.user, coins || ev.count || 1);
      if (/heart\s*me|أحبني/i.test(ev.giftName || '')) state.goals.heartme += ev.count || 1;
      state.latest.gift = { ...ev.user, giftName: ev.giftName, coins: ev.coins, count: ev.count || 1, at: now, eid }; pushRecent('gift', state.latest.gift);
      break;
    }
    case 'follow':
      state.goals.follows += 1;
      state.latest.follow = { ...ev.user, at: now, eid }; pushRecent('follow', state.latest.follow);
      break;
    case 'share':
      state.goals.shares += 1;
      bump(state.sharers, ev.user, 1);
      state.latest.share = { ...ev.user, at: now, eid }; pushRecent('share', state.latest.share);
      break;
    case 'comment':
      state.comments.push({ ...ev.user, text: String(ev.text || '').slice(0, 200), at: now, cid: eid });
      if (state.comments.length > 60) state.comments.splice(0, state.comments.length - 60);
      state.latest.comment = { ...ev.user, text: ev.text, at: now, eid }; pushRecent('comment', state.latest.comment);
      break;
    case 'subscribe':
      state.goals.heartme += 1;
      state.latest.subscribe = { ...ev.user, at: now, eid }; pushRecent('subscribe', state.latest.subscribe);
      break;
    case 'viewers':
      state.viewerCount = ev.count || 0;
      break;
    case 'join':
      break;
    default:
      return;
  }
  broadcast({ type: 'event', event: { ...ev, at: now } });
  pushState();
}

/* ---------------- TikTok connector ---------------- */
let conn = null, reconnectTimer = null, wantConnected = false;
function pickUser(d) {
  const u = d.user || d;
  const avatar =
    u.profilePictureUrl || u.profilePicture?.url?.[0] || u.avatarThumb?.urlList?.[0] ||
    d.profilePictureUrl || '';
  return {
    id: u.uniqueId || u.displayId || u.userId || d.uniqueId || '',
    name: u.nickname || u.uniqueId || u.displayId || d.nickname || d.uniqueId || 'مشاهد',
    avatar: typeof avatar === 'string' ? avatar : '',
  };
}
async function connectTikTok(username, fresh = true) {
  disconnectTikTok(false);
  wantConnected = true;
  if (fresh) resetAggregates({ connecting: true, username }); // حساب جديد/إعادة اتصال يدوية: ابدأ من الصفر
  state.connecting = true; state.error = null; state.username = username; pushState();
  let TikTokLiveConnection, WebcastEvent, ControlEvent;
  try {
    ({ TikTokLiveConnection, WebcastEvent, ControlEvent } = require('tiktok-live-connector'));
  } catch (e) {
    state.connecting = false; state.error = 'مكتبة الربط غير مثبتة: ' + e.message; pushState();
    throw e;
  }
  const opts = {};
  if (process.env.TIKTOK_SIGN_API_KEY) opts.apiKey = process.env.TIKTOK_SIGN_API_KEY;
  conn = new TikTokLiveConnection(username.replace(/^@/, ''), opts);
  const on = (names, fn) => {
    for (const n of names) {
      const ev = (WebcastEvent && WebcastEvent[n]) || (ControlEvent && ControlEvent[n]) || n.toLowerCase();
      try { conn.on(ev, fn); } catch (_) {}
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
    state.connected = false; pushState();
    if (wantConnected) scheduleReconnect(username);
  });
  conn.on('error', (e) => { console.error('[tiktok] error:', e?.info || e?.message || e); });
  try {
    const s = await conn.connect();
    state.connected = true; state.connecting = false; state.roomId = s?.roomId || null; state.error = null;
    console.log(`[tiktok] connected @${username} room=${state.roomId}`);
  } catch (e) {
    state.connected = false; state.connecting = false;
    state.error = 'تعذّر الاتصال — تأكد أن البث مباشر الآن وأن اسم المستخدم صحيح. (' + (e?.info || e?.message || e) + ')';
    console.error('[tiktok] connect failed:', state.error);
    if (wantConnected) scheduleReconnect(username);
  }
  pushState();
}
function scheduleReconnect(username) {
  clearTimeout(reconnectTimer);
  reconnectTimer = setTimeout(() => { if (wantConnected) connectTikTok(username, false).catch(() => {}); }, 20000); // إعادة اتصال تلقائية بنفس الجلسة: لا تصفير
}
function disconnectTikTok(clearWant = true) {
  if (clearWant) wantConnected = false;
  clearTimeout(reconnectTimer);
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
function mockEvent(kind) {
  const user = mockUser();
  kind = kind || ['like', 'like', 'like', 'gift', 'follow', 'share', 'comment'][Math.floor(Math.random() * 7)];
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
  }
  pushState();
}

/* ---------------- REST ---------------- */
function auth(req, res, next) {
  if (!ADMIN_TOKEN) return next();
  const t = req.headers['x-admin-token'] || req.query.token;
  if (t === ADMIN_TOKEN) return next();
  res.status(401).json({ ok: false, error: 'رمز الإدارة غير صحيح' });
}
app.get('/healthz', (req, res) => res.json({ ok: true, uptime: process.uptime() }));
app.get('/api/status', (req, res) => res.json({ ok: true, connected: state.connected, connecting: state.connecting, username: state.username, mock: state.mock, error: state.error, viewerCount: state.viewerCount }));
app.get('/api/state', (req, res) => res.json({ ok: true, state: publicState() }));
app.post('/api/connect', async (req, res) => { // public: username + connect only, per owner
  const username = String(req.body?.username || '').trim().replace(/^@/, '');
  if (!username) return res.status(400).json({ ok: false, error: 'اكتب اسم مستخدم TikTok' });
  connectTikTok(username).catch(() => {});
  res.json({ ok: true, connecting: true, username });
});
app.post('/api/disconnect', (req, res) => {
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
app.post('/api/test-event', auth, (req, res) => { mockEvent(req.body?.kind); res.json({ ok: true }); });
app.post('/api/mock', auth, (req, res) => { setMock(!!req.body?.on); res.json({ ok: true, mock: state.mock }); });


/* ---------------- email auth (passwordless code) ---------------- */
const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'hhmmh8194@gmail.com').toLowerCase();
const usersFile = path.join(__dirname, 'users.json');
let users = {}; try { users = JSON.parse(fs.readFileSync(usersFile, 'utf8')); } catch {}
const saveUsers = () => { try { fs.writeFileSync(usersFile, JSON.stringify(users)); } catch {} };
const codes = {}; // email -> {code, exp, name}
const sessions = {}; // token -> email
async function sendCodeEmail(email, code) {
  if (process.env.BREVO_API_KEY) {
    const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST',
      headers: { 'api-key': process.env.BREVO_API_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'Nova Stream', email: process.env.BREVO_SENDER || 'hhmmh8194@gmail.com' }, to: [{ email }],
        subject: 'رمز تأكيد Nova Stream: ' + code,
        htmlContent: '<div dir="rtl" style="font-family:sans-serif"><h2>Nova Stream</h2><p>رمز التأكيد تبعك:</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px">' + code + '</p><p>بينتهي بعد 10 دقائق.</p></div>' }) });
    global.__mailErr = r.ok ? '' : (r.status + ' ' + (await r.text().catch(()=>'')).slice(0,300));
    return r.ok;
  }
  if (process.env.SMTP_USER && process.env.SMTP_PASS && !process.env.RESEND_API_KEY) {
    const nodemailer = require('nodemailer');
    const tr = nodemailer.createTransport({ service: 'gmail', auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
    await tr.sendMail({ from: 'Nova Stream <' + process.env.SMTP_USER + '>', to: email,
      subject: 'رمز تأكيد Nova Stream: ' + code,
      html: '<div dir="rtl" style="font-family:sans-serif"><h2>Nova Stream</h2><p>رمز التأكيد تبعك:</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px">' + code + '</p><p>بينتهي بعد 10 دقائق.</p></div>' });
    return true;
  }
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.log('MAIL not configured; code for', email, code); return false; }
  const r = await fetch('https://api.resend.com/emails', { method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'Nova Stream <onboarding@resend.dev>', to: [email],
      subject: 'رمز تأكيد Nova Stream: ' + code,
      html: '<div dir="rtl" style="font-family:sans-serif"><h2>Nova Stream</h2><p>رمز التأكيد تبعك:</p><p style="font-size:32px;font-weight:bold;letter-spacing:6px">' + code + '</p><p>بينتهي بعد 10 دقائق.</p></div>' }) });
  return r.ok;
}
app.post('/api/auth/request-code', async (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const name = String(req.body?.name || '').trim().slice(0, 60);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ ok: false, error: 'بريد غير صحيح' });
  const code = String(Math.floor(100000 + Math.random() * 900000));
  codes[email] = { code, exp: Date.now() + 10 * 60 * 1000, name };
  const sent = await sendCodeEmail(email, code).catch(() => false);
  res.json({ ok: true, sent, exists: !!users[email] });
});
app.post('/api/auth/verify', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const code = String(req.body?.code || '').trim();
  const rec = codes[email];
  if (!rec || rec.exp < Date.now() || rec.code !== code) return res.status(400).json({ ok: false, error: 'الرمز غير صحيح أو منتهي' });
  delete codes[email];
  if (!users[email]) users[email] = { email, name: rec.name || email.split('@')[0], createdAt: Date.now() };
  if (rec.name) users[email].name = rec.name;
  saveUsers();
  const token = signToken({ email, name: users[email].name, exp: Date.now() + 90*24*3600*1000 });
  res.json({ ok: true, token, user: { email, name: users[email].name, owner: email === OWNER_EMAIL } });
});
const cryptoM = require('crypto');
const AUTH_SECRET = process.env.AUTH_SECRET || 'nova-stream-auth-secret-v1-' + OWNER_EMAIL;
function signToken(p){ const b=Buffer.from(JSON.stringify(p)).toString('base64url'); const sig=cryptoM.createHmac('sha256',AUTH_SECRET).update(b).digest('base64url'); return b+'.'+sig; }
function readToken(t){ try{ const [b,sig]=String(t||'').split('.'); if(!b||!sig) return null; const exp=cryptoM.createHmac('sha256',AUTH_SECRET).update(b).digest('base64url'); if(sig.length!==exp.length||!cryptoM.timingSafeEqual(Buffer.from(sig),Buffer.from(exp))) return null; const p=JSON.parse(Buffer.from(b,'base64url').toString()); if(!p.email||p.exp<Date.now()) return null; return p; }catch{ return null; } }
function sessionUser(req){ const p=readToken(req.headers['x-session']); if(p) return { email:p.email, name:(users[p.email]&&users[p.email].name)||p.name||p.email.split('@')[0], owner:p.email===OWNER_EMAIL }; const email=sessions[String(req.headers['x-session']||'')]; if(email&&users[email]) return {email,name:users[email].name,owner:email===OWNER_EMAIL}; return null; }
app.get('/api/auth/me', (req, res) => { const u=sessionUser(req); if(!u) return res.status(401).json({ok:false}); res.json({ok:true,user:u}); });
/* ---- shared alert store (owner publishes, everyone sees) ---- */
const galleryFile = path.join(__dirname,'gallery.json');
let gallery=[]; try{ gallery=JSON.parse(fs.readFileSync(galleryFile,'utf8')); }catch{}
const saveGallery=()=>{ try{ fs.writeFileSync(galleryFile,JSON.stringify(gallery)); }catch{} };
app.get('/api/gallery',(req,res)=>{ const u=sessionUser(req); if(!u) return res.status(401).json({ok:false}); res.json({ok:true,alerts:gallery}); });
app.post('/api/gallery',(req,res)=>{ const u=sessionUser(req); if(!u||!u.owner) return res.status(403).json({ok:false,error:'لصاحب الموقع فقط'}); const a=req.body&&req.body.alert; if(!a||!a.id||!a.name) return res.status(400).json({ok:false}); const i=gallery.findIndex(x=>x.id===a.id); if(i>=0) gallery[i]=a; else gallery.unshift(a); saveGallery(); res.json({ok:true,count:gallery.length}); });
app.delete('/api/gallery/:id',(req,res)=>{ const u=sessionUser(req); if(!u||!u.owner) return res.status(403).json({ok:false}); gallery=gallery.filter(x=>x.id!==req.params.id); saveGallery(); res.json({ok:true,count:gallery.length}); });
app.post('/api/auth/logout', (req, res) => { delete sessions[String(req.headers['x-session'] || '')]; res.json({ ok: true }); });

/* ---- server-side neural TTS: Edge voices via msedge-tts, Google fallback ---- */
app.get('/api/tts', async (req, res) => {
  const text = String(req.query.text || '').slice(0, 400).trim();
  const voice = /^[a-z]{2}-[A-Z]{2}-[A-Za-z]+Neural$/.test(req.query.voice || '') ? req.query.voice : 'ar-EG-SalmaNeural';
  if (!text) return res.status(400).json({ ok: false, error: 'no text' });
  try {
    const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(text);
    const chunks = [];
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('timeout')), 20000);
      audioStream.on('data', c => chunks.push(c));
      audioStream.on('end', () => { clearTimeout(timer); resolve(); });
      audioStream.on('error', e => { clearTimeout(timer); reject(e); });
    });
    if (!chunks.length) throw new Error('empty');
    return res.type('audio/mpeg').set('Cache-Control', 'public, max-age=3600').send(Buffer.concat(chunks));
  } catch (e) {
    console.log('Edge TTS failed, google fallback:', e.message);
    try {
      const tl = voice.startsWith('en') ? 'en' : 'ar';
      const r = await fetch('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=' + tl + '&q=' + encodeURIComponent(text.slice(0, 200)), { headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!r.ok) throw new Error('google ' + r.status);
      const buf = Buffer.from(await r.arrayBuffer());
      return res.type('audio/mpeg').send(buf);
    } catch (e2) { return res.status(502).json({ ok: false, error: 'tts failed' }); }
  }
});

/* overlay routes -> single overlay page, mode from path */
app.get('/overlay/:mode', (req, res) => res.sendFile(path.join(__dirname, 'public', 'overlay.html')));

server.listen(PORT, () => {
  console.log(`Nova Stream production listening on :${PORT}`);
  if (process.env.TIKTOK_USERNAME) connectTikTok(process.env.TIKTOK_USERNAME).catch(() => {});
});
