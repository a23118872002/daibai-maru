// ---------- 換裝室（規格書 7.5） ----------

// 穿戴資料：S.outfit[角色] = { 配件id: { front:{x,y,s,z}, left:{...}, right?:{...} } }
// z > 0 在身體前面，z < 0 在身體後面，數字越大越上面。right 沒調過就用 left 的鏡像。
const viewOf = (frame, flip) => ([8, 9, 10, 11, 12, 17, 18, 20, 21, 29, 30].includes(frame) ? (flip ? 'right' : 'left') : 'front');

function defaultPlace(id, view) {
  const a = ACCESSORIES[id], [x, y] = view === 'front' ? [0, 0] : a.side;
  return { x, y, s: 1, z: a.behind ? -1 : 1 };
}

function drawAccessory(id, place, ox, oy, view) {
  const a = ACCESSORIES[id], i = img(`acc_${id}.png`);
  if (!i.complete || !i.naturalWidth) return;
  ctx.save();
  ctx.translate(ox + a.cx + place.x, oy + a.cy + place.y);
  ctx.scale(place.s, place.s);
  // 側面只看得到一邊翅膀
  if (a.sideHalf && view !== 'front') ctx.drawImage(i, 32, 0, 32, 64, -a.cx + 32, -a.cy, 32, 64);
  else ctx.drawImage(i, -a.cx, -a.cy);
  ctx.restore();
}

// 畫一隻穿好配件的角色。ox, oy 是 64×64 格子的左上角。
function drawSprite(who, frame, ox, oy, flip = false, custom = null) {
  const view = viewOf(frame, flip), dy = HEAD_DY[frame] || 0, mirror = () => {
    if (flip) { ctx.translate(ox + 32, 0); ctx.scale(-1, 1); ctx.translate(-(ox + 32), 0); }
  };
  const worn = Object.entries(S.outfit[who]).map(([id, v]) => {
    const own = v[view]; // right 有自己調過就照原樣畫，不鏡像
    return { id, mirrored: view === 'right' && !own, place: own || (view === 'right' ? v.left : null) || defaultPlace(id, view) };
  }).sort((a, b) => a.place.z - b.place.z);
  const put = w => {
    ctx.save();
    if (view !== 'right' || w.mirrored) mirror();
    drawAccessory(w.id, w.place, ox, oy + dy, view);
    ctx.restore();
  };
  worn.filter(w => w.place.z < 0).forEach(put);
  const fat = who === 'maru' && isChubby(), fatSheet = fat && !custom && optional('maru_chubby_16frames.png');
  const body = custom ? custom.image : fatSheet || img(CHARS[who].sheet);
  if (body.complete && body.naturalWidth) {
    ctx.save(); mirror();
    if (fat && !fatSheet) { ctx.translate(ox + 32, oy + 58); ctx.scale(1.22, 1.04); ctx.translate(-ox - 32, -oy - 58); } // 還沒畫圓滾滾圖，先橫向撐胖
    ctx.drawImage(body, custom ? custom.sx : frame % 4 * 64, custom ? 0 : Math.floor(frame / 4) * 64, 64, 64, ox, oy, 64, 64);
    ctx.restore();
  }
  worn.filter(w => w.place.z >= 0).forEach(put);
}

// ---------- 換裝室畫面 ----------
const VIEWS = [['front', '正面'], ['left', '左側'], ['right', '右側']];
let dressView = 0, dressPart = 'all', picked = null, drag = null, discarding = false;

function openDress() {
  dressView = 0; picked = null; discarding = false;
  setMode('dress');
  renderDress();
}
function drawDressRoom() {
  ctx.fillStyle = '#efe4d5'; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#e6d5c0';
  for (let x = 0; x < 128; x += 16) ctx.fillRect(x, 0, 8, 104);
  ctx.fillStyle = '#d9a86c'; ctx.fillRect(0, 108, 128, 20);
  ctx.save(); ctx.scale(2, 2); // 放大兩倍方便對位置
  const view = VIEWS[dressView][0];
  drawSprite(S.active, view === 'front' ? 0 : 8, 0, -2, view === 'right');
  ctx.restore();
}

// 取得（沒有就建立）目前方向的擺放設定
function editable() {
  if (!picked || !S.outfit[S.active][picked]) return null;
  const v = S.outfit[S.active][picked], view = VIEWS[dressView][0];
  if (!v[view]) {
    if (view === 'right' && v.left) v.right = { ...v.left, x: -v.left.x };
    else v[view] = defaultPlace(picked, view);
  }
  return v[view];
}
function nudge(change) {
  const p = editable();
  if (!p) return toast('先點一件身上的配件');
  change(p); sfx.tap(); save(); renderDress();
}
function tapItem(id) {
  const outfit = S.outfit[S.active];
  if (!S.owned.includes(id)) return toast(`百貨公司有賣，${ACCESSORIES[id].price} G`);
  if (discarding) return panel(`丟掉${ACCESSORIES[id].name}？`, [['丟掉', () => {
    S.owned.splice(S.owned.indexOf(id), 1);
    for (const o of Object.values(S.outfit)) delete o[id];
    picked = null; renderDress();
  }]], '兩隻都會脫下來。之後想要可以再到百貨公司買。');
  if (!outfit[id]) { outfit[id] = {}; picked = id; add(S.active, 'mood', 20 * (Date.now() - (S.dressed || 0) > 3600000)); S.dressed = Date.now(); }
  else if (picked !== id) picked = id;
  else { delete outfit[id]; picked = null; }
  sfx.tap(); save(); ui(); renderDress();
}

