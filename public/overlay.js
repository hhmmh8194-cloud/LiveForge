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
/* param helpers: accept lowercase (site convention) + camelCase cfg names */
const qp = (...names) => { for (const n of names) { const v = q.get(n); if (v !== null && v !== '') return v; } return null; };
const qNum = (names, dflt, lo, hi) => { const v = parseFloat(qp(...[].concat(names))); return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt; };
const qHex = (names, dflt) => { const v = qp(...[].concat(names)); return /^#[0-9a-fA-F]{6}$/.test(v||'') ? v : dflt; };
const qFont = (names, dflt) => { const v = qp(...[].concat(names)); return /^[A-Za-z][A-Za-z ]{1,29}$/.test(v||'') ? v : dflt; };
const qBool = (names, dflt) => { const v = qp(...[].concat(names)); return v === null ? dflt : !(v === '0' || v === 'false' || v === 'no'); };
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`; };
/* viewport available to this widget (scene = one quadrant) */
const viewW = () => mode === 'scene' ? innerWidth / 2 : innerWidth;
const viewH = () => mode === 'scene' ? innerHeight / 2 : innerHeight;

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
function avatarInner(u, light) {
  const name = u?.name || '؟';
  const img = u?.avatar ? `<img src="${esc(u.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  return `${esc(name[0] || 'ن')}${img}${light ? '' : `<span class="shine-sweep" style="position:absolute;top:0;bottom:0;width:33%;background:linear-gradient(to left,transparent,rgba(255,255,255,.3),transparent)"></span>`}`;
}
const avatarBg = (u, d) => d && d.c1
  ? `radial-gradient(circle at 32% 26%, ${d.c1}, ${d.c2} 62%, #12081f 115%)`
  : `radial-gradient(circle at 32% 26%, hsl(${hueOf(u?.name)} 85% 72%), hsl(${hueOf(u?.name)} 72% 42%) 58%, hsl(${hueOf(u?.name)} 80% 20%) 115%)`;

/* framed avatar: avatar under artwork, clipped to measured circle */
function frameHTML(u, d, w, idx) {
  const fit = d.fit || {x:50,y:50,d:54};
  const hero = d.kind === 'hero';
  return `<div class="framewrap" style="width:${w}px">
    <span class="avatar" ${idx===undefined?'':`data-avatar="${idx}" data-avatar-bg="frame"`} style="left:${fit.x}%;top:${fit.y}%;width:${fit.d}%;font-size:${Math.round(fit.d*0.44)}cqw;background:${avatarBg(u,d)};box-shadow:inset 0 0 0 2px rgba(255,255,255,.35),inset 0 -16px 28px rgba(0,0,0,.5),0 0 ${Math.round(w*0.2)}px ${d.c2}88;text-shadow:0 2px 12px rgba(0,0,0,.55)${hero?';-webkit-mask-image:radial-gradient(circle,black 88%,transparent 100%);mask-image:radial-gradient(circle,black 88%,transparent 100%)':''}">${avatarInner(u, idx!==undefined)}</span>
    <img class="frame" src="/assets/${d.art}" alt="" style="${hero?';transform:scale(1.18);mix-blend-mode:screen;-webkit-mask-image:radial-gradient(ellipse 74% 74% at 50% 50%,black 60%,transparent 97%);mask-image:radial-gradient(ellipse 74% 74% at 50% 50%,black 60%,transparent 97%)':''}">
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
  const name = opts.maxName && (u?.name||'').length > opts.maxName ? u.name.slice(0, opts.maxName) + '…' : (u?.name || '—');
  const fillPct = opts.fillPct ?? 0;
  const fill = isFill ? `<span style="position:absolute;left:20%;top:20%;width:66%;height:60%;border-radius:999px;overflow:hidden;background:linear-gradient(180deg,rgba(255,255,255,.20),rgba(15,23,42,.45));box-shadow:inset 0 2px 8px rgba(0,0,0,.45)">
      <span data-fill data-idx="${opts.idx ?? 0}" style="position:relative;display:block;height:100%;width:${fillPct}%;border-radius:999px;background:linear-gradient(180deg,${d.c1} 0%,${d.accent} 42%,${d.c2} 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.65),inset 0 -6px 12px rgba(0,0,0,.35),0 0 18px ${d.accent}99;transition:width .95s cubic-bezier(.22,.9,.28,1)">
      <span style="position:absolute;left:0;right:0;top:0;height:46%;border-radius:999px;background:linear-gradient(180deg,rgba(255,255,255,.55),transparent)"></span></span></span>` : '';
  const sparkles = isFill ? '' : [[30,26],[52,68],[68,30],[84,62]].map(([x,y],i)=>
    `<svg class="sparkle" width="13" height="13" viewBox="0 0 24 24" style="left:${mirror?100-x:x}%;top:${y}%;animation-delay:${i*0.55}s"><path d="m12 3 2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8L12 3Z" fill="#fff"/></svg>`).join('');
  const avatarW = isFill ? 19.2 : circle.d / aspect;
  const rankLeft = isFill ? circleX + (mirror ? 6.2 : -6.2) : circleX + (mirror ? -1 : 1) * radiusW * 0.74;
  const rankTop = isFill ? 16 : circle.y + circle.d * 0.4;
  const crown = (rank === 1 && opts.showCrown && !d.artCrown)
    ? `<span style="position:absolute;z-index:20;left:${circleX}%;top:${isFill?1:Math.max(0,circle.y-circle.d/2)}%;transform:translate(-50%,-58%);color:#fcd34d;filter:drop-shadow(0 0 10px rgba(232,182,76,.95))"><svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor"><path d="M3 17 5 8l4.5 4L12 5l2.5 7L19 8l2 9H3Zm0 2.5h18V21H3Z"/></svg></span>` : '';
  return `<div class="plate" dir="ltr" style="aspect-ratio:${aspect}">
    <div class="art" style="transform:${mirror?'scaleX(-1)':'none'}">${fill}<img src="/assets/${d.art}" alt=""></div>
    ${crown}
    ${sparkles}
    <span class="avatar" data-avatar="${opts.idx ?? 0}" data-avatar-bg="plate" style="left:${circleX}%;top:${circle.y}%;width:${avatarW}%;font-size:${(avatarW*0.44).toFixed(2)}cqw;background:${avatarBg(u,null)};box-shadow:inset 0 0 0 2px rgba(255,255,255,.55),inset 0 8px 18px rgba(255,255,255,.28),inset 0 -12px 22px rgba(0,0,0,.5),0 0 16px ${d.accent}88;text-shadow:0 2px 10px rgba(0,0,0,.6)">${avatarInner(u,true)}</span>
    <span class="rank num" style="left:${rankLeft}%;top:${rankTop}%;width:clamp(15px,5.4cqw,26px);height:clamp(15px,5.4cqw,26px);font-size:clamp(9px,3cqw,13px);background:${rankBg(rank)};color:${rankFg(rank)};box-shadow:${rank===1?'0 0 18px rgba(232,182,76,.85)':'0 4px 12px rgba(0,0,0,.5)'}">${rank}</span>
    <div class="txt" dir="rtl" style="${mirror
      ? `left:${isFill?15:inset}%;right:${isFill?27:(100-circleX+radiusW+2.5)}%`
      : `left:${isFill?27:(circleX+radiusW+2.5)}%;right:${isFill?15:inset}%`}">
      <span class="name" data-name="${opts.idx ?? 0}" style="font-size:clamp(10px,4cqw,20px)">${esc(name)}</span>
      ${opts.showValue === false ? '' : `<span class="valpill" style="font-size:clamp(9px,3.3cqw,16px)">${valueIcon(opts.valueKind||'coin',15)}<span class="num" data-val="${u?.value??0}" data-idx="${opts.idx ?? 0}">${fmt(u?.value??0)}</span></span>`}
    </div>
  </div>`;
}

