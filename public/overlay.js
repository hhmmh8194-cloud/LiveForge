'use strict';
/* Nova Stream overlays — transparent, OBS browser-source ready. */
const q = new URLSearchParams(location.search);
const mode = location.pathname.split('/').pop();
const design = q.get('design') || 'royalgold';
const type = q.get('type') || 'likes'; // likes|gifts|shares
const size = Math.max(200, Math.min(1600, +q.get('size') || 640));
const target = Math.max(1, +q.get('target') || 100);
const root = document.getElementById('root');
let S = null;

const STRIPS = {
  green: 'user-banner2-green.webp', lavender: 'user-banner2-lavender.webp', red: 'user-banner2-red.webp',
  bubble: 'user-banner2-bubble.webp', goldleaf: 'user-banner2-goldleaf.webp', fairy: 'user-banner2-fairy.webp',
  purplemoon: 'user-banner2-purplemoon.webp', royalgold: 'user-banner2-royalgold.webp',
};
const FILLBARS = { 'fill-red': ['user-fillbar-red.webp', '#e63950'], 'fill-blue': ['user-fillbar-blue.webp', '#2f7fe0'], 'fill-yellow': ['user-fillbar-yellow.webp', '#e8b64c'] };
const FRAMES = {
  crown: ['user-crown-wings.webp', 50, 57, 50], ruby: ['user-ruby-frame.webp', 50, 50, 56],
  skull: ['user-skull-frame.webp', 50, 58, 62], roses: ['user-gothic-roses.webp', 54, 47, 74],
  hibiscus: ['user-hibiscus-hearts.webp', 47, 50, 72],
  girl: ['girl-crown-anim.webp', 50, 52, 58], boy: ['boy-blue-anim.webp', 50, 50, 80],
};
const ICON = { likes: '❤️', gifts: '🪙', shares: '↗️' };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (+n || 0).toLocaleString('en-US');
const avatarOf = u => u?.avatar || 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#16283c"/><circle cx="50" cy="38" r="18" fill="#7d93a8"/><ellipse cx="50" cy="82" rx="26" ry="18" fill="#7d93a8"/></svg>');

function plateHTML(u, rank, max, w) {
  const isFill = FILLBARS[design];
  const img = isFill ? FILLBARS[design][0] : (STRIPS[design] || STRIPS.royalgold);
  const pct = max ? Math.max(8, Math.round(u.value / max * 100)) : 0;
  const fs = Math.max(14, w * 0.045);
  return `<div class="plate" style="width:${w}px">
    ${isFill ? `<div class="fill" style="left:20%;top:24%;height:52%;width:${pct * 0.66}%;background:linear-gradient(90deg,${FILLBARS[design][1]},${FILLBARS[design][1]}cc)"></div>` : ''}
    <img class="bg" src="/assets/${img}" alt="">
    <img class="avatar" src="${esc(avatarOf(u))}" style="left:2.2%;top:9%;width:${w * 0.145}px;height:${w * 0.145}px" alt="">
    <div class="rank" style="left:0;bottom:2%;width:${fs * 1.5}px;height:${fs * 1.5}px;font-size:${fs * 0.8}px">${rank}</div>
    <div class="name" style="right:24%;top:26%;font-size:${fs}px;max-width:52%">${esc(u.name)}</div>
    <div class="value" style="left:9%;top:30%;font-size:${fs}px">${ICON[type] || ''} ${fmt(u.value)}</div>
  </div>`;
}
function boardList() {
  const list = !S ? [] : type === 'gifts' ? S.topGifters : type === 'shares' ? S.topSharers : S.topLikers;
  const title = type === 'gifts' ? 'أقوى الداعمين' : type === 'shares' ? 'أقوى المشاركين' : 'أقوى المعجبين';
  if (!list.length) return `<div class="rows" style="width:${size}px"><div style="font-size:26px;font-weight:900;text-shadow:0 2px 10px #000">👑 ${title}</div><div style="text-shadow:0 2px 8px #000;opacity:.85">بانتظار أول تفاعل…</div></div>`;
  const max = list[0].value;
  return `<div class="rows" style="width:${size}px"><div style="font-size:26px;font-weight:900;text-shadow:0 2px 10px #000">👑 ${title}</div>` +
    list.slice(0, 10).map((u, i) => plateHTML(u, i + 1, max, size - 28)).join('') + '</div>';
}
function frameHTML(u, w) {
  const f = FRAMES[design] || FRAMES.crown;
  const d = w * f[3] / 100;
  return `<div class="framewrap" style="width:${w}px;height:${w}px">
    <img class="avatar" src="${esc(avatarOf(u))}" style="left:${f[1]}%;top:${f[2]}%;width:${d}px;height:${d}px;transform:translate(-50%,-50%)" alt="">
    <img class="frame" src="/assets/${f[0]}" alt=""></div>`;
}

/* ---- latest (periodic fade) ---- */
const LATEST = [
  ['like', 'آخر لايك', '#e63950', '❤️'], ['follow', 'آخر متابعة', '#22b8e6', '➕'],
  ['gift', 'آخر هدية', '#e8b64c', '🎁'], ['share', 'آخر مشاركة', '#8b5cf6', '↗️'],
];
let latestIdx = 0, latestVisible = true;
setInterval(() => { latestVisible = !latestVisible; if (latestVisible) latestIdx = (latestIdx + 1) % LATEST.length; if (mode === 'latest') render(); }, 5000);
function latestHTML() {
  const [key, label, color, icon] = LATEST[latestIdx];
  const u = S?.latest?.[key];
  const sub = key === 'gift' && u ? `${esc(u.giftName || 'هدية')} × ${u.count || 1}` : label;
  return `<div class="latest-card ${latestVisible ? '' : 'hidden'}">
    ${frameHTML(u || { name: '—' }, Math.min(size, innerHeight * 0.55))}
    <div class="evbadge" style="background:${color}">${icon} ${label}</div>
    <div class="bigname">${esc(u?.name || 'بانتظار التفاعل')}</div>
    <div style="font-size:22px;text-shadow:0 2px 8px #000">${sub}</div></div>`;
}

