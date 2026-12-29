'use strict';
/* Nova Stream overlays — transparent, OBS/TikTok LIVE Studio ready.
   Geometry, fade cycle and latest rotation mirror the site previews
   (nova-stream-export source): avatar clipped EXACTLY inside the
   design's measured circle, under the artwork; board fade = staggered
   wave (220ms/place, hidden only 84-86% of cycle); latest = rotating
   recent interactors, smooth fade in/out, single person repeats. */
const q = new URLSearchParams(location.search);
const mode = location.pathname.split('/').pop();
const root = document.getElementById('root');
const T0 = performance.now();
let S = null;

/* ---- design library (ids + geometry from site source) ---- */
const DESIGNS = {
  'anim-girl-crown': { art:'frame-anim-girl-crown-sv8wc36b.webp', kind:'frame', fit:{x:50,y:52,d:52}, c1:'#fda4af', c2:'#e11d48', accent:'#fda4af', artCrown:1 },
  'anim-boy-blue': { art:'frame-anim-boy-blue-gepsma37.webp', kind:'frame', fit:{x:50,y:50,d:74}, c1:'#38bdf8', c2:'#2563eb', accent:'#38bdf8' },
  'user-crown-wings': { art:'frame-user-crown-wings-v0c7k4p1.webp', kind:'frame', fit:{x:50,y:57,d:50}, c1:'#fbbf24', c2:'#b91c1c', accent:'#fcd34d', artCrown:1 },
  'user-ruby-flame': { art:'frame-user-ruby-wfkgqefg.webp', kind:'frame', fit:{x:50,y:48,d:56}, c1:'#f87171', c2:'#991b1b', accent:'#fbbf24' },
  'user-skull-frame': { art:'frame-user-skull-qyknxygp.webp', kind:'frame', fit:{x:50,y:56,d:58}, c1:'#e5e7eb', c2:'#7f1d1d', accent:'#ef4444' },
  'user-gothic-roses': { art:'frame-user-gothic-roses-mk6dpkxr.webp', kind:'frame', fit:{x:53,y:48,d:70}, c1:'#fb7185', c2:'#881337', accent:'#e11d48' },
  'user-hibiscus-hearts': { art:'frame-user-hibiscus-nm5a0xwa.webp', kind:'frame', fit:{x:48,y:50,d:66}, c1:'#fca5a5', c2:'#991b1b', accent:'#fb2c55' },
  'hero-sakura': { art:'frame-sakura-s1xe42h0.webp', kind:'hero', fit:{x:50,y:50,d:54}, c1:'#f9a8d4', c2:'#ec4899', accent:'#fda4af' },
  'hero-lavender': { art:'frame-lavender-ntq9nhak.webp', kind:'hero', fit:{x:50,y:50,d:54}, c1:'#c4b5fd', c2:'#8b5cf6', accent:'#e9d5ff' },
  'hero-neon': { art:'frame-neon-f6yg9pj5.webp', kind:'hero', fit:{x:50,y:50,d:54}, c1:'#22d3ee', c2:'#e879f9', accent:'#22d3ee' },
  'hero-royal': { art:'frame-dragon-h2jy06g3.webp', kind:'hero', fit:{x:50,y:50,d:54}, c1:'#fbbf24', c2:'#dc2626', accent:'#fcd34d' },
  'fillbar-red': { art:'frame-fillbar-red-x42wzh0p.png', kind:'fill', aspect:834/228, c1:'#ff8a75', c2:'#991b1b', accent:'#ef4444' },
  'fillbar-blue': { art:'frame-fillbar-blue-88tvz6gg.png', kind:'fill', aspect:834/232, c1:'#7dd3fc', c2:'#1e3a8a', accent:'#0ea5e9' },
  'fillbar-yellow': { art:'frame-fillbar-yellow-2pn51twn.png', kind:'fill', aspect:842/234, c1:'#fde68a', c2:'#92400e', accent:'#f59e0b' },
  'banner2-green': { art:'frame-banner2-green-wpz8mb5y.webp', kind:'banner', aspect:932/234, circle:{x:13.8,y:51.9,d:70}, inset:6, c1:'#6ee7b7', c2:'#065f46', accent:'#10b981' },
  'banner2-lavender': { art:'frame-banner2-lavender-k76hwha5.webp', kind:'banner', aspect:969/234, circle:{x:13.2,y:47.9,d:58}, inset:6, c1:'#ddd6fe', c2:'#6d28d9', accent:'#a78bfa' },
  'banner2-red': { art:'frame-banner2-red-paz9syj7.webp', kind:'banner', aspect:955/234, circle:{x:13.4,y:53.8,d:60}, inset:7, c1:'#fca5a5', c2:'#7f1d1d', accent:'#ef4444' },
  'banner2-bubble': { art:'frame-banner2-bubble-anrzjwy9.webp', kind:'banner', aspect:965/282, circle:{x:13.3,y:55.5,d:50}, inset:6, c1:'#bae6fd', c2:'#0369a1', accent:'#38bdf8' },
  'banner2-goldleaf': { art:'frame-banner2-goldleaf-qj6xrmd0.webp', kind:'banner', aspect:1013/258, circle:{x:12.4,y:53.5,d:62}, inset:13, c1:'#fde68a', c2:'#92400e', accent:'#f59e0b' },
  'banner2-fairy': { art:'frame-banner2-fairy-5vzma4x2.webp', kind:'banner', aspect:1218/286, circle:{x:10.5,y:57.5,d:46}, inset:27, c1:'#e9d5ff', c2:'#7e22ce', accent:'#c084fc' },
  'banner2-purplemoon': { art:'frame-banner2-purplemoon-1n2cwy32.webp', kind:'banner', aspect:1031/266, circle:{x:16.1,y:55.5,d:56}, inset:8, c1:'#d8b4fe', c2:'#581c87', accent:'#a855f7' },
  'banner2-royalgold': { art:'frame-banner2-royalgold-146nfq29.webp', kind:'banner', aspect:1145/341, circle:{x:17.2,y:52.5,d:44}, inset:10, c1:'#fde68a', c2:'#b45309', accent:'#f59e0b', artCrown:1 },
  /* latest winged banners */
  'user-banner-blue': { art:'frame-banner-blue-7c5f1wzf.webp', kind:'wing', aspect:1470/526, glow:'#38bdf8' },
  'user-banner-red': { art:'frame-banner-red-sphgvqmt.webp', kind:'wing', aspect:1472/528, glow:'#f87171' },
  'user-banner-purple': { art:'frame-banner-purple-5qp89xt6.webp', kind:'wing', aspect:1472/512, glow:'#c084fc' },
};
const ALIAS = { royalgold:'banner2-royalgold', green:'banner2-green', lavender:'banner2-lavender', red:'banner2-red',
  bubble:'banner2-bubble', goldleaf:'banner2-goldleaf', fairy:'banner2-fairy', purplemoon:'banner2-purplemoon',
  'fill-red':'fillbar-red', 'fill-blue':'fillbar-blue', 'fill-yellow':'fillbar-yellow',
  crown:'user-crown-wings', ruby:'user-ruby-flame', skull:'user-skull-frame', roses:'user-gothic-roses',
  hibiscus:'user-hibiscus-hearts', girl:'anim-girl-crown', boy:'anim-boy-blue' };