/* winged banner (latest): avatar inside coloured plate, right end */
function wingHTML(u, d, badge, desc, w, o) {
  o = o || {};
  const nameCqw = o.nameSize ? Math.max(2.4, Math.min(9, o.nameSize / 6)) : 5.6;
  const descCqw = o.descSize ? Math.max(1.6, Math.min(5, o.descSize / 6)) : 2.5;
  const shadow = `0 2px ${o.shadowPower ?? 10}px ${o.shadowColor || '#000'},0 0 ${o.glowSpread ?? 14}px rgba(0,0,0,.45)`;
  return `<div class="plate" style="width:${w}px;max-width:100%;aspect-ratio:${d.aspect||2.8}">
    <img src="/assets/${d.art}" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 0 14px ${d.glow}66) drop-shadow(0 6px 14px rgba(0,0,0,.5))">
    <span class="avatar" style="right:22.1%;left:auto;top:55%;width:11.8%;transform:translateY(-50%);font-size:5cqw;background:radial-gradient(circle at 32% 26%,#7c3aed,#312e81 62%,#12081f 115%);box-shadow:0 0 0 .32cqw #f5c451,0 0 0 .55cqw rgba(120,72,0,.85),inset 0 -16px 28px rgba(0,0,0,.5),0 0 14px ${d.glow}88;text-shadow:0 2px 12px rgba(0,0,0,.55)">${avatarInner(u)}</span>
    <div style="position:absolute;left:15%;right:36%;top:24%;bottom:14%;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:.7cqw;overflow:hidden">
      ${badge||''}
      <p style="max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.15;font-size:${nameCqw}cqw;font-weight:${o.bold===false?600:900};color:${o.nameColor||'#fff'};${o.font?`font-family:'${o.font}','Segoe UI',Tahoma,sans-serif;`:''}text-shadow:${shadow}">${esc(u?.name||'')}</p>
      ${desc?`<p style="max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:${descCqw}cqw;font-weight:700;color:${o.descColor||'rgba(255,255,255,.82)'};${o.font?`font-family:'${o.font}','Segoe UI',Tahoma,sans-serif;`:''}text-shadow:${shadow}">${esc(desc)}</p>`:''}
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
  const delay = -(((elapsed - order * 0.22) % fadeInterval) + fadeInterval) % fadeInterval;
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
const boardDesignMut = boardDesign; /* clone below so accent never leaks to latest/scene */
const boardDesignFinal = mainColor ? { ...boardDesignMut, accent: mainColor } : boardDesignMut;
const boardShape = q.get('shape') === 'list' ? 'list' : 'podium';
const places = Math.min(10, Math.max(1, +q.get('places') || 7));
/* اتجاه العرض من الموقع: side=right الصورة يمين (الافتراضي)، side=left يسار */
const avatarRight = q.get('side') !== 'left';
const showValues = q.get('values') !== '0';
const showCrowns = q.get('crowns') !== '0';
const boardFont = /^[A-Za-z ]{2,30}$/.test(q.get('font')||'') ? q.get('font') : null;
const bsizePct = Math.max(40, Math.min(200, +q.get('bsize') || 100));
const boardMinValue = qNum(['minvalue','minValue'], 0, 0, 1e9);
const boardBgOpacity = qp('bgopacity','bgOpacity') === null ? null : qNum(['bgopacity','bgOpacity'], 100, 0, 100) / 100;
const boardBase = (boardDesign.kind==='banner'||boardDesign.kind==='fill')
  ? (boardShape==='list' ? 540 : 720) : (boardShape==='list' ? 460 : 720);
function boardSize() {
  const availW = viewW() - 8;
  const wanted = +q.get('size') || Math.round(boardBase * bsizePct / 100);
  return Math.max(160, Math.min(1400, wanted, availW));
}

function boardRows() {
  if (!S) return [];
  const list = boardType === 'gifts' || boardType === 'support' ? S.topGifters
    : boardType === 'shares' ? S.topSharers
    : boardType === 'likesgifts' ? mergeLikesGifts() : S.topLikers;
  return (list || []).filter(u => (u.value||0) >= boardMinValue).slice(0, places);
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
function valueLine(u, big, idx) {
  if (!showValues) return '';
  return `<span style="display:flex;align-items:center;justify-content:center;gap:6px;font-weight:900;color:#ffd97a;font-size:${big?18:16}px;text-shadow:0 2px 10px rgba(0,0,0,.8)">${valueIcon(valueKind, big?24:21)}<span class="num" data-val="${u?.value??0}" data-idx="${idx ?? 0}">${fmt(u?.value??0)}</span></span>`;
}
function namePlate(u, rank, d) {
  const big = rank === 1;
  const clip = 'polygon(6% 0,94% 0,100% 78%,88% 100%,56% 100%,50% 88%,44% 100%,12% 100%,0 78%)';
  return `<div class="nameplate" style="max-width:${big?196:172}px">
    <div style="position:absolute;inset:0;clip-path:${clip};background:linear-gradient(160deg,${d.accent},${d.c2} 45%,${d.accent} 90%);filter:drop-shadow(0 6px 16px rgba(0,0,0,.55))"></div>
    <div style="position:relative;margin:2px;padding:10px 8px 14px;clip-path:${clip};background:linear-gradient(170deg,${d.c2}59,rgba(8,6,18,.94) 46%,rgba(8,6,18,.97))">
      <p data-name="${rank-1}" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:900;color:#fff;font-size:${big?18:16}px;text-shadow:0 2px 8px rgba(0,0,0,.7)">${esc(u?.name||'')}</p>
      <div style="margin-top:2px">${valueLine(u,big,rank-1)}</div>
    </div></div>`;
}
const rankBadgeHTML = (rank,big) => `<span class="rankbadge num" style="width:${big?38:32}px;height:${big?38:32}px;font-size:${big?17:15}px;background:${rankBg(rank)};color:${rankFg(rank)};box-shadow:${rank===1?'0 0 18px rgba(232,182,76,.85)':'0 4px 12px rgba(0,0,0,.5)'}">${rank}</span>`;

function boardsHTML() {
  const rows = boardRows();
  const d = boardDesignFinal;
  const isPlate = d.kind === 'banner' || d.kind === 'fill';
  const max = Math.max(1, ...rows.map(r=>r.value||0));
  const fillPct = u => u && u.value > 0 ? Math.min(100, Math.max(8, u.value/max*100)) : 0;
  const plate = (u,rank,showValue) => plateHTML(u,rank,d,{valueKind,fillPct:fillPct(u),showValue:showValue&&showValues,mirror:avatarRight,showCrown:showCrowns,idx:rank-1});
  const wrap = inner => `<div id="boardwrap" style="width:${boardSize()}px;max-width:100%;margin:0 auto;padding:14px;position:relative${boardFont?`;font-family:'${boardFont}','Segoe UI',Tahoma,sans-serif`:''}">${inner}</div>`;
  if (!rows.length) return wrap(''); /* transparent until first interaction */
  const total = rows.length;
  if (boardShape === 'list') {
    if (isPlate) return wrap(rows.map((u,i)=>
      `<div class="fade-entry" style="${fadeStyle(fadeOrder(i,0,1,i,total))}margin-bottom:8px">${plate(u,i+1,true)}</div>`).join(''));
    return wrap(rows.map((u,i)=>{ const rank=i+1;
      return `<div class="fade-entry" style="${fadeStyle(fadeOrder(i,0,1,i,total))}display:flex;align-items:center;gap:10px;border-radius:16px;padding:6px 12px;margin-bottom:6px;margin-inline-start:${Math.min(i,6)*9}px;flex-direction:${avatarRight?'row':'row-reverse'};background:linear-gradient(90deg,${d.c2}${rank===1?'4d':'2b'},rgba(8,6,18,${boardBgOpacity===null?.68:boardBgOpacity}) 68%);border:1px solid ${d.accent}${rank===1?'66':'33'}">
        ${rankBadgeHTML(rank,rank===1)}
        <span style="width:${rank===1?62:50}px;flex-shrink:0">${frameHTML(u,d,rank===1?62:50,i)}</span>
        <span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:900;color:#fff;font-size:${rank===1?18:16}px;text-shadow:0 2px 8px rgba(0,0,0,.7)" data-name="${i}">${esc(u.name)}</span>
        ${valueLine(u,rank===1,i)}</div>`; }).join(''));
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
          <div style="margin-top:4px">${valueLine(top[i],big,i)}</div>
          <div class="num" style="margin-top:6px;width:72%;height:${big?44:32}px;display:grid;place-items:center;border-radius:8px 8px 0 0;font-weight:900;color:#2a1a05;font-size:${big?16:14}px;${step(rank)}">${rank}</div>
        </div>`; }).join('') + `</div>` +
      (rest.length ? `<div style="margin-top:12px">` + rest.map((u,i)=>{ const rank=i+4;
        return `<div class="fade-entry" style="${fadeStyle(fadeOrder(i+3,0,1,3+i,total))}margin:0 auto 8px;width:min(420px,${88-i*3}%)">${plate(u,rank,true)}</div>`; }).join('') + `</div>` : '');
  } else {
    podium = `<div dir="ltr" style="display:flex;align-items:flex-start;justify-content:center;gap:12px">` +
      order.map((i,pos)=>{ const rank=i+1, big=rank===1, w=big?196:158;
        return `<div class="fade-entry" style="${fadeStyle(fadeOrder(i,pos,top.length,0,total))}flex:${big?'1.28':'1'} 1 0%;max-width:${big?240:200}px;${big?'':'margin-top:34px'};display:flex;flex-direction:column;align-items:center;min-width:0">
          ${frameHTML(top[i],d,w,i)}
          <span style="margin-top:-20px">${rankBadgeHTML(rank,big)}</span>
          <div style="margin-top:6px;width:100%;display:flex;justify-content:center">${namePlate(top[i],rank,d)}</div>
        </div>`; }).join('') + `</div>` +
      (rest.length ? `<div style="margin:16px auto 0;max-width:448px">` + rest.map((u,i)=>{ const rank=i+4;
        return `<div class="fade-entry" style="${fadeStyle(fadeOrder(i+3,0,1,3+i,total))}display:flex;align-items:center;gap:10px;border-radius:16px;padding:6px 12px;margin-bottom:6px;flex-direction:${avatarRight?'row':'row-reverse'};background:linear-gradient(90deg,${d.c2}30,rgba(8,6,18,${boardBgOpacity===null?.72:boardBgOpacity}) 65%);border:1px solid ${d.accent}3d">
          ${rankBadgeHTML(rank)}<span style="width:44px;flex-shrink:0">${frameHTML(u,d,44,i+3)}</span>
          <span style="flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-weight:900;color:#fff;text-shadow:0 2px 8px rgba(0,0,0,.7)" data-name="${i+3}">${esc(u.name)}</span>
          ${valueLine(u,false,i+3)}</div>`; }).join('') + `</div>` : '');
  }
  return wrap(podium);
}

