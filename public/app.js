'use strict';
/* Nova Stream — production frontend. Wired to the real backend API + WebSocket. */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => (+n || 0).toLocaleString('en-US');
const store = {
  get(k, d) { try { const v = localStorage.getItem('nova_' + k); return v == null ? d : JSON.parse(v); } catch (_) { return d; } },
  set(k, v) { try { localStorage.setItem('nova_' + k, JSON.stringify(v)); } catch (_) {} },
};
let S = null;               // live state from server
let route = 'home';
const settings = Object.assign({
  token: '', design: 'royalgold', boardType: 'likes', boardFilter: 'all', boardShape: 'list',
  fadeOn: true, fadeDir: 'lr', fadeSecs: 5, goalTarget: 100, goalKind: 'heartme',
  latestDesign: 'girl', ttsVoice: 'ar-EG-SalmaNeural', ttsRate: 0, ttsPitch: 0, ttsVol: 100,
  commentSize: 24, commentColor: '#ffffff', nameColor: '#ff5264', socials: [], actions: [], botRules: null,
  donations: [], goals: [], favLayouts: [], appliedLayout: '', sceneWidgets: null, workspace: 'Nova Stream',
  storyBg: 0, storyMsg: 'شكراً لدعمكم', hideCoins: false, showViews: true,
}, store.get('settings', {}));
const saveSettings = () => store.set('settings', settings);
const avatarOf = u => (u && u.avatar) || 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b5cf6"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs><circle cx="50" cy="50" r="50" fill="url(#g)"/><circle cx="50" cy="38" r="17" fill="#eaf6fb"/><ellipse cx="50" cy="84" rx="27" ry="19" fill="#eaf6fb"/></svg>');

function toast(msg) {
  const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = esc(msg);
  $('#toastWrap').appendChild(t); setTimeout(() => t.remove(), 4200); return false;
}
function openModal(title, html) {
  $('#modalBox').innerHTML = `<header><h2>${esc(title)}</h2><button class="xbtn" onclick="closeModal()">✕</button></header>` + html;
  $('#modalWrap').classList.remove('hidden');
}
function closeModal() { $('#modalWrap').classList.add('hidden'); $('#modalBox').innerHTML = ''; }
$('#modalWrap').addEventListener('click', e => { if (e.target.id === 'modalWrap') closeModal(); });
async function copyText(txt, btn) {
  try { await navigator.clipboard.writeText(txt); if (btn) { const o = btn.textContent; btn.textContent = '✅ تم النسخ'; setTimeout(() => btn.textContent = o, 1600); } toast('تم نسخ الرابط — الصقه في OBS كمصدر متصفح'); }
  catch (_) { toast('انسخ الرابط يدوياً: ' + txt); }
}
const headers = () => ({ 'Content-Type': 'application/json', ...(settings.token ? { 'x-admin-token': settings.token } : {}) });
async function post(url, body) {
  try {
    const r = await fetch(url, { method: 'POST', headers: headers(), body: JSON.stringify(body || {}) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) toast(d.error || 'حدث خطأ — تحقق من رمز الإدارة في الإعدادات');
    return d;
  } catch (_) { toast('تعذّر الوصول للخادم'); return {}; }
}
const overlayUrl = (mode, params) => location.origin + '/overlay/' + mode + (params ? '?' + new URLSearchParams(params) : '');
function linkRow(label, url) {
  return `<div class="linkrow"><span style="min-width:190px;font-weight:800">${label}</span>
    <input readonly value="${esc(url)}" onclick="this.select()">
    <button class="btn ghost sm" onclick="copyText('${esc(url)}',this)">نسخ</button>
    <a class="btn ghost sm" target="_blank" rel="noopener" href="${esc(url)}">معاينة</a></div>`;
}
const noticeBar = () => `<div class="noticebar"><span>✦ تصفّح الإعدادات والتصاميم وجرّب المعاينة مجاناً. أنت صاحب الموقع: النسخ والتجربة مفتوحان لك.</span>
  <span class="spacer"></span><button class="btn sm" onclick="go('pricing')">عرض الاشتراكات</button></div>`;
const demoBadge = '<span class="badge cyanb">بيانات توضيحية</span>';

/* ================= design library (22) ================= */
const DESIGNS = [
  { id: 'royalgold', name: 'شريط التاج الذهبي الملكي', kind: 'strip', img: 'user-banner2-royalgold.webp', g: 'boys', cx: 12.5, cy: 56, d: 74, badges: ['من صورك', 'متحرك'] },
  { id: 'green', name: 'شريط الزمرد الأخضر', kind: 'strip', img: 'user-banner2-green.webp', g: 'boys', cx: 13, cy: 50, d: 86, badges: ['من صورك', 'متحرك'] },
  { id: 'red', name: 'شريط اللهب الأحمر', kind: 'strip', img: 'user-banner2-red.webp', g: 'boys', cx: 13, cy: 50, d: 86, badges: ['من صورك', 'متحرك'] },
  { id: 'goldleaf', name: 'شريط أوراق الذهب', kind: 'strip', img: 'user-banner2-goldleaf.webp', g: 'boys', cx: 13, cy: 50, d: 86, badges: ['من صورك', 'متحرك'] },
  { id: 'lavender', name: 'شريط اللافندر الحالم', kind: 'strip', img: 'user-banner2-lavender.webp', g: 'girls', cx: 13, cy: 50, d: 86, badges: ['من صورك', 'متحرك'] },
  { id: 'bubble', name: 'شريط فقاعات البحر', kind: 'strip', img: 'user-banner2-bubble.webp', g: 'girls', cx: 13, cy: 50, d: 86, badges: ['من صورك', 'متحرك'] },
  { id: 'fairy', name: 'شريط جنية القمر', kind: 'strip', img: 'user-banner2-fairy.webp', g: 'girls', cx: 13, cy: 50, d: 86, badges: ['من صورك', 'متحرك'] },
  { id: 'purplemoon', name: 'شريط هلال المجرّة', kind: 'strip', img: 'user-banner2-purplemoon.webp', g: 'girls', cx: 13, cy: 50, d: 86, badges: ['من صورك', 'متحرك'] },
  { id: 'fill-red', name: 'شريط التعبئة الأحمر', kind: 'fill', img: 'user-fillbar-red.webp', color: '#e63950', g: 'boys', cx: 13.5, cy: 50, d: 88, badges: ['من صورك', 'تعبئة'] },
  { id: 'fill-blue', name: 'شريط التعبئة الأزرق', kind: 'fill', img: 'user-fillbar-blue.webp', color: '#2f7fe0', g: 'boys', cx: 13.5, cy: 50, d: 88, badges: ['من صورك', 'تعبئة'] },
  { id: 'fill-yellow', name: 'شريط التعبئة الأصفر', kind: 'fill', img: 'user-fillbar-yellow.webp', color: '#e8b64c', g: 'boys', cx: 13.5, cy: 50, d: 88, badges: ['من صورك', 'تعبئة'] },
  { id: 'banner-blue', name: 'لوحة الأجنحة الزرقاء', kind: 'strip', img: 'user-banner-blue.webp', g: 'boys', cx: 12, cy: 50, d: 84, badges: ['من صورك'] },
  { id: 'banner-red', name: 'لوحة الأجنحة الحمراء', kind: 'strip', img: 'user-banner-red.webp', g: 'boys', cx: 12, cy: 50, d: 84, badges: ['من صورك'] },
  { id: 'banner-purple', name: 'لوحة التاج البنفسجية', kind: 'strip', img: 'user-banner-purple.webp', g: 'girls', cx: 12, cy: 50, d: 84, badges: ['من صورك'] },
  { id: 'crown', name: 'تاج الأجنحة الذهبية', kind: 'frame', img: 'user-crown-wings.webp', g: 'boys', fx: 50, fy: 57, fd: 50, badges: ['من صورك'] },
  { id: 'ruby', name: 'ياقوتة اللهب الملكية', kind: 'frame', img: 'user-ruby-frame.webp', g: 'boys', fx: 50, fy: 50, fd: 56, badges: ['من صورك'] },
  { id: 'skull', name: 'إطار الجماجم المظلم', kind: 'frame', img: 'user-skull-frame.webp', g: 'boys', fx: 50, fy: 58, fd: 62, badges: ['من صورك', 'متحرك'] },
  { id: 'boy', name: 'حلقة البرق الزرقاء', kind: 'frame', img: 'boy-blue-anim.webp', g: 'boys', fx: 50, fy: 50, fd: 80, badges: ['من فيديوهاتك', 'متحرك'] },
  { id: 'girl', name: 'تاج الفراشات الوردي', kind: 'frame', img: 'girl-crown-anim.webp', g: 'girls', fx: 50, fy: 52, fd: 58, badges: ['من فيديوهاتك', 'متحرك'] },
  { id: 'roses', name: 'ورد الغوثيك الأحمر', kind: 'frame', img: 'user-gothic-roses.webp', g: 'girls', fx: 54, fy: 47, fd: 74, badges: ['من صورك', 'متحرك'] },
  { id: 'hibiscus', name: 'قلوب الكركديه', kind: 'frame', img: 'user-hibiscus-hearts.webp', g: 'girls', fx: 47, fy: 50, fd: 72, badges: ['من صورك', 'متحرك'] },
  { id: 'novaheart', name: 'قلب نوفا الأسطوري', kind: 'frame', img: '', g: 'girls', fx: 50, fy: 50, fd: 62, badges: ['تصميم نوفا', 'متحرك'] },
];
const designById = id => DESIGNS.find(d => d.id === id) || DESIGNS[0];
const VALUE_ICON = { likes: '❤️', gifts: '🪙', shares: '↗️', follows: '➕' };
const DEMO_TOP = [
  { name: 'سارة النجوم', value: 129083 }, { name: 'أحمد الملك', value: 98450 },
  { name: 'نورة القمر', value: 76120 }, { name: 'خالد الأسطورة', value: 54300 }, { name: 'ليان الورد', value: 39870 },
];
function plateHTML(u, rank, max, designId, type) {
  const d = designById(designId);
  if (d.kind === 'frame') {
    return `<div class="row" style="width:100%;max-width:560px;background:rgba(13,27,41,.55);border:1px solid var(--border);border-radius:16px;padding:6px 14px">
      ${frameHTML(u, 74, d.id, rank === 1)}
      <b style="flex:1;font-size:17px">${esc(u.name)}</b>
      <span class="badge gold">${VALUE_ICON[type] || ''} ${fmt(u.value)}</span>
      <span class="rankbadge r${rank}">${rank}</span></div>`;
  }
  const pct = max ? Math.max(8, Math.round(u.value / max * 100)) : 0;
  return `<div class="plate">
    ${d.kind === 'fill' ? `<div class="pfill" style="left:20%;top:24%;height:52%;width:${(pct * 0.66).toFixed(1)}%;background:linear-gradient(90deg,${d.color},${d.color}bb)"></div>` : ''}
    <img class="bg" src="/assets/${d.img}" alt="${esc(d.name)}">
    <span class="shine"></span>
    <img class="pavatar" src="${esc(avatarOf(u))}" alt="" style="left:${d.cx}%;top:${d.cy}%;width:14.5%;aspect-ratio:1">
    <span class="prank" style="left:${d.cx}%;top:${d.cy + 34}%;width:27px;height:27px;font-size:14px">${rank}</span>
    <span class="pname" style="inset-inline-start:23%;top:50%;font-size:clamp(14px,2.6vw,20px);max-width:48%">${esc(u.name)}</span>
    <span class="pvalue" style="inset-inline-end:4%;top:50%;font-size:clamp(13px,2.4vw,18px)">${VALUE_ICON[type] || ''} ${fmt(u.value)}</span>
  </div>`;
}
function frameHTML(u, w, designId, crown) {
  const d = designById(designId);
  if (!d.img) {
    return `<div class="framewrap" style="width:${w}px;height:${w}px">
      ${crown ? '<span class="crown1">👑</span>' : ''}
      <svg viewBox="0 0 100 100" style="width:100%;display:block;position:relative;z-index:2">
        <defs><linearGradient id="nhg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f27bb5"/><stop offset=".55" stop-color="#8b5cf6"/><stop offset="1" stop-color="#22d3ee"/></linearGradient></defs>
        <path d="M50 92 C16 64 5 45 5 27 C5 12 17 4 30 4 C41 4 48 11 50 18 C52 11 59 4 70 4 C83 4 95 12 95 27 C95 45 84 64 50 92Z" fill="none" stroke="url(#nhg)" stroke-width="5"/>
        <text x="50" y="16" text-anchor="middle" font-size="13">✦</text></svg>
      <img class="favatar" src="${esc(avatarOf(u))}" alt="" style="left:50%;top:50%;width:${w * 0.56}px;height:${w * 0.56}px"></div>`;
  }
  const dd = w * (d.fd || 60) / 100;
  return `<div class="framewrap" style="width:${w}px;height:${w}px">
    ${crown && d.id !== 'crown' && d.id !== 'girl' ? '<span class="crown1">👑</span>' : ''}
    <img class="favatar" src="${esc(avatarOf(u))}" alt="" style="left:${d.fx}%;top:${d.fy}%;width:${dd}px;height:${dd}px">
    <img class="frame" src="/assets/${d.img}" alt="${esc(d.name)}"></div>`;
}
function boardData(type) {
  if (!S) return { list: DEMO_TOP, demo: true };
  const list = type === 'gifts' ? S.topGifters : type === 'shares' ? S.topSharers : S.topLikers;
  return list && list.length ? { list, demo: !!S.mock } : { list: DEMO_TOP, demo: true };
}
function boardPreviewHTML(type, designId, shape) {
  const { list, demo } = boardData(type);
  const top = list.slice(0, 5), max = top[0]?.value || 1;
  let inner;
  if (shape === 'podium' && top.length >= 3) {
    const cols = [[top[1], 2, 74, 120], [top[0], 1, 96, 168], [top[2], 3, 74, 92]];
    inner = `<div class="podium">` + cols.map(([u, r, w, h]) => `
      <div class="col ${r === 1 ? 'first' : ''}">
        ${frameHTML(u, w, designById(designId).kind === 'frame' ? designId : 'crown', r === 1)}
        <b style="text-align:center">${esc(u.name)}</b>
        <span class="badge gold">${VALUE_ICON[type]} ${fmt(u.value)}</span>
        <div class="step" style="height:${h * 0.42}px">${r}</div>
      </div>`).join('') + `</div>`;
  } else {
    inner = top.map((u, i) => plateHTML(u, i + 1, max, designId, type)).join('');
  }
  return inner + (demo ? `<span class="wm">بيانات توضيحية · Nova Stream</span>` : `<span class="wm">Nova Stream</span>`);
}

/* ================= navigation ================= */
const NAV = [
  { group: 'المبدعون', items: [['creators', 'المبدعون', '👥', 1]] },
  { group: 'أدوات', items: [['editor', 'محرر الأليرتات', '🪄']] },
  { group: 'تصميم البث', items: [['layout', 'رتّب بثك', '🎨']] },
  { group: 'شاشة البث', tiles: [['scene', 'شاشة جمع الروابط', '🧩'], ['actions', 'الإجراءات', '⚡'], ['gallery', 'معرض الأليرتات', '🎬'], ['addons', 'إضافات', '🧱', 1], ['ramadan', 'رمضان والأذكار', '🌙', 1]] },
  { group: 'جمهورك', items: [['gifts', 'معرض الهدايا', '🎁'], ['supporters', 'تصنيف الداعمين', '👑'], ['boards', 'لوحات الصدارة', '🏆', 1], ['latest', 'آخر التفاعلات', '✨', 1], ['analytics', 'تحليلات البث', '📊']] },
  { group: 'تفاعل وصوت', items: [['room', 'غرفة إدارة البث', '🖥️'], ['challenges', 'تحديات البث', '⚔️', 1], ['games', 'Nova Games', '🎮', 1], ['music', 'مشغل الموسيقى', '🎵'], ['tts', 'القارئ الصوتي', '🔊'], ['bot', 'بوت شات', '🤖'], ['comments', 'التعليقات', '💬']] },
  { group: 'مكتبة البث', items: [['goals', 'أهداف البث', '🎯', 1], ['social', 'السوشل ميديا', '🔗'], ['donations', 'تنبيهات التبرعات', '💝']] },
  { group: 'حسابك', items: [['account', 'التسجيل', '👤'], ['settings', 'الإعدادات', '⚙️']] },
];
function renderSidebar() {
  $('#sidebar').innerHTML = `
    <div class="sidegroup"><button class="sideitem ${route === 'home' ? 'active' : ''}" onclick="go('home')">
      <span class="ic">🏠</span>الصفحة الرئيسية</button></div>` +
    NAV.map(g => `<div class="sidegroup"><h4>${g.group}</h4>` +
      (g.tiles
        ? `<div class="sidetiles">` + g.tiles.map(([id, label, ic, isNew]) =>
            `<button class="sidetile ${route === id ? 'active' : ''}" onclick="go('${id}')">${isNew ? '<span class="newbadge">جديد</span>' : ''}<span class="ic">${ic}</span>${label}</button>`).join('') + `</div>`
        : g.items.map(([id, label, ic, isNew]) =>
            `<button class="sideitem ${route === id ? 'active' : ''}" onclick="go('${id}')"><span class="ic">${ic}</span>${label}${isNew ? '<span class="newbadge">جديد</span>' : ''}</button>`).join(''))
      + `</div>`).join('') + `
    <div class="sidefoot">
      <div class="row"><a href="#" onclick="return toast('قناة تلغرام قريباً')">✈️ Telegram</a><a href="#" onclick="return toast('سيرفر ديسكورد قريباً')">💬 Discord</a></div>
      <a href="#" onclick="return toast('الدعم الفني: راسلنا من قنواتنا قريباً')">الدعم الفني</a>
      <a href="#" onclick="return toast('شروط الاستخدام تظهر هنا عند الإطلاق الرسمي')">شروط الاستخدام</a>
      <a href="#" onclick="return toast('سياسة الخصوصية تظهر هنا عند الإطلاق الرسمي')">سياسة الخصوصية</a>
      <span class="muted">© Nova Stream · نوفا ستريم</span>
    </div>`;
}
function go(id) {
  route = id;
  if (location.hash !== '#/' + id) history.replaceState(null, '', '#/' + id);
  $('#sidebar').classList.remove('open');
  renderSidebar();
  const fn = PAGES[id] || PAGES.home;
  $('#main').innerHTML = fn();
  window.scrollTo({ top: 0 });
  if (AFTER[id]) AFTER[id]();
}
$('#burger').onclick = () => $('#sidebar').classList.toggle('open');
const pageHead = (ic, title, desc, extra = '') => `
  <div class="pagehead"><span class="hic">${ic}</span>
    <div><h1>${title}</h1><p>${desc}</p></div><span class="spacer"></span>${extra}</div>`;

/* ================= home / landing ================= */
const FEATURES = [
  ['⚡', 'الإجراءات', 'تنبيهات وأصوات وفيديو عند كل حدث في بثك.', 'actions'],
  ['🎬', 'معرض الأليرتات', 'أليرتات جاهزة يرفعها صاحب الموقع وتستخدمها بضغطة.', 'gallery'],
  ['🧱', 'إضافات البث', 'ودجت جاهزة: ترحيب، أحدث المتابعين، أيقونات تواصل.', 'addons'],
  ['🎯', 'أهداف تفاعلية', 'قلب أحبني يمتلئ أحمر كل ما اقتربت من الهدف.', 'goals'],
  ['✨', 'آخر التفاعلات', 'بطاقات آخر لايك ومتابعة وهدية بإطارات أسطورية.', 'latest'],
  ['🏆', 'لوحات الصدارة', '22 تصميماً: أشرطة ملكية وإطارات متحركة ومنصّات.', 'boards'],
  ['💬', 'تعليقات تحمل طابعك', 'تعليقات الجمهور بتصاميم شبابية وبناتية فوق بثك.', 'comments'],
  ['🔊', 'القارئ الصوتي', '20 صوتاً عربياً حقيقياً بلهجات مختلفة يقرأ التعليقات.', 'tts'],
  ['🤖', 'إعدادات بوت الشات', 'أوامر وردود تلقائية وحماية من الروابط والتكرار.', 'bot'],
  ['🎵', 'مشغل الموسيقى', 'موسيقى بثك من شاشة واحدة على الحاسوب.', 'music'],
  ['👑', 'تصنيف الداعمين', 'أقوى الداعمين والمعجبين والمشاركين لحظة بلحظة.', 'supporters'],
  ['📊', 'تحليلات البث', 'ملخّص جلستك وصورة شكر 9:16 جاهزة للستوري.', 'analytics'],
  ['💝', 'تنبيهات التبرعات', 'تنبيهات تبرع بصورة وصوت واسم المتبرع.', 'donations'],
  ['⚔️', 'تحديات الجمهور', 'مواجهات وسباقات هدايا وعجلة إقصاء.', 'challenges'],
  ['🎮', 'ألعاب البث', 'تخمين وسباقات وعجلة حظ يلعبها جمهورك.', 'games'],
  ['🧩', 'شاشة جمع الروابط', 'كل الودجت في مشهد واحد برابط واحد للـ OBS.', 'scene'],
  ['🔗', 'حساباتك الاجتماعية', 'شريط حساباتك يتناوب على شاشة البث.', 'social'],
  ['🎨', 'مساحة صانع المحتوى', 'رتّب بثك بتصاميم عمودية كاملة تتفاعل مع الهدايا.', 'layout'],
  ['⚙️', 'إعداداتك وروابطك', 'تحكّم بمساحة عملك وروابط البث من مكان واحد.', 'settings'],
];
function pricingHTML() {
  const plans = [
    { name: 'المجانية', price: '$0', per: 'للأبد', feats: ['حتى إجراءين', 'حساب مجاني واحد لكل TikTok', 'تصنيف التكبيس', 'تنبيه المتابعة', 'القارئ الصوتي'] },
    { name: 'شهري', price: '$9.99', per: '/ شهر', feats: ['إجراءات غير محدودة', 'كل لوحات الصدارة والتصاميم', 'أليرتات VIP', 'أهداف تفاعلية كاملة', 'روابط OBS كاملة', 'دعم فني', 'تحديثات مستمرة'] },
    { name: '3 أشهر', price: '$25.99', per: 'وفّر 13% · $8.66/شهر', rec: 1, feats: ['كل مزايا الشهري', 'سعر أوفر للربع', 'أولوية بالدعم', 'تصاميم موسمية', 'أليرتات VIP', 'روابط OBS كاملة', 'تحديثات مستمرة'] },
    { name: 'سنوي', price: '$95.99', per: 'وفّر 20% · $8.00/شهر', feats: ['كل مزايا الشهري', 'أفضل قيمة سنوية', 'أولوية قصوى بالدعم', 'تصاميم حصرية', 'أليرتات VIP', 'روابط OBS كاملة', 'تحديثات مستمرة'] },
  ];
  return `<div class="grid g4">` + plans.map(p => `
    <div class="card pricecard ${p.rec ? 'rec' : ''}">
      ${p.rec ? '<span class="badge gold">الأكثر اختياراً</span>' : '<span class="badge cyanb">خطة</span>'}
      <h3 style="margin-top:10px">${p.name}</h3>
      <div class="amount">${p.price}</div><div class="muted">${p.per}</div>
      <ul>${p.feats.map(f => `<li>${f}</li>`).join('')}</ul>
      <button class="btn ${p.rec ? '' : 'ghost'}" style="width:100%" onclick="toast('الدفع والاشتراكات مرحلة لاحقة — أنت صاحب الموقع وكل شي مفتوح لك الآن')">اشترك الآن</button>
    </div>`).join('') + `</div>`;
}
function pageHome() {
  return `
  <section class="hero">
    <div>
      <span class="badge gold">✦ منصة أدوات بث TikTok بالعربي</span>
      <h1>بثك على TikTok…<br><span class="grad">بتصاميم أسطورية</span><br>تليق بجمهورك</h1>
      <p>لوحات صدارة ملكية، أليرتات متحركة، قلب أحبني يمتلئ مع دعم جمهورك، قارئ صوتي بعشرين صوتاً عربياً، وروابط أوفرلاي شفافة جاهزة للـ OBS — كلها من مكان واحد وبالعربي.</p>
      <div class="row">
        <button class="btn" style="padding:14px 30px;font-size:16px" onclick="go('boards')">افتح الاستوديو</button>
        <button class="btn ghost" style="padding:14px 30px;font-size:16px" onclick="document.getElementById('how').scrollIntoView({behavior:'smooth'})">شاهد كيف يعمل</button>
      </div>
      <div class="row" style="margin-top:22px">
        <span class="badge cyanb">22 تصميم لوحات</span><span class="badge pinkb">20 صوتاً عربياً</span><span class="badge gold">أوفرلاي شفاف للـ OBS</span>
      </div>
    </div>
    <div class="emblem"><span class="ring"></span><span class="ring ring2"></span>
      <span class="core">✦</span>
      <span class="orb" style="top:4%;inset-inline-start:14%">❤️</span>
      <span class="orb" style="top:12%;inset-inline-end:6%;animation-delay:-1.4s">👑</span>
      <span class="orb" style="bottom:9%;inset-inline-start:7%;animation-delay:-2.6s">🎁</span>
      <span class="orb" style="bottom:3%;inset-inline-end:17%;animation-delay:-.8s">🪙</span>
    </div>
  </section>
  <div class="integrations">
    <span>🎵 TikTok</span><span>💝 Streamlabs</span><span>🎬 OBS Studio</span><span>📱 TikTok LIVE Studio</span><span>🎮 Steam · قريباً</span>
  </div>

  <div class="card" style="margin-bottom:8px">
    <div class="row" style="justify-content:space-between">
      <div class="row">${frameHTML({ name: 'نوفا' }, 76, 'girl')}
        <div><h3 style="margin:0">مرحباً بعودتك، صاحب الموقع 👋</h3>
        <p class="muted" id="homeStatus">${S && S.connected ? 'بثك متصل الآن @' + esc(S.username || '') : 'اربط بثك من الشريط العلوي وابدأ'}</p></div>
      </div>
      <span class="badge gold">👑 الخطة: صاحب الموقع — كل شي مفتوح</span>
    </div>
    <div class="grid g3" style="margin-top:18px">
      <div><div class="stat" id="homeViewers">${fmt(S?.viewerCount)}</div><div class="muted">المشاهدون الآن</div></div>
      <div><div class="stat" id="homeLikes">${fmt(S?.totalLikes)}</div><div class="muted">إجمالي الإعجابات</div></div>
      <div><div class="stat" id="homeCoins">${fmt(S?.goals?.coins)}</div><div class="muted">عملات الهدايا</div></div>
    </div>
    <div class="row" style="margin-top:16px">
      <button class="btn cyan" onclick="focusConnect()">🔴 ربط البث الآن</button>
      <button class="btn ghost" id="homeMockBtn" onclick="toggleMock()">${S && S.mock ? '⏹️ إيقاف وضع التجربة' : '🧪 وضع التجربة (محاكاة)'}</button>
      <button class="btn ghost" onclick="go('scene')">🧩 شاشة جمع الروابط</button>
    </div>
  </div>

  <h2 class="sectiontitle" id="how">كيف يعمل؟</h2>
  <p class="sectionsub">أربع خطوات ويصير بثك احترافياً</p>
  <div class="grid g4">
    ${[['1️⃣', 'اربط حساب TikTok', 'اكتب اسم مستخدمك واضغط اتصال وبثك مباشر.'],
       ['2️⃣', 'فعّل الأدوات', 'اختر اللوحات والأليرتات والأهداف اللي بدك ياها.'],
       ['3️⃣', 'خصّص التصميم', 'اختر من 22 تصميماً أسطورياً وعدّل الألوان والحركة.'],
       ['4️⃣', 'ابدأ البث', 'انسخ روابط الأوفرلاي إلى OBS وشاهد التفاعل مباشرة.']]
      .map(([i, t, d]) => `<div class="card" style="text-align:center"><span style="font-size:38px">${i}</span><h3 style="margin:10px 0 6px">${t}</h3><p class="muted">${d}</p></div>`).join('')}
  </div>

  <h2 class="sectiontitle">خطط الاشتراك</h2>
  <p class="sectionsub">ابدأ مجاناً، وارتقِ متى ما كبر بثك. الدفع مرحلة لاحقة — صاحب الموقع يستخدم كل شي الآن.</p>
  ${pricingHTML()}

  <h2 class="sectiontitle">ميزات المنصة</h2>
  <p class="sectionsub">19 أداة مصممة لأصحاب البثوث المباشرة</p>
  <div class="grid g3">
    ${FEATURES.map(([i, t, d, id]) => `<div class="card featcard" onclick="go('${id}')"><span class="fic">${i}</span><h3>${t}</h3><p class="muted">${d}</p></div>`).join('')}
  </div>

  <h2 class="sectiontitle">الأسئلة الشائعة</h2>
  <p class="sectionsub">كل ما تحتاج معرفته قبل أول بث</p>
  ${[['هل أحتاج كلمة مرور TikTok؟', 'لا أبداً. الربط يتم باسم المستخدم فقط وبثك مباشر، ولا نطلب أو نخزّن أي كلمة مرور.'],
     ['كيف أضيف التصاميم إلى OBS؟', 'انسخ رابط الأوفرلاي من أي قسم، وفي OBS أضف مصدر متصفح والصق الرابط. الخلفية شفافة تلقائياً.'],
     ['هل تعمل الأدوات على الجوال؟', 'الموقع متجاوب بالكامل، وروابط الأوفرلاي تعمل في TikTok LIVE Studio أيضاً.'],
     ['من يرفع الأليرتات في المعرض؟', 'صاحب الموقع فقط يرفع الأليرتات، والمستخدمون يتصفحونها ويستخدمونها في بثوثهم.']]
    .map(([q, a]) => `<details class="faq"><summary>${q}</summary><p>${a}</p></details>`).join('')}

  <div class="card" style="text-align:center;margin-top:36px;padding:42px 22px;background:linear-gradient(140deg,rgba(139,92,246,.3),rgba(34,211,238,.16))">
    <h2 style="font-size:31px;font-weight:900">جاهز ترفع مستوى بثك؟ ✦</h2>
    <p class="muted" style="margin:12px auto 22px;max-width:560px">اربط بثك الآن وجرّب اللوحات والأليرتات على جمهورك مباشرة.</p>
    <button class="btn" style="padding:14px 36px;font-size:16px" onclick="focusConnect()">ابدأ الآن مجاناً</button>
  </div>
  <footer style="text-align:center;margin-top:44px" class="muted">
    Nova Stream · نوفا ستريم — أدوات بث TikTok بالعربي<br>
    <a href="#" onclick="return toast('شروط الاستخدام تظهر هنا عند الإطلاق الرسمي')">شروط الاستخدام</a> ·
    <a href="#" onclick="return toast('سياسة الخصوصية تظهر هنا عند الإطلاق الرسمي')">سياسة الخصوصية</a> ·
    <a href="#" onclick="return toast('الدعم الفني قريباً')">الدعم الفني</a>
  </footer>`;
}
function focusConnect() { window.scrollTo({ top: 0, behavior: 'smooth' }); setTimeout(() => $('#ttUser').focus(), 350); }
async function toggleMock() {
  const on = !(S && S.mock);
  await post('/api/mock', { on });
  toast(on ? '🧪 وضع التجربة شغال — أحداث محاكاة للاختبار' : 'توقف وضع التجربة');
}

/* ================= creators ================= */
const CREATORS = [
  ['سارة النجوم', 'sara_stars', 1, 4820], ['أحمد الملك', 'ahmad_king', 1, 3150],
  ['نورة القمر', 'noura_moon', 1, 1980], ['خالد الأسطورة', 'khaled_legend', 0, 0],
  ['ليان الورد', 'layan_rose', 1, 1240], ['عمر الصقر', 'omar_falcon', 0, 0],
  ['ريم البحر', 'reem_sea', 0, 0], ['يوسف النور', 'yousef_light', 1, 860],
];
function creatorCard([name, handle, live, viewers]) {
  return `<div class="card creatorcard">
    ${frameHTML({ name }, 104, live ? 'girl' : 'crown')}
    <h3 style="margin-top:8px">${name}</h3>
    <p class="muted" dir="ltr">@${handle}</p>
    <div class="row" style="justify-content:center;margin:10px 0">
      ${live ? `<span class="badge livebadge">🔴 مباشر</span><span class="badge cyanb">👁️ ${fmt(viewers)}</span>` : '<span class="badge">غير مباشر الآن</span>'}
    </div>
    <button class="btn ${live ? '' : 'ghost'} sm" style="width:100%" onclick="toast('${live ? 'فتح البث يربطك بصفحة المبدع على TikTok عند الإطلاق' : 'زيارة القناة على TikTok عند الإطلاق الرسمي'}')">${live ? 'فتح البث' : 'زيارة القناة'}</button>
  </div>`;
}
function pageCreators() {
  const live = CREATORS.filter(c => c[2]);
  const sec = (id, title, list) => `<h2 id="${id}" style="font-size:23px;font-weight:900;margin:30px 0 15px">${title} <span class="badge cyanb">${list.length}</span></h2>
    ${list.length ? `<div class="grid g4">${list.map(creatorCard).join('')}</div>` : '<div class="card empty"><span class="big">📺</span>لا بثوث مباشرة الآن</div>'}`;
  return pageHead('👥', 'المبدعون <span class="badge gold">جديد</span>', 'اكتشف أصحاب البثوث على نوفا ستريم: من يبث الآن، والأكثر مشاهدة، والمبدعون الجدد. القوائم توضيحية حتى إطلاق حسابات المستخدمين.')
    + `<div class="tabs">${[['liveNow', '🔴 البثوث المباشرة الآن'], ['topWeek', '🏆 الأكثر مشاهدة'], ['newOnes', '✨ مبدعون جدد'], ['allOnes', '👥 كل المبدعين']]
        .map(([id, t]) => `<button class="tab" onclick="document.getElementById('${id}').scrollIntoView({behavior:'smooth'})">${t}</button>`).join('')}</div>`
    + sec('liveNow', '🔴 البثوث المباشرة الآن', live)
    + sec('topWeek', '🏆 الأكثر مشاهدة هذا الأسبوع', [...CREATORS].sort((a, b) => b[3] - a[3]).slice(0, 4))
    + sec('newOnes', '✨ مبدعون جدد', CREATORS.slice(4))
    + sec('allOnes', '👥 كل المبدعين', CREATORS);
}

/* ================= alert editor ================= */
let editorState = { img: null, name: '', strength: 45, feather: 35, despill: 70, key: null, view: 'after', bg: 'checker' };
function pageEditor() {
  return pageHead('🪄', 'محرر الأليرتات', 'أزل خلفية صورتك أو فيديوك واحصل على ملف شفاف جاهز للأليرتات. كل شي يصير في متصفحك، وملفك ما يطلع من جهازك أبداً.')
    + `<div class="card">
      <div class="grid g2" style="align-items:center">
        <div style="text-align:center;padding:22px" id="dropZone">
          <span style="font-size:62px">📤</span>
          <h2 style="font-size:27px;font-weight:900;margin:10px 0 6px">اسحب الملف إلى هنا</h2>
          <p class="muted">أو اختره من جهازك. نتعرف على لون الخلفية تلقائياً، ولا تحتاج إلى أي إعداد.</p>
          <label class="btn cyan" style="margin-top:16px;padding:14px 34px">اختر ملفاً
            <input type="file" accept="image/*,video/*" class="hidden" onchange="editorLoad(this.files[0])"></label>
          <div style="margin-top:13px"><button class="btn ghost sm" onclick="editorDemo()">ليس لديك ملف؟ جرّب صورة تجريبية</button></div>
          <div class="row" style="justify-content:center;margin-top:18px">
            <span class="badge cyanb">🎬 فيديو MP4 / MOV / WebM / GIF</span>
            <span class="badge pinkb">🖼️ صورة PNG / JPG / WebP</span>
          </div>
        </div>
        <div>
          <div class="previewbox checker" style="height:340px;display:grid;place-items:center" id="editorPreview">
            <div style="text-align:center;padding:20px"><span style="font-size:74px">✦</span>
            <p style="font-weight:900;font-size:19px;text-shadow:0 2px 10px #000">قبل / بعد</p>
            <p class="muted">اسحب الخط لترى الفرق — الخلفية الشطرنجية تعني الشفافية</p></div>
          </div>
          <p class="muted" style="text-align:center;margin-top:9px" id="editorMeta">بانتظار ملفك…</p>
        </div>
      </div>
      <div id="editorControls" class="hidden" style="margin-top:22px">
        <div class="grid g3">
          ${[['strength', 'قوة الإزالة', 'كم نبتعد عن لون الخلفية قبل ما نعتبره جزءاً من العنصر'],
             ['feather', 'نعومة الحواف', 'تدرّج ناعم على حدود العنصر حتى ما تبين مقصوصة'],
             ['despill', 'تنظيف لون الأطراف', 'إزالة انعكاس لون الخلفية عن حواف العنصر']]
            .map(([k, label, hint]) => `<div class="field"><label>${label}: <span id="ed_${k}_v">${editorState[k]}</span></label>
              <input type="range" min="0" max="100" value="${editorState[k]}" oninput="editorState.${k}=+this.value;document.getElementById('ed_${k}_v').textContent=this.value;editorRender()">
              <p class="hint">${hint}</p></div>`).join('')}
        </div>
        <div class="row">
          <span style="font-weight:800">خلفية المعاينة:</span>
          ${[['checker', 'شفاف'], ['#000', 'أسود'], ['#fff', 'أبيض'], ['stream', 'بث تجريبي']]
            .map(([v, t]) => `<button class="tab ${editorState.bg === v ? 'active' : ''}" onclick="editorState.bg='${v}';editorRender();go('editor')">${t}</button>`).join('')}
          <span class="spacer" style="flex:1"></span>
          <button class="btn" onclick="editorExport()">⬇️ تصدير PNG شفاف</button>
        </div>
        <p class="muted" style="margin-top:10px">التصدير مفتوح لك كصاحب الموقع. الفيديو: صدّر إطاراً شفافاً هنا، والفيديو الشفاف الكامل WebM يأتي مع مرحلة الربط.</p>
      </div>
    </div>
    <div class="grid g3" style="margin-top:18px">
      ${[['🎯', 'تعرّف تلقائي على الخلفية', 'نكتشف لون الخلفية من حواف الصورة ونزيله فوراً بدون أي إعداد.'],
         ['✂️', 'حواف نظيفة بلا هالة', 'تنعيم وتنظيف لون الأطراف حتى يندمج العنصر مع بثك طبيعياً.'],
         ['🔒', 'خصوصيتك محفوظة', 'المعالجة كلها في متصفحك. ملفك ما ينرفع لأي خادم.']]
        .map(([i, t, d]) => `<div class="card"><span style="font-size:34px">${i}</span><h3 style="margin:9px 0 5px">${t}</h3><p class="muted">${d}</p></div>`).join('')}
    </div>`;
}
function editorLoad(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) { toast('حالياً جرّب صورة — معالجة الفيديو إطاراً بإطار تأتي قريباً'); return; }
  const img = new Image();
  img.onload = () => { editorState.img = img; editorState.name = file.name; editorState.key = null; go('editor'); editorRender(); };
  img.src = URL.createObjectURL(file);
}
function editorDemo() {
  const c = document.createElement('canvas'); c.width = 640; c.height = 480;
  const x = c.getContext('2d');
  x.fillStyle = '#00b140'; x.fillRect(0, 0, 640, 480);
  const g = x.createRadialGradient(290, 190, 30, 320, 240, 190);
  g.addColorStop(0, '#c4b5fd'); g.addColorStop(.55, '#8b5cf6'); g.addColorStop(1, '#1e1b4b');
  x.fillStyle = g; x.beginPath(); x.arc(320, 240, 150, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.font = '900 120px Cairo,Arial'; x.textAlign = 'center'; x.fillText('✦', 320, 285);
  x.font = '900 44px Cairo,Arial'; x.fillText('Nova', 320, 430);
  const img = new Image();
  img.onload = () => { editorState.img = img; editorState.name = 'nova-demo.png'; editorState.key = null; go('editor'); editorRender(); };
  img.src = c.toDataURL();
}
function editorProcess() {
  const img = editorState.img; if (!img) return null;
  const max = 900, scale = Math.min(1, max / Math.max(img.width, img.height));
  const w = Math.round(img.width * scale), h = Math.round(img.height * scale);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h);
  const data = x.getImageData(0, 0, w, h), px = data.data;
  if (!editorState.key) { // dominant border color
    const counts = {};
    const sample = (i) => { const k = [px[i] >> 4, px[i + 1] >> 4, px[i + 2] >> 4].join(','); counts[k] = (counts[k] || 0) + 1; };
    for (let i = 0; i < w; i += 4) { sample(i * 4); sample(((h - 1) * w + i) * 4); }
    for (let j = 0; j < h; j += 4) { sample(j * w * 4); sample((j * w + w - 1) * 4); }
    const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0].split(',').map(v => (+v << 4) + 8);
    editorState.key = best;
  }
  const [kr, kg, kb] = editorState.key;
  const inner = 30 + editorState.strength * 1.5, outer = inner + 20 + editorState.feather * 2.2;
  const despill = editorState.despill / 100;
  for (let i = 0; i < px.length; i += 4) {
    const dr = px[i] - kr, dg = px[i + 1] - kg, db = px[i + 2] - kb;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);
    let a = dist <= inner ? 0 : dist >= outer ? 255 : Math.round((dist - inner) / (outer - inner) * 255);
    px[i + 3] = Math.min(px[i + 3], a);
    if (a > 0 && a < 255) { // despill fringe toward neutral
      px[i] += (128 - px[i]) * despill * (1 - a / 255);
      px[i + 1] += (128 - px[i + 1]) * despill * (1 - a / 255);
      px[i + 2] += (128 - px[i + 2]) * despill * (1 - a / 255);
    }
  }
  x.putImageData(data, 0, 0);
  return c;
}
function editorRender() {
  const box = $('#editorPreview'); if (!box || !editorState.img) return;
  const c = editorProcess(); if (!c) return;
  editorState.canvas = c;
  box.className = 'previewbox' + (editorState.bg === 'checker' ? ' checker' : '');
  box.style.background = editorState.bg === 'checker' ? '' :
    editorState.bg === 'stream' ? 'linear-gradient(150deg,#312e81,#0e7490 60%,#9d2468)' : editorState.bg;
  box.innerHTML = `<img src="${c.toDataURL()}" style="max-width:92%;max-height:92%;object-fit:contain" alt="النتيجة الشفافة">`;
  $('#editorControls')?.classList.remove('hidden');
  $('#editorMeta').textContent = `✅ وجدنا لون الخلفية وأزلناه — ${editorState.name} · ${editorState.img.width}×${editorState.img.height}`;
}
function editorExport() {
  const c = editorState.canvas || editorProcess(); if (!c) return toast('اختر ملفاً أولاً');
  const a = document.createElement('a');
  a.download = (editorState.name || 'nova-alert').replace(/\.[^.]+$/, '') + '-transparent.png';
  a.href = c.toDataURL('image/png'); a.click();
  toast('⬇️ نزل ملفك الشفاف — جاهز للأليرتات');
}

