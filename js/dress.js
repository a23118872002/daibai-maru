// ---------- 換裝飾（規格書 7.5） ----------

// 穿戴資料：S.outfit[角色] = { 配件id: { front:{x,y,s,z}, left:{...}, right?:{...} } }
// z > 0 在身體前面，z < 0 在身體後面，數字越大越上面。位置四個方向各記各的，大小 s 四個方向共用。
// 圖：正面 acc_id.png；側面 acc_id_side.png（朝左畫，右邊自動鏡像；另外畫了 acc_id_right.png 就用它）；背面 acc_id_back.png。
// 有哪些圖寫在配件的 art 裡（例：art: ['side', 'back']）。還沒畫的那一面，先用同一張正面圖。
const viewOf = (frame, flip) => ([41, 42, 43].includes(frame) ? 'back' : [8, 9, 10, 11, 12, 17, 18, 20, 21, 29, 30].includes(frame) ? (flip ? 'right' : 'left') : 'front');
function artOf(id, view) {
  const art = ACCESSORIES[id].art || [], front = { file: `acc_${id}.png`, mirrored: false };
  if (view === 'front') return front;
  if (view === 'back') return art.includes('back') ? { file: `acc_${id}_back.png`, mirrored: false } : front;
  if (view === 'right' && art.includes('right')) return { file: `acc_${id}_right.png`, mirrored: false };
  return art.includes('side') ? { file: `acc_${id}_side.png`, mirrored: view === 'right' } : front;
};

function defaultPlace(id, view) {
  const a = ACCESSORIES[id];
  return { x: 0, y: 0, z: a.behind ? (view === 'back' ? 1 : -1) : 1 }; // 背面看，翅膀背包在身體前面
}

// 這個方向存的位置；右邊沒調過就把左邊鏡像過去
function placeOf(v, id, view) {
  if (v[view]) return v[view];
  if (view === 'right' && v.left) return { ...v.left, x: -v.left.x };
  return defaultPlace(id, view);
}

// 畫一隻穿好配件的角色。ox, oy 是 64×64 格子的左上角。
function drawSprite(who, frame, ox, oy, flip = false, custom = null) {
  const view = viewOf(frame, flip), dy = custom?.nod ?? headShift(who, frame), mirror = () => {
    ctx.translate(ox + 32, 0); ctx.scale(-1, 1); ctx.translate(-(ox + 32), 0);
  };
  // 睡著（含雙人互動裡躺下）時配件先收起來，醒來就回來；存檔裡穿的東西不動
  const asleep = custom ? custom.asleep : FRAMES.sleep.includes(frame);
  const worn = Object.entries(asleep ? {} : S.outfit[who]).map(([id, v]) => ({ id, art: artOf(id, view), place: placeOf(v, id, view), s: v.s ?? v.front?.s ?? 1 }))
    .filter(w => w.art).sort((a, b) => a.place.z - b.place.z);
  const put = w => {
    const a = ACCESSORIES[w.id], i = img(w.art.file);
    if (!i.complete || !i.naturalWidth) return;
    ctx.save();
    ctx.translate(ox + a.cx + w.place.x, oy + dy + a.cy + w.place.y);
    ctx.scale(w.s, w.s);
    if (w.art.mirrored) ctx.scale(-1, 1);
    // 鏡像的圖以角色中線為準翻面
    ctx.drawImage(i, w.art.mirrored ? -(64 - a.cx) : -a.cx, -a.cy);
    ctx.restore();
  };
  worn.filter(w => w.place.z < 0).forEach(put);
  const fat = who === 'maru' && isChubby(), fatSheet = fat && !custom && optional('maru_chubby_16frames.png');
  const body = custom ? custom.image : fatSheet || img(CHARS[who].sheet);
  if (body.complete && body.naturalWidth) {
    ctx.save(); if (flip) mirror();
    if (fat && !fatSheet) { ctx.translate(ox + 32, oy + 58); ctx.scale(1.22, 1.04); ctx.translate(-ox - 32, -oy - 58); } // 還沒畫圓滾滾圖，先橫向撐胖
    ctx.drawImage(body, custom ? custom.sx : frame % 4 * 64, custom ? 0 : Math.floor(frame / 4) * 64, 64, 64, ox, oy, 64, 64);
    ctx.restore();
  }
  worn.filter(w => w.place.z >= 0).forEach(put);
}