/* ---- latest interactions: rotating recent people, appear/disappear ---- */
const LATEST_TYPES = {
  like:      { label:'آخر لايك',    color:'#e63950', desc:'شكراً على التكبيس', design:'user-banner-blue' },
  follow:    { label:'آخر متابعة',  color:'#22b8e6', desc:'شكراً على المتابعة', design:'anim-girl-crown' },
  gift:      { label:'آخر هدية',    color:'#e8b64c', desc:'شكراً على الهدية',   design:'user-crown-wings' },
  share:     { label:'آخر مشاركة',  color:'#8b5cf6', desc:'شكراً على الشير',    design:'anim-boy-blue' },
  comment:   { label:'آخر تعليق',   color:'#38bdf8', desc:'شكراً على التعليق',  design:'user-banner-purple' },
  subscribe: { label:'آخر مشترك',   color:'#f59e0b', desc:'شكراً على الاشتراك', design:'user-ruby-flame' },
  viewer:    { label:'آخر مشاهد',   color:'#34d399', desc:'أهلاً وسهلاً',       design:'user-banner-red' },
};
/* نص شكر مخصص محفوظ بالموقع يصل كـ text= ويحلّ محل الافتراضي */
const latestCustomText = (qp('text','thankyou','thank') || '').trim().slice(0, 80);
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
  return Math.max(160, Math.min(1400, wanted, viewW() - 24, (viewH() - 24) * 2.8));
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
  /* site LatestCfg fields the link does not send yet — honoured if present */
  shadowColor: qHex(['shadowcolor','shadowColor'], '#000000'),
  shadowPower: qNum(['shadowpower','shadowPower'], 10, 0, 40),
  glowSpread: qNum(['glowspread','glowSpread'], 24, 0, 80),
  anim: qp('anim') || '',
  animDuration: qNum(['animduration','animDuration'], 0.5, 0.2, 1.6),
};
const LATEST_ANIM_CLS = { 'انبثاق':'anim-pop', 'انزلاق من اليمين':'anim-slide-right',
  'انزلاق من الأسفل':'anim-slide-up', 'تلاشي':'anim-fade', 'قلب ثلاثي الأبعاد':'anim-flip',
  'تكبير':'anim-zoom', 'بلا حركة':'', pop:'anim-pop', fade:'anim-fade', zoom:'anim-zoom' };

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
  const desc = latestCustomText
    || (key === 'gift' && person.giftName ? `${t.desc} · ${person.giftName} ×${person.count||1}`
      : key === 'comment' && person.text ? `${t.desc} · ${person.text}` : t.desc);
  const badgeColor = latestCfg.badgeColor || t.color;
  const badge = latestCfg.showBadge
    ? `<span class="evbadge" style="background:${badgeColor};box-shadow:0 0 ${latestCfg.glowSpread}px ${badgeColor}">${t.label}</span>` : '';
  const shownName = person.name.length > latestCfg.maxName
    ? person.name.slice(0, latestCfg.maxName) + '…' : person.name;
  let card;
  if (d.kind === 'wing') {
    card = wingHTML({ ...person, name: latestCfg.showName ? shownName : '' }, d,
      badge, latestCfg.showDesc ? desc : '', latestSize(),
      { nameSize: latestCfg.nameSize, descSize: latestCfg.descSize,
        nameColor: latestCfg.nameColor, descColor: latestCfg.descColor,
        font: latestCfg.font, bold: latestCfg.bold,
        shadowPower: latestCfg.shadowPower, shadowColor: latestCfg.shadowColor,
        glowSpread: latestCfg.glowSpread });
  } else if (d.kind === 'banner' || d.kind === 'fill') {
    card = `<div style="width:${latestSize()}px;max-width:100%;font-family:'${latestCfg.font}','Segoe UI',Tahoma,sans-serif">${latestCfg.showBadge ? `<div style="text-align:center;margin-bottom:6px">${badge}</div>` : ''}${plateHTML({ ...person, name: latestCfg.showName ? shownName : '' }, 1, d, { valueKind:'heart', showValue:false, mirror:true, showCrown:false })}${latestCfg.showDesc ? `<p style="text-align:center;margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:min(${latestCfg.descSize}px,5vw);color:${latestCfg.descColor};text-shadow:0 1px ${latestCfg.shadowPower}px ${latestCfg.shadowColor}">${esc(desc)}</p>` : ''}</div>`;
  } else {
    const w = Math.max(64, Math.min(latestSize() * 0.42, viewH() * 0.62, viewW() * 0.42, 340));
    const shapeBg = latestCfg.shape === 'زجاجي' ? `background:rgba(255,255,255,${latestCfg.bgOpacity/220});backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.35);border-radius:${latestCfg.radius}px`
      : latestCfg.shape === 'داكن صلب' ? `background:rgba(10,10,24,${latestCfg.bgOpacity/100});border-radius:${latestCfg.radius}px`
      : latestCfg.shape === 'متدرج' ? `background:linear-gradient(90deg,${t.color}55,rgba(124,58,237,${latestCfg.bgOpacity/100}));border-radius:${latestCfg.radius}px`
      : latestCfg.shape === 'حبة' ? `background:rgba(16,16,36,${latestCfg.bgOpacity/100});border-radius:9999px;border:1px solid ${t.color}66`
      : latestCfg.shape === 'مستدير كبير' ? `background:rgba(16,16,36,${latestCfg.bgOpacity/100});border-radius:44px`
      : latestCfg.shape === 'إطار نيون' ? `background:rgba(5,8,20,.55);border-radius:${latestCfg.radius}px;border:2px solid ${t.color};box-shadow:0 0 ${latestCfg.glow}px ${t.color}`
      : latestCfg.shape === 'شريط سفلي' ? `background:linear-gradient(0deg,rgba(10,10,24,${latestCfg.bgOpacity/100}),transparent);border-radius:${latestCfg.radius}px`
      : 'background:transparent';
    card = `<div style="display:flex;align-items:center;gap:16px;padding:12px 16px;max-width:100%;max-height:100%;font-family:'${latestCfg.font}','Segoe UI',Tahoma,sans-serif;${shapeBg}">
      ${frameHTML(person, d, w)}
      <div style="min-width:0;text-align:${latestCfg.alignCenter?'center':'start'}">
        ${badge}
        ${latestCfg.showName ? `<p style="margin-top:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:min(${latestCfg.nameSize}px,9vw);font-weight:${latestCfg.bold?900:600};color:${latestCfg.nameColor};line-height:1.15;text-shadow:0 2px ${latestCfg.shadowPower}px ${latestCfg.shadowColor},0 0 ${latestCfg.glowSpread}px ${latestCfg.shadowColor}">${esc(shownName)}</p>` : ''}
        ${latestCfg.showDesc ? `<p style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:min(${latestCfg.descSize}px,5vw);color:${latestCfg.descColor};text-shadow:0 1px ${latestCfg.shadowPower}px ${latestCfg.shadowColor}">${esc(desc)}</p>` : ''}
      </div></div>`;
  }
  const cls = !animate ? '' : latestPhase === 'out' ? 'cycle-fade-out' : 'cycle-fade-in';
  const innerCls = animate && latestPhase !== 'out' ? (LATEST_ANIM_CLS[latestCfg.anim] || '') : '';
  const still = !animate && latestPhase === 'out' ? ' style="opacity:0"' : '';
  return `<div class="latest-wrap"><div class="${cls}"${still}><div class="${innerCls}"${innerCls ? ` style="animation-duration:${latestCfg.animDuration}s"` : ''}>${card}</div></div></div>`;
}
let latestHost = root;
function renderLatest(animate) {
  latestHost.innerHTML = latestPhase === 'hidden' || !latestPerson ? '' : latestCardHTML(animate);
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
  const anyPeople = latestTypeParam ? recentQueue(latestTypeParam).length > 0
    : Object.keys(LATEST_TYPES).some(k=>recentQueue(k).length);
  if (S && !anyPeople && latestPerson && (latestPhase !== 'hidden' || !cycleOn)) {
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
const GOAL_SHAPES = {
  heart: {
    paths: ["M50 88C19 63 7 45 7 29 7 15 17 6 30 6c10 0 17 6 20 14 3-8 10-14 20-14 13 0 23 9 23 23 0 16-12 34-43 59Z"],
    details: ["M24 24c-4 3-6 8-5 13"],
  },
  star: {
    paths: ["M50 4l13.5 29.5L95 37l-23.5 21.5L78 90 50 73.5 22 90l6.5-31.5L5 37l31.5-3.5Z"],
    details: ["M50 16v48M50 40L28 78M50 40l22 38"],
  },
  crescent: {
    paths: ["M66 4a46 46 0 1 0 30 76A38 38 0 0 1 66 4Z"],
    details: ["M30 22a34 34 0 0 0 8 52"],
  },
  moon: {
    paths: ["M62 6a44 44 0 1 0 32 72A36 36 0 0 1 62 6Z"],
    circles: [{ cx: 34, cy: 38, r: 6 }, { cx: 26, cy: 60, r: 4 }],
  },
  perfume: {
    paths: [
      "M40 6h20v12H40Z",
      "M35 22h30l7 12v46a10 10 0 0 1-10 10H38a10 10 0 0 1-10-10V34Z",
    ],
    details: ["M38 44h24v34H38Z", "M50 52v18"],
    circles: [{ cx: 50, cy: 61, r: 5 }],
  },
  "perfume-diamond": {
    paths: [
      "M34 8h32l10 14-26 20L24 22Z",
      "M36 48h28l6 10v24a8 8 0 0 1-8 8H38a8 8 0 0 1-8-8V58Z",
    ],
    details: ["M24 22h52M50 42L38 10M50 42l12-32M40 66h20"],
  },
  lamp: {
    paths: [
      "M12 64c13-13 34-18 54-12l24-10-7 16c-15 13-41 18-60 10l-9 12-4-10Z",
      "M30 82h40l4 10H26Z",
      "M38 50c0-8 6-12 12-12s12 4 12 12",
    ],
    details: ["M50 38c-2-8 2-14 8-18M58 20c4 4 4 9 1 13"],
    circles: [{ cx: 50, cy: 62, r: 5 }],
  },
  oud: {
    paths: [
      "M40 94C20 88 10 68 18 50c7-16 26-23 40-15l24-25 9 9-25 24c8 14 1 33-15 41-4 2-8 3-11 10Z",
    ],
    circles: [{ cx: 36, cy: 62, r: 8 }, { cx: 24, cy: 50, r: 4 }, { cx: 48, cy: 48, r: 4 }],
    details: ["M44 74L78 40M38 80L84 34"],
  },
  crown: {
    paths: [
      "M8 72L14 28l22 24L50 18l14 34 22-24 6 44Z",
      "M10 78h80v12H10Z",
    ],
    circles: [{ cx: 14, cy: 22, r: 6 }, { cx: 50, cy: 12, r: 7 }, { cx: 86, cy: 22, r: 6 }, { cx: 50, cy: 62, r: 6 }],
    details: ["M28 84h44"],
  },
  butterfly: {
    paths: [
      "M48 44C34 16 10 8 8 26c-2 16 20 26 40 22Z",
      "M52 44c14-28 38-36 40-18 2 16-20 26-40 22Z",
      "M48 56c-18-4-34 4-30 16 4 13 24 10 32-4Z",
      "M52 56c18-4 34 4 30 16-4 13-24 10-32-4Z",
      "M50 34c4 0 6 14 6 28s-2 28-6 28-6-14-6-28 2-28 6-28Z",
    ],
    details: ["M46 32C40 22 34 16 26 12M54 32c6-10 12-16 20-20"],
    circles: [{ cx: 26, cy: 32, r: 5 }, { cx: 74, cy: 32, r: 5 }],
  },
  rose: {
    paths: [
      "M50 8c16 0 30 12 30 28 0 20-16 30-30 30S20 56 20 36C20 20 34 8 50 8Z",
      "M50 66c-2 10-8 18-18 24 10 2 20-2 26-10 4 6 12 10 20 10-8-6-14-14-16-24Z",
    ],
    details: [
      "M50 22c8 0 14 6 14 14s-6 14-14 14-14-6-14-14 6-14 14-14Z",
      "M50 32c4 0 7 3 7 7s-3 7-7 7-7-3-7-7 3-7 7-7Z",
    ],
  },
  diamond: {
    paths: ["M28 12h44l18 24L50 92 10 36Z"],
    details: ["M10 36h80M28 12l10 24 12-24 12 24 10-24M38 36l12 56 12-56"],
  },
  flame: {
    paths: ["M50 3c7 17 25 27 25 49a25 25 0 1 1-50 0c0-13 7-21 13-30 2 6 5 10 9 12C43 23 45 11 50 3Z"],
    details: ["M50 52c5 6 10 10 10 17a10 10 0 1 1-20 0c0-7 5-11 10-17Z"],
  },
  bolt: {
    paths: ["M57 3L16 57h25L32 97l44-56H50Z"],
    details: ["M50 22L34 50h14"],
  },
  shield: {
    paths: ["M50 5l35 11v31c0 24-15 41-35 49C30 88 15 71 15 47V16Z"],
    details: ["M50 16l24 8v23c0 18-10 31-24 38-14-7-24-20-24-38V24Z", "M38 48l9 9 16-18"],
  },
  trophy: {
    paths: [
      "M27 8h46v25a23 23 0 0 1-46 0Z",
      "M27 16H12c0 16 8 26 20 29l-2-10c-6-2-9-7-9-13h6Z",
      "M73 16h15c0 16-8 26-20 29l2-10c6-2 9-7 9-13h-6Z",
      "M44 54h12v16H44Z",
      "M32 74h36v8H32Z",
      "M26 86h48v8H26Z",
    ],
    details: ["M50 18l3.5 7.5L61 27l-5.5 5 1.5 8L50 36l-7 4 1.5-8L39 27l7.5-1.5Z"],
  },
  key: {
    paths: [
      "M36 8a26 26 0 1 0 18 44L84 82l8-8-9-9 8-8-8-8-9 9L50 44A26 26 0 0 0 36 8Zm0 14a12 12 0 1 1 0 24 12 12 0 0 1 0-24Z",
    ],
    evenOdd: true,
  },
  lantern: {
    paths: [
      "M38 6h24l4 10H34Z",
      "M30 20h40l8 14v38l-8 14H30l-8-14V34Z",
      "M34 90h32l-4 8H38Z",
    ],
    details: ["M38 22v62M50 22v62M62 22v62M24 40h52M24 66h52"],
    circles: [{ cx: 50, cy: 53, r: 7 }],
  },
  falcon: {
    paths: [
      "M50 6c6 10 18 14 30 14-6 8-8 16-6 26 8-4 14-10 18-18 2 20-8 38-24 46l4 20-14-10-8 12-4-16C28 74 14 58 12 36c6 8 12 12 18 14-2-12 4-24 14-30-4-4-6-9-6-14 4 4 8 4 12 0Z",
    ],
    circles: [{ cx: 56, cy: 30, r: 4 }],
    details: ["M30 58c8 8 20 12 32 10M38 44c6 6 14 9 22 8"],
  },
  lion: {
    paths: [
      "M50 4l8 12 14-6 2 15 15-1-4 14 14 6-10 11 10 12-14 5 3 15-15-2-3 14-13-8-9 11-8-12-14 6-1-15-15 1 5-14L8 62l11-10L9 40l14-5-3-15 15 3 4-14 12 9Z",
    ],
    circles: [{ cx: 50, cy: 50, r: 24 }],
    details: ["M40 46h.1M60 46h.1M44 60c4 3 8 3 12 0M50 54v6"],
  },
  dragon: {
    paths: [
      "M78 8l4 18 14-6-8 16c8 14 4 32-8 42l10 14-18-4c-6 6-16 8-24 4l-6 12-6-14C24 84 16 72 18 58l-12-8 14-4c0-12 8-22 20-26l-4-14 14 8c6-6 16-8 28-6Z",
    ],
    circles: [{ cx: 62, cy: 34, r: 4 }],
    details: ["M34 62c8 6 20 8 30 4M44 44c8-4 18-4 26 2"],
  },
  rocket: {
    paths: [
      "M50 3c14 12 20 30 18 52l14 18-18-4c-3 8-8 14-14 18-6-4-11-10-14-18l-18 4 14-18C30 33 36 15 50 3Z",
      "M42 88c2 6 5 9 8 11 3-2 6-5 8-11Z",
    ],
    circles: [{ cx: 50, cy: 38, r: 10 }],
    details: ["M36 64h28"],
  },
  planet: {
    paths: [
      "M50 18a32 32 0 1 0 0 64 32 32 0 0 0 0-64Z",
      "M6 66c14 12 74 12 88-8 3-4 2-9-3-10C76 58 24 58 10 56c-5 1-7 6-4 10Z",
    ],
    details: ["M32 36c6-4 14-5 20-2M28 58c8 5 18 6 27 2"],
    circles: [{ cx: 62, cy: 62, r: 5 }],
  },
};
const GOAL_DESIGNS = {"heartme": {"shape": "heartme", "c1": "#fb2c55", "c2": "#be123c", "glow": "rgba(251,44,85,.65)"}, "gold-heart": {"shape": "heart", "c1": "#fde68a", "c2": "#d97706", "glow": "rgba(245,158,11,.6)"}, "gold-star": {"shape": "star", "c1": "#fde68a", "c2": "#f59e0b", "glow": "rgba(245,158,11,.6)"}, "gold-crescent": {"shape": "crescent", "c1": "#fde68a", "c2": "#d97706", "glow": "rgba(245,158,11,.6)"}, "perfume": {"shape": "perfume", "c1": "#fcd34d", "c2": "#b45309", "glow": "rgba(251,191,36,.55)"}, "perfume-diamond": {"shape": "perfume-diamond", "c1": "#bae6fd", "c2": "#0284c7", "glow": "rgba(56,189,248,.6)"}, "lamp": {"shape": "lamp", "c1": "#fde68a", "c2": "#b45309", "glow": "rgba(245,158,11,.6)"}, "oud": {"shape": "oud", "c1": "#fbbf24", "c2": "#92400e", "glow": "rgba(217,119,6,.55)"}, "frame-heart": {"shape": "heart", "c1": "#f9a8d4", "c2": "#db2777", "glow": "rgba(236,72,153,.6)"}, "frame-star": {"shape": "star", "c1": "#c4b5fd", "c2": "#7c3aed", "glow": "rgba(167,139,250,.6)"}, "frame-moon": {"shape": "moon", "c1": "#bae6fd", "c2": "#0369a1", "glow": "rgba(56,189,248,.55)"}, "frame-crown": {"shape": "crown", "c1": "#fde68a", "c2": "#d97706", "glow": "rgba(245,158,11,.6)"}, "frame-butterfly": {"shape": "butterfly", "c1": "#f0abfc", "c2": "#a21caf", "glow": "rgba(232,121,249,.55)"}, "frame-rose": {"shape": "rose", "c1": "#fda4af", "c2": "#be123c", "glow": "rgba(251,113,133,.6)"}, "frame-diamond": {"shape": "diamond", "c1": "#a5f3fc", "c2": "#0891b2", "glow": "rgba(34,211,238,.6)"}, "frame-flame": {"shape": "flame", "c1": "#fdba74", "c2": "#dc2626", "glow": "rgba(249,115,22,.65)"}, "frame-bolt": {"shape": "bolt", "c1": "#fde047", "c2": "#f59e0b", "glow": "rgba(250,204,21,.65)"}, "frame-shield": {"shape": "shield", "c1": "#93c5fd", "c2": "#1d4ed8", "glow": "rgba(59,130,246,.6)"}, "frame-trophy": {"shape": "trophy", "c1": "#fde68a", "c2": "#b45309", "glow": "rgba(245,158,11,.6)"}, "frame-key": {"shape": "key", "c1": "#fcd34d", "c2": "#92400e", "glow": "rgba(251,191,36,.55)"}, "frame-lantern": {"shape": "lantern", "c1": "#fde68a", "c2": "#ea580c", "glow": "rgba(251,146,60,.6)"}, "frame-falcon": {"shape": "falcon", "c1": "#e2e8f0", "c2": "#475569", "glow": "rgba(148,163,184,.55)"}, "frame-lion": {"shape": "lion", "c1": "#fcd34d", "c2": "#b45309", "glow": "rgba(245,158,11,.6)"}, "frame-dragon": {"shape": "dragon", "c1": "#fca5a5", "c2": "#991b1b", "glow": "rgba(239,68,68,.6)"}, "frame-rocket": {"shape": "rocket", "c1": "#c4b5fd", "c2": "#4f46e5", "glow": "rgba(129,140,248,.6)"}, "frame-planet": {"shape": "planet", "c1": "#6ee7b7", "c2": "#0f766e", "glow": "rgba(45,212,191,.55)"}};
/* ---- goal: full GoalCardCfg fidelity (site export source) ----
   Params (lowercase or camelCase): kind/type, design/designId, title,
   target, current, size, titlesize, countsize, textcolor, titlefont,
   countfont, titlepos (below|above), countpos (below-title|
   below-figurine|above), showtitle, showcount, bgopacity, bgcolor,
   radius, textshadow, textstroke, strokecolor.
   Live current from state.goals while connected/mock (site cfgFor rule);
   otherwise the saved current= param. Fill updates in place (no DOM
   rebuild, no transition restart) on every state push. */
const GOAL_KINDS = {
  heartme:   { title:'هدف هدية احبني', design:'heartme',         live:'heartme' },
  follows:   { title:'هدف المتابعة',   design:'gold-star',       live:'follows' },
  likes:     { title:'هدف الإعجابات',  design:'gold-crescent',   live:'likes' },
  gifts:     { title:'هدف الهدايا',    design:'perfume',         live:'gifts' },
  donations: { title:'هدف التبرعات',   design:'perfume-diamond', live:'coins' },
  shares:    { title:'هدف المشاركات',  design:'gold-star',       live:'shares' },
};
const goalKind = GOAL_KINDS[qp('kind','type')] ? qp('kind','type') : 'heartme';
const goalCfg = {
  designId: qp('design','designId') || GOAL_KINDS[goalKind].design,
  title: (qp('title') || GOAL_KINDS[goalKind].title).slice(0, 80),
  target: Math.max(1, qNum(['target'], 100, 1, 1e9)),
  current: qNum(['current'], 0, 0, 1e9),
  size: qNum(['size','gsize'], 100, 40, 200),
  titleSize: qNum(['titlesize','titleSize'], 20, 8, 80),
  countSize: qNum(['countsize','countSize'], 22, 8, 80),
  textColor: qHex(['textcolor','textColor'], '#ffffff'),
  titleFont: qFont(['titlefont','titleFont'], ''),
  countFont: qFont(['countfont','countFont'], ''),
  titlePos: qp('titlepos','titlePos') === 'above' ? 'above' : 'below',
  countPos: ['below-title','below-figurine','above'].includes(qp('countpos','countPos'))
    ? qp('countpos','countPos') : 'below-title',
  showTitle: qBool(['showtitle','showTitle'], true),
  showCount: qBool(['showcount','showCount'], true),
  bgOpacity: qp('bgopacity','bgOpacity') === null ? null : qNum(['bgopacity','bgOpacity'], 100, 0, 100),
  bgColor: qHex(['bgcolor','bgColor'], '#05090f'),
  radius: qNum(['radius'], 12, 0, 80),
  textShadow: qNum(['textshadow','textShadow'], 8, 0, 40),
  textStroke: qNum(['textstroke','textStroke'], 0, 0, 3),
  strokeColor: qHex(['strokecolor','strokeColor'], '#000000'),
};
const target = goalCfg.target;
function goalCurrent() {
  if (S && (S.connected || S.mock) && S.goals) {
    const v = S.goals[GOAL_KINDS[goalKind].live];
    if (Number.isFinite(+v)) return Math.max(0, +v);
  }
  return S ? 0 : goalCfg.current;
}
function heartMeHTML(pct, sizePx) {
  const img = '/assets/gift-heart-me-z7n8cgfn.webp';
  const bubbles = [[30,.25,7,'0s'],[46,.5,5,'.7s'],[60,.35,8,'1.3s'],[70,.62,5,'.4s'],[38,.72,6,'1.9s'],[55,.15,4,'2.3s']]
    .map(([l,f,sz,d]) => `<span data-goal-bubble="${f}" style="position:absolute;border-radius:50%;left:${l}%;bottom:${Math.max(4,pct*f)}%;width:${sz}px;height:${sz}px;animation:heartBubbleRise 2.8s ease-in ${d} infinite;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.95),rgba(255,180,195,.35));transition:bottom .9s ease;${pct>8?'':'display:none'}"></span>`).join('');
  const mask = `-webkit-mask-image:url(${img});mask-image:url(${img});-webkit-mask-size:100% 100%;mask-size:100% 100%;-webkit-mask-repeat:no-repeat;mask-repeat:no-repeat`;
  return `<div dir="ltr" data-goal-figurine class="${pct>=100?'heart-celebrate':'heart-bob'}" style="position:relative;flex-shrink:0;width:${sizePx}px;height:${sizePx}px">
    <span data-goal-glow style="position:absolute;inset:0;border-radius:50%;opacity:${0.12+pct/100*0.75};background:radial-gradient(circle at 50% 55%,rgba(251,44,85,.55),rgba(251,44,85,0) 68%);filter:blur(6px);transition:opacity .7s"></span>
    <img src="${img}" alt="" draggable="false" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:.42;filter:saturate(.1) brightness(1.5) contrast(.95) drop-shadow(0 0 2px rgba(255,120,140,.9)) drop-shadow(0 0 10px rgba(255,120,140,.45))">
    <img data-goal-fillimg src="${img}" alt="" draggable="false" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;clip-path:inset(${100-pct}% 0 0 0);transition:clip-path .9s cubic-bezier(.22,.61,.36,1);filter:saturate(1.25) contrast(1.05) drop-shadow(0 10px 22px rgba(244,63,94,${0.15+pct/100*0.5}))">
    <div style="position:absolute;inset:0;overflow:hidden;${mask}">
      <div data-goal-wave style="position:absolute;left:0;right:0;bottom:calc(${pct}% - 5px);height:14px;overflow:hidden;transition:bottom .9s cubic-bezier(.22,.61,.36,1);${pct>1&&pct<100?'':'display:none'}">
        <svg class="heart-wave" style="display:block;height:100%;width:200%" viewBox="0 0 200 14" preserveAspectRatio="none"><path d="M0 8 Q 12.5 1 25 8 T 50 8 T 75 8 T 100 8 T 125 8 T 150 8 T 175 8 T 200 8 V14 H0 Z" fill="rgba(255,150,165,.9)"/><path d="M0 10 Q 12.5 4 25 10 T 50 10 T 75 10 T 100 10 T 125 10 T 150 10 T 175 10 T 200 10 V14 H0 Z" fill="rgba(251,44,85,.55)"/></svg>
      </div>${bubbles}
    </div>
    <img src="${img}" alt="" draggable="false" style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;mix-blend-mode:multiply;opacity:.5;filter:grayscale(1) contrast(1.6) brightness(1.6)">
    ${[[16,6],[84,22],[8,62]].map(([x,y],i)=>`<span data-goal-spark style="position:absolute;left:${x}%;top:${y}%;width:7px;height:7px;border-radius:2px;background:#fde68a;transform:rotate(45deg);opacity:${0.25+pct/100*0.75};box-shadow:0 0 10px rgba(252,211,77,.9);animation:sparkleTwinkle 2.4s ease-in-out ${i*0.6}s infinite"></span>`).join('')}
  </div>`;
}
function goalFigurineHTML(pct, sizePx) {
  const design = GOAL_DESIGNS[goalCfg.designId] || GOAL_DESIGNS[GOAL_KINDS[goalKind].design] || GOAL_DESIGNS.heartme;
  if (design.shape === 'heartme') return heartMeHTML(pct, sizePx);
  const shape = GOAL_SHAPES[design.shape] || GOAL_SHAPES.star;
  const els = (fill, stroke, sw) =>
    shape.paths.map(d=>`<path d="${d}" fill="${fill}"${shape.evenOdd?' fill-rule="evenodd"':''}${stroke?` stroke="${stroke}" stroke-width="${sw}"`:''} stroke-linejoin="round"/>`).join('')
    + (shape.circles||[]).map(c=>`<circle cx="${c.cx}" cy="${c.cy}" r="${c.r}" fill="${fill}"${stroke?` stroke="${stroke}" stroke-width="${sw}"`:''}/>`).join('');
  return `<svg data-goal-figurine viewBox="0 0 100 100" style="flex-shrink:0;width:${sizePx}px;height:${sizePx}px;filter:drop-shadow(0 0 ${6+pct/4}px ${design.glow});transition:filter .6s ease">
    <defs><linearGradient id="goalGrad" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="${design.c2}"/><stop offset="55%" stop-color="${design.c1}"/><stop offset="100%" stop-color="#ffffff" stop-opacity="0.92"/>
    </linearGradient><clipPath id="goalClip">${els('#000')}</clipPath></defs>
    ${els('rgba(255,255,255,.07)', design.c1, 1.4)}
    <g clip-path="url(#goalClip)">
      <rect data-goal-fillrect x="0" y="${100-pct}" width="100" height="${pct}" fill="url(#goalGrad)" style="transition:y .7s cubic-bezier(.22,.61,.36,1),height .7s cubic-bezier(.22,.61,.36,1)"/>
      <rect data-goal-fillline x="0" y="${100-pct-1.2}" width="100" height="2.4" fill="#ffffff" opacity="0.85" style="transition:y .7s cubic-bezier(.22,.61,.36,1);${pct>1&&pct<100?'':'display:none'}"/>
    </g>
    ${(shape.details||[]).map(d=>`<path d="${d}" fill="none" stroke="rgba(255,255,255,.55)" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}
    ${els('none','rgba(255,255,255,.35)',0.9)}
  </svg>`;
}
function goalHTML() {
  const cur = goalCurrent();
  const pct = Math.max(0, Math.min(100, cur / goalCfg.target * 100));
  /* scale to source: 400x300 => site preview px exactly; larger source
     scales figurine + text together, never clips */
  const fit = Math.min(viewW(), viewH());
  const sizePx = Math.round(Math.max(70, Math.min(fit * 0.62, viewW() * 0.92)) * goalCfg.size / 100);
  const k = sizePx / (185 * goalCfg.size / 100);
  const textStyle = (fs, font) => `font-size:${Math.round(fs*k)}px;color:${goalCfg.textColor};`
    + (font ? `font-family:'${font}','Cairo',sans-serif;` : '')
    + (goalCfg.textShadow > 0 ? `text-shadow:0 2px ${Math.round(goalCfg.textShadow*k)}px rgba(0,0,0,.85);` : '')
    + (goalCfg.textStroke > 0 ? `-webkit-text-stroke:${goalCfg.textStroke}px ${goalCfg.strokeColor};` : '');
  const counter = goalKind === 'donations' ? `$${fmt(cur)} / $${fmt(goalCfg.target)}` : `${fmt(cur)} / ${fmt(goalCfg.target)}`;
  const titleEl = goalCfg.showTitle
    ? `<p data-goal-title style="max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:center;font-weight:900;line-height:1.2;${textStyle(goalCfg.titleSize, goalCfg.titleFont)}">${esc(goalCfg.title)}</p>` : '';
  const countEl = goalCfg.showCount
    ? `<p data-goal-count dir="ltr" class="num" style="text-align:center;font-weight:900;line-height:1.2;${textStyle(goalCfg.countSize, goalCfg.countFont)}">${counter}</p>` : '';
  const above = [], below = [];
  if (goalCfg.titlePos === 'above') above.push(titleEl);
  if (goalCfg.countPos === 'above') above.push(countEl);
  if (goalCfg.countPos === 'below-figurine') below.push(countEl);
  if (goalCfg.titlePos === 'below') below.push(titleEl);
  if (goalCfg.countPos === 'below-title') below.push(countEl);
  const bg = goalCfg.bgOpacity === null ? 'transparent' : hexA(goalCfg.bgColor, goalCfg.bgOpacity / 100);
  return `<div class="goalwrap" data-goal-root style="background:${bg};border-radius:${goalCfg.radius}px;padding:12px">
    ${above.join('')}${goalFigurineHTML(pct, sizePx)}${below.join('')}
    <p data-goal-done style="font-size:${Math.round(14*k)}px;font-weight:900;color:#6ee7b7;text-shadow:0 2px 10px rgba(0,0,0,.85);${pct>=100?'':'display:none'}">اكتمل الهدف — شكراً لجمهورك</p>
  </div>`;
}
/* in-place live update: fill/count/completed only, transitions animate */
function updateGoalInPlace(host) {
  const el = host.querySelector && host.querySelector('[data-goal-root]');
  if (!el) return false;
  const cur = goalCurrent();
  const pct = Math.max(0, Math.min(100, cur / goalCfg.target * 100));
  const count = el.querySelector('[data-goal-count]');
  if (count) count.textContent = goalKind === 'donations' ? `$${fmt(cur)} / $${fmt(goalCfg.target)}` : `${fmt(cur)} / ${fmt(goalCfg.target)}`;
  const done = el.querySelector('[data-goal-done]');
  if (done) done.style.display = pct >= 100 ? '' : 'none';
  const fillImg = el.querySelector('[data-goal-fillimg]');
  if (fillImg) {
    fillImg.style.clipPath = `inset(${100-pct}% 0 0 0)`;
    fillImg.style.filter = `saturate(1.25) contrast(1.05) drop-shadow(0 10px 22px rgba(244,63,94,${0.15+pct/100*0.5}))`;
    const glow = el.querySelector('[data-goal-glow]');
    if (glow) glow.style.opacity = 0.12 + pct/100*0.75;
    const wave = el.querySelector('[data-goal-wave]');
    if (wave) { wave.style.bottom = `calc(${pct}% - 5px)`; wave.style.display = pct>1&&pct<100 ? '' : 'none'; }
    el.querySelectorAll('[data-goal-bubble]').forEach(b => {
      b.style.bottom = Math.max(4, pct * (+b.dataset.goalBubble || 0)) + '%';
      b.style.display = pct > 8 ? '' : 'none';
    });
    el.querySelectorAll('[data-goal-spark]').forEach(sp => { sp.style.opacity = 0.25 + pct/100*0.75; });
    const fig = el.querySelector('[data-goal-figurine]');
    if (fig) fig.className = pct >= 100 ? 'heart-celebrate' : 'heart-bob';
  }
  const rect = el.querySelector('[data-goal-fillrect]');
  if (rect) {
    rect.setAttribute('y', 100 - pct); rect.setAttribute('height', pct);
    const line = el.querySelector('[data-goal-fillline]');
    if (line) { line.setAttribute('y', 100 - pct - 1.2); line.style.display = pct>1&&pct<100 ? '' : 'none'; }
    const svg = el.querySelector('[data-goal-figurine]');
    const design = GOAL_DESIGNS[goalCfg.designId] || GOAL_DESIGNS.heartme;
    if (svg && design) svg.style.filter = `drop-shadow(0 0 ${6+pct/4}px ${design.glow})`;
  }
  return true;
}
function renderGoal(host) {
  if (!updateGoalInPlace(host)) host.innerHTML = goalHTML();
}
/* comments: incremental DOM (new comments animate in once; state pushes
   never rebuild/re-animate existing ones), scaled to fit the source */
const commentsMax = clampInt(q.get('count'), 8, 1, 20);
let commentsSeen = new Set();
function commentEl(c) {
  const div = document.createElement('div');
  div.className = 'comment';
  div.innerHTML = `${c.avatar?`<img src="${esc(c.avatar)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">`:''}<div style="min-width:0"><div class="who">${esc(c.name)}</div><div style="overflow-wrap:anywhere">${esc(c.text)}</div></div>`;
  return div;
}
function renderComments(host) {
  let wrap = host.querySelector && host.querySelector('[data-comments]');
  if (!wrap) {
    host.innerHTML = `<div data-comments style="padding:10px;width:${Math.min(viewW(),640)}px;transform-origin:top right"></div>`;
    wrap = host.querySelector('[data-comments]');
    commentsSeen = new Set();
  }
  const list = (S?.comments || []).slice(-commentsMax);
  const keys = list.map(c => String(c.cid ?? `${c.name}|${c.at}|${c.text}`));
  const keySet = new Set(keys);
  /* drop comments that fell out of the window / were reset */
  [...wrap.children].forEach((el, i) => { if (!keySet.has(el.dataset.key)) el.remove(); });
  list.forEach((c, i) => {
    if (commentsSeen.has(keys[i]) && wrap.querySelector(`[data-key="${CSS.escape(keys[i])}"]`)) return;
    const el = commentEl(c); el.dataset.key = keys[i];
    wrap.appendChild(el);
  });
  commentsSeen = keySet;
  /* fit height: scale whole stack instead of clipping bottom comments */
  wrap.style.transform = '';
  const h = wrap.scrollHeight, w = wrap.scrollWidth || Math.min(viewW(),640);
  const scale = Math.min(1, viewH() / Math.max(1,h), viewW() / Math.max(1,w));
  if (scale < 1) wrap.style.transform = `scale(${scale})`;
}
function commentsHTML() { return ''; } /* scene uses renderComments(host) */

const alertQueue = []; let alertBusy = false, alertTimer = null;
const ALERT_QUEUE_MAX = 5; /* flood: drop oldest waiting, never lag minutes behind */
function showAlert(ev){
  const screen = q.get('screen');
  if (screen && ev.screen != null && String(ev.screen) !== String(screen)) return;
  /* coalesce repeat gifts from same person while waiting */
  const key = `${ev.type}|${ev.user?.id||ev.user?.name||''}|${ev.giftName||''}`;
  const dup = alertQueue.find(a => a._key === key);
  if (dup) { dup.count = (dup.count||1) + (ev.count||1); return; }
  ev._key = key;
  alertQueue.push(ev);
  while (alertQueue.length > ALERT_QUEUE_MAX) alertQueue.shift();
  if(!alertBusy) nextAlert();
}
function nextAlert(){
  const ev = alertQueue.shift();
  if(!ev){ alertBusy=false; if(mode==='alerts') root.innerHTML=''; return; }
  alertBusy = true;
  const msg = ev.message || (ev.type==='gift' ? `${ev.user?.name||''} أرسل ${ev.giftName||'هدية'} × ${ev.count||1}`
    : ev.type==='follow' ? `${ev.user?.name||''} تابعك الآن`
    : ev.type==='subscribe' ? `${ev.user?.name||''} اشترك بالمجتمع`
    : `${ev.user?.name||''} شارك البث`);
  const media = ev.mediaUrl
    ? (/\.(mp4|webm|mov)(\?|$)/i.test(ev.mediaUrl) || /^data:video\//i.test(ev.mediaUrl)
      ? `<video src="${esc(ev.mediaUrl)}" autoplay ${ev.sound===false?'muted':''} playsinline style="max-width:92vw;max-height:72vh"></video>`
      : `<img src="${esc(ev.mediaUrl)}" alt="" style="max-width:92vw;max-height:72vh">`)
    : frameHTML(ev.user||{name:'؟'}, DESIGNS['user-crown-wings'], Math.min(300, innerHeight*0.55, innerWidth*0.8));
  root.innerHTML = `<div class="alert cycle-fade-in">${media}${ev.soundUrl?`<audio src="${esc(ev.soundUrl)}" autoplay></audio>`:''}<div class="msg">${esc(msg)}</div></div>`;
  clearTimeout(alertTimer);
  alertTimer = setTimeout(nextAlert, Math.max(1200, Math.min(12000, (ev.duration||4.5)*1000)));
}

let boardsSig = null;
function fitBoards(host) {
  const w = host.querySelector && host.querySelector('#boardwrap');
  if (!w || !w.scrollHeight) return;
  const prev = w.style.transform;
  w.style.transform = '';
  const h = w.scrollHeight, wd = w.scrollWidth || boardSize();
  const scale = Math.min(1, viewH() / h, viewW() / wd);
  const next = scale < 1 ? `scale(${scale})` : '';
  w.style.transform = next;
  if (next) w.style.transformOrigin = 'top center';
}
function updateBoardInPlace(host, rows) {
  const max = Math.max(1, ...rows.map(r=>r.value||0));
  host.querySelectorAll('[data-val]').forEach(el => {
    const u = rows[+el.dataset.idx];
    if (u && el.dataset.val !== String(u.value ?? 0)) {
      el.textContent = fmt(u.value ?? 0); el.dataset.val = u.value ?? 0;
    }
  });
  host.querySelectorAll('[data-fill]').forEach(el => {
    const u = rows[+el.dataset.idx];
    if (u) { const w = (u.value > 0 ? Math.min(100, Math.max(8, u.value/max*100)) : 0) + '%';
      if (el.style.width !== w) el.style.width = w; }
  });
  host.querySelectorAll('[data-name]').forEach(el => {
    const u = rows[+el.dataset.name];
    if (u && el.textContent !== (u.name || '—')) el.textContent = u.name || '—';
  });
  host.querySelectorAll('[data-avatar]').forEach(el => {
    const u = rows[+el.dataset.avatar];
    if (!u) return;
    const letter = (u.name || '؟')[0] || 'ن';
    if (el.firstChild && el.firstChild.nodeType === 3 && el.firstChild.textContent !== letter)
      el.firstChild.textContent = letter;
    let img = el.querySelector('img');
    if (u.avatar) {
      if (!img) { img = document.createElement('img'); img.alt=''; img.referrerPolicy='no-referrer';
        img.onerror = () => img.remove(); el.appendChild(img); }
      if (img.getAttribute('src') !== u.avatar) img.src = u.avatar;
    } else if (img) img.remove();
    if (el.dataset.avatarBg === 'plate') {
      const bg = avatarBg(u, null);
      if (el.dataset.bg !== bg) { el.style.background = bg; el.dataset.bg = bg; }
    }
  });
}
function renderBoards(host) {
  host = host || root;
  const rows = boardRows();
  /* structure-only signature: people/order/value changes update in
     place, so fade animations NEVER restart and images never reload */
  const sig = rows.length + '|' + boardShape + '|' + avatarRight;
  if (sig === boardsSig && host.querySelector('#boardwrap')) {
    updateBoardInPlace(host, rows);
    return;
  }
  boardsSig = sig;
  host.innerHTML = boardsHTML();
  fitBoards(host);
}
/* scene: static 2x2 skeleton built once; each quadrant updates
   incrementally (boards value-only, latest own cycle, goal in place,
   comments append-only) — state pushes never rebuild the scene */
let sceneHosts = null;
function ensureScene() {
  if (sceneHosts) return sceneHosts;
  root.innerHTML = `<div class="scene"><div data-scene="boards"></div><div data-scene="latest"></div><div data-scene="goal"></div><div data-scene="comments"></div></div>`;
  sceneHosts = {
    boards: root.querySelector('[data-scene="boards"]'),
    latest: root.querySelector('[data-scene="latest"]'),
    goal: root.querySelector('[data-scene="goal"]'),
    comments: root.querySelector('[data-scene="comments"]'),
  };
  latestHost = sceneHosts.latest;
  return sceneHosts;
}
function render(){
  if (mode==='boards') renderBoards(root);
  else if (mode==='latest') latestOnState();
  else if (mode==='goal') renderGoal(root);
  else if (mode==='comments') renderComments(root);
  else if (mode==='scene') {
    const h = ensureScene();
    renderBoards(h.boards);
    latestOnState();
    renderGoal(h.goal);
    renderComments(h.comments);
  }
  else if (mode==='alerts') { /* event driven */ }
  else renderBoards(root);
}
/* coalesce state-push renders: under event flood keep only the newest
   state, render at most ~8x/s (latest timers are independent) */
let renderTimer = null, renderPending = false;
function scheduleRender() {
  if (renderTimer) { renderPending = true; return; }
  render();
  renderTimer = setTimeout(() => {
    renderTimer = null;
    if (renderPending) { renderPending = false; scheduleRender(); }
  }, 120);
}
render();
if (mode==='latest' || mode==='scene') { if (mode==='scene') ensureScene(); startLatest(); }
let resizeTimer = null;
window.addEventListener('resize', ()=>{
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(()=>{
    if (mode==='boards') { const w=root.querySelector('#boardwrap');
      if (w) { w.style.width = boardSize() + 'px'; fitBoards(root); } else renderBoards(root); }
    else if (mode==='latest') { if (latestPhase!=='hidden' && latestPerson) renderLatest(false); }
    else if (mode==='goal') { root.innerHTML=''; renderGoal(root); }
    else if (mode==='comments') { root.innerHTML=''; commentsSeen=new Set(); renderComments(root); }
    else if (mode==='scene' && sceneHosts) {
      sceneHosts.goal.innerHTML=''; sceneHosts.comments.innerHTML=''; commentsSeen=new Set();
      render();
      if (latestPhase!=='hidden' && latestPerson) renderLatest(false);
    }
    else render();
  }, 150);
});

let wsOpen = false, wsLastMsg = 0, wsBackoff = 1000, wsReconnectTimer = null;
function connectWS(){
  let ws;
  try { ws = new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws'); }
  catch(_) { scheduleWsReconnect(); return; }
  ws.onopen = ()=>{ wsOpen = true; wsBackoff = 1000; wsLastMsg = Date.now(); fetchState(); };
  ws.onmessage = m => {
    wsLastMsg = Date.now();
    /* event flood: non-alert overlays don't need event payloads — skip
       the JSON parse entirely so gift floods can't jank the source */
    if (mode !== 'alerts' && typeof m.data === 'string' && m.data.startsWith('{"type":"event"')) return;
    try {
      const d = JSON.parse(m.data);
      if (d.type==='state'){ S=d.state; if(mode==='alerts'&&!S.connected&&!S.mock){alertQueue.length=0;} scheduleRender(); }
      if (d.type==='event' && mode==='alerts' && ['gift','follow','subscribe','share','alert'].includes(d.event.type)) showAlert(d.event);
      if (d.type==='test' && mode==='alerts') showAlert(d.event||{type:'gift',user:{name:'تجربة'},giftName:'Rose',count:1});
    } catch(_){}
  };
  ws.onclose = ()=>{ wsOpen = false; scheduleWsReconnect(); };
  ws.onerror = ()=>{ try{ws.close();}catch(_){} };
}
function scheduleWsReconnect() {
  if (wsReconnectTimer) return;
  const wait = wsBackoff + Math.random() * 400;
  wsBackoff = Math.min(15000, wsBackoff * 2);
  wsReconnectTimer = setTimeout(()=>{ wsReconnectTimer = null; connectWS(); }, wait);
}
connectWS();
let fetchBusy=false; async function fetchState(){ if(fetchBusy) return; fetchBusy=true; try{ const r=await fetch('/api/state',{cache:'no-store',signal:AbortSignal.timeout(8000)}); const d=await r.json(); if(d.state&&(!S||(d.state.seq??0)>=(S.seq??0))){ S=d.state; scheduleRender(); } }catch(_){} finally{fetchBusy=false;} }
fetchState();
/* polling fallback ONLY while WS is down/silent (blocked in some
   browser sources); healthy WS => no duplicate fetches/renders */
setInterval(()=>{ if (!wsOpen || Date.now() - wsLastMsg > 12000) fetchState(); }, 5000);