/* ================= layout (رتّب بثك) ================= */
const LAYOUTS = [
  ['moon', 'قمر الأحلام', 'لطيف', 1, 'linear-gradient(170deg,#1e1b4b,#7c3aed 55%,#f27bb5)', '🌙'],
  ['fire', 'مجرّة النار', 'تحديات', 1, 'linear-gradient(170deg,#450a0a,#dc2626 55%,#f59e0b)', '🔥'],
  ['storm', 'عاصفة البرق', 'ألعاب', 1, 'linear-gradient(170deg,#082f49,#0369a1 55%,#22d3ee)', '⚡'],
  ['rose', 'أميرة الورد', 'لطيف', 1, 'linear-gradient(170deg,#500724,#db2777 55%,#f9a8d4)', '🌹'],
  ['cyber', 'سايبر أرينا', 'ألعاب', 1, 'linear-gradient(170deg,#022c22,#0f766e 50%,#22d3ee)', '🤖'],
  ['crystal', 'قصر الكريستال', 'فخم', 0, 'linear-gradient(170deg,#172554,#2563eb 55%,#a5f3fc)', '💎'],
  ['galaxycrown', 'تاج المجرّة', 'فخم', 0, 'linear-gradient(170deg,#2e1065,#6d28d9 55%,#e8b64c)', '👑'],
  ['lion', 'الأسد الملكي', 'دردشة', 0, 'linear-gradient(170deg,#451a03,#b45309 55%,#f6d365)', '🦁'],
  ['sea', 'بحر الكنز', 'رياضة', 0, 'linear-gradient(170deg,#042f2e,#0d9488 55%,#5eead4)', '🌊'],
  ['ramadan', 'فانوس رمضان', 'موسمي', 0, 'linear-gradient(170deg,#052e16,#15803d 50%,#e8b64c)', '🏮'],
];
let layoutFilter = 'الكل';
function pageLayout() {
  const cats = ['الكل', 'لطيف', 'ألعاب', 'دردشة', 'رياضة', 'تحديات', 'موسمي', 'فخم'];
  const list = LAYOUTS.filter(l => layoutFilter === 'الكل' || l[2] === layoutFilter);
  return pageHead('🎨', 'رتّب بثك', 'تصاميم كاملة للبث العمودي تتفاعل مع الهدايا، مع محرّر احترافي ورابط واحد. 10 تصاميم أسطورية: 5 متحركة و5 ثابتة.',
      '<span class="badge gold">👑 للمشتركين — وكل التصاميم مشمولة باشتراك صاحب الموقع</span>')
    + `<div class="card" style="display:flex;gap:22px;align-items:center;flex-wrap:wrap;margin-bottom:20px;background:linear-gradient(130deg,rgba(46,16,101,.75),rgba(8,47,73,.75));border-color:rgba(232,182,76,.5)">
        <div style="flex:1;min-width:260px"><span class="badge gold">⭐ تصميم الأسبوع</span>
          <h2 style="font-size:34px;font-weight:900;margin:10px 0 6px">قمر الأحلام 🌙</h2>
          <p class="muted">نجوم تتلألأ وبريق يتناثر حول كاميرتك، ويتفاعل مع كل هدية توصلك.</p>
          <button class="btn" style="margin-top:14px" onclick="layoutCustomize('moon')">خصّص قمر الأحلام</button></div>
        <div class="layoutpreview" style="width:190px;border-radius:16px;background:${LAYOUTS[0][4]}">
          <span style="position:absolute;top:10px;font-size:30px">🌙✨</span><div class="center">كاميرتك هنا</div>
          <span style="position:absolute;bottom:10px;font-weight:900;text-shadow:0 2px 8px #000">قمر الأحلام</span></div>
      </div>
    <div class="tabs">${cats.map(c => `<button class="tab ${layoutFilter === c ? 'active' : ''}" onclick="layoutFilter='${c}';go('layout')">${c}</button>`).join('')}
      <span class="spacer" style="flex:1"></span>
      <input placeholder="🔍 ابحث عن تصميم" oninput="layoutSearch(this.value)" style="min-width:210px"></div>
    <div class="grid g3" id="layoutGrid">${list.map(layoutCard).join('') || '<div class="card empty">لا تصاميم بهذا التصنيف</div>'}</div>`;
}
function layoutCard([id, name, cat, anim, bg, icon]) {
  const fav = settings.favLayouts.includes(id);
  return `<div class="card layoutcard">
    <div class="layoutpreview" style="background:${bg}">
      <span class="badge gold" style="position:absolute;top:11px;inset-inline-start:11px">جديد</span>
      ${cat === 'موسمي' ? '<span class="badge green" style="position:absolute;top:11px;inset-inline-end:46px">موسمي</span>' : ''}
      ${anim ? '<span class="badge cyanb" style="position:absolute;bottom:44px;inset-inline-start:11px">متحرك</span>' : ''}
      <button class="iconbtn" style="position:absolute;top:8px;inset-inline-end:8px;background:rgba(5,9,15,.55)" onclick="layoutFav('${id}')">${fav ? '❤️' : '🤍'}</button>
      <span style="position:absolute;top:34px;font-size:42px;filter:drop-shadow(0 6px 16px rgba(0,0,0,.6))">${icon}</span>
      <div class="center">شفاف — بثك يظهر هنا</div>
      <span style="position:absolute;bottom:12px;font-weight:900;font-size:18px;text-shadow:0 2px 10px #000">${name}</span>
    </div>
    <div style="padding:15px">
      <div class="row" style="justify-content:space-between"><b style="font-size:17px">${name}</b><span class="badge">${cat}</span></div>
      ${settings.appliedLayout === id ? '<p style="margin-top:8px"><span class="badge green">✅ مُطبَّق على بثك</span></p>' : ''}
      <button class="btn" style="width:100%;margin-top:13px" onclick="layoutCustomize('${id}')">خصّص</button>
    </div></div>`;
}
function layoutSearch(q) {
  const list = LAYOUTS.filter(l => l[1].includes(q.trim()));
  $('#layoutGrid').innerHTML = list.map(layoutCard).join('') || '<div class="card empty">لا نتائج مطابقة</div>';
}
function layoutFav(id) {
  const i = settings.favLayouts.indexOf(id);
  i >= 0 ? settings.favLayouts.splice(i, 1) : settings.favLayouts.push(id);
  saveSettings(); go('layout');
}
function layoutCustomize(id) {
  const l = LAYOUTS.find(x => x[0] === id);
  openModal('خصّص: ' + l[1], `
    <div class="grid g2">
      <div class="layoutpreview" style="border-radius:16px;background:${l[4]};max-height:520px">
        <span style="position:absolute;top:16px;font-size:46px">${l[5]}</span>
        <div class="center">كاميرتك هنا</div>
        <span id="layNamePrev" style="position:absolute;bottom:16px;font-weight:900;font-size:20px;text-shadow:0 2px 10px #000">${esc(settings.workspace)}</span>
      </div>
      <div>
        <div class="field"><label>اسم البث</label><input value="${esc(settings.workspace)}" oninput="document.getElementById('layNamePrev').textContent=this.value;settings.workspace=this.value;saveSettings()"></div>
        <div class="field"><label>شكل البث</label><select><option>كاميرا + شاشة لعبة</option><option>كاميرا كاملة</option><option>كاميرا صغيرة + لعبة كبيرة</option><option>دردشة</option><option>تحديات PK</option><option>شاشة اللعبة فقط</option></select></div>
        <div class="field"><label>قوة الحركة</label><select><option>هادئ</option><option selected>عادي</option><option>قوي</option></select></div>
        ${['إطار الكاميرا', 'التعليقات', 'هدف البث', 'لوحة الصدارة', 'شريط السوشل ميديا', 'تنبيه الهدايا']
          .map(t => `<div class="row" style="justify-content:space-between;padding:8px 0;border-bottom:1px solid rgba(30,52,72,.6)">
            <b>${t}</b><span class="switch"><input type="checkbox" checked onchange="toast('${t}: '+(this.checked?'ظاهر':'مخفي'))"><i></i></span></div>`).join('')}
        <div class="row" style="margin-top:18px">
          <button class="btn" onclick="settings.appliedLayout='${id}';saveSettings();closeModal();go('layout');toast('✅ طُبّق تصميم ${l[1]} على بثك')">تطبيق التصميم</button>
          <button class="btn ghost" onclick="copyText('${overlayUrl('scene', { design: settings.design, target: settings.goalTarget })}',this)">نسخ رابط البث</button>
          <button class="btn ghost" onclick="closeModal()">إلغاء</button>
        </div>
      </div>
    </div>`);
}