// ---------- 換裝飾畫面 ----------
// 依轉動順序排，按 › 一直轉就是一圈
// 旋轉看角色一律用兩腳著地的站姿
const standFrame = view => (view === 'front' ? 0 : view === 'back' ? 42 : S.active === 'maru' ? 10 : 8);
const LEG_ROW = { daibai: 54, maru: 55 }; // 格子裡這一排以下是腳
const VIEWS = [['front', '正面', 0], ['left', '左側', 8], ['back', '背面', 41], ['right', '右側', 8]];
let dressView = 0, dressPart = 'hat', picked = null, drag = null, discarding = false;

function openDress() {
  dressView = 0; picked = null; discarding = false;
  trayOpen = false; discarding = false;
  setMode('dress');
  renderDress();
  if (!S.dressTip) panel('換裝飾怎麼用', [['知道了', () => { S.dressTip = true; }]], '① 按左右箭頭，從正面、側面、背面看角色。<br>② 點一件飾品戴上，手指在畫面上拖曳調整位置，右下角 − ＋ 調大小。<br>③ 每個角度的位置各自記住，調好就固定。');
}
// 換裝飾的畫布用手機的實際像素畫：角色可以放大一點五倍左右，每一格還是整數個像素，不會糊
function dressScale() {
  const c = $('screen');
  // iPhone 改畫布點數後，有時會改用點數當顯示大小；顯示尺寸鎖回 128 格
  c.style.width = c.style.height = 'calc(128 * var(--u))';
  const wide = c.getBoundingClientRect().width || 128;
  const k = Math.max(1, Math.round(wide * (devicePixelRatio || 1) / 128));
  return { k, m: Math.max(k, Math.floor(k * 1.6)) }; // k：背景一格；m：角色一格
}
function drawDressRoom() {
  const c = $('screen'), { k, m } = dressScale();
  if (c.width !== 128 * k) c.width = c.height = 128 * k;
  ctx.imageSmoothingEnabled = false;
  ctx.save(); ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.fillStyle = '#efe4d5'; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#e6d5c0';
  for (let x = 0; x < 128; x += 16) ctx.fillRect(x, 0, 8, 92);
  ctx.fillStyle = '#d9a86c'; ctx.fillRect(0, 92, 128, 36);
  ctx.fillStyle = '#7E5A42'; ctx.fillRect(0, 92, 128, 1);
  ctx.fillStyle = '#e8bd85'; ctx.fillRect(0, 93, 128, 2);
  const [view] = VIEWS[dressView];
  ctx.setTransform(m, 0, 0, m, 64 * k - 32 * m, 99 * k - FOOT[S.active] * m); // 腳踩在分類上方
  // 呼吸：身體和飾品一起往下沉 1 格，腳留在原地不動
  const breath = Math.floor(performance.now() / 800) % 2, leg = LEG_ROW[S.active];
  const part = (top, height, dy) => {
    ctx.save(); ctx.beginPath(); ctx.rect(-16, top, 96, height); ctx.clip();
    drawSprite(S.active, standFrame(view), 0, dy, view === 'right');
    ctx.restore();
  };
  part(-16, leg + 16 + breath, breath);
  part(leg, 80 - leg, 0);
  ctx.restore();
}
// 離開換裝飾，畫布改回 128 格
const dressMode = setMode;
setMode = next => {
  dressMode(next);
  if (next !== 'dress' && $('screen').width !== 128) { $('screen').width = $('screen').height = 128; $('screen').style.width = $('screen').style.height = ''; ctx.imageSmoothingEnabled = false; }
};