// 調整鈕浮在畫面上，下面只放分類和一排可左右滑的配件
let stripScroll = 0;
function renderDress() {
  const box = $('dress'), over = $('dressOver');
  const oldStrip = box.querySelector('.dstrip');
  if (oldStrip) stripScroll = oldStrip.scrollLeft;
  box.innerHTML = ''; over.innerHTML = '';
  const make = (parent, tag, cls) => { const e = document.createElement(tag); e.className = cls; parent.append(e); return e; };
  const button = (parent, text, fn, cls = '') => {
    const b = make(parent, 'button', cls);
    b.textContent = text; b.onclick = fn; return b;
  };

  const turnView = step => { dressView = (dressView + step) % 3; sfx.tap(); renderDress(); };
  const bar = make(over, 'div', 'dTop'); // 上排一起排，才不會互相蓋住
  button(bar, '← 返回', () => { sfx.tap(); setMode('home'); }, 'dBack');
  button(bar, '後一層', () => nudge(p => (p.z = p.z - 1 || -1)), 'dDown');
  button(bar, '前一層', () => nudge(p => (p.z = p.z + 1 || 1)), 'dUp');
  button(bar, '還原', () => nudge(p => Object.assign(p, defaultPlace(picked, VIEWS[dressView][0]), VIEWS[dressView][0] === 'right' ? { x: -ACCESSORIES[picked].side[0] } : {})), 'dReset');
  button(over, '‹', () => turnView(2), 'dPrev').setAttribute('aria-label', '轉向左邊');
  button(over, '›', () => turnView(1), 'dNext').setAttribute('aria-label', '轉向右邊');
  make(over, 'b', 'dName').textContent = picked ? ACCESSORIES[picked].name : VIEWS[dressView][1];
  const size = make(over, 'div', 'dSize'), now = editable();
  button(size, '−', () => nudge(p => (p.s = SCALES[Math.max(0, SCALES.indexOf(p.s) - 1)])));
  make(size, 'b', '').textContent = `${Math.round((now ? now.s : 1) * 100)}%`;
  button(size, '+', () => nudge(p => (p.s = SCALES[Math.min(SCALES.length - 1, SCALES.indexOf(p.s) + 1)])));

  const tabs = make(box, 'div', 'dtabs');
  for (const [key, name] of [['all', '全部'], ...PARTS]) button(tabs, name, () => { dressPart = key; stripScroll = 0; box.querySelector('.dstrip').scrollLeft = 0; sfx.tap(); renderDress(); }, key === dressPart ? 'on' : '');
  button(tabs, '🗑', () => { discarding = !discarding; sfx.tap(); if (discarding) toast('點一下要丟掉的配件'); renderDress(); }, discarding ? 'bin on' : 'bin').setAttribute('aria-label', '丟掉配件');

  // 只列出自己有的；沒買過的到百貨公司看
  const strip = make(box, 'div', 'dstrip');
  const mine = Object.entries(ACCESSORIES).filter(([id, a]) => (dressPart === 'all' || a.part === dressPart) && S.owned.includes(id));
  if (!mine.length) strip.textContent = '這裡還沒有配件';
  for (const [id, a] of mine) {
    const b = button(strip, '', () => tapItem(id), (S.outfit[S.active][id] ? 'on ' : '') + (picked === id ? 'picked' : ''));
    b.setAttribute('aria-label', a.name);
    const c = document.createElement('canvas'); c.width = c.height = a.size;
    const i = img(`acc_${id}.png`);
    const paint = () => c.getContext('2d').drawImage(i, a.cx - a.size / 2, a.cy - a.size / 2, a.size, a.size, 0, 0, a.size, a.size);
    i.complete ? paint() : i.addEventListener('load', paint, { once: true });
    b.append(c);
  }
  strip.scrollLeft = stripScroll;
}

// 拖曳：手指移動 128 格畫面的 2 格 = 角色的 1 格
const stagePoint = e => {
  const r = $('screen').getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * 64, (e.clientY - r.top) / r.height * 64];
};
$('screen').addEventListener('pointerdown', e => {
  if (mode !== 'dress') return;
  const p = editable();
  if (!p) return toast('先點一件身上的配件');
  const [x, y] = stagePoint(e);
  drag = { p, x, y, px: p.x, py: p.y };
  $('screen').setPointerCapture(e.pointerId);
});
$('screen').addEventListener('pointermove', e => {
  if (!drag) return;
  const [x, y] = stagePoint(e), limit = v => Math.max(-32, Math.min(32, Math.round(v)));
  drag.p.x = limit(drag.px + x - drag.x); drag.p.y = limit(drag.py + y - drag.y);
});
for (const type of ['pointerup', 'pointercancel']) $('screen').addEventListener(type, () => { if (drag) { drag = null; save(); } });