/* ================= scene ================= */
const SCENE_WIDGETS = [
  ['الألعاب والتحديات', ['عجلة الحظ', 'عجلة الإقصاء', 'سباق الهدايا', 'معركة الهدايا', 'عداد التكبيس', 'عداد الوقت', 'شريط التقدم', 'استطلاع رأي', 'توقعات', 'تحدي الهدف', 'صندوق الهدايا', 'تذكرة الحظ', 'هدية عشوائية']],
  ['التنبيهات والتفاعل', ['تنبيهات الهدايا', 'تنبيهات التبرعات', 'إشعارات المتابعين', 'التعليقات', 'الترحيب بالداخلين', 'القارئ الصوتي', 'أسئلة الجمهور', 'رسائل الشات', 'بوت شات', 'ردود تلقائية']],
  ['الأهداف واللوحات', ['هدف القلب', 'هدف الإعجابات', 'هدف المتابعة', 'هدف الهدايا', 'هدف التبرعات', 'أقوى الداعمين', 'أقوى المعجبين', 'أقوى المشاركين', 'أقوى المتحدثين', 'آخر التبرعات', 'آخر الهدايا', 'أحدث المتابعين', 'أحدث الإعجابات']],
  ['الهوية والتواصل', ['أيقونات التواصل', 'بطاقة المنشئ', 'شريط الهدايا', 'شريط الأخبار', 'ساعة البث', 'الطقس', 'العملات الرقمية', 'الأسهم', 'أذكار وآيات', 'رمضان', 'العد التنازلي', 'لوحة المعلومات', 'روابط QR', 'الإجراءات', 'معرض الأليرتات', 'إضافات', 'رتّب بثك']],
];
let sceneSel = -1;
function sceneWidgets() {
  if (!settings.sceneWidgets) settings.sceneWidgets = [
    { name: '🏆 أقوى المعجبين', x: 4, y: 6 }, { name: '💗 هدف القلب', x: 72, y: 8 },
    { name: '💬 التعليقات', x: 6, y: 62 }, { name: '✨ آخر التفاعلات', x: 70, y: 58 },
  ];
  return settings.sceneWidgets;
}
function pageScene() {
  const ws = sceneWidgets();
  return noticeBar() + pageHead('🧩', 'شاشة جمع الروابط', 'ابنِ مشهد بثك: أضف الودجت ورتّبها بالسحب، ثم استخدم رابط مشهد واحد في برنامج البث.',
      `<select onchange="toast('تم التبديل إلى '+this.value)">${[1, 2, 3, 4, 5].map(i => `<option>مشهد ${i}</option>`).join('')}</select>
       <button class="btn ghost" onclick="sceneDims()">1920 × 1080</button>
       <button class="btn" onclick="saveSettings();toast('✅ حُفظ المشهد')">حفظ</button>`)
    + `<div class="card">
      ${linkRow('🔗 رابط المشهد', overlayUrl('scene', { design: settings.design, target: settings.goalTarget }))}
      <div class="row" style="margin:12px 0">
        <button class="btn cyan" onclick="sceneAddDialog()">＋ إضافة ودجت</button>
        <button class="btn ghost" onclick="toast('صورة المعايرة تظهر داخل المحرر فقط لضبط المواضع')">📐 صورة المعايرة</button>
        <button class="btn ghost" onclick="sceneCenter()">🎯 توسيط الطبقة</button>
        <button class="btn ghost" onclick="sceneDelete()">🗑️ حذف الطبقة</button>
        <span class="muted">اسحب للتحريك · الطبقة الأعلى تظهر في المقدمة</span>
      </div>
      <div class="grid" style="grid-template-columns:1fr 240px">
        <div class="scenecanvas" id="sceneCanvas">
          ${ws.length ? ws.map((w, i) => `<div class="scenewidget ${i === sceneSel ? 'sel' : ''}" data-i="${i}"
              style="inset-inline-start:${w.x}%;top:${w.y}%">${esc(w.name)}</div>`).join('')
            : `<div class="empty" style="padding-top:12%"><span class="big">🧩</span><b style="font-size:20px;color:var(--text)">ابنِ مشهد بثّك</b>
               <p>أضف الودجت ورتّبها، ثم استخدم رابط المشهد في برنامج البث.</p></div>`}
        </div>
        <div>
          <h3>الطبقات <span class="badge cyanb">${ws.length}</span></h3>
          <p class="muted" style="margin-bottom:10px">الطبقة الأعلى تظهر في المقدمة</p>
          ${ws.length ? [...ws].reverse().map((w, ri) => { const i = ws.length - 1 - ri; return `
            <div class="listrow" style="cursor:pointer" onclick="sceneSel=${i};go('scene')">
              <span>⠿</span><b style="flex:1;font-size:13.5px">${esc(w.name)}</b>
              <button class="iconbtn" style="width:32px;height:32px;font-size:13px" onclick="event.stopPropagation();sceneSel=${i};sceneDelete()">🗑️</button>
            </div>`; }).join('')
            : '<p class="muted">أضف أول ودجت من زر ＋</p>'}
          <div class="field" style="margin-top:16px"><label>رابط لوحة الصدارة</label></div>
          ${linkRow('🏆 اللوحة', overlayUrl('boards', { type: settings.boardType, design: settings.design }))}
          ${linkRow('💬 التعليقات', overlayUrl('comments'))}
          ${linkRow('🎁 الأليرتات', overlayUrl('alerts', { design: settings.latestDesign }))}
        </div>
      </div>
      <p class="muted" style="margin-top:12px">في OBS: المصادر ← ＋ ← متصفح ← الصق رابط المشهد، العرض 1920 والارتفاع 1080. الخلفية شفافة تلقائياً.</p>
    </div>`;
}
function afterScene() {
  const canvas = $('#sceneCanvas'); if (!canvas) return;
  $$('.scenewidget').forEach(el => {
    el.addEventListener('pointerdown', e => {
      sceneSel = +el.dataset.i;
      $$('.scenewidget').forEach(x => x.classList.toggle('sel', +x.dataset.i === sceneSel));
      const r = canvas.getBoundingClientRect(), w = sceneWidgets()[sceneSel];
      const sx = e.clientX, sy = e.clientY, ox = w.x, oy = w.y;
      const move = ev => {
        w.x = Math.max(0, Math.min(88, ox - (ev.clientX - sx) / r.width * 100));
        w.y = Math.max(0, Math.min(88, oy + (ev.clientY - sy) / r.height * 100));
        el.style.insetInlineStart = w.x + '%'; el.style.top = w.y + '%';
      };
      const up = () => { saveSettings(); removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
    });
  });
}
function sceneAddDialog() {
  openModal('إضافة ودجت إلى المشهد', `
    <p class="muted" style="margin-bottom:14px">53 ودجت متاحاً — اضغط أي ودجت ليُضاف إلى مشهدك.</p>
    <input placeholder="🔍 ابحث عن ودجت" style="width:100%;margin-bottom:16px" oninput="sceneFilter(this.value)">
    <div id="sceneWidgetList">` +
    SCENE_WIDGETS.map(([cat, items]) => `<h3 style="margin:16px 0 10px">${cat}</h3>
      <div class="grid g4">${items.map(n => `<button class="designtile" data-wname="${n}" onclick="sceneAdd('${n}')">
        <span style="font-size:28px">✦</span><b>${n}</b></button>`).join('')}</div>`).join('') +
    `</div>`);
}
function sceneFilter(q) {
  let any = false;
  $$('#sceneWidgetList [data-wname]').forEach(b => {
    const show = b.dataset.wname.includes(q.trim()); b.style.display = show ? '' : 'none'; if (show) any = true;
  });
  if (!any) toast('لا توجد نتائج مطابقة');
}
function sceneAdd(name) {
  sceneWidgets().push({ name: '✦ ' + name, x: 38, y: 40 });
  sceneSel = sceneWidgets().length - 1; saveSettings(); closeModal(); go('scene');
  toast('أُضيف «' + name + '» إلى المشهد — اسحبه لمكانه');
}
function sceneDelete() {
  if (sceneSel < 0) return toast('اختر طبقة أولاً');
  sceneWidgets().splice(sceneSel, 1); sceneSel = -1; saveSettings(); go('scene');
}
function sceneCenter() {
  if (sceneSel < 0) return toast('اختر طبقة أولاً');
  Object.assign(sceneWidgets()[sceneSel], { x: 42, y: 42 }); saveSettings(); go('scene');
}
function sceneDims() {
  openModal('إعدادات المشهد', `
    <div class="field"><label>اسم المشهد</label><input value="مشهد 1"></div>
    <div class="field"><label>أبعاد المشهد</label>
      <div class="tabs">${['1920×1080', '1080×1920', '1280×720', '1080×1080'].map((d, i) =>
        `<button class="tab ${i === 0 ? 'active' : ''}" onclick="toast('الأبعاد: ${d}')">${d}</button>`).join('')}</div></div>
    <button class="btn" onclick="closeModal();toast('✅ طُبّقت الأبعاد')">تطبيق الأبعاد</button>`);
}

/* ================= actions ================= */
function pageActions() {
  const list = settings.actions;
  return noticeBar() + pageHead('⚡', 'الإجراءات', 'ماذا يحدث عند كل حدث في بثك: تنبيه، صوت، قراءة صوتية، رسالة شات أو أليرت فيديو.',
      '<button class="btn" onclick="actionDialog()">＋ إجراء جديد</button>')
    + `<div class="tabs">${['الكل', 'مفعّلة', 'معطّلة', 'هدايا', 'تعليقات', 'متابعة'].map((t, i) =>
        `<button class="tab ${i === 0 ? 'active' : ''}" onclick="toast('تصفية: ${t}')">${t}</button>`).join('')}
       <span class="spacer" style="flex:1"></span><input placeholder="🔍 ابحث في الإجراءات" oninput="actionSearch(this.value)"></div>
    <div id="actionList">${list.length ? `<div class="grid g2">${list.map((a, i) => `
      <div class="card"><div class="row" style="justify-content:space-between">
        <h3 style="margin:0">⚡ ${esc(a.name)}</h3>
        <span class="switch"><input type="checkbox" ${a.on ? 'checked' : ''} onchange="settings.actions[${i}].on=this.checked;saveSettings()"><i></i></span></div>
        <p class="muted" style="margin:9px 0">الحدث: ${esc(a.event)} · ${esc(a.text || '')}</p>
        <div class="row">
          <button class="btn ghost sm" onclick="testEvent('${a.kind || 'gift'}')">▶️ تجربة</button>
          <button class="btn danger sm" onclick="settings.actions.splice(${i},1);saveSettings();go('actions')">حذف</button>
        </div></div>`).join('')}</div>`
      : `<div class="card empty"><span class="big">⚡</span><b style="font-size:20px;color:var(--text)">لا إجراءات بعد</b>
         <p>أنشئ أول إجراء وخلّي بثك يتفاعل وحده مع كل هدية ومتابعة.</p>
         <button class="btn" style="margin-top:16px" onclick="actionDialog()">أنشئ أول إجراء</button></div>`}
    </div>
    <div class="card" style="margin-top:18px"><h3>🧪 جرّب الأحداث على بثك الآن</h3>
      <p class="muted" style="margin-bottom:12px">هذه الأزرار ترسل أحداثاً تجريبية حقيقية عبر الخادم إلى كل الأوفرلايات المفتوحة.</p>
      <div class="row">${[['like', '❤️ لايك'], ['gift', '🎁 هدية'], ['follow', '➕ متابعة'], ['share', '↗️ مشاركة'], ['comment', '💬 تعليق'], ['heartme', '💗 أحبني'], ['subscribe', '👑 اشتراك']]
        .map(([k, t]) => `<button class="btn ghost" onclick="testEvent('${k}')">${t}</button>`).join('')}</div></div>`;
}
function actionSearch(q) {
  $$('#actionList .card').forEach(c => c.style.display = c.textContent.includes(q.trim()) ? '' : 'none');
}
function actionDialog(prefill) {
  const p = prefill || {};
  openModal('إنشاء إجراء جديد', `
    <div class="grid g2">
      <div>
        <div class="field"><label>اسم الإجراء</label><input id="actName" value="${esc(p.name || '')}" placeholder="مثال: شكر الهدايا الكبيرة"></div>
        <div class="field"><label>نوع الحدث</label><select id="actEvent">
          ${['هدية', 'تعليق يحتوي كلمة', 'متابعة جديدة', 'إعجاب', 'مشاركة', 'دخول مشاهد', 'اشتراك مجتمع', 'تبرع', 'أمر شات', 'كل حدث']
            .map(e => `<option ${p.event === e ? 'selected' : ''}>${e}</option>`).join('')}</select></div>
        <div class="field"><label>الحد الأدنى للعملات</label><input id="actCoins" type="number" value="0"></div>
        <div class="field"><label>الكلمة المفتاحية / الأمر</label><input id="actWord" placeholder="مثال: !discord"></div>
        <div class="field"><label>فترة التهدئة (ثوانٍ)</label><input type="number" value="0"></div>
      </div>
      <div>
        <div class="field"><label>ماذا يحدث؟</label>
          ${['إظهار تنبيه', 'تشغيل صوت', 'قراءة صوتية', 'إرسال رسالة شات', 'تشغيل فيديو / أليرت', 'إضافة نقاط']
            .map((t, i) => `<label class="row" style="padding:6px 0;font-weight:700"><input type="checkbox" ${i < 2 ? 'checked' : ''} style="width:19px;height:19px;accent-color:var(--cyan)">${t}</label>`).join('')}
        </div>
        <div class="field"><label>نص التنبيه</label><input id="actText" value="${esc(p.text || '{user} أرسل {gift} بقيمة {coins} عملة 🎁')}">
          <p class="hint">المتغيرات: {user} اسم المشاهد · {gift} الهدية · {coins} العملات</p></div>
        <div class="field"><label>رسالة الشات</label><input placeholder="شكراً {user} 💙"></div>
        <div class="row" style="justify-content:space-between"><b>مفعّل</b>
          <span class="switch"><input type="checkbox" id="actOn" checked><i></i></span></div>
      </div>
    </div>
    <div class="row" style="margin-top:18px">
      <button class="btn" onclick="actionSave()">حفظ الإجراء</button>
      <button class="btn ghost" onclick="testEvent('gift')">▶️ تجربة</button>
      <button class="btn ghost" onclick="closeModal()">إلغاء</button>
    </div>`);
}
function actionSave() {
  const name = $('#actName').value.trim() || 'إجراء بدون اسم';
  settings.actions.push({ name, event: $('#actEvent').value, text: $('#actText').value, on: $('#actOn').checked, kind: 'gift' });
  saveSettings(); closeModal(); go('actions'); toast('✅ حُفظ الإجراء «' + name + '»');
}
async function testEvent(kind) { await post('/api/test-event', { kind }); toast('▶️ أُرسل حدث تجريبي إلى الأوفرلايات'); }

/* ================= alert gallery ================= */
const ALERT_CATS = [['all', 'الكل'], ['gifts', 'هدايا'], ['follows', 'متابعات'], ['likes', 'إعجابات'], ['donation', 'دونيشن'], ['vip', 'VIP'], ['ramadan', 'رمضان'], ['vip-ramadan', 'VIP رمضان'], ['anime', 'أنمي']];
let galleryTab = 'all', galleryCat = 'all';
function pageGallery() {
  return pageHead('🎬', 'معرض الأليرتات', 'أليرتات يرفعها صاحب الموقع فقط، وتتصفحها وتستخدمها في بثك. المعرض يبدأ فارغاً حتى يرفع صاحب الموقع أول أليرت.',
      '<button class="btn" onclick="alertUploadDialog()">⬆️ رفع أليرت (صاحب الموقع)</button>')
    + `<div class="tabs">
        <button class="tab ${galleryTab === 'all' ? 'active' : ''}" onclick="galleryTab='all';go('gallery')">كل الأليرتات</button>
        <button class="tab ${galleryTab === 'mine' ? 'active' : ''}" onclick="galleryTab='mine';go('gallery')">مكتبتي</button>
      </div>
      <div class="tabs">${ALERT_CATS.map(([id, t]) =>
        `<button class="tab ${galleryCat === id ? 'active' : ''}" onclick="galleryCat='${id}';go('gallery')">${t}<span class="cnt">0</span></button>`).join('')}</div>
      <div class="card empty"><span class="big">🎬</span>
        <b style="font-size:21px;color:var(--text)">${galleryTab === 'mine' ? 'مكتبتك فارغة' : 'المعرض فارغ حالياً'}</b>
        <p>${galleryTab === 'mine' ? 'الأليرتات التي تستخدمها من المعرض تظهر هنا.' : 'صاحب الموقع لم يرفع أي أليرت بعد. ارفع أول أليرت وسيظهر هنا للجميع.'}</p>
        <div class="row" style="justify-content:center;margin-top:17px">
          <button class="btn" onclick="alertUploadDialog()">⬆️ رفع أليرت</button>
          <button class="btn ghost" onclick="go('editor')">🪄 افتح محرر الأليرتات</button>
          <button class="btn ghost" onclick="testEvent('gift')">▶️ تجربة تنبيه هدية</button>
        </div>
      </div>
      <div class="card" style="margin-top:18px"><h3>🎁 رابط تنبيهات البث</h3>
        <p class="muted">حتى يمتلئ المعرض، تنبيهات الهدايا والمتابعة تعمل الآن بهذا الرابط الشفاف:</p>
        ${linkRow('🎁 الأليرتات', overlayUrl('alerts', { design: settings.latestDesign }))}
      </div>`;
}
function alertUploadDialog() {
  openModal('رفع أليرت — صاحب الموقع فقط', `
    <div class="field"><label>ملف الأليرت (فيديو أو صورة بخلفية شفافة)</label>
      <input type="file" accept="video/*,image/*" onchange="toast(this.files[0]?'اخترت: '+this.files[0].name:'')">
      <p class="hint">WebM / MP4 / MOV / GIF / PNG حتى 12MB. لخلفية شفافة نظيفة مرّر الملف على محرر الأليرتات أولاً.</p></div>
    <div class="grid g2">
      <div class="field"><label>اسم الأليرت</label><input placeholder="مثال: انفجار النجوم"></div>
      <div class="field"><label>التصنيف</label><select>${ALERT_CATS.slice(1).map(([, t]) => `<option>${t}</option>`).join('')}</select></div>
      <div class="field"><label>النوع</label><select><option>مجاني</option><option>VIP</option></select></div>
      <div class="field"><label>مدة العرض (ثوانٍ)</label><input type="number" value="5"></div>
    </div>
    <div class="field"><label>الوصف</label><textarea rows="2" placeholder="وصف قصير يظهر في المعرض"></textarea></div>
    <div class="row"><button class="btn" onclick="closeModal();toast('نشر الأليرتات للجميع يحتاج تخزين ملفات على الخادم — مرحلة الربط التالية. المعرض يبقى فارغاً حتى ذلك الحين كما طلبت.')">نشر في المعرض</button>
    <button class="btn ghost" onclick="closeModal()">إلغاء</button></div>`);
}

/* ================= addons ================= */
const ADDONS = [
  ['➕', 'المتابعة', 'تنبيه أنيق عند كل متابعة جديدة.', 'latest'], ['🎁', 'آخر الهدايا', 'آخر هدية وصلتك بإطار متحرك.', 'latest'],
  ['👥', 'أحدث المتابعين', 'قائمة أحدث من تابعوك مباشرة.', 'latest'], ['❤️', 'أحدث الإعجابات', 'آخر من كبّس على بثك باسمه وصورته.', 'latest'],
  ['👋', 'الترحيب بالداخلين', 'رحّب بكل مشاهد يدخل بثك.', 'addons'], ['👑', 'أقوى الداعمين', 'لوحة مصغرة لأقوى داعميك.', 'boards'],
  ['🔥', 'أقوى المعجبين', 'لوحة مصغرة لأقوى المكبّسين.', 'boards'], ['🔗', 'أيقونات التواصل', 'حساباتك الاجتماعية على الشاشة.', 'social'],
  ['💬', 'شريط التعليقات', 'تعليقات جمهورك بشريط متحرك.', 'comments'],
];
function pageAddons() {
  return noticeBar() + pageHead('🧱', 'إضافات البث <span class="badge gold">جديد</span>', 'ودجت جاهزة تضيفها لبثك برابط واحد: ترحيب، أحدث التفاعلات، لوحات مصغرة وأيقونات تواصل.')
    + `<div class="tabs">${['الكل', 'أحدث التفاعلات', 'لوحات', 'أهداف', 'تنبيهات', 'تواصل'].map((t, i) =>
        `<button class="tab ${i === 0 ? 'active' : ''}" onclick="toast('تصفية: ${t}')">${t}</button>`).join('')}
       <span class="spacer" style="flex:1"></span><input placeholder="🔍 ابحث في الإضافات"></div>
    <div class="grid g3">${ADDONS.map(([i, t, d, target]) => `
      <div class="card">
        <div class="previewbox checker" style="height:170px;display:grid;place-items:center">
          <div style="text-align:center">${frameHTML({ name: 'سارة' }, 92, settings.latestDesign)}
          <b style="text-shadow:0 2px 9px #000">${t}</b></div><span class="wm">Nova Stream</span>
        </div>
        <h3 style="margin-top:14px">${i} ${t}</h3><p class="muted">${d}</p>
        ${linkRow('الرابط', overlayUrl(target === 'boards' ? 'boards' : target === 'comments' ? 'comments' : 'latest', { design: settings.latestDesign }))}
        <div class="row">
          <button class="btn ghost sm" onclick="go('${target}')">⚙️ إعدادات</button>
          <button class="btn ghost sm" onclick="testEvent('follow')">▶️ تجربة</button>
        </div>
      </div>`).join('')}</div>`;
}

/* ================= ramadan ================= */
const ADHKAR = [
  'سُبْحَانَ اللهِ وَبِحَمْدِهِ', 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ', 'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ',
  'أَسْتَغْفِرُ اللهَ الْعَظِيمَ', 'لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ',
  'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي', 'حَسْبُنَا اللهُ وَنِعْمَ الْوَكِيلُ',
];
let dhikrIdx = 0, ramadanTab = 'adhkar';
function pageRamadan() {
  const tabs = `<div class="tabs">
    <button class="tab ${ramadanTab === 'adhkar' ? 'active' : ''}" onclick="ramadanTab='adhkar';go('ramadan')">📿 أذكار البث</button>
    <button class="tab ${ramadanTab === 'addons' ? 'active' : ''}" onclick="ramadanTab='addons';go('ramadan')">🌙 إضافات رمضان</button></div>`;
  if (ramadanTab === 'addons') {
    return pageHead('🌙', 'رمضان والأذكار <span class="badge gold">جديد</span>', 'إضافات رمضانية لبثك: عدّاد رمضان، وقت الإفطار، فانوس وهلال متحركان.') + tabs
      + `<div class="grid g2">${[['⏳', 'عدّاد رمضان', 'كم تبقّى على رمضان أو على الإفطار.'], ['🌅', 'وقت الإفطار', 'عدّ تنازلي لأذان المغرب في مدينتك.'],
          ['🏮', 'فانوس رمضان', 'فانوس مضيء يتدلّى على طرف الشاشة.'], ['🌙', 'هلال رمضان', 'هلال ونجوم تتلألأ فوق بثك.']]
          .map(([i, t, d]) => `<div class="card">
            <div class="previewbox" style="height:190px;display:grid;place-items:center;background:linear-gradient(160deg,#052e16,#0b2a1a 60%,#3a2a05)">
              <span style="font-size:72px;filter:drop-shadow(0 0 22px rgba(232,182,76,.8))">${i}</span><span class="wm">Nova Stream</span></div>
            <h3 style="margin-top:14px">${t}</h3><p class="muted">${d}</p>
            ${linkRow('الرابط', overlayUrl('scene', { design: settings.design }))}
            <button class="btn ghost sm" onclick="toast('إعدادات ${t} تُحفظ مع مشهدك')">⚙️ إعدادات</button>
            <button class="btn ghost sm" onclick="toast('▶️ معاينة ${t} في الرابط أعلاه')">▶️ تجربة</button>
          </div>`).join('')}</div>
      <div class="card" style="margin-top:18px"><div class="grid g3">
        <div class="field"><label>تاريخ بداية رمضان</label><input type="date"></div>
        <div class="field"><label>المدينة</label><input placeholder="مثال: دمشق"></div>
        <div class="field"><label>إظهار وقت الإفطار</label>
          <span class="switch"><input type="checkbox" checked><i></i></span></div>
      </div><button class="btn" onclick="toast('✅ حُفظت إعدادات رمضان')">حفظ التغييرات</button></div>`;
  }
  return pageHead('🌙', 'رمضان والأذكار <span class="badge gold">جديد</span>', 'شريط أذكار يتناوب على بثك بهدوء، من أذكار عامة وصباح ومساء وآيات.') + tabs
    + `<div class="card">
        <div class="previewbox" style="background:linear-gradient(150deg,#052e16,#0a2e22 55%,#132a12)">
          <div class="dhikrbar" id="dhikrText">📿 ${ADHKAR[dhikrIdx]}</div>
          <span class="wm">Nova Stream · أذكار البث</span>
        </div>
        ${linkRow('🔗 رابط شريط الأذكار', overlayUrl('comments'))}
        <div class="grid g3" style="margin-top:16px">
          <div class="field"><label>تصنيف الأذكار</label><select><option>أذكار عامة</option><option>أذكار الصباح</option><option>أذكار المساء</option><option>آيات</option></select></div>
          <div class="field"><label>مدة عرض الذكر (ثوانٍ)</label><input type="range" min="3" max="30" value="8"></div>
          <div class="field"><label>الفاصل بين الأذكار (ثوانٍ)</label><input type="range" min="0" max="60" value="15"></div>
          <div class="field"><label>حجم الخط</label><input type="range" min="16" max="44" value="27" oninput="document.getElementById('dhikrText').style.fontSize=this.value+'px'"></div>
          <div class="field"><label>لون النص</label><input type="color" value="#f6d365" oninput="document.getElementById('dhikrText').style.color=this.value"></div>
          <div class="field"><label>إظهار المصدر / الحركة</label>
            <div class="row"><span class="switch"><input type="checkbox" checked><i></i></span><span class="muted">المصدر</span>
            <span class="switch"><input type="checkbox" checked><i></i></span><span class="muted">الحركة</span></div></div>
        </div>
        <div class="row"><button class="btn" onclick="toast('✅ حُفظت إعدادات الأذكار')">حفظ التغييرات</button>
        <button class="btn ghost" onclick="dhikrIdx=(dhikrIdx+1)%${ADHKAR.length};go('ramadan')">الذكر التالي ↻</button></div>
      </div>`;
}
function afterRamadan() {
  clearInterval(window._dhikrTimer);
  window._dhikrTimer = setInterval(() => {
    const el = $('#dhikrText'); if (!el) return clearInterval(window._dhikrTimer);
    dhikrIdx = (dhikrIdx + 1) % ADHKAR.length;
    el.style.opacity = 0;
    setTimeout(() => { el.textContent = '📿 ' + ADHKAR[dhikrIdx]; el.style.opacity = 1; el.style.transition = 'opacity .6s'; }, 450);
  }, 8000);
}

/* ================= gift gallery ================= */
const GIFTS = [
  ['🌹', 'وردة', 'Rose', 1], ['🎵', 'تيك توك', 'TikTok', 1], ['👍', 'GG', 'GG', 1],
  ['🍦', 'آيس كريم', 'Ice Cream Cone', 1], ['💗', 'قلب أحبني', 'Heart Me', 1],
  ['🫰', 'قلب الأصابع', 'Finger Heart', 5], ['🌺', 'روزا', 'Rosa', 10],
  ['🧴', 'عطر', 'Perfume', 20], ['🍩', 'دونات', 'Doughnut', 30],
  ['🦢', 'رافعة ورقية', 'Paper Crane', 99], ['🧢', 'قبعة', 'Cap', 99],
  ['👑', 'تاج صغير', 'Little Crown', 99], ['🫶', 'قلب اليد', 'Hand Heart', 100],
  ['🎊', 'كونفيتي', 'Confetti', 100], ['🕶️', 'نظارة شمسية', 'Sunglasses', 199],
  ['🐶', 'كورغي', 'Corgi', 299], ['🥊', 'قفازات ملاكمة', 'Boxing Gloves', 299],
  ['💸', 'مسدس المال', 'Money Gun', 500], ['🦢', 'بجعة', 'Swan', 699],
  ['🌌', 'مجرة', 'Galaxy', 1000], ['🎆', 'ألعاب نارية', 'Fireworks', 1088],
  ['🐋', 'غوص الحوت', 'Whale Diving', 2150], ['🏍️', 'دراجة نارية', 'Motorcycle', 2988],
  ['🐱', 'ليون القط', 'Leon the Kitten', 4888], ['✈️', 'طائرة خاصة', 'Private Jet', 4888],
  ['🏎️', 'سيارة رياضية', 'Sports Car', 4999], ['🪐', 'بين النجوم', 'Interstellar', 10000],
  ['🦅', 'صقر', 'Falcon', 10999], ['🌍', 'كوكب', 'Planet', 15000],
  ['🏰', 'قلعة الخيال', 'Castle Fantasy', 20000], ['🔥', 'العنقاء', 'Phoenix', 25999],
  ['🦁', 'أسد', 'Lion', 29999], ['🐳', 'سام الحوت', 'Sam the Whale', 30000],
  ['⚡', 'زيوس', 'Zeus', 34000], ['⭐', 'نجوم تيك توك', 'TikTok Stars', 39999],
  ['🦄', 'بيغاسوس', 'Pegasus', 42999], ['🌠', 'كون تيك توك', 'TikTok Universe', 44999],
];
let giftQuery = '', giftBarCount = 5;
function giftBarHTML() {
  const shown = GIFTS.slice(4, 4 + giftBarCount);
  const prog = [[10, 10], [5, 10], [0, 8], [3, 3], [1, 4], [2, 6], [7, 12], [0, 5]];
  return shown.map(([icon, name, , coins], i) => {
    const [cur, max] = prog[i % prog.length], pct = Math.round(cur / max * 100);
    return `<div class="card giftcard" style="padding:14px 8px">
      <span class="gicon">${icon}</span><b>${name}</b>
      <div class="muted">🪙 ${fmt(coins)}</div>
      <div class="progress" style="margin:9px 4px 5px"><i style="width:${pct}%"></i></div>
      <small class="muted">${cur} / ${max}</small></div>`;
  }).join('');
}
function pageGifts() {
  const list = GIFTS.filter(g => !giftQuery || g[1].includes(giftQuery) || g[2].toLowerCase().includes(giftQuery.toLowerCase()));
  return noticeBar() + pageHead('🎁', 'معرض الهدايا', 'معرض صاحب البث الأصلي، بهداياه وداعميه من TikTok. صمّم شريط الهدايا اللي يظهر على بثك وتقدّم كل هدية نحو هدفها.')
    + `<div class="card">
        <div class="row" style="justify-content:space-between">
          <h3 style="margin:0">معاينة شريط البث</h3>
          <div class="row"><button class="tab active">أفقي</button>
          <button class="tab" onclick="toast('الشريط العمودي يظهر على طرف الشاشة في الأوفرلاي')">عمودي</button>
          ${demoBadge}</div>
        </div>
        <div class="previewbox" style="margin-top:15px;padding:18px">
          <div class="grid" style="grid-template-columns:repeat(auto-fit,minmax(128px,1fr))" id="giftBar">${giftBarHTML()}</div>
          <span class="wm">Nova Stream</span>
        </div>
        <div class="row" style="justify-content:center;margin-top:13px">
          <button class="btn ghost sm" onclick="toast('المجموعة السابقة')">⏮️ المجموعة السابقة</button>
          <span class="badge cyanb">1 / 2</span>
          <button class="btn ghost sm" onclick="toast('إيقاف حركة الشريط')">⏸️ إيقاف الحركة</button>
          <button class="btn ghost sm" onclick="toast('المجموعة التالية')">المجموعة التالية ⏭️</button>
        </div>
        ${linkRow('🔗 رابط معرض الهدايا', overlayUrl('alerts', { design: settings.latestDesign }))}
        <h3 style="margin-top:20px">تصميم الشريط</h3>
        <div class="grid g3">
          <div class="field"><label>إظهار عنوان المعرض</label><span class="switch"><input type="checkbox"><i></i></span></div>
          <div class="field"><label>طريقة الحركة</label><select><option>مجموعات متتابعة</option><option>قرص دوّار</option></select></div>
          <div class="field"><label>لون الإضاءة</label><select><option>ذهب ساتاني</option><option>أزرق قطبي</option><option>بنفسجي ملكي</option></select></div>
          <div class="field"><label>لون التوهّج</label><input type="color" value="#edca83"></div>
          <div class="field"><label>سرعة الحركة</label><input type="range" min="25" max="200" value="100"></div>
          <div class="field"><label>الهدايا المعروضة</label><select><option>كل الهدايا</option><option>غير المكتملة</option><option>المكتملة</option></select></div>
          <div class="field"><label>الهدايا الظاهرة: <span id="giftCountV">${giftBarCount}</span></label>
            <input type="range" min="3" max="8" value="${giftBarCount}" oninput="giftBarCount=+this.value;document.getElementById('giftCountV').textContent=this.value;document.getElementById('giftBar').innerHTML=giftBarHTML()"></div>
          <div class="field"><label>مدة عرض المجموعة (ثوانٍ)</label><input type="range" min="3" max="20" value="6"></div>
          <div class="field"><label>حجم الشريط</label><input type="range" min="50" max="150" value="100"></div>
        </div>
        <div class="row"><label class="row" style="font-weight:800"><input type="checkbox" checked style="width:19px;height:19px;accent-color:var(--cyan)">الحركة</label>
        <button class="btn" onclick="toast('✅ حُفظ تصميم شريط الهدايا')">حفظ التغييرات</button></div>
      </div>
      <div class="row" style="margin:24px 0 15px">
        <h2 style="font-size:23px;font-weight:900;flex:1">كل هدايا TikTok <span class="badge gold">${GIFTS.length} هدية</span></h2>
        <input placeholder="🔍 ابحث عن هدية" value="${esc(giftQuery)}" oninput="giftQuery=this.value;go('gifts');const i=document.querySelector('[placeholder*=ابحث]');i.focus();i.setSelectionRange(i.value.length,i.value.length)">
      </div>
      <div class="giftgrid">${list.map(([icon, name, en, coins]) => `
        <div class="card giftcard" onclick="toast('${name} — 🪙 ${fmt(coins)} عملة. تظهر في الأليرتات ولوحات الداعمين تلقائياً.')">
          <span class="gicon">${icon}</span><b>${name}</b>
          <div class="muted" dir="ltr">${en}</div>
          <span class="badge gold" style="margin-top:7px">🪙 ${fmt(coins)}</span>
        </div>`).join('') || '<div class="card empty">لا هدايا مطابقة</div>'}</div>
      <p class="muted" style="margin-top:16px">أسماء الهدايا وقيمها بالعملات كما هي على TikTok. الهدايا الحقيقية التي تصلك أثناء البث تُحسب فوراً في لوحات الداعمين وأهداف الهدايا.</p>`;
}

/* ================= supporters ================= */
function supporterRows(type, designId) {
  const { list, demo } = boardData(type);
  return list.slice(0, 10).map((u, i) => plateHTML(u, i + 1, list[0]?.value || 1, designId, type)).join('')
    + (demo ? '<p class="muted" style="text-align:center;margin-top:8px">بيانات توضيحية — تتبدل بأسماء داعميك الحقيقيين عند ربط البث</p>' : '');
}
function pageSupporters() {
  const d = settings.design;
  return noticeBar() + pageHead('👑', 'تصنيف الداعمين', 'أقوى داعميك ومعجبيك ومشاركيك يتصدّرون بثك بتصميمك المختار، ويتحدثون لحظة بلحظة من أحداث البث الحقيقية.')
    + `<div class="grid" style="grid-template-columns:1.15fr .85fr" id="supGrid">
      <div>
        <div class="card">
          <h3>⚙️ إعدادات التصنيف</h3>
          <div class="grid g2">
            <div class="field"><label>التصنيف</label><select onchange="settings.boardType=this.value;saveSettings();go('supporters')">
              <option value="gifts" ${settings.boardType === 'gifts' ? 'selected' : ''}>دعم بالعملات</option>
              <option value="likes" ${settings.boardType === 'likes' ? 'selected' : ''}>إعجابات</option>
              <option value="shares" ${settings.boardType === 'shares' ? 'selected' : ''}>مشاركات</option></select></div>
            <div class="field"><label>الفترة</label><select><option>كل الوقت</option><option>جلسة</option><option>يوم</option><option>أسبوع</option><option>شهر</option></select>
              <p class="hint">اليومي والأسبوعي والشهري بتوقيت UTC، والأسبوع يبدأ الاثنين.</p></div>
            <div class="field"><label>عدد المراكز</label><input type="range" min="1" max="10" value="10"></div>
            <div class="field"><label>الخط</label><select><option>Cairo</option><option>Amiri</option><option>Tajawal</option><option>Almarai</option><option>Rubik</option><option>Changa</option><option>El Messiri</option></select></div>
            <div class="field"><label>اللون الرئيسي</label><div class="row"><input type="color" value="#22d3ee">
              <button class="btn ghost sm" onclick="toast('استُعيدت ألوان التصميم الأصلية')">استعادة ألوان التصميم</button></div></div>
            <div class="field"><label>اتجاه العرض</label><select><option>الصورة يمين</option><option>الصورة يسار</option></select></div>
            <div class="field"><label>شكل العرض</label><select onchange="settings.boardShape=this.value;saveSettings();go('supporters')">
              <option value="list" ${settings.boardShape === 'list' ? 'selected' : ''}>قائمة</option>
              <option value="podium" ${settings.boardShape === 'podium' ? 'selected' : ''}>منصّة 2-1-3</option></select></div>
            <div class="field"><label>حركة الدخول</label><select><option>تتويج الأول</option><option>تجميع الشظايا</option><option>دخول متداخل سريع</option><option>العرض الحالي</option></select></div>
          </div>
          <div class="field"><label>التصميم الحالي: ${esc(designById(d).name)}</label>
            <div class="row">${DESIGNS.slice(0, 8).map(x =>
              `<button class="designtile ${x.id === d ? 'sel' : ''}" style="width:118px" onclick="settings.design='${x.id}';saveSettings();go('supporters')">
                <span class="thumb checker" style="height:56px"><img src="/assets/${x.img}" alt=""></span><b>${x.name}</b></button>`).join('')}
              <button class="btn ghost" onclick="go('boards')">كل التصاميم الـ22 ←</button></div></div>
          <div class="row">
            <button class="btn" onclick="toast('✅ حُفظت إعدادات تصنيف الداعمين')">حفظ</button>
            <button class="btn ghost" onclick="go('supporters')">إلغاء تغييرات</button>
            <button class="btn ghost" onclick="settings.design='royalgold';settings.boardShape='list';saveSettings();go('supporters')">افتراضي</button>
          </div>
        </div>
        <div class="card" style="margin-top:18px">
          <h3>📋 قائمة الداعمين</h3>
          <div class="row" style="margin-bottom:12px">
            <input placeholder="🔍 ابحث عن داعم" style="flex:1">
            <button class="btn ghost" onclick="toast('الداعمون يُضافون تلقائياً من أحداث بثك الحقيقية')">＋ إضافة</button>
            <button class="btn amber" onclick="post('/api/reset').then(()=>toast('♻️ صُفّرت جلسة الداعمين'))">إعادة تعيين</button>
          </div>
          <div id="supList">${supporterRows(settings.boardType, d)}</div>
        </div>
      </div>
      <div class="card" style="align-self:start">
        <h3>معاينة ورابط OBS</h3>
        ${linkRow('🔗 الرابط', overlayUrl('boards', { type: settings.boardType, design: d }))}
        <div class="previewbox checker" style="padding:18px 14px;display:flex;flex-direction:column;gap:9px;align-items:center" id="supPreview">
          ${settings.boardShape === 'podium' ? boardPreviewHTML(settings.boardType, d, 'podium') : supporterRows(settings.boardType, d)}
        </div>
        <div class="row" style="margin-top:14px">
          <button class="btn ghost sm" onclick="testEvent('gift')">▶️ تجربة هدية</button>
          <button class="btn ghost sm" onclick="toggleMock()">${S && S.mock ? '⏹️ إيقاف المحاكاة' : '🧪 محاكاة'}</button>
        </div>
      </div>
    </div>`;
}

/* ================= leaderboards ================= */
const BOARDS = [
  ['likes', 'تصنيف الإعجابات', '❤️', 0], ['gifts', 'تصنيف الهدايا', '🎁', 1],
  ['shares', 'تصنيف المشاركات', '↗️', 1], ['likes', 'تصنيف اللايكات والهدايا', '❤️🪙', 1],
  ['gifts', 'أفضل 10 داعمين', '👑', 1],
];
let boardDesignIdx = [0, 4, 8, 12, 17];
function pageBoards() {
  const boys = DESIGNS.filter(d => d.g === 'boys').length, girls = DESIGNS.filter(d => d.g === 'girls').length;
  const f = settings.boardFilter;
  return noticeBar() + pageHead('🏆', 'لوحات الصدارة <span class="badge gold">جديد</span>',
      'خمس لوحات مستقلة بروابط OBS خاصة، ومكتبة 22 تصميماً أسطورياً من صورك وفيديوهاتك وتصاميم نوفا.')
    + `<div class="row" style="margin-bottom:18px">
        <b>طابع التصميم:</b>
        ${[['all', `▦ الكل (${DESIGNS.length})`], ['boys', `♂ شبابي (${boys})`], ['girls', `♀ أنثوي (${girls})`]]
          .map(([id, t]) => `<button class="tab ${f === id ? 'active' : ''}" onclick="settings.boardFilter='${id}';saveSettings();go('boards')">${t}</button>`).join('')}
        <span class="spacer" style="flex:1"></span>
        <label class="row" style="font-weight:800">التلاشي والعودة التدريجية
          <span class="switch"><input type="checkbox" ${settings.fadeOn ? 'checked' : ''} onchange="settings.fadeOn=this.checked;saveSettings();go('boards')"><i></i></span></label>
        <select onchange="settings.fadeDir=this.value;saveSettings()" ${settings.fadeOn ? '' : 'disabled'}>
          ${[['lr', 'من اليسار لليمين'], ['rl', 'من اليمين لليسار'], ['tb', 'من الأعلى للأسفل'], ['bt', 'من الأسفل للأعلى'], ['fade', 'تلاشي بمكانه']]
            .map(([v, t]) => `<option value="${v}" ${settings.fadeDir === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <select onchange="settings.fadeSecs=+this.value;saveSettings()" ${settings.fadeOn ? '' : 'disabled'}>
          ${[3, 5, 10].map(v => `<option value="${v}" ${settings.fadeSecs === v ? 'selected' : ''}>كل ${v} ثوانٍ</option>`).join('')}</select>
        ${settings.fadeOn ? '' : '<span class="badge pinkb">الحركة متوقفة نهائياً</span>'}
      </div>
    <div class="grid g2">${BOARDS.map(([type, title, icon, paid], bi) => {
      const pool = DESIGNS.filter(d => f === 'all' || d.g === f);
      const d = pool[boardDesignIdx[bi] % pool.length] || DESIGNS[0];
      const url = overlayUrl('boards', { type, design: d.id });
      return `<div class="boardcard">
        <header><span style="font-size:23px">${icon}</span><h3>${title}</h3>
          ${paid ? '<span class="badge gold">👑 اشتراك</span>' : '<span class="badge green">مجاني</span>'}
          <span class="spacer" style="flex:1"></span><span class="badge cyanb">${esc(d.name)}</span></header>
        <div class="previewbox boardpreview" id="boardPrev${bi}">
          <button class="arrowbtn prev" onclick="boardCycle(${bi},-1)" aria-label="التصميم السابق">›</button>
          <button class="arrowbtn next" onclick="boardCycle(${bi},1)" aria-label="التصميم التالي">‹</button>
          ${boardPreviewHTML(type, d.id, settings.boardShape)}
        </div>
        <div class="linkrow" style="margin-top:14px">
          <button class="iconbtn" title="إعدادات اللوحة" onclick="boardSettings(${bi},'${type}','${title}')">🎚️</button>
          <button class="btn amber sm" onclick="post('/api/reset').then(()=>toast('♻️ أُعيد تعيين ${title}'))">إعادة تعيين</button>
          <input readonly value="${esc(url)}" onclick="this.select()">
          <button class="btn cyan sm" onclick="copyText('${esc(url)}',this)">نسخ</button>
        </div>
      </div>`;
    }).join('')}
      <div class="boardcard" style="display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:12px">
        <span style="font-size:52px">🎨</span>
        <h3 style="font-size:21px">مكتبة التصاميم: ${DESIGNS.length} تصميماً</h3>
        <p class="muted">شبابي ${boys} · أنثوي ${girls}<br>أشرطة ملكية، أشرطة تعبئة، إطارات من صورك، ومتحركان من فيديوهاتك.</p>
        <button class="btn" onclick="designLibraryDialog()">تصفّح المكتبة كاملة</button>
      </div>
    </div>`;
}
function boardCycle(bi, dir) {
  const pool = DESIGNS.filter(d => settings.boardFilter === 'all' || d.g === settings.boardFilter);
  boardDesignIdx[bi] = (boardDesignIdx[bi] + dir + pool.length) % pool.length;
  go('boards');
}
function designLibraryDialog() {
  const f = settings.boardFilter;
  const pool = DESIGNS.filter(d => f === 'all' || d.g === f);
  openModal(`مكتبة تصاميم اللوحات (${pool.length})`, `
    <div class="tabs">${[['all', 'الكل'], ['boys', '♂ شبابي'], ['girls', '♀ أنثوي']]
      .map(([id, t]) => `<button class="tab ${f === id ? 'active' : ''}" onclick="settings.boardFilter='${id}';saveSettings();designLibraryDialog()">${t}</button>`).join('')}</div>
    <div class="grid g3">${pool.map(d => `
      <button class="designtile ${settings.design === d.id ? 'sel' : ''}" onclick="settings.design='${d.id}';saveSettings();closeModal();go('boards');toast('اخترت تصميم ${esc(d.name)}')">
        <span class="thumb checker">${d.img ? `<img src="/assets/${d.img}" alt="${esc(d.name)}">` : '<span style="font-size:52px">💗</span>'}</span>
        <b>${esc(d.name)}</b>
        <span class="badges">${d.badges.map(b => `<span class="badge ${b === 'متحرك' ? 'cyanb' : 'gold'}">${b}</span>`).join('')}
        <span class="badge">${d.g === 'boys' ? '♂ شبابي' : '♀ أنثوي'}</span></span>
      </button>`).join('')}</div>`);
}
function boardSettings(bi, type, title) {
  const pool = DESIGNS;
  const cur = pool[boardDesignIdx[bi] % pool.length];
  openModal('إعدادات ' + title, `
    <div class="grid g2">
      <div>
        <div class="tabs">${[['all', 'الكل'], ['boys', '♂ شبابي'], ['girls', '♀ أنثوي']]
          .map(([id, t]) => `<button class="tab ${settings.boardFilter === id ? 'active' : ''}" onclick="settings.boardFilter='${id}';saveSettings();boardSettings(${bi},'${type}','${title}')">${t}</button>`).join('')}</div>
        <div class="grid g2" style="max-height:430px;overflow-y:auto;padding-inline-end:4px">
          ${pool.filter(d => settings.boardFilter === 'all' || d.g === settings.boardFilter).map(d => `
            <button class="designtile ${cur.id === d.id ? 'sel' : ''}" onclick="boardDesignIdx[${bi}]=${pool.indexOf(d)};boardSettings(${bi},'${type}','${title}')">
              <span class="thumb checker">${d.img ? `<img src="/assets/${d.img}" alt="">` : '<span style="font-size:46px">💗</span>'}</span>
              <b>${esc(d.name)}</b>${cur.id === d.id ? '<span class="badge green">✓ مختار</span>' : ''}
            </button>`).join('')}
        </div>
      </div>
      <div>
        <div class="previewbox boardpreview" style="height:300px">${boardPreviewHTML(type, cur.id, settings.boardShape)}</div>
        <div class="grid g2" style="margin-top:16px">
          <div class="field"><label>التصنيف</label><select><option>دعم بالعملات</option><option>إعجابات</option><option>مشاركات</option></select></div>
          <div class="field"><label>الفترة</label><select><option>كل الوقت</option><option>جلسة</option><option>يوم</option><option>أسبوع</option><option>شهر</option></select></div>
          <div class="field"><label>عدد المراكز (1-10)</label><input type="range" min="1" max="10" value="10"></div>
          <div class="field"><label>الخط</label><select><option>Cairo</option><option>Amiri</option><option>Tajawal</option><option>Almarai</option><option>Rubik</option><option>Changa</option><option>El Messiri</option></select></div>
          <div class="field"><label>اللون الرئيسي</label><div class="row"><input type="color" value="#22d3ee">
            <button class="btn ghost sm" onclick="toast('استُعيدت ألوان التصميم')">استعادة ألوان التصميم</button></div></div>
          <div class="field"><label>اتجاه العرض</label><select><option>الصورة يمين</option><option>الصورة يسار</option></select></div>
          <div class="field"><label>شكل العرض</label><select onchange="settings.boardShape=this.value;saveSettings();boardSettings(${bi},'${type}','${title}')">
            <option value="list" ${settings.boardShape === 'list' ? 'selected' : ''}>قائمة</option>
            <option value="podium" ${settings.boardShape === 'podium' ? 'selected' : ''}>منصّة</option></select></div>
          <div class="field"><label>حركة الدخول</label><select><option>تتويج الأول</option><option>تجميع الشظايا</option><option>دخول متداخل سريع</option><option>العرض الحالي</option></select></div>
        </div>
        <details class="faq"><summary>إعدادات متقدمة</summary>
          <div class="grid g2" style="margin-top:12px">
            <div class="field"><label>حجم اللوحة</label><input type="range" min="50" max="150" value="100"></div>
            <div class="field"><label>شفافية الخلفية</label><input type="range" min="0" max="100" value="0"></div>
            <div class="field"><label>الحد الأدنى للقيمة</label><input type="number" value="0"></div>
            <div class="field"><label>إظهار القيم والتيجان</label>
              <div class="row"><span class="switch"><input type="checkbox" checked><i></i></span><span class="muted">القيم</span>
              <span class="switch"><input type="checkbox" checked><i></i></span><span class="muted">التيجان</span></div></div>
          </div></details>
        <div class="row" style="margin-top:16px">
          <button class="btn cyan" onclick="settings.design='${cur.id}';saveSettings();closeModal();go('boards');toast('✅ حُفظت إعدادات ${title}')">حفظ</button>
          <button class="btn ghost" onclick="closeModal()">إلغاء</button>
        </div>
      </div>
    </div>`);
}
function afterBoards() {
  clearInterval(window._fadeTimer);
  if (!settings.fadeOn) return;
  window._fadeTimer = setInterval(() => {
    if (route !== 'boards') return clearInterval(window._fadeTimer);
    $$('.boardpreview .plate, .boardpreview .podium .col').forEach((el, i) => {
      el.style.transition = 'opacity .7s ease, transform .7s ease';
      el.style.transitionDelay = (i % 5) * 130 + 'ms';
      el.style.opacity = '.18';
      const dir = settings.fadeDir;
      el.style.transform = dir === 'lr' ? 'translateX(-26px)' : dir === 'rl' ? 'translateX(26px)'
        : dir === 'tb' ? 'translateY(-20px)' : dir === 'bt' ? 'translateY(20px)' : 'scale(.97)';
      setTimeout(() => { el.style.opacity = '1'; el.style.transform = 'none'; }, 950 + (i % 5) * 130);
    });
  }, Math.max(3, settings.fadeSecs) * 1000);
}

/* ================= latest interactions ================= */
const LATEST_TYPES = [
  ['like', 'آخر لايك', '#e63950', '❤️'], ['follow', 'آخر متابعة', '#22b8e6', '➕'],
  ['gift', 'آخر هدية', '#e8b64c', '🎁'], ['share', 'آخر مشاركة', '#8b5cf6', '↗️'],
  ['comment', 'آخر تعليق', '#34d399', '💬'], ['subscribe', 'آخر مشترك', '#f27bb5', '👑'],
  ['viewer', 'آخر مشاهد', '#22d3ee', '👁️'],
];
function latestCardHTML([key, label, color, icon], i) {
  const u = S?.latest?.[key] || null;
  const demoNames = ['سارة النجوم', 'أحمد الملك', 'نورة القمر', 'خالد الأسطورة', 'ليان الورد', 'عمر الصقر', 'ريم البحر'];
  const name = u?.name || demoNames[i];
  const sub = key === 'gift' && u ? `${esc(u.giftName || 'هدية')} × ${u.count || 1}`
    : key === 'comment' && u ? esc(u.text || '')
    : u ? 'الآن في بثك' : 'بيانات توضيحية — بانتظار أول تفاعل';
  const d = designById(settings.latestDesign);
  return `<div class="card latestcard">
    <div class="row" style="justify-content:space-between;margin-bottom:12px">
      <h3 style="margin:0">${icon} ${label}</h3>
      <span class="badge cyanb">${esc(d.name)}</span>
    </div>
    <div class="previewbox checker" data-latest="${key}">
      <button class="arrowbtn prev" onclick="latestCycle(-1)">›</button>
      <button class="arrowbtn next" onclick="latestCycle(1)">‹</button>
      ${frameHTML(u || { name }, 168, settings.latestDesign)}
      <span class="evbadge" style="background:${color}">${icon} ${label}</span>
      <div class="bigname">${esc(name)}</div>
      <div class="muted" style="font-size:15px">${sub}</div>
      <span class="wm">Nova Stream</span>
    </div>
    <div class="linkrow" style="margin-top:13px">
      <input readonly value="${esc(overlayUrl('latest', { design: settings.latestDesign }))}" onclick="this.select()">
      <button class="btn cyan sm" onclick="copyText('${esc(overlayUrl('latest', { design: settings.latestDesign }))}',this)">نسخ الرابط</button>
    </div>
    <div class="row">
      <button class="btn ghost sm" onclick="latestSettings('${label}')">🎨 شكل البطاقة</button>
      <button class="btn ghost sm" onclick="latestSettings('${label}')">🖼️ ثيم الإطار</button>
      <button class="btn ghost sm" onclick="testEvent('${key === 'viewer' ? 'follow' : key}')">▶️ تجربة</button>
      <button class="btn amber sm" onclick="toast('أُعيد تعيين ${label}')">إعادة تعيين</button>
      <span class="badge">⏱️ يظهر كل ${key === 'like' ? 5 : 10} ثوانٍ</span>
    </div>
  </div>`;
}
function pageLatest() {
  return noticeBar() + pageHead('✨', 'آخر التفاعلات <span class="badge gold">جديد</span>',
      'سبع بطاقات مستقلة: آخر لايك ومتابعة وهدية ومشاركة وتعليق ومشترك ومشاهد، تظهر وتختفي دورياً بتلاشٍ ناعم وبأحدث اسم كل مرة.')
    + `<div class="card" style="margin-bottom:20px"><div class="row">
        <b>إطار البطاقات:</b>
        ${DESIGNS.filter(d => d.kind === 'frame').map(d =>
          `<button class="designtile ${settings.latestDesign === d.id ? 'sel' : ''}" style="width:104px" onclick="settings.latestDesign='${d.id}';saveSettings();go('latest')">
            <span class="thumb checker" style="height:64px">${d.img ? `<img src="/assets/${d.img}" alt="">` : '<span style="font-size:40px">💗</span>'}</span><b>${esc(d.name)}</b></button>`).join('')}
      </div></div>
    <div class="latestgrid">${LATEST_TYPES.map(latestCardHTML).join('')}</div>`;
}
function latestCycle(dir) {
  const frames = DESIGNS.filter(d => d.kind === 'frame');
  let i = frames.findIndex(d => d.id === settings.latestDesign);
  i = (i + dir + frames.length) % frames.length;
  settings.latestDesign = frames[i].id; saveSettings(); go('latest');
}
function latestSettings(label) {
  openModal('إعدادات ' + label, `
    <div class="grid g2">
      <div>
        <div class="field"><label>شكل البطاقة</label><select><option>شفاف</option><option>زجاجي</option><option>داكن صلب</option><option>متدرج</option><option>حبة</option><option>زوايا كبيرة</option><option>إطار نيون</option><option>شريط سفلي</option></select></div>
        <div class="field"><label>حجم البطاقة</label><input type="range" min="50" max="150" value="100"></div>
        <div class="field"><label>استدارة الزوايا</label><input type="range" min="0" max="40" value="18"></div>
        <div class="field"><label>عتامة الخلفية</label><input type="range" min="0" max="100" value="0"></div>
        <div class="field"><label>قوة التوهج</label><input type="range" min="0" max="100" value="55"></div>
      </div>
      <div>
        <div class="field"><label>لون الاسم / الوصف / الشارة / الظل</label>
          <div class="row"><input type="color" value="#ffffff"><input type="color" value="#8aa3b5"><input type="color" value="#e63950"><input type="color" value="#22d3ee"></div></div>
        <div class="field"><label>الخط</label><select><option>Cairo</option><option>Amiri</option><option>Tajawal</option><option>Almarai</option><option>Rubik</option><option>Changa</option><option>El Messiri</option><option>Arial</option><option>system-ui</option><option>Georgia</option></select></div>
        <div class="field"><label>حركة التحديث</label><select><option>انبثاق</option><option>انزلاق يمين</option><option>انزلاق أسفل</option><option>تلاشي</option><option>قلب ثلاثي</option><option>تكبير</option><option>بدون حركة</option></select></div>
        <div class="field"><label>إظهار وإخفاء دوري على الشاشة</label>
          <div class="row"><span class="switch"><input type="checkbox" checked><i></i></span>
          <select style="flex:1"><option>يظهر كل 5 ثوانٍ</option><option>يظهر كل 10 ثوانٍ</option><option>يظهر كل 15 ثانية</option><option>يظهر كل 30 ثانية</option></select>
          <select style="flex:1"><option>يبقى ظاهراً 3 ثوانٍ</option><option>يبقى ظاهراً 5 ثوانٍ</option><option>يبقى ظاهراً 10 ثوانٍ</option></select></div></div>
      </div>
    </div>
    <div class="row" style="margin-top:16px"><button class="btn" onclick="closeModal();toast('✅ حُفظت إعدادات ${label}')">حفظ</button>
    <button class="btn ghost" onclick="closeModal()">إلغاء</button></div>`);
}
function afterLatest() {
  clearInterval(window._latestTimer);
  let tick = 0;
  window._latestTimer = setInterval(() => {
    if (route !== 'latest') return clearInterval(window._latestTimer);
    tick++;
    $$('[data-latest]').forEach((el, i) => {
      const period = i === 0 ? 5 : 10;
      el.classList.toggle('faded', (tick + i * 2) % period >= (i === 0 ? 3 : 4));
    });
  }, 1000);
}

/* ================= analytics ================= */
const STORY_BGS = [
  ['نيون بنفسجي وأزرق', 'linear-gradient(170deg,#2e1065,#1e3a8a 60%,#0e7490)'],
  ['توهّج ذهبي فاخر', 'linear-gradient(170deg,#451a03,#92400e 55%,#e8b64c)'],
  ['وردي وسماوي حالم', 'linear-gradient(170deg,#831843,#db2777 55%,#38bdf8)'],
  ['سماوي وفيروزي', 'linear-gradient(170deg,#082f49,#0369a1 55%,#2dd4bf)'],
  ['أحمر وبرتقالي ناري', 'linear-gradient(170deg,#450a0a,#dc2626 55%,#fb923c)'],
  ['بنفسجي ملكي', 'linear-gradient(170deg,#3b0764,#7c3aed 60%,#c026d3)'],
  ['أخضر زمردي', 'linear-gradient(170deg,#022c22,#047857 60%,#34d399)'],
  ['وردي وذهبي', 'linear-gradient(170deg,#500724,#be185d 55%,#e8b64c)'],
  ['منتصف الليل الأزرق', 'linear-gradient(170deg,#020617,#172554 65%,#1d4ed8)'],
  ['أرجواني ووردي', 'linear-gradient(170deg,#4a044e,#a21caf 55%,#f472b6)'],
  ['كحلي وذهبي', 'linear-gradient(170deg,#0f172a,#1e3a8a 55%,#b45309)'],
  ['غروب مرجاني', 'linear-gradient(170deg,#431407,#ea580c 55%,#fda4af)'],
];
function storyRows(list, unit, color) {
  return list.slice(0, 3).map((u, i) => `
    <div class="storyrow"><b style="color:${color}">0${i + 1}</b>
      <img src="${esc(avatarOf(u))}" alt="">
      <b style="flex:1;font-size:14px">${esc(u.name)}</b>
      <span style="text-align:left"><b>${settings.hideCoins && unit === 'عملة' ? '•••' : fmt(u.value)}</b><br><small class="muted">${unit}</small></span>
    </div>`).join('');
}
function pageAnalytics() {
  const bg = STORY_BGS[settings.storyBg] || STORY_BGS[0];
  const gifters = boardData('gifts').list, likers = boardData('likes').list, sharers = boardData('shares').list;
  return pageHead('📊', 'تحليلات البث', 'راجع ملخّص الجلسة وخصّص صورة الشكر لجمهورك.', '<span class="badge gold">📱 القصة / 9:16</span>')
    + `<div class="grid" style="grid-template-columns:1.25fr .75fr" id="anaGrid">
      <div>
        <div class="card">
          <div class="row" style="justify-content:space-between"><h3 style="margin:0">📡 جلسة البث</h3><span class="badge cyanb">ملخّص الجلسة</span></div>
          <p class="muted" style="margin:12px 0">${S && S.connected
            ? `بثك متصل الآن @${esc(S.username || '')} — المشاهدات والدعم والإعجابات والمشاركات تتحدث أثناء البث، ويُحفظ آخر ملخّص عند الانتهاء.`
            : 'لا جلسات محفوظة بعد. بعد ربط بثك يُحفظ آخر ملخّص تلقائياً عند انتهاء البث، والصورة الحالية مثال تصميم. بث جديد يحذف الملخّص السابق.'}</p>
          <div class="grid g3">
            <div><div class="stat">${fmt(S?.viewerCount)}</div><div class="muted">المشاهدون الآن</div></div>
            <div><div class="stat">${fmt(S?.totalLikes)}</div><div class="muted">إجمالي الإعجابات</div></div>
            <div><div class="stat">${fmt(S?.goals?.coins)}</div><div class="muted">عملات الهدايا</div></div>
          </div>
          <button class="btn ghost" style="margin-top:15px" onclick="toggleMock()">${S && S.mock ? '⏹️ إيقاف المحاكاة' : '🧪 تجربة التصميم بمحاكاة'}</button>
        </div>
        <div class="card" style="margin-top:18px">
          <h3>💌 رسالتك إلى جمهورك</h3>
          <div class="row" style="margin:13px 0">
            <span style="width:52px;height:76px;border-radius:11px;background:${bg[1]};border:1px solid var(--border)"></span>
            <div style="flex:1"><b>خلفية صورة الشكر</b><p class="muted">${bg[0]}</p></div>
            <button class="btn ghost" onclick="storyBgDialog()">تغيير الخلفية</button>
          </div>
          <div class="field"><label>رسالة الشكر <span class="muted">(${settings.storyMsg.length}/90)</span></label>
            <input maxlength="90" value="${esc(settings.storyMsg)}" oninput="settings.storyMsg=this.value;saveSettings();document.getElementById('storyMsg').textContent=this.value"></div>
          <div class="field"><label>من يظهر في الصورة؟</label>
            ${[['👑 أفضل الداعمين', '#e8b64c'], ['❤️ نجوم الإعجابات', '#f27bb5'], ['↗️ أبطال المشاركات', '#22d3ee']]
              .map(([t, c]) => `<div class="row" style="justify-content:space-between;padding:9px 0;border-bottom:1px solid rgba(30,52,72,.6)">
                <label class="row" style="font-weight:800;color:${c}"><input type="checkbox" checked style="width:19px;height:19px;accent-color:var(--cyan)">${t}</label>
                <span class="row">${[3, 5, 10].map(n => `<button class="tab ${n === 3 ? 'active' : ''}" onclick="toast('توب ${n} في ${t}')">توب ${n}</button>`).join('')}</span></div>`).join('')}
          </div>
          <div class="row" style="justify-content:space-between;padding:9px 0"><b>إظهار إجمالي المشاهدات</b>
            <span class="switch"><input type="checkbox" ${settings.showViews ? 'checked' : ''} onchange="settings.showViews=this.checked;saveSettings();go('analytics')"><i></i></span></div>
          <div class="row" style="justify-content:space-between;padding:9px 0"><b>إخفاء أرقام العملات</b>
            <span class="switch"><input type="checkbox" ${settings.hideCoins ? 'checked' : ''} onchange="settings.hideCoins=this.checked;saveSettings();go('analytics')"><i></i></span></div>
          <p class="hint muted">إخفاء العملات يبقي الترتيب والأسماء ويخفي الأرقام فقط.</p>
          <button class="btn" style="width:100%;margin-top:14px" onclick="toast('✅ الإعدادات محفوظة')">الإعدادات محفوظة</button>
        </div>
      </div>
      <div>
        <div class="row" style="justify-content:center;margin-bottom:12px"><b>معاينة الصورة</b><span style="color:var(--cyan)">●</span>${demoBadge}</div>
        <div class="phone" id="storyPhone" style="background:${bg[1]}">
          <div class="row" style="justify-content:space-between"><b>✦ Nova Stream</b><span class="badge">معاينة تجريبية</span></div>
          <div style="text-align:center;margin:14px 0 8px">
            ${frameHTML({ name: 'نوفا' }, 104, 'crown')}
            <h3 style="margin-top:6px">${esc(S?.username || 'مستخدم تجريبي')}</h3>
            <p class="muted" dir="ltr">@${esc(S?.username || 'nova_demo')} · منشئ البث</p>
          </div>
          ${settings.showViews ? `<div class="storyrow" style="justify-content:center"><span>إجمالي المشاهدات</span><b style="font-size:19px">${fmt(S?.viewerCount || 71501)}</b></div>` : ''}
          <p id="storyMsg" style="text-align:center;font-weight:900;font-size:19px;margin:9px 0">${esc(settings.storyMsg)}</p>
          <b style="color:#e8b64c;margin:7px 0 6px">👑 أفضل الداعمين</b>${storyRows(gifters, 'عملة', '#e8b64c')}
          <b style="color:#f9a8d4;margin:7px 0 6px">❤️ نجوم الإعجابات</b>${storyRows(likers, 'إعجاب', '#f9a8d4')}
          <b style="color:#67e8f9;margin:7px 0 6px">↗️ أبطال المشاركات</b>${storyRows(sharers, 'مشاركة', '#67e8f9')}
          <p class="muted" style="text-align:center;margin-top:auto">✦ Nova Stream · نوفا ستريم</p>
        </div>
        <div class="row" style="justify-content:center;margin-top:16px">
          <button class="btn" onclick="storyDownload()">⬇️ تنزيل الصورة</button>
          <button class="btn ghost" onclick="storyQR()">📷 مشاركة عبر QR</button>
        </div>
        <p class="muted" style="text-align:center;margin-top:9px">PNG أصلي · 1080 × 1920 · جاهز للستوري</p>
        <details class="faq" style="margin-top:16px"><summary>عرض النتائج كنص</summary>
          <pre style="white-space:pre-wrap;font-family:inherit;line-height:2;margin-top:10px">${esc(
            'أفضل الداعمين:\n' + gifters.slice(0, 3).map((u, i) => `${i + 1}. ${u.name} — ${settings.hideCoins ? '•••' : fmt(u.value)} عملة`).join('\n') +
            '\n\nنجوم الإعجابات:\n' + likers.slice(0, 3).map((u, i) => `${i + 1}. ${u.name} — ${fmt(u.value)} إعجاب`).join('\n') +
            '\n\nأبطال المشاركات:\n' + sharers.slice(0, 3).map((u, i) => `${i + 1}. ${u.name} — ${fmt(u.value)} مشاركة`).join('\n'))}</pre>
        </details>
      </div>
    </div>`;
}
function storyBgDialog() {
  openModal('خلفية صورة الشكر', `<div class="grid g4">${STORY_BGS.map(([name, bg], i) => `
    <button class="designtile ${settings.storyBg === i ? 'sel' : ''}" onclick="settings.storyBg=${i};saveSettings();closeModal();go('analytics')">
      <span class="thumb" style="height:150px;background:${bg}"><span style="font-size:34px">✦</span></span>
      <b>${name}</b>${settings.storyBg === i ? '<span class="badge green">✓</span>' : ''}
    </button>`).join('')}</div>`);
}
function storyDownload() {
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 500, 1920);
  g.addColorStop(0, '#2e1065'); g.addColorStop(.55, '#1e3a8a'); g.addColorStop(1, '#0e7490');
  x.fillStyle = g; x.fillRect(0, 0, 1080, 1920);
  x.fillStyle = '#fff'; x.textAlign = 'center';
  x.font = '900 64px Cairo,Arial'; x.fillText('✦ Nova Stream', 540, 150);
  x.font = '900 92px Cairo,Arial'; x.fillText(settings.storyMsg || 'شكراً لدعمكم', 540, 330);
  const drawList = (title, list, unit, y0, color) => {
    x.fillStyle = color; x.font = '900 54px Cairo,Arial'; x.fillText(title, 540, y0);
    x.fillStyle = '#fff'; x.font = '800 48px Cairo,Arial';
    list.slice(0, 3).forEach((u, i) => x.fillText(`${i + 1}. ${u.name} — ${fmt(u.value)} ${unit}`, 540, y0 + 95 + i * 85));
  };
  drawList('👑 أفضل الداعمين', boardData('gifts').list, 'عملة', 560, '#e8b64c');
  drawList('❤️ نجوم الإعجابات', boardData('likes').list, 'إعجاب', 1020, '#f9a8d4');
  drawList('↗️ أبطال المشاركات', boardData('shares').list, 'مشاركة', 1480, '#67e8f9');
  x.font = '800 42px Cairo,Arial'; x.fillText('Nova Stream · نوفا ستريم', 540, 1830);
  const a = document.createElement('a'); a.download = 'nova-stream-story.png'; a.href = c.toDataURL('image/png'); a.click();
  toast('⬇️ نزلت صورة الشكر 1080×1920');
}
function storyQR() {
  const url = location.origin;
  openModal('مشاركة عبر QR', `<div style="text-align:center">
    <img alt="QR" style="width:250px;height:250px;border-radius:16px;background:#fff;padding:12px"
      src="https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(url)}">
    <p class="muted" style="margin:14px 0">امسح الرمز لفتح Nova Stream على أي جهاز</p>
    ${linkRow('الرابط', url)}</div>`);
}

/* ================= room / music (desktop) ================= */
function desktopCard(icon, title, desc, btn) {
  return pageHead(icon, title, desc)
    + `<div class="card empty" style="padding:70px 24px">
        <span class="big" style="font-size:84px">🖥️</span>
        <b style="font-size:25px;color:var(--text)">${btn}</b>
        <p style="max-width:560px;margin:12px auto 22px">${desc}</p>
        <button class="btn" onclick="go('scene')">تصفّح أدوات الاستوديو</button>
      </div>`;
}
const pageRoom = () => desktopCard('🖥️', 'غرفة إدارة البث',
  'تحكّم ببثّك من شاشة واحدة: التعليقات والتنبيهات والأهداف ولوحات الصدارة. الغرفة الكاملة تعمل على الحاسوب مع تطبيق نوفا المكتبي (مرحلة لاحقة)، وحالياً تدير كل شي من أقسام الاستوديو هنا.',
  'الغرفة تعمل على الحاسوب');
const pageMusic = () => desktopCard('🎵', 'مشغل الموسيقى',
  'المشغل يعمل على الحاسوب مع تطبيق نوفا المكتبي (مرحلة لاحقة) حتى تبقى الموسيقى شغالة حتى لو أغلقت المتصفح. حالياً جرّب القارئ الصوتي وأدوات التفاعل.',
  'المشغل يعمل على الحاسوب');

/* ================= challenges & games ================= */
const CHALLENGES = [
  ['⚔️', 'مواجهة الداعمين', 'فريقان يتنافسان بالهدايا حتى نهاية الجولة.', 'هدايا'],
  ['🎡', 'عجلة الإقصاء', 'أسماء تدور وتُقصى واحداً تلو الآخر.', 'عجلة'],
  ['🏁', 'سباق الهدايا', 'سيارات تتقدم مع كل هدية حتى خط النهاية.', 'هدايا'],
  ['🛡️', 'معركة الفرق', 'جمهورك ينقسم لفريقين بالتعليقات والهدايا.', 'فرق'],
  ['🎯', 'تحدي الهدف', 'هدف جماعي بعدّاد وتنبيه عند الاكتمال.', 'فرق'],
  ['🎁', 'صندوق الحظ', 'صندوق يفتح عند هدف الهدايا ويكشف الفائز.', 'عجلة'],
];
const GAMES = [
  ['🔢', 'لعبة التخمين', 'خمّن الرقم في التعليقات واربح.', 'تخمين', 'عدد اللاعبين مفتوح · جولة 3 دقائق'],
  ['🐎', 'سباق الخيول', 'خيول تتسابق بدعم الجمهور.', 'سباق', '8 خيول · جولة دقيقتان'],
  ['🎡', 'عجلة الحظ', 'دوّر العجلة واختر فائزاً من جمهورك.', 'عجلة', 'عدد اللاعبين مفتوح · فوري'],
  ['⚔️', 'معركة الهدايا', 'فريقان وهدايا تحسم المعركة.', 'فرق', 'فريقان · جولة 5 دقائق'],
  ['🗺️', 'صيد الكنز', 'تلميحات في التعليقات وكنز مخفي.', 'تخمين', 'عدد اللاعبين مفتوح · 10 دقائق'],
  ['❤️', 'تحدي الإعجابات', 'سباق تكبيس ضد الوقت.', 'سباق', 'الكل · جولة دقيقة'],
];
function gameCards(list, kind) {
  return `<div class="grid g3">${list.map(([i, t, d, cat, meta], idx) => `
    <div class="card">
      <div class="previewbox" style="height:190px;display:grid;place-items:center;background:linear-gradient(150deg,rgba(139,92,246,.4),rgba(34,211,238,.18))">
        <span style="font-size:76px;filter:drop-shadow(0 10px 22px rgba(0,0,0,.6))">${i}</span>
        ${idx % 2 ? '<span class="badge gold" style="position:absolute;top:11px;inset-inline-start:11px">👑 اشتراك</span>' : ''}
        <span class="wm">Nova Stream</span>
      </div>
      <h3 style="margin-top:14px">${t}</h3><p class="muted">${d}</p>
      ${meta ? `<p class="muted">👥 ${meta}</p>` : ''}
      ${linkRow('الرابط', overlayUrl('scene', { design: settings.design }))}
      <div class="row">
        <button class="btn ghost sm" onclick="gameSettings('${t}','${kind}')">⚙️ ${kind === 'challenge' ? 'ضبط' : 'إعدادات'}</button>
        <button class="btn sm" onclick="testEvent('gift');toast('▶️ تجربة ${t} — حدث تجريبي أُرسل للأوفرلاي')">${kind === 'challenge' ? '▶️ تجربة' : '🎮 لعب / تجربة'}</button>
      </div>
    </div>`).join('')}</div>`;
}
function pageChallenges() {
  return noticeBar() + pageHead('⚔️', 'تحديات البث <span class="badge gold">جديد</span>', 'تحديات تفاعلية تشعل حماس جمهورك: مواجهات وسباقات وعجلات إقصاء بروابط أوفرلاي جاهزة.')
    + `<div class="tabs">${['الكل', 'هدايا', 'تعليقات', 'فرق', 'عجلة'].map((t, i) =>
        `<button class="tab ${i === 0 ? 'active' : ''}" onclick="toast('تصفية: ${t}')">${t}</button>`).join('')}</div>`
    + gameCards(CHALLENGES, 'challenge');
}
function pageGames() {
  return noticeBar() + pageHead('🎮', 'ألعاب البث <span class="badge gold">جديد</span>', 'ألعاب يلعبها جمهورك من التعليقات والهدايا مباشرة على شاشة بثك.')
    + `<div class="tabs">${['الكل', 'تخمين', 'سباق', 'عجلة', 'فرق'].map((t, i) =>
        `<button class="tab ${i === 0 ? 'active' : ''}" onclick="toast('تصفية: ${t}')">${t}</button>`).join('')}</div>`
    + gameCards(GAMES, 'game');
}
function gameSettings(title, kind) {
  openModal((kind === 'challenge' ? 'ضبط: ' : 'إعدادات: ') + title, `
    <div class="previewbox" style="height:210px;display:grid;place-items:center;background:linear-gradient(150deg,rgba(139,92,246,.45),rgba(34,211,238,.2));margin-bottom:18px">
      <span style="font-size:74px">🎮</span><span class="wm">معاينة · Nova Stream</span></div>
    <div class="grid g2">
      <div class="field"><label>${kind === 'challenge' ? 'عنوان التحدي' : 'عنوان اللعبة'}</label><input value="${esc(title)}"></div>
      <div class="field"><label>الهدف</label><input type="number" value="1000"></div>
      <div class="field"><label>مدة الجولة (دقائق)</label><input type="range" min="1" max="15" value="5"></div>
      <div class="field"><label>حجم الخط</label><input type="range" min="14" max="40" value="24"></div>
      <div class="field"><label>لون الفريق الأول</label><input type="color" value="#22d3ee"></div>
      <div class="field"><label>لون الفريق الثاني</label><input type="color" value="#f27bb5"></div>
      ${kind === 'game' ? `<div class="field"><label>الحد الأدنى للمشاركة</label><select><option>تعليق</option><option>هدية</option></select></div>
      <div class="field"><label>كلمة البدء</label><input value="!العب"></div>` : ''}
    </div>
    <div class="row" style="gap:26px">
      <label class="row" style="font-weight:800">إظهار الأسماء <span class="switch"><input type="checkbox" checked><i></i></span></label>
      <label class="row" style="font-weight:800">الأصوات <span class="switch"><input type="checkbox" checked><i></i></span></label>
      ${kind === 'game' ? '<label class="row" style="font-weight:800">إظهار الفائزين <span class="switch"><input type="checkbox" checked><i></i></span></label>' : ''}
    </div>
    <div class="row" style="margin-top:18px">
      <button class="btn" onclick="closeModal();toast('✅ حُفظت إعدادات ${esc(title)}')">حفظ التغييرات</button>
      <button class="btn ghost" onclick="closeModal()">إلغاء التغييرات</button>
    </div>`);
}

/* ================= TTS ================= */
const TTS_VOICES = [
  ['سلمى', 'مصر', 'ar-EG-SalmaNeural', '♀'], ['شاكر', 'مصر', 'ar-EG-ShakirNeural', '♂'],
  ['حامد', 'السعودية', 'ar-SA-HamedNeural', '♂'], ['زارية', 'السعودية', 'ar-SA-ZariyahNeural', '♀'],
  ['ليلى', 'لبنان', 'ar-LB-LaylaNeural', '♀'], ['رامي', 'لبنان', 'ar-LB-RamiNeural', '♂'],
  ['أماني', 'سوريا', 'ar-SY-AmanyNeural', '♀'], ['فاطمة', 'الإمارات', 'ar-AE-FatimaNeural', '♀'],
  ['حمدان', 'الإمارات', 'ar-AE-HamdanNeural', '♂'], ['رنا', 'العراق', 'ar-IQ-RanaNeural', '♀'],
  ['باسل', 'العراق', 'ar-IQ-BasselNeural', '♂'], ['سناء', 'الأردن', 'ar-JO-SanaNeural', '♀'],
  ['أمل', 'قطر', 'ar-QA-AmalNeural', '♀'], ['معاذ', 'قطر', 'ar-QA-MoazNeural', '♂'],
  ['أمينة', 'الجزائر', 'ar-DZ-AminaNeural', '♀'], ['إسماعيل', 'الجزائر', 'ar-DZ-IsmaelNeural', '♂'],
  ['Aria', 'English US', 'en-US-AriaNeural', '♀'], ['Guy', 'English US', 'en-US-GuyNeural', '♂'],
  ['Jenny', 'English US', 'en-US-JennyNeural', '♀'], ['Christopher', 'English US', 'en-US-ChristopherNeural', '♂'],
];
function pageTTS() {
  return pageHead('🔊', 'القارئ الصوتي', '20 صوتاً عصبياً حقيقياً بلهجات عربية مختلفة يقرأ تعليقات جمهورك بصوت واضح. اختر صوتاً واسمعه فوراً.')
    + `<div class="grid" style="grid-template-columns:1.2fr .8fr" id="ttsGrid">
      <div class="card">
        <div class="row" style="justify-content:space-between"><h3 style="margin:0">إعدادات القارئ الصوتي</h3>
          <label class="row" style="font-weight:800">تفعيل <span class="switch"><input type="checkbox" checked id="ttsOn"><i></i></span></label></div>
        <div class="field" style="margin-top:16px"><label>الصوت المختار</label>
          <div class="row"><b id="ttsVoiceName" style="font-size:17px">${esc((TTS_VOICES.find(v => v[2] === settings.ttsVoice) || TTS_VOICES[0]).slice(0, 2).join(' · '))}</b>
          <button class="btn cyan sm" onclick="ttsSpeak()">▶️ اسمع الصوت</button></div></div>
        <div class="field"><label>نص التجربة</label>
          <input id="ttsText" value="أهلاً بكم في بث نوفا ستريم، شكراً لدعمكم يا أبطال"></div>
        <div class="grid g2">
          <div class="field"><label>لغة القراءة</label><select><option>العربية</option><option>الإنجليزية</option><option>تلقائي</option></select></div>
          <div class="field"><label>الحد الأدنى للهدية (عملات)</label><input type="number" value="1"></div>
          <div class="field"><label>سرعة القراءة</label><input type="range" min="-50" max="50" value="${settings.ttsRate}" oninput="settings.ttsRate=+this.value;saveSettings()"></div>
          <div class="field"><label>نبرة الصوت</label><input type="range" min="-50" max="50" value="${settings.ttsPitch}" oninput="settings.ttsPitch=+this.value;saveSettings()"></div>
          <div class="field"><label>مستوى الصوت</label><input type="range" min="0" max="100" value="${settings.ttsVol}" oninput="settings.ttsVol=+this.value;saveSettings()"></div>
        </div>
        <div class="row" style="gap:26px">
          <label class="row" style="font-weight:800">قراءة اسم المشاهد <span class="switch"><input type="checkbox" checked><i></i></span></label>
          <label class="row" style="font-weight:800">قراءة الهدايا <span class="switch"><input type="checkbox" checked><i></i></span></label>
        </div>
        <details class="faq" style="margin-top:16px"><summary>الأحداث المقروءة</summary>
          <div class="row" style="margin-top:12px;gap:18px">${['التعليقات', 'الهدايا', 'المتابعة', 'الدخول', 'الإعجابات', 'المشاركات']
            .map((t, i) => `<label class="row" style="font-weight:700"><input type="checkbox" ${i < 3 ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--cyan)">${t}</label>`).join('')}</div></details>
        <details class="faq"><summary>صلاحيات المشاهدين</summary>
          <div class="row" style="margin-top:12px;gap:18px">${['الجميع', 'المتابعون', 'المشتركون', 'المشرفون', 'مستوى الفريق', 'أفضل الداعمين']
            .map((t, i) => `<label class="row" style="font-weight:700"><input type="radio" name="ttsPerm" ${i === 0 ? 'checked' : ''} style="accent-color:var(--cyan)">${t}</label>`).join('')}</div>
          <div class="field" style="margin-top:12px"><label>يوزرات مسموحة</label><textarea rows="2" placeholder="يوزر بكل سطر"></textarea></div></details>
        <details class="faq"><summary>حدود القراءة</summary>
          <div class="grid g2" style="margin-top:12px">
            <div class="field"><label>أقصى طول للرسالة</label><input type="number" value="200"></div>
            <div class="field"><label>فترة التهدئة (ثوانٍ)</label><input type="number" value="0"></div>
          </div>
          <div class="row" style="gap:26px">
            <label class="row" style="font-weight:800">تجاهل الروابط <span class="switch"><input type="checkbox" checked><i></i></span></label>
            <label class="row" style="font-weight:800">تجاهل التكرار <span class="switch"><input type="checkbox" checked><i></i></span></label>
          </div>
          <div class="field" style="margin-top:12px"><label>كلمات محظورة</label><textarea rows="2"></textarea></div></details>
        <div class="row" style="margin-top:16px">
          <button class="btn" onclick="toast('✅ حُفظت إعدادات القارئ الصوتي')">حفظ التغييرات</button>
          <button class="btn ghost" onclick="go('tts')">إلغاء التغييرات</button>
          <button class="btn ghost" onclick="settings.ttsVoice='ar-EG-SalmaNeural';settings.ttsRate=0;settings.ttsPitch=0;saveSettings();go('tts')">الإعدادات الافتراضية</button>
        </div>
      </div>
      <div class="card" style="align-self:start">
        <h3>معاينة القارئ الصوتي</h3>
        ${linkRow('🔗 الرابط', overlayUrl('comments'))}
        <div class="row" style="margin:12px 0">
          <button class="btn ghost sm" onclick="ttsSpeak()">🎧 معاينة الحركة</button>
          <button class="btn ghost sm" onclick="testEvent('comment')">▶️ تجربة على OBS</button>
          <span class="badge cyanb">${S && S.connected ? 'بيانات البث الحية' : 'بيانات توضيحية'}</span>
        </div>
        <div class="previewbox" style="padding:18px;text-align:center">
          <span style="font-size:64px">🔊</span>
          <p style="font-weight:900;font-size:18px" id="ttsPrevName">${esc((TTS_VOICES.find(v => v[2] === settings.ttsVoice) || TTS_VOICES[0])[0])}</p>
          <p class="muted">اضغط «اسمع الصوت» لتجربة الصوت الحقيقي</p>
          <span class="wm">Nova Stream</span>
        </div>
        <h3 style="margin-top:20px">آخر التعليقات المقروءة</h3>
        <div id="ttsQueue">${(S?.comments || []).slice(-4).reverse().map(c =>
          `<div class="comment"><img src="${esc(avatarOf(c))}" alt=""><div><div class="who">${esc(c.name)}</div><div>${esc(c.text)}</div></div></div>`).join('')
          || '<p class="muted">لا تعليقات بعد — شغّل المحاكاة أو اربط بثك.</p>'}</div>
      </div>
    </div>
    <h2 style="font-size:24px;font-weight:900;margin:30px 0 6px">الأصوات العشرون</h2>
    <p class="muted" style="margin-bottom:16px">كل صوت شخص ولهجة مختلفة فعلاً — اضغط أي بطاقة لاختيارها وسماعها.</p>
    <div class="grid g4">${TTS_VOICES.map(([name, dialect, id, g]) => `
      <div class="card voicecard ${settings.ttsVoice === id ? 'sel' : ''}" onclick="ttsPick('${id}')">
        <div class="row" style="justify-content:space-between">
          <span style="font-size:34px">${g === '♀' ? '🎙️' : '🎤'}</span>
          ${settings.ttsVoice === id ? '<span class="badge green">✓ مختار</span>' : `<span class="badge">${g}</span>`}
        </div>
        <h3 style="margin:9px 0 2px">${name}</h3>
        <p class="muted">${dialect}</p>
        <button class="btn ghost sm" style="width:100%;margin-top:11px" onclick="event.stopPropagation();ttsPick('${id}',true)">▶️ اسمع</button>
      </div>`).join('')}</div>
    <div class="card" style="margin-top:20px"><h3>أصوات جهازك</h3>
      <p class="muted" id="deviceVoices">جارٍ فحص أصوات المتصفح…</p></div>`;
}
function afterTTS() {
  const el = $('#deviceVoices'); if (!el) return;
  const list = () => {
    const vs = speechSynthesis.getVoices().filter(v => v.lang.startsWith('ar'));
    el.textContent = vs.length ? vs.map(v => `${v.name} (${v.lang})`).join(' · ')
      : 'لا أصوات عربية على هذا الجهاز — أصوات نوفا العصبية أعلاه تعمل من الإنترنت مباشرة.';
  };
  list(); speechSynthesis.onvoiceschanged = list;
}
function ttsPick(id, speak) {
  settings.ttsVoice = id; saveSettings(); go('tts');
  if (speak) setTimeout(ttsSpeak, 120);
}
async function ttsSpeak() {
  const text = ($('#ttsText')?.value || 'أهلاً بكم في بث نوفا ستريم').trim();
  toast('🔊 جارٍ تجهيز الصوت…');
  try {
    const blob = await edgeTTS(text, settings.ttsVoice, settings.ttsRate, settings.ttsPitch);
    const audio = new Audio(URL.createObjectURL(blob));
    audio.volume = Math.max(0, Math.min(1, settings.ttsVol / 100));
    await audio.play();
  } catch (e) {
    // honest fallback: device voice, named as such
    const vs = speechSynthesis.getVoices().filter(v => v.lang.startsWith('ar'));
    const u = new SpeechSynthesisUtterance(text);
    if (vs[0]) u.voice = vs[0];
    u.lang = vs[0]?.lang || 'ar-EG';
    u.rate = 1 + settings.ttsRate / 100; u.pitch = 1 + settings.ttsPitch / 100;
    speechSynthesis.cancel(); speechSynthesis.speak(u);
    toast('تعذّر الاتصال بخدمة الأصوات العصبية — شغّلت صوت جهازك بدلاً منها');
  }
}
/* Microsoft Edge Read Aloud neural TTS, client-side (same method as the designed site). */
async function edgeTTS(text, voice, rate, pitch) {
  const token = '6A5AA1D4EAFF4E9FB37E23D68491D6F4';
  const ticks = Math.floor(Date.now() / 1000) + 11644473600;
  const rounded = ticks - (ticks % 300);
  const hashBuf = await crypto.subtle.digest('SHA-256',
    new TextEncoder().encode(String(rounded * 10000000) + token));
  const gec = [...new Uint8Array(hashBuf)].map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  const connId = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const url = `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1?TrustedClientToken=${token}&Sec-MS-GEC=${gec}&Sec-MS-GEC-Version=1-130.0.2849.68&ConnectionId=${connId}`;
  const escXml = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const lang = voice.split('-').slice(0, 2).join('-');
  const ssml = `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}">` +
    `<voice name="${voice}"><prosody rate="${rate >= 0 ? '+' : ''}${rate}%" pitch="${pitch >= 0 ? '+' : ''}${pitch}%">${escXml(text)}</prosody></voice></speak>`;
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.binaryType = 'arraybuffer';
    const chunks = [];
    const timer = setTimeout(() => { try { ws.close(); } catch (_) {} reject(new Error('timeout')); }, 20000);
    ws.onopen = () => {
      const ts = new Date().toISOString();
      ws.send(`X-Timestamp:${ts}\r\nContent-Type:application/json; charset=utf-8\r\nPath:speech.config\r\n\r\n` +
        JSON.stringify({ context: { synthesis: { audio: { metadataoptions: { sentenceBoundaryEnabled: false, wordBoundaryEnabled: false }, outputFormat: 'audio-24khz-48kbitrate-mono-mp3' } } } }));
      ws.send(`X-RequestId:${connId}\r\nContent-Type:application/ssml+xml\r\nX-Timestamp:${ts}\r\nPath:ssml\r\n\r\n${ssml}`);
    };
    ws.onmessage = ev => {
      if (typeof ev.data === 'string') {
        if (ev.data.includes('Path:turn.end')) {
          clearTimeout(timer); ws.close();
          chunks.length ? resolve(new Blob(chunks, { type: 'audio/mpeg' })) : reject(new Error('no audio'));
        }
      } else {
        const buf = new Uint8Array(ev.data);
        const headerLen = (buf[0] << 8) | buf[1];
        chunks.push(buf.slice(2 + headerLen));
      }
    };
    ws.onerror = () => { clearTimeout(timer); reject(new Error('ws error')); };
  });
}