// 取得（沒有就建立）目前方向的擺放設定
function editable() {
  if (!picked || !S.outfit[S.active][picked]) return null;
  const v = S.outfit[S.active][picked], view = VIEWS[dressView][0];
  if (!artOf(picked, view)) return null;
  return (v[view] = v[view] || { ...placeOf(v, picked, view) });
}
const noEdit = () => '先點一件身上的配件';
function resize(step) { // 大小四個方向一起變
  const v = picked && S.outfit[S.active][picked];
  if (!v) return toast('先點一件身上的配件');
  const now = SCALES.indexOf(v.s ?? v.front?.s ?? 1);
  v.s = SCALES[Math.max(0, Math.min(SCALES.length - 1, now + step))];
  sfx.tap(); save(); renderDress();
}
function nudge(change) {
  const p = editable();
  if (!p) return toast(noEdit());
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
let trayOpen = false; // 點了分類，紙箱才打開
function renderDress() {
  const box = $('dress'), over = $('dressOver');
  box.innerHTML = ''; over.innerHTML = '';
  const make = (parent, tag, cls) => { const e = document.createElement(tag); e.className = cls; parent.append(e); return e; };
  const button = (parent, text, fn, cls = '') => {
    const b = make(parent, 'button', cls);
    b.textContent = text; b.onclick = fn; return b;
  };

  const turnView = step => { dressView = (dressView + step) % VIEWS.length; sfx.tap(); renderDress(); };
  const bar = make(over, 'div', 'dTop'); // 上排一起排，才不會互相蓋住
  button(bar, '← 返回', () => { sfx.tap(); setMode('home'); }, 'dBack');
  button(bar, '後一層', () => nudge(p => (p.z = p.z - 1 || -1)), 'dDown');
  button(bar, '前一層', () => nudge(p => (p.z = p.z + 1 || 1)), 'dUp');
  button(bar, '還原', () => nudge(p => Object.assign(p, defaultPlace(picked, VIEWS[dressView][0]))), 'dReset');
  button(over, '‹', () => turnView(VIEWS.length - 1), 'dPrev').setAttribute('aria-label', '轉向左邊');
  button(over, '›', () => turnView(1), 'dNext').setAttribute('aria-label', '轉向右邊');
  const [view, viewName] = VIEWS[dressView], on = picked && S.outfit[S.active][picked];
  const foot = make(over, 'div', 'dBar'); // 方向和大小排成同一列，高度對齊
  make(foot, 'b', 'dName').textContent = on ? `${viewName}・${ACCESSORIES[picked].name}` : viewName;
  const size = make(foot, 'div', 'dSize');
  button(size, '−', () => resize(-1));
  make(size, 'b', '').textContent = `${Math.round((on ? on.s ?? on.front?.s ?? 1 : 1) * 100)}%`;
  button(size, '+', () => resize(1));

  if (trayOpen) { // 紙箱：只列出自己有的；沒買過的到百貨公司看
    const strip = make(box, 'div', 'dstrip');
    const mine = Object.entries(ACCESSORIES).filter(([id, a]) => a.part === dressPart && S.owned.includes(id));
    if (!mine.length) strip.textContent = '箱子裡還沒有這類配件';
    for (const [id, a] of mine) {
      const b = button(strip, '', () => { if (!discarding) trayOpen = false; tapItem(id); }, (S.outfit[S.active][id] ? 'on ' : '') + (picked === id ? 'picked' : ''));
      b.setAttribute('aria-label', a.name);
      // 每格一樣大：只取圖案本身，置中放進正方形，再縮放成同樣大小（翅膀不會撐爆箱子）
      const c = document.createElement('canvas');
      const i = img(`acc_${id}.png`);
      const paint = () => fitIcon(c, i);
      i.complete ? paint() : i.addEventListener('load', paint, { once: true });
      b.append(c);
    }
  }
  over.classList.toggle('open', trayOpen);
  const tabs = make(box, 'div', 'dtabs');
  const cats = make(tabs, 'div', 'cats');
  for (const [key, name] of PARTS) button(cats, name, () => {
    trayOpen = !(trayOpen && dressPart === key); dressPart = key; sfx.tap(); renderDress(); // 再點一次就收起來
  }, trayOpen && key === dressPart ? 'on' : '');
  button(tabs, '🗑', () => { discarding = !discarding; trayOpen = trayOpen || discarding; sfx.tap(); if (discarding) toast('點一下要丟掉的配件'); renderDress(); }, discarding ? 'bin on' : 'bin').setAttribute('aria-label', '丟掉配件');
}

function fitIcon(canvas, image) {
  const w = image.naturalWidth, h = image.naturalHeight, probe = document.createElement('canvas');
  probe.width = w; probe.height = h;
  const g = probe.getContext('2d'); g.drawImage(image, 0, 0);
  const px = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return;
  const bw = x1 - x0 + 1, bh = y1 - y0 + 1, side = Math.max(bw, bh);
  canvas.width = canvas.height = side;
  canvas.getContext('2d').drawImage(image, x0, y0, bw, bh, Math.floor((side - bw) / 2), Math.floor((side - bh) / 2), bw, bh);
}

// 拖曳：手指移動多少，飾品就跟著角色的格子走多少
const stagePoint = e => {
  const r = $('screen').getBoundingClientRect();
  const { k, m } = dressScale(), cells = 128 * k / m;
  return [(e.clientX - r.left) / r.width * cells, (e.clientY - r.top) / r.height * cells];
};
$('screen').addEventListener('pointerdown', e => {
  if (mode !== 'dress') return;
  const p = editable();
  if (!p) return toast(noEdit());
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