/* ---- goal (heart-me fill) ---- */
function goalHTML() {
  const kind = q.get('kind') || 'heartme';
  const cur = S ? (S.goals[kind] ?? 0) : 0;
  const pct = Math.min(100, Math.round(cur / target * 100));
  const title = kind === 'likes' ? 'هدف الإعجابات' : kind === 'follows' ? 'هدف المتابعة' : kind === 'gifts' ? 'هدف الهدايا' : 'هدف هدية أحبني';
  const h = Math.min(size, innerHeight * 0.6);
  return `<div class="goalwrap"><div class="goaltitle">${title}</div>
  <svg width="${h}" height="${h}" viewBox="0 0 100 100">
    <defs><clipPath id="hc"><path d="M50 88 C20 62 8 44 8 28 C8 14 19 6 31 6 C41 6 48 12 50 18 C52 12 59 6 69 6 C81 6 92 14 92 28 C92 44 80 62 50 88Z"/></clipPath></defs>
    <path d="M50 88 C20 62 8 44 8 28 C8 14 19 6 31 6 C41 6 48 12 50 18 C52 12 59 6 69 6 C81 6 92 14 92 28 C92 44 80 62 50 88Z" fill="rgba(255,255,255,.14)" stroke="#ff5264" stroke-width="2"/>
    <g clip-path="url(#hc)"><rect x="0" y="${100 - pct}" width="100" height="${pct}" fill="url(#hg)"/></g>
    <defs><linearGradient id="hg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#c9184a"/><stop offset="1" stop-color="#ff758f"/></linearGradient></defs>
    <circle cx="38" cy="38" r="4" fill="#fff"/><circle cx="62" cy="38" r="4" fill="#fff"/>
    <circle cx="38" cy="38" r="2" fill="#201503"/><circle cx="62" cy="38" r="2" fill="#201503"/>
    <path d="M42 52 Q50 58 58 52" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>
  <div class="goalcount">${fmt(cur)} / ${fmt(target)} · ${pct}%</div></div>`;
}

function commentsHTML() {
  const list = (S?.comments || []).slice(-8);
  return `<div style="padding:10px;width:${size}px">` + (list.length ? list.map(c =>
    `<div class="comment"><img src="${esc(avatarOf(c))}" alt=""><div><div class="who">${esc(c.name)}</div><div>${esc(c.text)}</div></div></div>`).join('')
    : '<div class="comment"><div>بانتظار التعليقات…</div></div>') + '</div>';
}

/* ---- alerts queue ---- */
const alertQueue = []; let alertBusy = false;
function showAlert(ev) {
  alertQueue.push(ev);
  if (!alertBusy) nextAlert();
}
function nextAlert() {
  const ev = alertQueue.shift();
  if (!ev) { alertBusy = false; if (mode === 'alerts') root.innerHTML = ''; return; }
  alertBusy = true;
  const msg = ev.type === 'gift' ? `${esc(ev.user.name)} أرسل ${esc(ev.giftName || 'هدية')} × ${ev.count || 1} 🎁`
    : ev.type === 'follow' ? `${esc(ev.user.name)} تابعك الآن ➕`
    : ev.type === 'subscribe' ? `${esc(ev.user.name)} اشترك بالمجتمع 👑`
    : `${esc(ev.user.name)} شارك البث ↗️`;
  root.innerHTML = `<div class="alert">${frameHTML(ev.user, Math.min(size, innerHeight * 0.5))}<div class="msg">${msg}</div></div>`;
  if (q.get('sound') === '1') { try { new Audio('data:audio/wav;base64,UklGRl9vT19XQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YU' ).play().catch(() => {}); } catch (_) {} }
  setTimeout(nextAlert, 4500);
}

function render() {
  if (mode === 'boards') root.innerHTML = boardList();
  else if (mode === 'latest') root.innerHTML = latestHTML();
  else if (mode === 'goal') root.innerHTML = goalHTML();
  else if (mode === 'comments') root.innerHTML = commentsHTML();
  else if (mode === 'scene') {
    root.innerHTML = `<div class="scene"><div>${boardList()}</div><div>${latestHTML()}</div><div>${goalHTML()}</div><div>${commentsHTML()}</div></div>`;
  } else if (mode === 'alerts') { /* driven by events */ }
  else root.innerHTML = boardList();
}
render();

function connectWS() {
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws.onmessage = (m) => {
    try {
      const d = JSON.parse(m.data);
      if (d.type === 'state') { S = d.state; if (mode !== 'alerts') render(); }
      if (d.type === 'event' && mode === 'alerts' && ['gift', 'follow', 'subscribe', 'share'].includes(d.event.type)) showAlert(d.event);
    } catch (_) {}
  };
  ws.onclose = () => setTimeout(connectWS, 2000);
  ws.onerror = () => { try { ws.close(); } catch (_) {} };
}
connectWS();