/* ================= bot ================= */
function botRules() {
  if (!settings.botRules) settings.botRules = [
    ['الترحيب بالداخلين', 'حدث', 'أهلاً {user} في البث 👋', 1],
    ['أمر !discord', 'أمر', 'رابط الديسكورد في الوصف 💬', 1],
    ['أمر !social', 'أمر', 'كل حساباتي في شريط السوشل ميديا 🔗', 1],
    ['حماية الروابط', 'حماية', 'الروابط ممنوعة في الشات 🚫', 1],
    ['حماية التكرار', 'حماية', 'لا تكرر نفس الرسالة 🙏', 1],
    ['شكر الداعمين', 'حدث', 'شكراً {user} على الدعم 👑', 1],
  ].map(([name, type, reply, on]) => ({ name, type, reply, on: !!on }));
  return settings.botRules;
}
function pageBot() {
  const rules = botRules();
  return noticeBar() + pageHead('🤖', 'بوت شات', 'ردود وأوامر تلقائية في شات بثّك: ترحيب، أوامر، وحماية من الروابط والتكرار.',
      '<button class="btn" onclick="botDialog()">＋ قاعدة جديدة</button>')
    + `<div class="tabs">${['الكل', 'أوامر', 'ردود', 'ترحيب', 'حماية'].map((t, i) =>
        `<button class="tab ${i === 0 ? 'active' : ''}" onclick="toast('تصفية: ${t}')">${t}</button>`).join('')}
       <span class="spacer" style="flex:1"></span><input placeholder="🔍 ابحث في القواعد"></div>
    <div class="grid g2">${rules.map((r, i) => `
      <div class="card"><div class="row" style="justify-content:space-between">
        <h3 style="margin:0">🤖 ${esc(r.name)}</h3>
        <span class="switch"><input type="checkbox" ${r.on ? 'checked' : ''} onchange="settings.botRules[${i}].on=this.checked;saveSettings()"><i></i></span></div>
        <p class="muted" style="margin:9px 0"><span class="badge cyanb">${esc(r.type)}</span> ${esc(r.reply)}</p>
        <div class="row">
          <button class="btn ghost sm" onclick="botDialog(${i})">✏️ تعديل</button>
          <button class="btn danger sm" onclick="settings.botRules.splice(${i},1);saveSettings();go('bot')">حذف</button>
        </div></div>`).join('')}</div>
    <p class="muted" style="margin-top:16px">إرسال الرسائل فعلياً إلى شات TikTok يحتاج صلاحيات المنصة — القواعد تُحفظ هنا وتُفعَّل مع مرحلة الربط الرسمي.</p>`;
}
function botDialog(i) {
  const r = i != null ? botRules()[i] : { name: '', type: 'أمر', reply: '', on: true };
  openModal(i != null ? 'تعديل قاعدة' : 'قاعدة جديدة', `
    <div class="grid g2">
      <div class="field"><label>اسم القاعدة</label><input id="botName" value="${esc(r.name)}"></div>
      <div class="field"><label>نوع القاعدة</label><select id="botType">
        ${['أمر', 'كلمة مفتاحية', 'حدث', 'حماية'].map(t => `<option ${r.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label>الأمر / الكلمة</label><input placeholder="!discord"></div>
      <div class="field"><label>فترة التهدئة (ثوانٍ)</label><input type="number" value="5"></div>
      <div class="field"><label>من يستطيع الاستخدام</label><select><option>الكل</option><option>المتابعون</option><option>المشتركون</option><option>المشرفون</option></select></div>
      <div class="field"><label>مفعّلة</label><span class="switch"><input type="checkbox" id="botOn" ${r.on ? 'checked' : ''}><i></i></span></div>
    </div>
    <div class="field"><label>نص الرد</label><input id="botReply" value="${esc(r.reply)}">
      <p class="hint">المتغير {user} يُستبدل باسم المشاهد.</p></div>
    <div class="row"><button class="btn" onclick="botSave(${i == null ? 'null' : i})">حفظ القاعدة</button>
    <button class="btn ghost" onclick="closeModal()">إلغاء</button></div>`);
}
function botSave(i) {
  const rule = { name: $('#botName').value.trim() || 'قاعدة', type: $('#botType').value, reply: $('#botReply').value, on: $('#botOn').checked };
  if (i == null) botRules().push(rule); else settings.botRules[i] = rule;
  saveSettings(); closeModal(); go('bot'); toast('✅ حُفظت القاعدة');
}

/* ================= comments ================= */
const COMMENT_DESIGNS = [
  ['مميزة', [['فولت شبابي', 'linear-gradient(120deg,#0ea5e9,#1e3a8a)'], ['هيبة شبابي', 'linear-gradient(120deg,#111827,#b45309)'],
             ['بتلات بناتي', 'linear-gradient(120deg,#f9a8d4,#db2777)'], ['لؤلؤ بناتي', 'linear-gradient(120deg,#e0e7ff,#f27bb5)']]],
  ['بسيطة', [['كلاسيكي', '#151820'], ['لؤلؤي · ناعم', '#e8e4f0'], ['وردي · أنيق', '#3b1226'],
             ['ليلي · رياضي', '#0b1e3a'], ['كربون · معدني', '#1f2937']]],
];
function commentsPreviewHTML() {
  const list = (S?.comments || []).slice(-6);
  const demo = [
    { name: 'سارة النجوم', text: 'بث جميل جداً 🌟' }, { name: 'أحمد الملك', text: 'كبّسوا يا جماعة 🔥' },
    { name: 'نورة القمر', text: 'أهلاً بالجميع 👋' }, { name: 'خالد', text: 'شكراً لدعمكم 💙' },
  ];
  const shown = list.length ? list : demo;
  return shown.map(c => `<div class="comment" style="font-size:${settings.commentSize * 0.72}px">
    <img src="${esc(avatarOf(c))}" alt="">
    <div><div class="who" style="color:${settings.nameColor}">${esc(c.name)}</div>
    <div style="color:${settings.commentColor}">${esc(c.text)}</div></div></div>`).join('')
    + (list.length ? '' : '<p class="muted" style="text-align:center">تعليقات تجريبية · للمعاينة فقط</p>');
}
function pageComments() {
  return pageHead('💬', 'التعليقات', 'تعليقات جمهورك تظهر على بثك بتصميم يحمل طابعك: ألوان وخطوط وحركة من اختيارك.')
    + `<div class="grid" style="grid-template-columns:1.2fr .8fr" id="comGrid">
      <div class="card">
        <div class="row" style="justify-content:space-between"><h3 style="margin:0">إعدادات التعليقات</h3>
          <label class="row" style="font-weight:800">تفعيل <span class="switch"><input type="checkbox" checked><i></i></span></label></div>
        <h3 style="margin-top:20px">شكل التعليق</h3>
        ${COMMENT_DESIGNS.map(([group, items]) => `
          <p class="muted" style="margin:10px 0 8px">التصاميم ال${group}</p>
          <div class="grid g4">${items.map(([name, bg], i) => `
            <button class="designtile ${group === 'بسيطة' && i === 0 ? 'sel' : ''}" onclick="toast('اخترت تصميم ${name}');$$('.designtile').forEach(x=>x.classList.remove('sel'));this.classList.add('sel')">
              <span class="thumb" style="height:64px;background:${bg}"><span style="font-size:26px">💬</span></span><b>${name}</b>
            </button>`).join('')}</div>`).join('')}
        <h3 style="margin-top:22px">الخط والألوان</h3>
        <div class="grid g2">
          <div class="field"><label>حجم نص التعليق: <span id="comSizeV">${settings.commentSize}</span></label>
            <input type="range" min="14" max="40" value="${settings.commentSize}" oninput="settings.commentSize=+this.value;saveSettings();document.getElementById('comSizeV').textContent=this.value;document.getElementById('comPreview').innerHTML=commentsPreviewHTML()"></div>
          <div class="field"><label>حجم اسم المشاهد</label><input type="range" min="14" max="40" value="24"></div>
          <div class="field"><label>الخط</label><select><option>Cairo</option><option>Amiri</option><option>Arial</option><option>system-ui</option></select></div>
          <div class="field"><label>لون نص التعليق / الاسم / الخلفية</label>
            <div class="row">
              <input type="color" value="${settings.commentColor}" oninput="settings.commentColor=this.value;saveSettings();document.getElementById('comPreview').innerHTML=commentsPreviewHTML()">
              <input type="color" value="${settings.nameColor}" oninput="settings.nameColor=this.value;saveSettings();document.getElementById('comPreview').innerHTML=commentsPreviewHTML()">
              <input type="color" value="#151820"></div></div>
          <div class="field"><label>عتامة الخلفية</label><input type="range" min="0" max="100" value="80"></div>
          <div class="field"><label>استدارة الحواف</label><input type="range" min="0" max="30" value="12"></div>
          <div class="field"><label>المسافة بين التعليقات</label><input type="range" min="0" max="24" value="8"></div>
        </div>
        <div class="row" style="gap:24px">
          ${[['صور المشاهدين', 1], ['الشارات', 1], ['ظل النص', 1], ['حدود النص', 0]]
            .map(([t, on]) => `<label class="row" style="font-weight:800">${t} <span class="switch"><input type="checkbox" ${on ? 'checked' : ''}><i></i></span></label>`).join('')}
        </div>
        <h3 style="margin-top:22px">الحركة والعرض</h3>
        <div class="grid g2">
          <div class="field"><label>حركة الظهور</label><select><option>انزلاق</option><option>حركة التصميم</option><option>تلاشي</option><option>انبثاق</option><option>صعود ناعم</option><option>كشف البطاقة</option><option>بدون حركة</option></select></div>
          <div class="field"><label>التعليقات الجديدة</label><select><option>بالأسفل</option><option>بالأعلى</option></select></div>
          <div class="field"><label>الرسائل الظاهرة</label><input type="number" value="20"></div>
          <div class="field"><label>الإخفاء بعد ثوانٍ (0 = دائماً)</label><input type="number" value="30"></div>
          <div class="field"><label>أقصى طول للتعليق</label><input type="number" value="280"></div>
          <div class="field"><label>إظهار الهدايا</label><span class="switch"><input type="checkbox"><i></i></span></div>
        </div>
        <h3 style="margin-top:20px">صلاحيات المشاهدين</h3>
        <div class="row" style="gap:18px">${['الجميع', 'المتابعون', 'المشتركون', 'المشرفون', 'مستوى الفريق', 'أفضل الداعمين']
          .map((t, i) => `<label class="row" style="font-weight:700"><input type="radio" name="comPerm" ${i === 0 ? 'checked' : ''} style="accent-color:var(--cyan)">${t}</label>`).join('')}</div>
        <div class="field" style="margin-top:13px"><label>يوزرات مسموحة</label><textarea rows="2"></textarea></div>
        <h3 style="margin-top:18px">الكلمات والمستخدمون المحظورون</h3>
        <div class="grid g2">
          <div class="field"><label>كلمات محظورة</label><textarea rows="2"></textarea></div>
          <div class="field"><label>يوزرات محظورة</label><textarea rows="2"></textarea></div>
        </div>
        <div class="row">
          <button class="btn" onclick="toast('✅ حُفظت إعدادات التعليقات')">حفظ التغييرات</button>
          <button class="btn ghost" onclick="go('comments')">إلغاء التغييرات</button>
          <button class="btn ghost" onclick="settings.commentSize=24;settings.commentColor='#ffffff';settings.nameColor='#ff5264';saveSettings();go('comments')">الإعدادات الافتراضية</button>
        </div>
      </div>
      <div class="card" style="align-self:start">
        <h3>معاينة التعليقات</h3>
        ${linkRow('🔗 الرابط', overlayUrl('comments'))}
        <div class="row" style="margin:12px 0">
          <button class="btn ghost sm" onclick="testEvent('comment')">🎬 معاينة الحركة</button>
          <button class="btn ghost sm" onclick="testEvent('comment')">▶️ تجربة على OBS</button>
          <span class="badge cyanb">${S && S.connected ? 'بيانات البث' : 'بيانات توضيحية'}</span>
        </div>
        <div class="previewbox checker" style="padding:16px" id="comPreview">${commentsPreviewHTML()}</div>
      </div>
    </div>`;
}

/* ================= goals ================= */
const GOAL_CARDS = [
  ['heartme', 'هدف هدية أحبني', '💗', 100], ['follows', 'هدف المتابعة', '⭐', 100],
  ['likes', 'هدف الإعجابات', '🌙', 10000], ['gifts', 'هدف الهدايا', '🧴', 100],
  ['coins', 'هدف التبرعات', '💎', 100],
];
const GOAL_DESIGNS = [
  ['قلب أحبني', '💗'], ['القلب الذهبي', '💛'], ['النجمة الذهبية', '⭐'], ['الهلال الذهبي', '🌙'],
  ['زجاجة العطر', '🧴'], ['زجاجة العطر الماسية', '💎'], ['مصباح علاء الدين', '🪔'], ['العود الشرقي', '🪵'],
  ['القلب', '❤️'], ['النجمة', '🌟'], ['القمر', '🌕'], ['التاج', '👑'], ['الفراشة', '🦋'],
  ['الوردة', '🌹'], ['الماسة', '💠'], ['الشعلة', '🔥'], ['البرق', '⚡'], ['الدرع', '🛡️'],
  ['الكأس', '🏆'], ['المفتاح', '🗝️'], ['الفانوس', '🏮'], ['الصقر', '🦅'], ['الأسد', '🦁'],
  ['التنين', '🐉'], ['الصاروخ', '🚀'], ['الكوكب', '🪐'],
];
let goalDemoPct = null;
function heartSVG(pct, size) {
  const id = 'hg' + Math.random().toString(36).slice(2, 8);
  return `<svg class="${pct >= 100 ? 'heartpulse' : ''}" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="قلب أحبني">
    <defs>
      <clipPath id="${id}c"><path d="M50 88 C20 62 8 44 8 28 C8 14 19 6 31 6 C41 6 48 12 50 18 C52 12 59 6 69 6 C81 6 92 14 92 28 C92 44 80 62 50 88Z"/></clipPath>
      <linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0">
        <stop offset="0" stop-color="#c9184a"/><stop offset=".6" stop-color="#e63950"/><stop offset="1" stop-color="#ff758f"/></linearGradient>
    </defs>
    <path d="M50 88 C20 62 8 44 8 28 C8 14 19 6 31 6 C41 6 48 12 50 18 C52 12 59 6 69 6 C81 6 92 14 92 28 C92 44 80 62 50 88Z"
      fill="rgba(255,255,255,.10)" stroke="#ff5264" stroke-width="2.4"/>
    <g clip-path="url(#${id}c)">
      <rect x="0" y="${100 - pct}" width="100" height="${pct}" fill="url(#${id})" style="transition:y .9s ease,height .9s ease"/>
      <ellipse cx="50" cy="${100 - pct}" rx="52" ry="4.5" fill="rgba(255,183,197,.85)"/>
      ${pct > 8 ? '<circle cx="34" cy="74" r="2.4" fill="rgba(255,255,255,.65)"/><circle cx="63" cy="64" r="1.8" fill="rgba(255,255,255,.55)"/><circle cx="50" cy="82" r="1.5" fill="rgba(255,255,255,.5)"/>' : ''}
    </g>
    <circle cx="38" cy="38" r="4.4" fill="#fff"/><circle cx="62" cy="38" r="4.4" fill="#fff"/>
    <circle cx="38" cy="38" r="2.2" fill="#201503"/><circle cx="62" cy="38" r="2.2" fill="#201503"/>
    <circle cx="39.4" cy="36.6" r=".9" fill="#fff"/><circle cx="63.4" cy="36.6" r=".9" fill="#fff"/>
    <path d="M42 52 Q50 59 58 52" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
    <circle cx="29" cy="47" r="4" fill="rgba(255,143,171,.55)"/><circle cx="71" cy="47" r="4" fill="rgba(255,143,171,.55)"/>
  </svg>`;
}
function goalFigure(kind, pct, icon, size) {
  if (kind === 'heartme') return heartSVG(pct, size);
  return `<div style="position:relative;width:${size}px;height:${size}px;display:grid;place-items:center">
    <span style="font-size:${size * 0.82}px;opacity:.22;filter:grayscale(.7)">${icon}</span>
    <span style="position:absolute;inset:0;display:grid;place-items:center;font-size:${size * 0.82}px;
      clip-path:inset(${100 - pct}% 0 0 0);filter:drop-shadow(0 0 22px rgba(232,182,76,.75));transition:clip-path .9s ease">${icon}</span>
  </div>`;
}
function goalValues(kind, target) {
  const cur = S ? (S.goals[kind] ?? 0) : 0;
  const pct = goalDemoPct != null ? goalDemoPct : Math.min(100, Math.round(cur / target * 100));
  const shown = goalDemoPct != null ? Math.round(target * pct / 100) : cur;
  return { cur: shown, pct };
}
function pageGoals() {
  const demo = goalValues('heartme', settings.goalTarget);
  return noticeBar() + pageHead('🎯', 'أهداف البث <span class="badge gold">جديد</span>',
      'شاهد هدفك وهو يكتمل: قلب أحبني شفاف يمتلئ أحمر مع كل هدية، ومجسّمات ذهبية تمتلئ من الأسفل حتى الاكتمال.',
      '<button class="btn" onclick="goalCreateDialog()">＋ إنشاء هدف</button>')
    + `<div class="tabs">${[['all', 'الكل'], ['boys', '♂ شبابي'], ['girls', '♀ أنثوي']]
        .map(([id, t], i) => `<button class="tab ${i === 0 ? 'active' : ''}" onclick="toast('طابع التصميم: ${t}')">${t}</button>`).join('')}</div>
    <div class="card" style="margin-bottom:20px">
      <div class="row" style="justify-content:space-between">
        <h3 style="margin:0">💗 شاهد هدفك وهو يكتمل</h3>${demoBadge}
      </div>
      <div class="grid g2" style="align-items:center;margin-top:10px">
        <div class="previewbox checker goalpreview" id="goalDemoPrev">
          ${heartSVG(demo.pct, 230)}
          <div class="goalcount">${fmt(demo.cur)} / ${fmt(settings.goalTarget)} · ${demo.pct}%</div>
          <span class="wm">Nova Stream</span>
        </div>
        <div>
          <div class="field"><label>تقدّم تجريبي: <span id="goalDemoV">${demo.pct}</span>%</label>
            <input type="range" min="0" max="100" value="${demo.pct}" oninput="goalDemoPct=+this.value;document.getElementById('goalDemoV').textContent=this.value;refreshGoalDemo()"></div>
          <div class="field"><label>هدف أحبني (العدد)</label>
            <input type="number" value="${settings.goalTarget}" onchange="settings.goalTarget=Math.max(1,+this.value||100);saveSettings();refreshGoalDemo()"></div>
          <div class="row">
            <button class="btn cyan" onclick="goalAnimate()">▶️ تشغيل تقدّم المعاينة</button>
            <button class="btn ghost" onclick="goalDemoPct=null;go('goals')">📡 بيانات البث</button>
            <button class="btn ghost" onclick="toast('الخلفية الشطرنجية = شفافية حقيقية في OBS')">🔍 فحص الشفافية</button>
            <button class="btn ghost" onclick="testEvent('heartme')">💗 تجربة هدية أحبني</button>
          </div>
          <p class="muted" style="margin-top:13px">القلب يبدأ شفافاً زجاجياً، ويمتلئ أحمر من الأسفل مع كل هدية «أحبني» أو اشتراك مجتمع، ويصير أحمر كاملاً نابضاً عند 100%.</p>
          ${linkRow('🔗 رابط هدف أحبني', overlayUrl('goal', { kind: 'heartme', target: settings.goalTarget }))}
        </div>
      </div>
    </div>
    <div class="grid g2">${GOAL_CARDS.map(([kind, title, icon, target]) => {
      const v = goalValues(kind, kind === 'heartme' ? settings.goalTarget : target);
      const url = overlayUrl('goal', { kind, target: kind === 'heartme' ? settings.goalTarget : target });
      return `<div class="boardcard">
        <header><span style="font-size:23px">${icon}</span><h3>${title}</h3>
          <span class="badge gold">👑 اشتراك</span><span class="spacer" style="flex:1"></span>
          <span class="muted">تصميم هدف</span></header>
        <div class="previewbox goalpreview" style="height:330px">
          <button class="arrowbtn prev" onclick="goalDesignDialog('${kind}','${title}')">›</button>
          <button class="arrowbtn next" onclick="goalDesignDialog('${kind}','${title}')">‹</button>
          ${goalFigure(kind, v.pct, icon, 205)}
          <div class="goalcount">${kind === 'coins' ? '$' : ''}${fmt(v.cur)} / ${kind === 'coins' ? '$' : ''}${fmt(kind === 'heartme' ? settings.goalTarget : target)}</div>
          <span class="wm">Nova Stream</span>
        </div>
        <div class="linkrow" style="margin-top:14px">
          <button class="iconbtn" title="معاينة التصاميم" onclick="goalDesignDialog('${kind}','${title}')">🎚️</button>
          <button class="btn ghost sm" onclick="testEvent('${kind === 'heartme' ? 'heartme' : kind === 'likes' ? 'like' : kind === 'follows' ? 'follow' : 'gift'}')">▶️ تجربة</button>
          <button class="btn amber sm" onclick="post('/api/reset').then(()=>toast('♻️ أُعيد تعيين ${title}'))">إعادة تعيين</button>
          <input readonly value="${esc(url)}" onclick="this.select()">
          <button class="btn cyan sm" onclick="copyText('${esc(url)}',this)">نسخ</button>
        </div>
      </div>`;
    }).join('')}
      <div class="boardcard" style="display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;gap:12px">
        <span style="font-size:52px">🎯</span>
        <h3 style="font-size:21px">أهدافي (${settings.goals.length})</h3>
        <p class="muted">${settings.goals.length ? settings.goals.map(g => esc(g.title)).join(' · ') : 'أنشئ هدفك الخاص بعنوان وعدد وتصميم من 26 مجسّماً وشكلاً.'}</p>
        <button class="btn" onclick="goalCreateDialog()">＋ إنشاء هدف</button>
      </div>
    </div>`;
}
function refreshGoalDemo() {
  const el = $('#goalDemoPrev'); if (!el) return;
  const v = goalValues('heartme', settings.goalTarget);
  el.innerHTML = heartSVG(v.pct, 230) +
    `<div class="goalcount">${fmt(v.cur)} / ${fmt(settings.goalTarget)} · ${v.pct}%</div><span class="wm">Nova Stream</span>`;
}
function goalAnimate() {
  goalDemoPct = 0; refreshGoalDemo();
  const t = setInterval(() => {
    goalDemoPct = Math.min(100, goalDemoPct + 4); refreshGoalDemo();
    const slider = document.querySelector('#main input[type=range]');
    if (slider) slider.value = goalDemoPct;
    const lbl = $('#goalDemoV'); if (lbl) lbl.textContent = goalDemoPct;
    if (goalDemoPct >= 100) { clearInterval(t); toast('🎉 اكتمل الهدف! القلب صار أحمر كاملاً'); }
  }, 110);
}
function goalDesignDialog(kind, title) {
  const v = goalValues(kind, settings.goalTarget);
  openModal('تصاميم ' + title, `
    <div class="grid g2">
      <div style="max-height:520px;overflow-y:auto;padding-inline-end:4px">
        <h3 style="margin-bottom:11px">المجسمات الفاخرة</h3>
        <div class="grid g3">${GOAL_DESIGNS.slice(0, 8).map(([name, icon], i) => `
          <button class="designtile ${i === 0 ? 'sel' : ''}" onclick="toast('اخترت تصميم ${name}')">
            <span class="thumb checker" style="height:84px"><span style="font-size:52px">${icon}</span></span><b>${name}</b></button>`).join('')}</div>
        <h3 style="margin:20px 0 11px">مجموعة الإطارات الجديدة</h3>
        <div class="grid g3">${GOAL_DESIGNS.slice(8).map(([name, icon]) => `
          <button class="designtile" onclick="toast('اخترت تصميم ${name}')">
            <span class="thumb checker" style="height:84px"><span style="font-size:52px">${icon}</span></span><b>${name}</b></button>`).join('')}</div>
      </div>
      <div>
        <div class="previewbox checker goalpreview" style="height:290px">
          ${goalFigure(kind, Math.max(v.pct, 45), '💗', 185)}
          <div class="goalcount">${fmt(v.cur)} / ${fmt(settings.goalTarget)}</div>
        </div>
        <div class="grid g2" style="margin-top:16px">
          <div class="field"><label>عنوان الهدف</label><input value="${esc(title)}"></div>
          <div class="field"><label>الهدف</label><input type="number" value="${settings.goalTarget}"></div>
          <div class="field"><label>العدد الحالي</label><input type="number" value="${v.cur}"></div>
          <div class="field"><label>حجم الهدف</label><input type="range" min="50" max="150" value="100"></div>
          <div class="field"><label>حجم العنوان</label><input type="range" min="16" max="48" value="30"></div>
          <div class="field"><label>حجم العدد</label><input type="range" min="16" max="48" value="28"></div>
          <div class="field"><label>لون النص</label><input type="color" value="#ffffff"></div>
          <div class="field"><label>خط العنوان / العدد</label><select><option>Cairo</option><option>Amiri</option><option>Tajawal</option><option>Almarai</option></select></div>
        </div>
        <details class="faq"><summary>إعدادات متقدمة</summary>
          <div class="grid g2" style="margin-top:12px">
            <div class="field"><label>موضع العنوان</label><select><option>أعلى</option><option>أسفل</option></select></div>
            <div class="field"><label>موضع العدد</label><select><option>أسفل</option><option>أعلى</option></select></div>
            <div class="field"><label>شفافية الخلفية</label><input type="range" min="0" max="100" value="0"></div>
            <div class="field"><label>استدارة الزوايا</label><input type="range" min="0" max="40" value="16"></div>
          </div>
          <div class="row" style="gap:24px">
            <label class="row" style="font-weight:800">إظهار العنوان <span class="switch"><input type="checkbox" checked><i></i></span></label>
            <label class="row" style="font-weight:800">إظهار العدد <span class="switch"><input type="checkbox" checked><i></i></span></label>
            <label class="row" style="font-weight:800">ظل النص <span class="switch"><input type="checkbox" checked><i></i></span></label>
          </div></details>
        <div class="row" style="margin-top:16px">
          <button class="btn" onclick="closeModal();toast('✅ استُخدم التصميم في ${esc(title)}')">استخدام التصميم</button>
          <button class="btn ghost" onclick="closeModal()">إلغاء</button>
        </div>
      </div>
    </div>`);
}
function goalCreateDialog() {
  openModal('إنشاء هدف جديد', `
    <div class="grid g2">
      <div class="field"><label>نوع الهدف</label><select id="goalKind">
        ${GOAL_CARDS.map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
      <div class="field"><label>عنوان الهدف</label><input id="goalTitle" placeholder="مثال: هدفنا اليوم 500 أحبني"></div>
      <div class="field"><label>العدد المستهدف</label><input id="goalTargetIn" type="number" value="100"></div>
      <div class="field"><label>العدد الحالي</label><input type="number" value="0"></div>
    </div>
    <div class="field"><label>التصميم</label>
      <div class="grid g4">${GOAL_DESIGNS.slice(0, 8).map(([name, icon], i) => `
        <button class="designtile ${i === 0 ? 'sel' : ''}" onclick="$$('.designtile').forEach(x=>x.classList.remove('sel'));this.classList.add('sel')">
          <span class="thumb checker" style="height:70px"><span style="font-size:44px">${icon}</span></span><b>${name}</b></button>`).join('')}</div></div>
    <div class="row"><button class="btn" onclick="goalSave()">إنشاء الهدف</button>
    <button class="btn ghost" onclick="closeModal()">إلغاء</button></div>`);
}
function goalSave() {
  const title = $('#goalTitle').value.trim() || 'هدف جديد';
  settings.goals.push({ title, kind: $('#goalKind').value, target: +$('#goalTargetIn').value || 100 });
  if ($('#goalKind').value === 'heartme') settings.goalTarget = +$('#goalTargetIn').value || 100;
  saveSettings(); closeModal(); go('goals'); toast('🎯 أُنشئ الهدف «' + title + '»');
}

/* ================= social ================= */
const PLATFORMS = [['🎵', 'TikTok'], ['📸', 'Instagram'], ['▶️', 'YouTube'], ['𝕏', 'X'], ['🟣', 'Twitch'],
  ['💬', 'Discord'], ['✈️', 'Telegram'], ['👻', 'Snapchat'], ['📘', 'Facebook'], ['🟢', 'Kick']];
function pageSocial() {
  const list = settings.socials;
  return pageHead('🔗', 'السوشل ميديا', 'شريط حساباتك الاجتماعية يظهر على بثّك بالتناوب.')
    + `<div class="grid g2">
      <div class="card">
        <div class="row" style="justify-content:space-between"><h3 style="margin:0">حساباتي</h3>
          <button class="btn sm" onclick="socialAddDialog()">＋ إضافة حساب</button></div>
        <div style="margin-top:14px">${list.length ? list.map((s, i) => `
          <div class="listrow"><span style="font-size:25px">${s.icon}</span>
            <div style="flex:1"><b>${esc(s.platform)}</b><div class="muted" dir="ltr">@${esc(s.user)}</div></div>
            <span class="switch"><input type="checkbox" ${s.on ? 'checked' : ''} onchange="settings.socials[${i}].on=this.checked;saveSettings()"><i></i></span>
            <button class="iconbtn" style="width:34px;height:34px" onclick="settings.socials.splice(${i},1);saveSettings();go('social')">🗑️</button>
          </div>`).join('')
          : '<div class="empty"><span class="big">🔗</span>لا حسابات بعد، أضف أول حساب</div>'}
        </div>
        <div class="grid g2" style="margin-top:18px">
          <div class="field"><label>سرعة التنقّل بين الحسابات (ثوانٍ)</label><input type="range" min="2" max="20" value="6"></div>
          <div class="field"><label>حجم الشريط</label><input type="range" min="50" max="150" value="100"></div>
          <div class="field"><label>موضع الشريط</label><select><option>أسفل</option><option>أعلى</option></select></div>
          <div class="field"><label>إظهار اسم المستخدم</label><span class="switch"><input type="checkbox" checked><i></i></span></div>
        </div>
        <div class="row"><button class="btn" onclick="toast('✅ حُفظت إعدادات السوشل ميديا')">حفظ التغييرات</button>
        <button class="btn ghost" onclick="go('social')">إلغاء التغييرات</button></div>
      </div>
      <div class="card" style="align-self:start">
        <h3>معاينة الشريط</h3>
        ${linkRow('🔗 الرابط', overlayUrl('scene', { design: settings.design }))}
        <div class="row" style="margin:12px 0">
          <button class="btn ghost sm" onclick="toast('معاينة حركة التناوب في رابط الأوفرلاي')">🎬 معاينة الحركة</button>
          <button class="btn ghost sm" onclick="toast('▶️ جرّب الرابط في OBS كمصدر متصفح')">تجربة على OBS</button>
          ${demoBadge}
        </div>
        <div class="previewbox checker" style="height:230px;display:grid;place-items:center">
          <div id="socialBar" style="background:rgba(13,27,41,.92);border:1px solid rgba(34,211,238,.5);border-radius:999px;
            padding:13px 30px;font-weight:900;font-size:20px;box-shadow:0 14px 34px rgba(0,0,0,.55)">
            ${list.length ? `${list[0].icon} ${esc(list[0].platform)} <span dir="ltr">@${esc(list[0].user)}</span>` : '🎵 TikTok <span dir="ltr">@nova_demo</span>'}
          </div>
          <span class="wm">Nova Stream</span>
        </div>
      </div>
    </div>`;
}
function afterSocial() {
  clearInterval(window._socialTimer);
  let i = 0;
  window._socialTimer = setInterval(() => {
    const el = $('#socialBar'); if (!el) return clearInterval(window._socialTimer);
    const list = settings.socials.filter(s => s.on);
    if (list.length < 2) return;
    i = (i + 1) % list.length;
    el.style.opacity = 0; el.style.transition = 'opacity .5s';
    setTimeout(() => { el.innerHTML = `${list[i].icon} ${esc(list[i].platform)} <span dir="ltr">@${esc(list[i].user)}</span>`; el.style.opacity = 1; }, 480);
  }, 6000);
}
function socialAddDialog() {
  openModal('إضافة حساب اجتماعي', `
    <div class="grid g4" id="platformGrid">${PLATFORMS.map(([icon, name], i) => `
      <button class="designtile ${i === 0 ? 'sel' : ''}" data-platform="${name}" data-icon="${icon}"
        onclick="$$('#platformGrid .designtile').forEach(x=>x.classList.remove('sel'));this.classList.add('sel')">
        <span style="font-size:36px">${icon}</span><b>${name}</b></button>`).join('')}</div>
    <div class="field" style="margin-top:18px"><label>اسم المستخدم</label>
      <input id="socialUser" dir="ltr" placeholder="@username"></div>
    <div class="row"><button class="btn" onclick="socialSave()">إضافة الحساب</button>
    <button class="btn ghost" onclick="closeModal()">إلغاء</button></div>`);
}
function socialSave() {
  const sel = $('#platformGrid .designtile.sel');
  const user = $('#socialUser').value.trim().replace(/^@/, '');
  if (!user) return toast('اكتب اسم المستخدم');
  settings.socials.push({ platform: sel.dataset.platform, icon: sel.dataset.icon, user, on: true });
  saveSettings(); closeModal(); go('social'); toast('✅ أُضيف حساب ' + sel.dataset.platform);
}

/* ================= donations ================= */
function pageDonations() {
  return noticeBar() + pageHead('💝', 'تنبيهات التبرعات', 'تنبيهات تبرع بصورة وصوت واسم المتبرع، مع ربط Streamlabs عند الإطلاق.')
    + `<div class="card">
        <div class="previewbox checker" style="height:300px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px">
          ${frameHTML({ name: 'متبرع' }, 150, 'girl')}
          <span class="evbadge" style="background:linear-gradient(120deg,#db2777,#e8b64c)">💝 تبرع جديد</span>
          <div class="bigname" style="font-size:30px">سارة تبرّعت بـ $25</div>
          <p class="muted">معاينة شفافة — تظهر فوق بثك في OBS</p>
          <span class="wm">Nova Stream</span>
        </div>
        ${linkRow('🔗 رابط تنبيهات التبرعات', overlayUrl('alerts', { design: settings.latestDesign }))}
      </div>
    <div class="card" style="margin-top:18px">
      <div class="row" style="justify-content:space-between">
        <div><h3 style="margin:0">💝 Streamlabs</h3><p class="muted">اربط حسابك لاستقبال التبرعات الحقيقية.</p></div>
        <span class="badge">غير مرتبط</span>
        <button class="btn" onclick="toast('ربط Streamlabs يحتاج حسابك عندهم — مرحلة الربط الرسمي، ولا نطلب كلمة مرور أبداً')">ربط Streamlabs</button>
      </div>
    </div>
    <div class="card" style="margin-top:18px">
      <div class="row" style="justify-content:space-between"><h3 style="margin:0">تنبيهاتي</h3>
        <button class="btn sm" onclick="donationDialog()">＋ إنشاء تنبيه</button></div>
      <div style="margin-top:14px">${settings.donations.length ? `<div class="grid g2">${settings.donations.map((d, i) => `
        <div class="card"><h3>💝 ${esc(d.name)}</h3>
          <p class="muted">الحد الأدنى: ${esc(d.min)} ${esc(d.currency)} · ${esc(d.text)}</p>
          <div class="row" style="margin-top:11px">
            <button class="btn ghost sm" onclick="testEvent('gift')">▶️ تجربة</button>
            <button class="btn danger sm" onclick="settings.donations.splice(${i},1);saveSettings();go('donations')">حذف</button>
          </div></div>`).join('')}</div>`
        : '<div class="empty"><span class="big">💝</span>لا تنبيهات بعد — أنشئ أول تنبيه تبرع</div>'}
      </div>
    </div>`;
}
function donationDialog() {
  openModal('إنشاء تنبيه تبرع', `
    <div class="grid g2">
      <div class="field"><label>اسم التنبيه</label><input id="donName" placeholder="مثال: تبرع ذهبي"></div>
      <div class="field"><label>الحد الأدنى للتبرع</label><input id="donMin" type="number" value="5"></div>
      <div class="field"><label>العملة</label><select id="donCur"><option>USD</option><option>EUR</option><option>GBP</option><option>TRY</option></select></div>
      <div class="field"><label>الصوت</label><select><option>رنين ذهبي</option><option>تصفيق</option><option>انفجار نجوم</option><option>بدون صوت</option></select></div>
      <div class="field"><label>مدة العرض (ثوانٍ)</label><input type="range" min="2" max="15" value="6"></div>
      <div class="field"><label>حجم الخط</label><input type="range" min="16" max="48" value="30"></div>
      <div class="field"><label>لون النص</label><input type="color" value="#ffffff"></div>
      <div class="field"><label>الصورة / الفيديو</label>
        <div class="row"><button class="btn ghost sm" onclick="go('gallery');closeModal()">من معرض الأليرتات</button>
        <label class="btn ghost sm">رفع ملف<input type="file" accept="image/*,video/*" class="hidden"></label></div></div>
    </div>
    <div class="field"><label>نص التنبيه</label><input id="donText" value="{donor} تبرّع بـ {amount} 💝 {message}">
      <p class="hint">المتغيرات: {donor} المتبرع · {amount} المبلغ · {message} الرسالة</p></div>
    <div class="row" style="gap:26px">
      <label class="row" style="font-weight:800">قراءة الرسالة صوتياً <span class="switch"><input type="checkbox" checked><i></i></span></label>
      <label class="row" style="font-weight:800">إظهار المبلغ <span class="switch"><input type="checkbox" checked><i></i></span></label>
    </div>
    <div class="row" style="margin-top:17px"><button class="btn" onclick="donationSave()">حفظ التنبيه</button>
    <button class="btn ghost" onclick="closeModal()">إلغاء</button></div>`);
}
function donationSave() {
  settings.donations.push({ name: $('#donName').value.trim() || 'تنبيه تبرع', min: $('#donMin').value, currency: $('#donCur').value, text: $('#donText').value });
  saveSettings(); closeModal(); go('donations'); toast('✅ حُفظ تنبيه التبرع');
}

/* ================= account / settings / pricing ================= */
function pageAccount() {
  return pageHead('👤', 'مساحة البث', 'حسابك وخطتك وربط TikTok واشتراكك من مكان واحد.')
    + `<div class="grid g2">
      <div class="card">
        <div class="row">${frameHTML({ name: 'نوفا' }, 92, 'crown')}
          <div><h3 style="margin:0;font-size:21px">صاحب الموقع</h3>
          <p class="muted">الخطة الحالية: <b style="color:var(--gold)">صاحب الموقع — كل شي مفتوح</b></p></div>
        </div>
        <div class="row" style="margin-top:18px">
          <button class="btn ghost" onclick="accountEditDialog()">✏️ تعديل الحساب</button>
          <button class="btn" onclick="go('pricing')">👑 ترقية الاشتراك</button>
          <button class="btn danger" onclick="toast('تسجيل الخروج يأتي مع حسابات المستخدمين عند الإطلاق')">تسجيل الخروج</button>
        </div>
      </div>
      <div class="card">
        <h3>🎵 ربط TikTok</h3>
        <p class="muted" style="margin:9px 0">الحالة: ${S && S.connected
          ? `<span class="pill on">متصل @${esc(S.username || '')}</span>`
          : '<span class="pill off">غير متصل</span>'} — الربط باسم المستخدم فقط وبثك مباشر، بدون كلمة مرور أبداً.</p>
        <div class="linkrow">
          <input id="accTtUser" dir="ltr" placeholder="اسم مستخدم TikTok" value="${esc(S?.username || '')}">
          <button class="btn cyan" onclick="connectFrom($('#accTtUser').value)">اتصال</button>
          <button class="btn ghost" onclick="disconnectTikTok()">قطع</button>
        </div>
        <p class="muted">إذا لم يكن البث مباشراً الآن سيفشل الاتصال — ابدأ البث أولاً ثم اضغط اتصال.</p>
      </div>
    </div>
    <h2 style="font-size:24px;font-weight:900;margin:30px 0 16px">خطتك والاشتراك</h2>
    <div class="grid g2">
      <div class="card pricecard"><span class="badge green">مجاني</span>
        <div class="amount">$0</div><p class="muted">للتجربة والبداية</p>
        <ul><li>حتى إجراءين</li><li>تصنيف التكبيس</li><li>تنبيه المتابعة</li><li>القارئ الصوتي</li></ul></div>
      <div class="card pricecard rec"><span class="badge gold">وفّر 20% بالسنوي</span>
        <div class="amount">$9.99</div><p class="muted">شهرياً · أو $7.99/شهر بالخطة السنوية</p>
        <ul><li>كل اللوحات والتصاميم الـ22</li><li>أليرتات VIP</li><li>روابط OBS كاملة</li><li>أهداف وتحديات وألعاب</li></ul>
        <button class="btn" style="width:100%" onclick="go('pricing')">عرض كل الخطط</button></div>
    </div>`;
}
function accountEditDialog() {
  openModal('تعديل الحساب', `
    <div class="field"><label>الاسم المعروض</label><input value="صاحب الموقع"></div>
    <div class="field"><label>البريد الإلكتروني</label><input value="" dir="ltr" placeholder="you@example.com" readonly>
      <p class="hint">البريد للقراءة فقط ويُربط مع حسابات المستخدمين عند الإطلاق.</p></div>
    <div class="field"><label>كلمة مرور جديدة</label><input type="password" autocomplete="new-password"></div>
    <div class="field"><label>تأكيد كلمة المرور</label><input type="password" autocomplete="new-password"></div>
    <div class="row"><button class="btn" onclick="closeModal();toast('✅ حُفظ الحساب')">حفظ</button>
    <button class="btn ghost" onclick="closeModal()">إلغاء</button></div>`);
}
function pageSettings() {
  return pageHead('⚙️', 'الإعدادات', 'إعدادات مساحة العمل وإدارة روابط البث.')
    + `<div class="grid g2">
      <div class="card">
        <h3>إعدادات مساحة العمل</h3>
        <div class="field" style="margin-top:14px"><label>اسم مساحة العمل</label>
          <input value="${esc(settings.workspace)}" onchange="settings.workspace=this.value;saveSettings()"></div>
        <div class="field"><label>لغة الواجهة</label>
          <select onchange="toast('الواجهة بالعربية حالياً — لغات إضافية عند الإطلاق')">
            <option selected>العربية</option><option>English</option><option>Deutsch</option><option>Türkçe</option></select></div>
        <div class="field"><label>رمز الإدارة ADMIN_TOKEN</label>
          <input type="password" dir="ltr" value="${esc(settings.token)}" placeholder="الرمز الذي عيّنته على الخادم"
            onchange="settings.token=this.value.trim();saveSettings();toast('حُفظ رمز الإدارة على هذا الجهاز')">
          <p class="hint">يُحفظ على جهازك فقط ويُرسل مع طلبات الاتصال والتجربة. بدونه لن تعمل أزرار التحكم إذا فعّلت الرمز على الخادم.</p></div>
        <button class="btn cyan" style="width:100%" onclick="saveSettings();toast('✅ حُفظت التغييرات')">حفظ التغييرات</button>
      </div>
      <div class="card">
        <h3>🔗 روابط البث</h3>
        <p class="muted" style="margin:10px 0">روابط الأوفرلاي الشفافة لبثك. تجديد الروابط يُبطل الروابط القديمة عند الإطلاق الرسمي.</p>
        ${linkRow('🧩 المشهد', overlayUrl('scene', { design: settings.design, target: settings.goalTarget }))}
        ${linkRow('🏆 اللوحات', overlayUrl('boards', { type: settings.boardType, design: settings.design }))}
        ${linkRow('✨ آخر التفاعلات', overlayUrl('latest', { design: settings.latestDesign }))}
        ${linkRow('💗 هدف أحبني', overlayUrl('goal', { kind: 'heartme', target: settings.goalTarget }))}
        ${linkRow('💬 التعليقات', overlayUrl('comments'))}
        ${linkRow('🎁 الأليرتات', overlayUrl('alerts', { design: settings.latestDesign }))}
        <div class="row" style="margin-top:15px">
          <button class="btn amber" onclick="if(confirm('تجديد روابط البث؟ الروابط الحالية ستتوقف عند الإطلاق الرسمي.'))toast('جُدّدت الروابط — انسخها من جديد إلى OBS')">♻️ تجديد روابط البث</button>
          <button class="btn danger" onclick="post('/api/reset').then(()=>toast('♻️ صُفّرت جلسة البث'))">تصفير الجلسة</button>
        </div>
      </div>
    </div>`;
}
function pagePricing() {
  return pageHead('👑', 'خطط الاشتراك', 'ابدأ مجاناً وارتقِ متى ما كبر بثك. الدفع مرحلة لاحقة — صاحب الموقع يستخدم كل المزايا الآن.')
    + pricingHTML()
    + `<div class="card" style="text-align:center;margin-top:26px">
        <h3>كل الخطط المدفوعة تشمل</h3>
        <p class="muted">إجراءات غير محدودة · 22 تصميم لوحات · أليرتات VIP · أهداف وتحديات وألعاب · روابط OBS كاملة · دعم فني · تحديثات مستمرة</p>
      </div>`;
}

/* ================= wiring ================= */
const PAGES = {
  home: pageHome, creators: pageCreators, editor: pageEditor, layout: pageLayout, scene: pageScene,
  actions: pageActions, gallery: pageGallery, addons: pageAddons, ramadan: pageRamadan,
  gifts: pageGifts, supporters: pageSupporters, boards: pageBoards, latest: pageLatest,
  analytics: pageAnalytics, room: pageRoom, challenges: pageChallenges, games: pageGames,
  music: pageMusic, tts: pageTTS, bot: pageBot, comments: pageComments, goals: pageGoals,
  social: pageSocial, donations: pageDonations, account: pageAccount, settings: pageSettings,
  pricing: pagePricing,
};
const AFTER = { scene: afterScene, boards: afterBoards, latest: afterLatest, ramadan: afterRamadan, tts: afterTTS, social: afterSocial };

async function connectFrom(username) {
  username = String(username || '').trim().replace(/^@/, '');
  if (!username) { toast('اكتب اسم مستخدم TikTok أولاً'); focusConnect(); return; }
  $('#ttUser').value = username;
  await post('/api/connect', { username });
  toast('🔴 جارٍ الاتصال ببث @' + username + '… لازم يكون البث مباشراً الآن');
}
async function disconnectTikTok() { await post('/api/disconnect'); toast('قُطع الاتصال بالبث'); }
$('#connectBtn').onclick = () => connectFrom($('#ttUser').value);
$('#disconnectBtn').onclick = disconnectTikTok;
$('#ttUser').addEventListener('keydown', e => { if (e.key === 'Enter') connectFrom(e.target.value); });
$('#langSel').onchange = e => { if (e.target.value !== 'ar') { toast('الواجهة بالعربية حالياً — لغات إضافية عند الإطلاق'); e.target.value = 'ar'; } };

function applyState(s) {
  S = s;
  const pill = $('#connPill');
  if (s.connected) { pill.textContent = 'متصل @' + (s.username || ''); pill.className = 'pill on'; }
  else if (s.connecting) { pill.textContent = 'جارٍ الاتصال…'; pill.className = 'pill wait'; }
  else if (s.mock) { pill.textContent = 'وضع التجربة'; pill.className = 'pill mock'; }
  else { pill.textContent = 'غير متصل'; pill.className = 'pill off'; }
  $('#disconnectBtn').classList.toggle('hidden', !(s.connected || s.connecting));
  $('#connectBtn').classList.toggle('hidden', !!(s.connected || s.connecting));
  $('#accLive').textContent = s.connected ? '🔴 بث مباشر الآن' : s.mock ? '🧪 محاكاة تجريبية' : 'لا يوجد بث نشط';
  $('#accName').textContent = s.username ? '@' + s.username : 'صاحب الموقع';
  $('#cViewers').textContent = s.connected || s.mock ? fmt(s.viewerCount) : '—';
  $('#cTotal').textContent = s.connected || s.mock ? fmt(s.totalLikes) : '—';
  if (s.error && applyState._err !== s.error) { applyState._err = s.error; toast('⚠️ ' + s.error); }
  // live-refresh data sections without stealing focus from inputs
  const liveRoutes = ['home', 'boards', 'supporters', 'latest', 'comments', 'goals', 'analytics', 'tts'];
  const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  if (liveRoutes.includes(route) && !typing && $('#modalWrap').classList.contains('hidden')) {
    const y = window.scrollY;
    $('#main').innerHTML = PAGES[route]();
    if (AFTER[route]) AFTER[route]();
    window.scrollTo(0, y);
  }
}
function showAlertPop(ev) {
  if (['gift', 'follow', 'subscribe', 'share'].includes(ev.type) && route !== 'home') return;
  const msg = ev.type === 'gift' ? `${esc(ev.user.name)} أرسل ${esc(ev.giftName || 'هدية')} × ${ev.count || 1} 🎁`
    : ev.type === 'follow' ? `${esc(ev.user.name)} تابعك الآن ➕`
    : ev.type === 'subscribe' ? `${esc(ev.user.name)} اشترك بالمجتمع 👑`
    : `${esc(ev.user.name)} شارك البث ↗️`;
  const el = document.createElement('div');
  el.className = 'alertpop';
  el.innerHTML = `<div class="inner">${frameHTML(ev.user, 190, settings.latestDesign)}
    <div class="bigname" style="margin-top:10px">${msg}</div></div>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 3600);
}
function connectWS() {
  const ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws.onmessage = m => {
    try {
      const d = JSON.parse(m.data);
      if (d.type === 'state') applyState(d.state);
      if (d.type === 'event') showAlertPop(d.event);
    } catch (_) {}
  };
  ws.onclose = () => setTimeout(connectWS, 2000);
  ws.onerror = () => { try { ws.close(); } catch (_) {} };
}
const startRoute = (location.hash || '').replace('#/', '');
go(PAGES[startRoute] ? startRoute : 'home');
connectWS();
fetch('/api/state').then(r => r.json()).then(d => applyState(d.state)).catch(() => {});
