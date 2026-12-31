// ---------- 「狀態」頁：每隻一張卡。左邊頭像、名字和「操控中」，右邊是在哪裡做什麼，下面六項數值排成三欄兩排 ----------
// 樣式在 style.css 檔尾「狀態頁」，尺寸在這裡照可用空間算。game.js 裡的 showStatus 是舊版，由這裡接手
const STATUS_LOW = 35; // 低於這個數就標紅，和右上角名字的紅點同一個標準
const STATUS_WARN = '#C23B4E';

// 把 8×8 小圖示裁到實際有畫的範圍，和旁邊的字才對得齊；給 color 就整張換成那個顏色
const STATUS_ICONS = {};
function statusIcon(name, color) {
  const id = name + (color || '');
  if (STATUS_ICONS[id]) return STATUS_ICONS[id];
  const i = img(name + '.png');
  if (!i.complete || !i.naturalWidth) return { url: assetUrl(name + '.png'), w: 8, h: 8 };
  const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(i, 0, 0);
  let px;
  try { px = g.getImageData(0, 0, c.width, c.height).data; } catch { return { url: i.src, w: c.width, h: c.height }; }
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (px[(y * c.width + x) * 4 + 3] > 100) {
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (x1 < 0) return { url: i.src, w: c.width, h: c.height };
  const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1;
  const q = o.getContext('2d'); q.drawImage(c, -x0, -y0);
  if (color) { q.globalCompositeOperation = 'source-in'; q.fillStyle = color; q.fillRect(0, 0, o.width, o.height); }
  return (STATUS_ICONS[id] = { art: o, w: o.width, h: o.height });
}
const statusMix = (hex, to, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * (1 - t) + parseInt(to.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');

// 數值條：和上面的狀態列一樣分五格（每格 20%），太低時改紅色
function statusGauge(seg, h, v, color, low) {
  const c = document.createElement('canvas'); c.width = seg * 5 + 4; c.height = h;
  const g = c.getContext('2d'), rect = (col, x, y, rw, rh) => { g.fillStyle = col; g.fillRect(x, y, rw, rh); };
  const fill = low ? STATUS_WARN : color, dark = statusMix(fill, '#5a3d2c', .25), n = Math.ceil(v / 20);
  for (let s = 0; s < 5; s++) {
    const x = s * (seg + 1);
    rect(s < n ? fill : low ? '#EDB0AA' : '#E6D6B8', x, 0, seg, h);
    if (s < n) rect(dark, x, h - 1, seg, 1);
  }
  return c;
}

// 頭像：照螢幕實際像素畫。剛好整數倍就直接放大；不然圓框重畫成清楚的一圈，臉柔化一點
function statusFace(who, size) {
  const dpr = devicePixelRatio || 1, n = Math.round(size * dpr), crisp = n % 48 === 0;
  const c = document.createElement('canvas'); c.width = c.height = n;
  c.style.width = c.style.height = `${n / dpr}px`;
  const src = document.createElement('canvas'); src.width = src.height = 48;
  const i = img(CHARS[who].sheet);
  const paint = () => {
    const g = c.getContext('2d');
    g.clearRect(0, 0, n, n);
    if (crisp) { paintFace(src, who, true); g.imageSmoothingEnabled = false; return g.drawImage(src, 0, 0, n, n); }
    paintFace(src, who, false);
    const disc = (ctx, r, col) => {
      ctx.fillStyle = col; const m = (n - 1) / 2;
      for (let y = 0; y < n; y++) { const d = r * r - (y - m) ** 2; if (d < 0) continue; const x = Math.ceil(m - Math.sqrt(d)); ctx.fillRect(x, y, n - 2 * x, 1); }
    };
    const edge = Math.max(1, Math.round(n / 40));
    disc(g, n / 2, '#6a3e2e'); disc(g, n / 2 - edge, '#ffeece');
    const o = document.createElement('canvas'); o.width = o.height = n;
    const q = o.getContext('2d'); disc(q, n / 2 - edge, '#000');
    q.globalCompositeOperation = 'source-in'; q.imageSmoothingEnabled = true; q.imageSmoothingQuality = 'high';
    q.drawImage(src, 2, 1, 44, 44, 0, 0, n, n); // 稍微放大，小頭像也看得清楚
    g.drawImage(o, 0, 0);
  };
  if (i.complete && i.naturalWidth) paint(); else i.addEventListener('load', paint, { once: true });
  return c;
}

// 操控中的角色在外面時的地點；在家回傳空字串
function placeNow() {
  const m = mode === 'phone' ? beforePhone : mode;
  return m === 'out' ? '外出' : m === 'shop' ? PLACES.find(p => p.id === inside).name : m === 'store' ? STORES[store].name : m === 'door' ? '家門口' : '';
}
function openStatus() {
  panel('狀態', []);
  $('panel').classList.add('tap-close');
  const body = $('panelBody');
  body.className = 'status';
  const css = document.documentElement.style, dpr = devicePixelRatio || 1;
  const u = parseFloat(css.getPropertyValue('--u')) || 2, f = parseFloat(css.getPropertyValue('--f')) || 12;
  const box = body.getBoundingClientRect();
  const snap = v => Math.round(v * dpr) / dpr, px = v => `${snap(v)}px`;
  const make = (parent, tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; parent.append(e); return e; };
  const ink = (parent, text) => make(parent, 'span', 'st-ink', text);
  // 小圖直接畫在 canvas 上，一打開就看得到；ico 讓置中檢查把它算進內容
  const pic = (parent, cls, art, w, h, size = u) => {
    const e = make(parent, 'canvas', 'ico ' + cls); e.width = w; e.height = h;
    e.style.width = `${w * size}px`; e.style.height = `${h * size}px`;
    const g = e.getContext('2d');
    if (art.getContext) g.drawImage(art, 0, 0); else { const i = new Image(); i.onload = () => g.drawImage(i, 0, 0, w, h); i.src = art; }
    return e;
  };

  const sheet = make(body, 'div', '');
  sheet.id = 'statusSheet'; sheet.dataset.who = S.active;
  const sf = f > 8.5 * u ? 7 * u : f; // 視窗特別小時字相對太大，收小一點才放得下
  const F = sf / u; // 字高幾格
  sheet.style.setProperty('--sf', `${sf}px`);

  // 以下都用遊戲格計算
  const count = Object.keys(CHARS).length, W = Math.floor(box.width / u + .01) - 2, H = Math.floor(box.height / u + .01);
  const gap = 4, cardH = Math.min(46, Math.floor((H - 2 - gap * (count - 1)) / count)), k = Math.round(u * dpr);
  const em = t => { const e = ink(sheet, t); e.style.position = 'absolute'; const w = e.getBoundingClientRect().width / u; e.remove(); return w; };
  const big = F > 7.5; // 字相對大的螢幕（例如 1920×1080），左邊那欄和圖示收窄一點
  const side = Math.max(24, Math.ceil(em('操控中')) + (big ? 3 : 4));
  const mainW = W - side, cellW = Math.floor((mainW - 2) / 3);
  const textW = em('飽足');
  // 圖示平常一點＝一格；比較擠的螢幕把每一點少畫一個螢幕像素，還是清楚的
  const iu = cellW - textW - 9 < 5 && k >= 3 ? (k - 1) / k : 1;
  const lineH = Math.ceil(F) + (F > 6.5 ? 2 : 3);
  const cellH = Math.floor((cardH - lineH - 2) / 2);
  const labelH = Math.max(Math.ceil(7 * iu), Math.ceil(F - .25));
  const barH = cellH - labelH >= 6 ? 4 : 3;
  const seg = Math.max(2, Math.floor((cellW - 4 - 4) / 5));
  const tagH = Math.ceil(F) + 2, nameH = Math.ceil(F) + 1;
  // 頭像盡量大，放得下名字和標籤；接近整數倍就用整數倍
  let face = Math.min(side - 4, cardH - tagH - nameH - 6, 24);
  const crisp = [144, 96, 48].map(n => n / k).find(n => n <= face + .01 && n >= face - 4);
  if (crisp) face = crisp;
  const set = (key, v) => sheet.style.setProperty(key, px(v * u));
  set('--W', W); set('--cardH', cardH); set('--gap', gap); set('--side', side); set('--lineH', lineH);
  set('--cellW', cellW); set('--cellH', cellH); set('--labelH', labelH); set('--tagH', tagH); set('--nameH', nameH);
  set('--tagW', side - (big ? 1 : 2)); set('--lgap', cellW - textW - 8 * iu >= 8 ? 2 : 1);

  for (const [who, info] of Object.entries(CHARS)) {
    const c = S.chars[who], me = who === S.active;
    const card = make(sheet, 'div', 'st-card' + (me ? ' me' : ''));
    card.dataset.who = who;
    const left = make(card, 'div', 'st-side');
    left.append(statusFace(who, face * u));
    ink(make(left, 'b', 'center st-name'), info.name);
    if (me) ink(make(left, 'span', 'center st-tag'), '操控中');

    const main = make(card, 'div', 'st-main');
    const where = make(main, 'span', 'center st-where');
    // 人在外面時寫外面的地點，不再寫出門前的房間
    const away = !me && c.away, doing = me ? '跟著你' : away ? PLACES[c.away.place].name : DOING[plan(who).doing];
    const say = room => [room, doing].filter(Boolean).join(' · ');
    // 自己操控的那隻在外面：寫現在真正站的地方
    const outside = me ? placeNow() : '';
    const whereInk = ink(where, say(outside || (away ? '外出' : ROOMS[c.room].name)));

    const grid = make(main, 'div', 'st-grid');
    for (const key of STAT_KEYS(who)) {
      const [icon, , label] = STAT_ICON[key];
      const v = clamp(c[key] || 0), low = v < STATUS_LOW, color = statColor(v);
      const b = make(grid, 'button', 'st-cell' + (low ? ' low' : ''));
      b.type = 'button'; b.dataset.stat = key; b.title = label;
      b.setAttribute('aria-label', `${info.name}的${label} ${Math.round(v)}%${low ? '，太低了' : ''}`);
      const row = make(b, 'span', 'st-label'), p = statusIcon(icon, '');
      pic(row, 'st-ico', p.art || p.url, p.w, p.h, iu * u);
      ink(row, label);
      pic(b, 'st-bar', statusGauge(seg, barH, v, color, low), seg * 5 + 4, barH);
      b.onclick = e => { e.stopPropagation(); sfx.tap(); showStatTip(key, who); body.className = 'status-tip'; };
    }
    // 地點太長：先改用房間簡稱，還是太長再把字縮小
    const have = (mainW - 4) * u, need = () => whereInk.getBoundingClientRect().width;
    if (need() > have && !away && !outside) whereInk.textContent = say(ROOMS[c.room].short || ROOMS[c.room].name);
    if (need() > have) whereInk.style.setProperty('font-size', `${sf * have / need() * .98}px`, 'important');
  }
}

showStatus = openStatus;
// 八格按鈕記的是原本那個函式，照 game.js 的做法重新接上
BUTTONS.find(b => b[0] === '狀態')[1] = openStatus;
for (const b of $('buttons').children) if (b.textContent === '狀態') b.onclick = () => { sfx.tap(); if (mode === 'dress') setMode('home'); openStatus(); };
// 從狀態頁點開的說明，點一下回到狀態頁
const plainPanelClick = $('panel').onclick;
$('panel').onclick = e => {
  if ($('panelBody').className === 'status-tip' && !$('panel').hidden) return openStatus();
  plainPanelClick(e);
};
// 說明開著時去按了別的地方，之後就照平常直接關掉
document.addEventListener('click', e => {
  if ($('panelBody').className === 'status-tip' && !$('panel').contains(e.target)) $('panelBody').className = '';
}, true);
// 狀態頁開著時換了角色，跟著更新
const plainStatusUi = ui;
ui = () => {
  plainStatusUi();
  const sheet = $('statusSheet');
  if (sheet && !$('panel').hidden && sheet.dataset.who !== S.active) openStatus();
};
addEventListener('resize', () => setTimeout(() => { if (!$('panel').hidden && $('panelBody').className === 'status') openStatus(); }, 80));