const designOf = id => DESIGNS[ALIAS[id] || id] || null;

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => (+n || 0).toLocaleString('en-US');
const hueOf = name => [...String(name||'')].reduce((a,ch)=>a+ch.charCodeAt(0)*37,0)%360;
const RANK_BG = ['linear-gradient(145deg,#fde68a,#d97706)','linear-gradient(145deg,#f1f5f9,#94a3b8)','linear-gradient(145deg,#fdba74,#b45309)'];
const rankBg = r => r<=3 ? RANK_BG[r-1] : 'linear-gradient(145deg,#334155,#1e293b)';
const rankFg = r => r<=3 ? '#2a1a05' : '#e2e8f0';

/* graphic value icons (coin/heart/share/gift), never unit text */
let uid = 0;
function valueIcon(kind, size) {
  size = size || 18; const id = 'vg' + (++uid);
  if (kind === 'heart') return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="flex-shrink:0;filter:drop-shadow(0 1px 4px rgba(251,44,85,.7))"><defs><radialGradient id="${id}" cx="35%" cy="28%" r="85%"><stop offset="0%" stop-color="#fda4af"/><stop offset="55%" stop-color="#fb2c55"/><stop offset="100%" stop-color="#be123c"/></radialGradient></defs><path d="M12 20.6S3.4 15.2 2 10.2C.9 6.4 3.2 3.6 6.4 3.6c2 0 3.6 1.1 5.6 3.3 2-2.2 3.6-3.3 5.6-3.3 3.2 0 5.5 2.8 4.4 6.6C20.6 15.2 12 20.6 12 20.6Z" fill="url(#${id})" stroke="#881337" stroke-width=".8"/><ellipse cx="8" cy="7.6" rx="2.6" ry="1.5" fill="#fff" opacity=".65" transform="rotate(-24 8 7.6)"/></svg>`;
  if (kind === 'share') return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="flex-shrink:0"><path d="M13.2 3.2 21 10.4l-7.8 7.2v-4.4c-4.9 0-8 1.7-10.2 4.6.4-6.6 3.8-10.4 10.2-11.1V3.2Z" fill="#22d3ee" stroke="rgba(255,255,255,.65)" stroke-width=".8" stroke-linejoin="round"/></svg>`;
  if (kind === 'gift') return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="flex-shrink:0"><rect x="3.4" y="9.4" width="17.2" height="3.6" rx="1" fill="#f59e0b" stroke="#92400e" stroke-width=".8"/><path d="M5 13h14v7.2a1.4 1.4 0 0 1-1.4 1.4H6.4A1.4 1.4 0 0 1 5 20.2V13Z" fill="#dc2626" stroke="#7f1d1d" stroke-width=".8"/><rect x="10.7" y="9.4" width="2.6" height="12.2" fill="#fde68a"/><path d="M12 9.4C9.6 9.4 7.4 8 7.4 5.9 7.4 4.2 8.8 3 10.3 3c1.8 0 1.7 3.4 1.7 6.4Zm0 0c2.4 0 4.6-1.4 4.6-3.5C16.6 4.2 15.2 3 13.7 3 11.9 3 12 6.4 12 9.4Z" fill="#fbbf24" stroke="#92400e" stroke-width=".8"/></svg>`;
  const coin = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" style="flex-shrink:0;filter:drop-shadow(0 1px 3px rgba(217,119,6,.65))"><defs><radialGradient id="${id}" cx="35%" cy="30%" r="80%"><stop offset="0%" stop-color="#fef3c7"/><stop offset="45%" stop-color="#fbbf24"/><stop offset="80%" stop-color="#d97706"/><stop offset="100%" stop-color="#92400e"/></radialGradient></defs><circle cx="12" cy="12" r="10" fill="url(#${id})" stroke="#92400e" stroke-width="1.2"/><circle cx="12" cy="12" r="7.6" fill="none" stroke="#fff7d6" opacity=".85"/><path d="m12 6.4 1.7 3.6 3.9.5-2.9 2.7.8 3.9L12 15.2l-3.5 1.9.8-3.9-2.9-2.7 3.9-.5L12 6.4Z" fill="#fffbeb" stroke="#b45309" stroke-width=".7" stroke-linejoin="round"/></svg>`;
  if (kind === 'heartcoin') return `<span style="display:flex;align-items:center;flex-shrink:0">${valueIcon('heart',size)}<span style="margin-inline-start:${-size*0.32}px">${coin}</span></span>`;
  return coin;
}
function avatarInner(u) {
  const name = u?.name || '؟';
  const img = u?.avatar ? `<img src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  return `${esc(name[0] || 'ن')}${img}<span class="shine-sweep" style="position:absolute;top:0;bottom:0;width:33%;background:linear-gradient(to left,transparent,rgba(255,255,255,.3),transparent)"></span>`;
}
const avatarBg = (u, d) => d && d.c1
  ? `radial-gradient(circle at 32% 26%, ${d.c1}, ${d.c2} 62%, #12081f 115%)`
  : `radial-gradient(circle at 32% 26%, hsl(${hueOf(u?.name)} 85% 72%), hsl(${hueOf(u?.name)} 72% 42%) 58%, hsl(${hueOf(u?.name)} 80% 20%) 115%)`;

/* framed avatar: avatar under artwork, clipped to measured circle */
function frameHTML(u, d, w) {
  const fit = d.fit || {x:50,y:50,d:54};
  const hero = d.kind === 'hero';
  return `<div class="framewrap" style="width:${w}px">
    <span class="avatar" style="left:${fit.x}%;top:${fit.y}%;width:${fit.d}%;font-size:${Math.round(fit.d*0.44)}cqw;background:${avatarBg(u,d)};box-shadow:inset 0 0 0 2px rgba(255,255,255,.35),inset 0 -16px 28px rgba(0,0,0,.5),0 0 ${Math.round(w*0.2)}px ${d.c2}88;text-shadow:0 2px 12px rgba(0,0,0,.55)${hero?';-webkit-mask-image:radial-gradient(circle,black 88%,transparent 100%);mask-image:radial-gradient(circle,black 88%,transparent 100%)':''}">${avatarInner(u)}</span>
    <img class="frame" src="/assets/${d.art}" alt="" style="filter:drop-shadow(0 0 ${Math.max(6,w*0.07)}px ${d.c2}99) drop-shadow(0 4px 10px rgba(0,0,0,.55))${hero?';transform:scale(1.18);mix-blend-mode:screen;-webkit-mask-image:radial-gradient(ellipse 74% 74% at 50% 50%,black 60%,transparent 97%);mask-image:radial-gradient(ellipse 74% 74% at 50% 50%,black 60%,transparent 97%)':''}">
  </div>`;
}

/* banner / fill plate row: mirrored for RTL exactly like site StripPlate */
function plateHTML(u, rank, d, opts) {
  opts = opts || {};
  const aspect = d.aspect || 4;
  const isFill = d.kind === 'fill';
  const mirror = opts.mirror !== false; /* side=right (site default) mirrors plate, circle right; side=left keeps artwork, circle left */
  const circle = isFill ? {x:13.6,y:50,d:70} : (d.circle || {x:13,y:51,d:74});
  const circleX = mirror ? 100 - circle.x : circle.x;
  const radiusW = (circle.d / aspect) / 2;
  const inset = (d.inset ?? 6) + 1.5;
  const name = u?.name || '—';
  const fillPct = opts.fillPct ?? 0;
  const fill = isFill ? `<span style="position:absolute;left:20%;top:20%;width:66%;height:60%;border-radius:999px;overflow:hidden;background:linear-gradient(180deg,rgba(255,255,255,.20),rgba(15,23,42,.45));box-shadow:inset 0 2px 8px rgba(0,0,0,.45)">
      <span data-fill style="position:relative;display:block;height:100%;width:${fillPct}%;border-radius:999px;background:linear-gradient(180deg,${d.c1} 0%,${d.accent} 42%,${d.c2} 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.65),inset 0 -6px 12px rgba(0,0,0,.35),0 0 18px ${d.accent}99;transition:width .95s cubic-bezier(.22,.9,.28,1)">
      <span style="position:absolute;left:0;right:0;top:0;height:46%;border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.55),transparent)"></span></span></span>` : '';
  const sparkles = isFill ? '' : [[30,26],[52,68],[68,30],[84,62]].map(([x,y],i)=>
    `<svg class="sparkle" width="13" height="13" viewBox="0 0 24 24" style="left:${mirror?100-x:x}%;top:${y}%;animation-delay:${i*0.55}s;filter:drop-shadow(0 0 6px ${d.accent})"><path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8L12 3Z" fill="#fff"/></svg>`).join('');
  const avatarW = isFill ? 19.2 : circle.d / aspect;
  const rankLeft = isFill ? circleX + (mirror ? 6.2 : -6.2) : circleX + (mirror ? -1 : 1) * radiusW * 0.74;
  const rankTop = isFill ? 16 : circle.y + circle.d * 0.4;
  const crown = (rank === 1 && opts.showCrown && !d.artCrown)
    ? `<span style="position:absolute;z-index:20;left:${circleX}%;top:${isFill?1:Math.max(0,circle.y-circle.d/2)}%;transform:translate(-50%,-58%);color:#fcd34d;filter:drop-shadow(0 0 10px rgba(232,182,76,.95))"><svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17 5 8l4.5 4L12 5l2.5 7L19 8l2 9H3Zm0 2.5h18V21H3Z"/></svg></span>` : '';
  return `<div class="plate" dir="ltr" style="aspect-ratio:${aspect}">
    <div class="art" style="transform:${mirror?'scaleX(-1)':'none'}">${fill}<img src="/assets/${d.art}" alt="" style="filter:drop-shadow(0 6px 16px rgba(0,0,0,.55)) drop-shadow(0 0 14px ${d.accent}55)"></div>
    ${crown}
    ${sparkles}
    <span class="avatar" style="left:${circleX}%;top:${circle.y}%;width:${avatarW}%;font-size:${(avatarW*0.44).toFixed(2)}cqw;background:${avatarBg(u,null)};box-shadow:inset 0 0 0 2px rgba(255,255,255,.55),inset 0 8px 18px rgba(255,255,255,.28),inset 0 -12px 22px rgba(0,0,0,.5),0 0 16px ${d.accent}88;text-shadow:0 2px 10px rgba(0,0,0,.6)">${avatarInner(u)}</span>
    <span class="rank num" style="left:${rankLeft}%;top:${rankTop}%;width:clamp(15px,5.4cqw,26px);height:clamp(15px,5.4cqw,26px);font-size:clamp(9px,3cqw,13px);background:${rankBg(rank)};color:${rankFg(rank)};box-shadow:${rank===1?'0 0 18px rgba(232,182,76,.85)':'0 4px 12px rgba(0,0,0,.5)'}">${rank}</span>
    <div class="txt" dir="rtl" style="${mirror
      ? `left:${isFill?15:inset}%;right:${isFill?27:(100-circleX+radiusW+2.5)}%`
      : `left:${isFill?27:(circleX+radiusW+2.5)}%;right:${isFill?15:inset}%`}">
      <span class="name" style="font-size:clamp(10px,4cqw,20px)">${esc(name)}</span>
      ${opts.showValue === false ? '' : `<span class="valpill" style="font-size:clamp(9px,3.3cqw,16px)">${valueIcon(opts.valueKind||'coin',15)}<span class="num" data-val="${u?.value??0}">${fmt(u?.value??0)}</span></span>`}
    </div>
  </div>`;
}

/* winged banner (latest): avatar inside coloured plate, right end */
function wingHTML(u, d, badge, desc, w) {
  return `<div class="plate" style="width:${w}px;max-width:96vw;aspect-ratio:${d.aspect||2.8}">
    <img src="/assets/${d.art}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 0 14px ${d.glow}66) drop-shadow(0 6px 14px rgba(0,0,0,.5))">
    <span class="avatar" style="right:22.1%;left:auto;top:55%;width:11.8%;transform:translateY(-50%);font-size:5cqw;background:radial-gradient(circle at 32% 26%,#7c3aed,#312e81 62%,#12081f 115%);box-shadow:0 0 0 .32cqw #f5c451,0 0 0 .55cqw rgba(120,72,0,.85),inset 0 -16px 28px rgba(0,0,0,.5),0 0 14px ${d.glow}88;text-shadow:0 2px 12px rgba(0,0,0,.55)">${avatarInner(u)}</span>
    <div style="position:absolute;left:15%;right:36%;top:26%;bottom:16%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:.7cqw">
      ${badge||''}
      <p style="max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.15;font-size:5.6cqw;font-weight:900;color:#fff;text-shadow:0 2px 10px #000">${esc(u?.name||'')}</p>
      ${desc?`<p style="max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:2.5cqw;font-weight:700;color:rgba(255,255,255,.82);text-shadow:0 1px 10px #000">${esc(desc)}</p>`:''}
    </div>
  </div>`;
}

/* ---- fade cycle (boards) ---- */
const fadeOn = q.get('fade') !== '0';
const fadeInterval = [3,5,10].includes(+q.get('interval')) ? +q.get('interval') : 5;
const FADE_DIRS = { 'ltr':{x:64,y:0,reverse:false}, 'rtl':{x:-64,y:0,reverse:true},
  'ttb':{x:0,y:48,reverse:false}, 'btt':{x:0,y:-48,reverse:true}, 'none':{x:0,y:0,reverse:false} };
const fadeVec = FADE_DIRS[q.get('direction')] || FADE_DIRS.ltr;
function fadeStyle(order) {
  if (!fadeOn) return '';
  /* negative delay from page epoch: re-renders never restart the wave */
  const elapsed = (performance.now() - T0) / 1000;
  const delay = order * 0.22 - (elapsed % fadeInterval);
  return `--fx:${fadeVec.x}px;--fy:${fadeVec.y}px;animation:boardFadeCycle ${fadeInterval}s ease-in-out ${delay.toFixed(3)}s infinite both;`;
}
const fadeOrder = (vPos, hLocal, hGroup, hBase, total) => fadeVec.x !== 0
  ? (fadeVec.reverse ? hBase + (hGroup - 1 - hLocal) : hBase + hLocal)
  : (fadeVec.reverse ? total - 1 - Math.min(vPos, total - 1) : vPos);

/* ---- boards ---- */
const boardType = ['likes','gifts','shares','support','likesgifts'].includes(q.get('type')) ? q.get('type') : 'likes';
const VALUE_KIND = { likes:'heart', gifts:'gift', shares:'share', support:'coin', likesgifts:'heartcoin' };
const valueKind = ['heart','gift','share','coin','heartcoin'].includes(q.get('kind')) ? q.get('kind') : VALUE_KIND[boardType];
const mainColor = /^#[0-9a-fA-F]{6}$/.test(q.get('color')||'') ? q.get('color') : null;
const boardDesign = designOf(q.get('design')) ||
  (boardType === 'likes' ? DESIGNS['banner2-royalgold'] : boardType === 'shares' ? DESIGNS['anim-boy-blue'] : DESIGNS['banner2-royalgold']);
if (mainColor) boardDesign.accent = mainColor;
const boardShape = q.get('shape') === 'list' ? 'list' : 'podium';
const places = Math.min(10, Math.max(1, +q.get('places') || 7));
/* اتجاه العرض من الموقع: side=right الصورة يمين (الافتراضي)، side=left يسار */
const avatarRight = q.get('side') !== 'left';
const showValues = q.get('values') !== '0';
const showCrowns = q.get('crowns') !== '0';
const boardFont = /^[A-Za-z ]{2,30}$/.test(q.get('font')||'') ? q.get('font') : null;
const bsizePct = Math.max(40, Math.min(200, +q.get('bsize') || 100));
const boardBase = (boardDesign.kind==='banner'||boardDesign.kind==='fill')
  ? (boardShape==='list' ? 540 : 720) : (boardShape==='list' ? 460 : 720);
function boardSize() {
  const availW = mode === 'scene' ? innerWidth / 2 : innerWidth;
  const wanted = +q.get('size') || Math.round(boardBase * bsizePct / 100);
  return Math.max(200, Math.min(1400, wanted, availW));
}

function boardRows() {
  if (!S) return [];
  const list = boardType === 'gifts' || boardType === 'support' ? S.topGifters
    : boardType === 'shares' ? S.topSharers
    : boardType === 'likesgifts' ? mergeLikesGifts() : S.topLikers;
  return (list || []).slice(0, places);
}
function mergeLikesGifts() {
  const map = {};
  for (const u of [...(S.topLikers||[]), ...(S.topGifters||[])]) {
    const k = (u.username || u.name || '').toLowerCase();
    if (!map[k]) map[k] = { ...u, value: 0 };
    map[k].value += u.value || 0;
    if (u.avatar) map[k].avatar = u.avatar;
  }
  return Object.values(map).sort((a,b)=>b.value-a.value);
}
function valueLine(u, big) {
  if (!showValues) return '';
  return `<span style="display:flex;align-items:center;justify-content:center;gap:6px;font-weight:900;color:#ffd97a;font-size:${big?18:16}px;text-shadow:0 2px 10px rgba(0,0,0,.8)">${valueIcon(valueKind, big?24:21)}<span class="num" data-val="${u?.value??0}">${fmt(u?.value??0)}</span></span>`;
}
function namePlate(u, rank, d) {
  const big = rank === 1;
  const clip = 'polygon(6% 0,94% 0,100% 78%,88% 100%,56% 100%,50% 88%,44% 100%,12% 100%,0 78%)';
  return `<div class="nameplate" style="max-width:${big?196:172}px">
    <div style="position:absolute;inset:0;clip-path:${clip};background:linear-gradient(160deg,${d.accent},${d.c2} 45%,${d.accent} 90%);filter:drop-shadow(0 6px 16px rgba(0,0,0,.55))"></div>
    <div style="position:relative;margin:2px;padding:10px 8px 14px;clip-path:${clip};background:linear-gradient(170deg,${d.c2}59,rgba(8,6,18,.94) 46%,rgba(8,6,18,.97))">
      <p style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:900;color:#fff;font-size:${big?18:16}px;text-shadow:0 2px 8px rgba(0,0,0,.7)">${esc(u?.name||'')}</p>
      <div style="margin-top:2px">${valueLine(u,big)}</div>
    </div></div>`;
}
const rankBadgeHTML = (rank,big) => `<span class="rankbadge num" style="width:${big?38:32}px;height:${big?38:32}px;font-size:${big?17:15}px;background:${rankBg(rank)};color:${rankFg(rank)};box-shadow:${rank===1?'0 0 18px rgba(232,182,76,.85)':'0 4px 12px rgba(0,0,0,.5)'}">${rank}</span>`;

function boardsHTML() {
  const rows = boardRows();
  const d = boardDesign;
  const isPlate = d.kind === 'banner' || d.kind === 'fill';
  const max = Math.max(1, ...rows.map(r=>r.value||0));
  const fillPct = u => u && u.value > 0 ? Math.min(100, Math.max(8, u.value/max*100)) : 0;
  const plate = (u,rank,showValue) => plateHTML(u,rank,d,{valueKind,fillPct:fillPct(u),showValue:showValue&&showValues,mirror:avatarRight,showCrown:showCrowns});
  const wrap = inner => `<div id="boardwrap" style="width:${boardSize()}px;max-width:100vw;margin:0 auto;padding:14px;position:relative${boardFont?`;font-family:'${boardFont}','Segoe UI',Tahoma,sans-serif`:''}">${inner}</div>`;
  if (!rows.length) return wrap(''); /* transparent until first interaction */
  const total = rows.length;
  if (boardShape === 'list') {
    if (isPlate) return wrap(rows.map((u,i)=>
      `<div class="fade-entry" style="${fadeStyle(fadeOrder(i,0,1,i,total))}margin-bottom:8px">${plate(u,i+1,true)}</div>`).join(''));
    return wrap(rows.map((u,i)=>{ const rank=i+1;
      return `<div class="fade-entry" style="${fadeStyle(fadeOrder(i,0,1,i,total))}display:flex;align-items:center;gap:10px;border-radius:16px;padding:6px 12px;margin-bottom:6px;margin-inline-start:${Math.min(i,6)*9}px;flex-direction:${avatarRight?'row':'row-reverse'};background:linear-gradient(90deg,${d.c2}${rank===1?'4d':'2b'},rgba(8,6,18,.68) 68%);border:1px solid ${d.accent}${rank===1?'66':'33'}">
        ${rankBadgeHTML(rank,rank===1)}
        <span style="width:${rank===1?62:50}px;flex-shrink:0">${frameHTML(u,d,rank===1?62:50)}</span>
        <span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:900;color:#fff;font-size:${rank===1?18:16}px;text-shadow:0 2px 8px rgba(0,0,0,.7)">${esc(u.name)}</span>
        ${valueLine(u,rank===1)}</div>`; }).join(''));
  }
  /* podium 2-1-3 */
  const top = rows.slice(0,3), rest = rows.slice(3);
  const order = [1,0,2].filter(i=>i<top.length);
  let podium;
  if (isPlate) {
    const step = rank => `background:${rank===1?'linear-gradient(180deg,#fde68a,#d97706)':rank===2?'linear-gradient(180deg,#f1f5f9,#94a3b8)':'linear-gradient(180deg,#fdba74,#b45309)'};box-shadow:inset 0 1px 0 rgba(255,255,255,.75),0 8px 20px rgba(0,0,0,.45)`;
    podium = `<div dir="ltr" style="display:grid;grid-template-columns:1fr 1.38fr 1fr;gap:12px;align-items:start">` +
      order.map((i,pos)=>{ const rank=i+1, big=rank===1;
        return `<div class="fade-entry" style="${fadeStyle(fadeOrder(i,pos,top.length,0,total))}grid-column:${big?2:rank===2?1:3};${big?'':'margin-top:36px'};display:flex;flex-direction:column;align-items:center;min-width:0">
          <div style="width:100%">${plate(top[i],rank,false)}</div>
          <div style="margin-top:4px">${valueLine(top[i],big)}</div>
          <div class="num" style="margin-top:6px;width:72%;height:${big?44:32}px;display:grid;place-items:center;border-radius:8px 8px 0 0;font-weight:900;color:#2a1a05;font-size:${big?16:14}px;${step(rank)}">${rank}</div>
        </div>`; }).join('') + `</div>` +
      (rest.length ? `<div style="margin-top:12px">` + rest.map((u,i)=>{ const rank=i+4;
        return `<div class="fade-entry" style="${fadeStyle(fadeOrder(i+3,0,1,3,total))}margin:0 auto 8px;width:min(420px,${88-i*3}%)">${plate(u,rank,true)}</div>`; }).join('') + `</div>` : '');
  } else {
    podium = `<div dir="ltr" style="display:flex;align-items:flex-start;justify-content:center;gap:12px">` +
      order.map((i,pos)=>{ const rank=i+1, big=rank===1, w=big?196:158;
        return `<div class="fade-entry" style="${fadeStyle(fadeOrder(i,pos,top.length,0,total))}flex:${big?'1.28':'1'} 1 0%;max-width:${big?240:200}px;${big?'':'margin-top:34px'};display:flex;flex-direction:column;align-items:center;min-width:0">
          ${frameHTML(top[i],d,w)}
          <span style="margin-top:-20px">${rankBadgeHTML(rank,big)}</span>
          <div style="margin-top:6px;width:100%;display:flex;justify-content:center">${namePlate(top[i],rank,d)}</div>
        </div>`; }).join('') + `</div>` +
      (rest.length ? `<div style="margin:16px auto 0;max-width:448px">` + rest.map((u,i)=>{ const rank=i+4;
        return `<div class="fade-entry" style="${fadeStyle(fadeOrder(i+3,0,1,3,total))}display:flex;align-items:center;gap:10px;border-radius:16px;padding:6px 12px;margin-bottom:6px;flex-direction:${avatarRight?'row':'row-reverse'};background:linear-gradient(90deg,${d.c2}30,rgba(8,6,18,.72) 65%);border:1px solid ${d.accent}3d">
          ${rankBadgeHTML(rank)}<span style="width:44px;flex-shrink:0">${frameHTML(u,d,44)}</span>
          <span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:900;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.7)">${esc(u.name)}</span>
          ${valueLine(u)}</div>`; }).join('') + `</div>` : '');
  }
  return wrap(podium);
}

/* ---- latest interactions: rotating recent people, appear/disappear ---- */
const LATEST_TYPES = {
  like:      { label:'آخر لايك',    color:'#e63950', desc:'أعجب بالبث',       design:'user-banner-blue' },
  follow:    { label:'آخر متابعة',  color:'#22b8e6', desc:'تابعك الآن',       design:'anim-girl-crown' },
  gift:      { label:'آخر هدية',    color:'#e8b64c', desc:'أرسل هدية',        design:'user-crown-wings' },
  share:     { label:'آخر مشاركة',  color:'#8b5cf6', desc:'شارك البث',        design:'anim-boy-blue' },
  comment:   { label:'آخر تعليق',   color:'#38bdf8', desc:'علّق على البث',    design:'user-banner-purple' },
  subscribe: { label:'آخر مشترك',   color:'#f59e0b', desc:'اشترك بالمجتمع',   design:'user-ruby-flame' },
  viewer:    { label:'آخر مشاهد',   color:'#34d399', desc:'دخل البث',         design:'user-banner-red' },
};
const latestTypeParam = LATEST_TYPES[q.get('type')] ? q.get('type') : null;
const cycleOn = q.get('cycle') !== '0';
const clampInt = (v, dflt, lo, hi) => Number.isFinite(+v) && +v > 0 ? Math.max(lo, Math.min(hi, Math.round(+v))) : dflt;
const latestInterval = clampInt(q.get('interval'), latestTypeParam === 'like' ? 5 : 10, 3, 60);
let latestVisibleSec = clampInt(q.get('visible'), latestTypeParam === 'like' ? 3 : 4, 1, 59);
/* نفس قاعدة الموقع: مدة الظهور أصغر من الفترة دائماً */
if (latestVisibleSec >= latestInterval) {
  latestVisibleSec = [10,5,4,3].find(v => v < latestInterval) ?? Math.max(1, latestInterval - 2);
}
const csizePct = clampInt(q.get('csize'), 100, 40, 200);
function latestSize() {
  const wanted = (+q.get('size') || 640) * csizePct / 100;
  return Math.max(200, Math.min(1400, wanted, innerWidth - 24, (innerHeight - 24) * 2.8));
}
const hexParam = (name, dflt) => /^#[0-9a-fA-F]{6}$/.test(q.get(name)||'') ? q.get(name) : dflt;
const latestCfg = {
  showBadge: q.get('badge') !== '0', showDesc: q.get('desc') !== '0',
  showName: q.get('showname') !== '0',
  nameColor: hexParam('namecolor', '#ffffff'), descColor: hexParam('desccolor', '#c7c7e8'),
  badgeColor: hexParam('badgecolor', null),
  font: /^[A-Za-z ]{2,30}$/.test(q.get('font')||'') ? q.get('font') : 'Cairo',
  nameSize: clampInt(q.get('namesize'), 34, 12, 80),
  descSize: clampInt(q.get('descsize'), 15, 9, 40),
  maxName: clampInt(q.get('maxname'), 18, 4, 60),
  alignCenter: q.get('align') === 'center', bold: q.get('bold') !== '0',
  shape: q.get('cardshape') || 'بلا خلفية',
  radius: clampInt(q.get('radius'), 24, 0, 80),
  bgOpacity: clampInt(q.get('bgopacity'), 55, 0, 100),
  glow: clampInt(q.get('glow'), 40, 0, 100),
};

const RECENT_TTL = 90 * 1000; /* يختفي الاسم بعد 90 ثانية بلا تفاعل جديد */
function recentQueue(key) {
  const cutoff = Date.now() - RECENT_TTL;
  const list = (S?.recent?.[key] || []).filter(p=>p?.name && (p.at || 0) > cutoff);
  if (list.length) return list;
  const latest = S?.latest?.[key];
  return latest?.name && (latest.at || 0) > cutoff ? [latest] : [];
}
const personKey = p => String(p?.id || p?.username || p?.name || '').toLowerCase();
/* لقطة ثابتة للشخص المعروض: تحديثات الحالة أثناء الظهور لا تبدّله
   ولا تعيد تشغيل حركة الدخول/الخروج. المؤقّتات سلسلة واحدة فقط. */
let latestPhase = 'hidden', latestKey = null, latestPerson = null;
let latestTimer = null, latestNextAt = 0;
function latestCardHTML(animate) {
  const key = latestKey, person = latestPerson;
  if (!key || !person) return '';
  const t = LATEST_TYPES[key];
  const d = designOf(q.get('design')) || DESIGNS[t.design];
  const desc = key === 'gift' && person.giftName ? `${person.giftName} ×${person.count||1}`
    : key === 'comment' && person.text ? person.text : t.desc;
  const badgeColor = latestCfg.badgeColor || t.color;
  const badge = latestCfg.showBadge
    ? `<span class="evbadge" style="background:${badgeColor};box-shadow:0 0 24px ${badgeColor}">${t.label}</span>` : '';
  const shownName = person.name.length > latestCfg.maxName
    ? person.name.slice(0, latestCfg.maxName) + '…' : person.name;
  let card;
  if (d.kind === 'wing') {
    card = wingHTML({ ...person, name: latestCfg.showName ? shownName : '' }, d,
      badge, latestCfg.showDesc ? desc : '', latestSize());
  } else if (d.kind === 'banner' || d.kind === 'fill') {
    card = `<div style="width:${latestSize()}px;max-width:96vw">${plateHTML(person, 1, d, { valueKind:'heart', showValue:false, mirror:true })}</div>`;
  } else {
    const w = Math.max(72, Math.min(latestSize() * 0.42, innerHeight * 0.55, innerWidth * 0.42, 300));
    const shapeBg = latestCfg.shape === 'زجاجي' ? `background:rgba(255,255,255,${latestCfg.bgOpacity/220});backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.35);border-radius:${latestCfg.radius}px`
      : latestCfg.shape === 'داكن صلب' ? `background:rgba(10,10,24,${latestCfg.bgOpacity/100});border-radius:${latestCfg.radius}px`
      : latestCfg.shape === 'متدرج' ? `background:linear-gradient(90deg,${t.color}55,rgba(124,58,237,${latestCfg.bgOpacity/100}));border-radius:${latestCfg.radius}px`
      : latestCfg.shape === 'حبة' ? `background:rgba(16,16,36,${latestCfg.bgOpacity/100});border-radius:9999px;border:1px solid ${t.color}66`
      : latestCfg.shape === 'مستدير كبير' ? `background:rgba(16,16,36,${latestCfg.bgOpacity/100});border-radius:44px`
      : latestCfg.shape === 'إطار نيون' ? `background:rgba(5,8,20,.55);border-radius:${latestCfg.radius}px;border:2px solid ${t.color};box-shadow:0 0 ${latestCfg.glow}px ${t.color}`
      : latestCfg.shape === 'شريط سفلي' ? `background:linear-gradient(0deg,rgba(10,10,24,${latestCfg.bgOpacity/100}),transparent);border-radius:${latestCfg.radius}px`
      : 'background:transparent';
    card = `<div style="display:flex;align-items:center;gap:16px;padding:12px 16px;max-width:96vw;max-height:96vh;font-family:'${latestCfg.font}','Segoe UI',Tahoma,sans-serif;${shapeBg}">
      ${frameHTML(person, d, w)}
      <div style="min-width:0;text-align:${latestCfg.alignCenter?'center':'start'}">
        ${badge}
        ${latestCfg.showName ? `<p style="margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:min(${latestCfg.nameSize}px,9vw);font-weight:${latestCfg.bold?900:600};color:${latestCfg.nameColor};line-height:1.15;text-shadow:0 2px 10px #000,0 0 24px rgba(0,0,0,.6)">${esc(shownName)}</p>` : ''}
        ${latestCfg.showDesc && latestCfg.showBadge ? `<p style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:min(${latestCfg.descSize}px,5vw);color:${latestCfg.descColor};text-shadow:0 1px 10px #000">${esc(desc)}</p>` : ''}
      </div></div>`;
  }
  const cls = !animate ? '' : latestPhase === 'out' ? 'cycle-fade-out' : 'cycle-fade-in';
  return `<div class="latest-wrap"><div class="${cls}">${card}</div></div>`;
}
function renderLatest(animate) {
  root.innerHTML = latestPhase === 'hidden' || !latestPerson ? '' : latestCardHTML(animate);
}
function clearLatestTimer() { if (latestTimer) { clearTimeout(latestTimer); latestTimer = null; } }
function pickNextPerson() {
  const keys = latestTypeParam ? [latestTypeParam]
    : Object.keys(LATEST_TYPES).filter(k=>recentQueue(k).length);
  if (!keys.length) return false;
  if (latestTypeParam) {
    const queue = recentQueue(latestTypeParam);
    if (!queue.length) return false; /* لا متفاعلين: البطاقة مخفية تماماً */
    let person = queue[0];
    if (latestPerson) {
      const pi = queue.findIndex(p=>personKey(p)===personKey(latestPerson));
      person = queue[(pi + 1) % queue.length] || queue[0];
    }
    latestKey = latestTypeParam;
    latestPerson = { ...person };
    return true;
  }
  /* رابط عام: دور على كل المتفاعلين بكل الأنواع واحداً واحداً */
  const entries = keys.flatMap(k => recentQueue(k).map(p => ({ k, p })));
  if (!entries.length) return false;
  const cur = entries.findIndex(e => e.k === latestKey && personKey(e.p) === personKey(latestPerson));
  const next = entries[(cur + 1) % entries.length];
  latestKey = next.k;
  latestPerson = { ...next.p };
  return true;
}
function latestShow() {
  clearLatestTimer();
  if (!pickNextPerson()) {
    latestPhase = 'hidden'; latestPerson = null; renderLatest(false);
    latestTimer = setTimeout(latestShow, 2000); /* بانتظار أول تفاعل */
    return;
  }
  latestPhase = 'in';
  renderLatest(true);
  if (!cycleOn) return;
  const shownAt = performance.now();
  latestNextAt = shownAt + latestInterval * 1000;
  latestTimer = setTimeout(() => {
    latestPhase = 'out';
    renderLatest(true);
    latestTimer = setTimeout(() => {
      latestPhase = 'hidden';
      renderLatest(false);
      const wait = Math.max(0, latestNextAt - performance.now());
      latestTimer = setTimeout(latestShow, wait);
    }, 540);
  }, latestVisibleSec * 1000);
}
/* تحديث حالة جديد: لا إعادة رسم أثناء الدورة (حتى لا تتكرر الحركة).
   فقط: بدء فوري إن كنا بانتظار أول تفاعل، أو تحديث الشخص عند إيقاف
   الدورة (بطاقة ثابتة باسم آخر متفاعل). */
function latestOnState() {
  const anyPeople = Object.keys(LATEST_TYPES).some(k=>recentQueue(k).length);
  if (S && !anyPeople && latestPerson) {
    /* صُفّرت البيانات (قطع اتصال/حساب جديد): لا يبقى اسم قديم على الشاشة */
    clearLatestTimer();
    latestPhase = 'hidden'; latestPerson = null; latestKey = null;
    renderLatest(false);
    latestTimer = setTimeout(latestShow, 2000);
    return;
  }
  if (!cycleOn) {
    const keys = latestTypeParam ? [latestTypeParam]
      : Object.keys(LATEST_TYPES).filter(k=>recentQueue(k).length);
    const key = keys.find(k=>recentQueue(k).length);
    if (!key) return;
    const person = recentQueue(key)[0];
    if (latestPhase === 'hidden' || key !== latestKey
      || personKey(person) !== personKey(latestPerson)) {
      latestKey = key; latestPerson = { ...person }; latestPhase = 'in';
      renderLatest(true);
    }
    return;
  }
  if (latestPhase === 'hidden' && !latestPerson) {
    /* كنا فارغين: إن وصل أول تفاعل اظهر فوراً بدل انتظار الفحص */
    const has = latestTypeParam ? recentQueue(latestTypeParam).length
      : Object.keys(LATEST_TYPES).some(k=>recentQueue(k).length);
    if (has) latestShow();
  }
}
let latestStarted = false;
function startLatest() {
  if (latestStarted) return; latestStarted = true;
  latestShow();
}

/* ---- goal / comments / alerts / scene ---- */
const target = Math.max(1, +q.get('target') || 100);
function goalHTML() {
  const kind = q.get('kind') || 'heartme';
  const cur = S ? (S.goals[kind] ?? 0) : 0;
  const pct = Math.min(100, Math.round(cur/target*100));
  const title = kind==='likes'?'هدف الإعجابات':kind==='follows'?'هدف المتابعة':kind==='gifts'?'هدف الهدايا':'هدف هدية أحبني';
  const h = Math.max(120, Math.min(420, innerHeight*0.6, innerWidth*0.8));
  return `<div class="goalwrap"><div class="goaltitle">${title}</div>
  <svg width="${h}" height="${h}" viewBox="0 0 100 100">
    <defs><clipPath id="hc"><path d="M50 88 C20 62 8 44 8 28 C8 14 19 6 31 6 C41 6 48 12 50 18 C52 12 59 6 69 6 C81 6 92 14 92 28 C92 44 80 62 50 88Z"/></clipPath>
    <linearGradient id="hg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#c9184a"/><stop offset="1" stop-color="#ff758f"/></linearGradient></defs>
    <path d="M50 88 C20 62 8 44 8 28 C8 14 19 6 31 6 C41 6 48 12 50 18 C52 12 59 6 69 6 C81 6 92 14 92 28 C92 44 80 62 50 88Z" fill="rgba(255,255,255,.14)" stroke="#ff5264" stroke-width="2"/>
    <g clip-path="url(#hc)"><rect x="0" y="${100-pct}" width="100" height="${pct}" fill="url(#hg)" style="transition:all .8s ease"/></g>
    <circle cx="38" cy="38" r="4" fill="#fff"/><circle cx="62" cy="38" r="4" fill="#fff"/>
    <circle cx="38" cy="38" r="2" fill="#201503"/><circle cx="62" cy="38" r="2" fill="#201503"/>
    <path d="M42 52 Q50 58 58 52" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
  </svg>
  <div class="goalcount"><span class="num">${fmt(cur)} / ${fmt(target)}</span> · <span class="num">${pct}%</span></div></div>`;
}
function commentsHTML() {
  const list = (S?.comments || []).slice(-8);
  if (!list.length) return '';
  return `<div style="padding:10px;width:${Math.min(innerWidth,640)}px">` + list.map(c=>
    `<div class="comment">${c.avatar?`<img src="${esc(c.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:''}<div><div class="who">${esc(c.name)}</div><div>${esc(c.text)}</div></div></div>`).join('') + '</div>';
}
const alertQueue = []; let alertBusy = false;
function showAlert(ev){ alertQueue.push(ev); if(!alertBusy) nextAlert(); }
function nextAlert(){
  const ev = alertQueue.shift();
  if(!ev){ alertBusy=false; if(mode==='alerts') root.innerHTML=''; return; }
  alertBusy = true;
  const screen = q.get('screen');
  const msg = ev.message || (ev.type==='gift' ? `${ev.user?.name||''} أرسل ${ev.giftName||'هدية'} × ${ev.count||1}`
    : ev.type==='follow' ? `${ev.user?.name||''} تابعك الآن`
    : ev.type==='subscribe' ? `${ev.user?.name||''} اشترك بالمجتمع`
    : `${ev.user?.name||''} شارك البث`);
  const media = ev.mediaUrl
    ? (/\.(mp4|webm|mov)(\?|$)/i.test(ev.mediaUrl)
      ? `<video src="${esc(ev.mediaUrl)}" autoplay ${ev.sound===false?'muted':''} playsinline style="max-width:80vw;max-height:60vh"></video>`
      : `<img src="${esc(ev.mediaUrl)}" alt="" style="max-width:80vw;max-height:60vh">`)
    : frameHTML(ev.user||{name:'؟'}, DESIGNS['user-crown-wings'], Math.min(300, innerHeight*0.5));
  root.innerHTML = `<div class="alert cycle-fade-in">${media}<div class="msg">${esc(msg)}</div></div>`;
  setTimeout(nextAlert, Math.max(1500, (ev.duration||4.5)*1000));
}

let boardsSig = '';
/* كل المراكز المختارة لازم تبين داخل مصدر الاستوديو مهما كان ارتفاعه:
   نصغّر اللوحة كاملة لتناسب الشاشة بدل قصّ الصفوف السفلية. */
function fitBoards() {
  const w = document.getElementById && document.getElementById('boardwrap');
  if (!w || !w.scrollHeight) return;
  w.style.transform = '';
  const h = w.scrollHeight, wd = w.scrollWidth || boardSize();
  const scale = Math.min(1, innerHeight / h, innerWidth / wd);
  if (scale < 1) {
    w.style.transform = `scale(${scale})`;
    w.style.transformOrigin = 'top center';
  }
}
function renderBoards() {
  const rows = boardRows();
  const sig = rows.map(u=>`${u.id||u.name}|${u.avatar||''}`).join(';') + '|' + boardShape + avatarRight;
  if (sig === boardsSig && root.innerHTML) {
    /* نفس الأشخاص: حدّث العدادات والتعبئة فقط، بلا إعادة رسم/وميض */
    const max = Math.max(1, ...rows.map(r=>r.value||0));
    root.querySelectorAll('[data-val]').forEach((el, i) => {
      const u = rows[i]; if (u) { el.textContent = fmt(u.value ?? 0); el.dataset.val = u.value ?? 0; }
    });
    root.querySelectorAll('[data-fill]').forEach((el, i) => {
      const u = rows[i];
      if (u) el.style.width = (u.value > 0 ? Math.min(100, Math.max(8, u.value/max*100)) : 0) + '%';
    });
    fitBoards();
    return;
  }
  boardsSig = sig;
  root.innerHTML = boardsHTML();
  fitBoards();
}
function render(){
  if (mode==='boards') renderBoards();
  else if (mode==='latest') latestOnState();
  else if (mode==='goal') root.innerHTML = goalHTML();
  else if (mode==='comments') root.innerHTML = commentsHTML();
  else if (mode==='scene') { if (!latestPerson) pickNextPerson(); latestPhase='in'; root.innerHTML = `<div class="scene"><div>${boardsHTML()}</div><div>${latestCardHTML(false)}</div><div>${goalHTML()}</div><div>${commentsHTML()}</div></div>`; }
  else if (mode==='alerts') { /* event driven */ }
  else root.innerHTML = boardsHTML();
}
render();
if (mode==='latest') startLatest();
let resizeTimer = null;
window.addEventListener('resize', ()=>{
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(()=>{
    if (mode==='boards') { boardsSig=''; renderBoards(); }
    else if (mode==='latest') { if (latestPhase!=='hidden' && latestPerson) renderLatest(false); }
    else render();
  }, 150);
});

function connectWS(){
  const ws = new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws');
  ws.onopen = ()=>{ if (typeof fetchState==='function') fetchState(); };
  ws.onmessage = m => { try {
    const d = JSON.parse(m.data);
    if (d.type==='state'){ S=d.state; render(); }
    if (d.type==='event' && mode==='alerts' && ['gift','follow','subscribe','share','alert'].includes(d.event.type)) showAlert(d.event);
    if (d.type==='test' && mode==='alerts') showAlert(d.event||{type:'gift',user:{name:'تجربة'},giftName:'Rose',count:1});
  } catch(_){} };
  ws.onclose = ()=>setTimeout(connectWS,2000);
  ws.onerror = ()=>{ try{ws.close();}catch(_){} };
}
connectWS();
async function fetchState(){ try{ const r=await fetch('/api/state',{cache:'no-store'}); const d=await r.json(); if(d.state){ S=d.state; render(); } }catch(_){} }
fetchState();
/* polling fallback if WS blocked in some browser sources */
setInterval(async ()=>{ try{ const r=await fetch('/api/state'); const d=await r.json(); if(d.state){ S=d.state; render(); } }catch(_){} }, 5000);
