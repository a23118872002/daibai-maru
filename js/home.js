// ---------- 收納：衣櫃、布置房間、食物櫃、玩具箱 ----------

// 家具在畫面上的範圍。以底部中心為基準縮放
function furnBox(it) {
  const size = 48 * it.s;
  return { x: it.x + 24 - size / 2, y: it.y + 48 - size, size };
}
function drawFurniture(it, frameNo) {
  const i = img(`furn_${it.id}.png`);
  if (!i.complete || !i.naturalWidth) return;
  const b = furnBox(it);
  ctx.save();
  if (it.f) { ctx.translate(it.x + 24, 0); ctx.scale(-1, 1); ctx.translate(-(it.x + 24), 0); }
  ctx.drawImage(i, frameNo * 48, 0, 48, 48, b.x, b.y, b.size, b.size);
  ctx.restore();
}
// 丸丸房間平常只留軟窩：台燈收起來、書桌只有打工時拿出來（布置房間時都看得到，東西沒有刪掉）
const tucked = (r, it) => r === 'bakery' && mode !== 'decor' && (it.id === 'lamp' || (it.id === 'desk' && actor.maru.act !== 'work'));
function furnitureAt(x, y) {
  return [...S.rooms[room()]].reverse().find(it => {
    if (tucked(room(), it)) return false;
    const b = furnBox(it), pad = b.size / 8;
    return x > b.x + pad && x < b.x + b.size - pad && y > b.y + pad && y < b.y + b.size;
  });
}
// 角色做事時站在家具旁邊、面向它
function station(roomId, id) {
  const it = S.rooms[roomId].find(i => i.id === id), center = it ? it.x + 24 : 64;
  const x = center > 64 ? center - 32 : center + 32;
  return { x, flip: center > x, center };
}

// ---------- 收納選單 ----------
function storageMenu() {
  panel('收納', [
    ['👕 衣櫃', () => openDress()],
    ['🛋 布置房間', () => openDecor()],
    ['🍱 食物櫃', () => pantry()],
    ['🧸 玩具箱', () => toyBox()],
  ]);
}
function pantry() {
  panel('食物櫃', ['bento', 'snack', 'boba'].map(k => [`${FOODS[k].name} ×${S.items[k] || 0}　吃掉`, () => feed(k), !(S.items[k] > 0) && NONE_LEFT[k]]),
    `基礎食材 ×${S.items.ingredient}（大白在廚房做點心用）`);
}
function toyBox() {
  const mine = Object.keys(TOYS).filter(id => S.toys.includes(id));
  panel('玩具箱', mine.map(id => [`${TOYS[id].name}　玩`, () => playToy(id)]), mine.length < 3 ? '百貨公司還有其他玩具。' : '');
}
let playing = null;
function playToy(id) {
  wake();
  const who = S.active;
  act(who, 'happy', 3000); wishDone(who, 'toy');
  playing = { id, who, until: performance.now() + 3000 };
  if (Date.now() - (S.played || 0) > 600000) { S.played = Date.now(); add(who, 'mood', 10); toast(`玩${TOYS[id].name}！心情 +10`); }
  else toast(`玩${TOYS[id].name}！`);
  sfx.poke();
}
function drawToy(now) {
  if (!playing || now > playing.until || S.chars[playing.who].room !== room()) return;
  const i = img(`toy_${playing.id}.png`), x = actor[playing.who].x;
  const bounce = Math.abs(Math.sin(now / 160)) * 14;
  if (i.complete && i.naturalWidth) ctx.drawImage(i, Math.round(x + (x > 64 ? -36 : 8)), Math.round(92 - bounce), 28, 28);
}

// ---------- 布置房間 ----------
let chosen = null, moving = null, before = null, trashing = false;

function openDecor() {
  before = JSON.stringify([S.rooms[room()], S.furniture]);
  chosen = null; trashing = false;
  setMode('decor');
  renderDecor();
}
function drawChosen() {
  if (!chosen) return;
  const b = furnBox(chosen);
  ctx.strokeStyle = '#e0384a'; ctx.lineWidth = 1; ctx.setLineDash([3, 2]);
  ctx.strokeRect(Math.round(b.x) + .5, Math.round(b.y) + .5, Math.round(b.size) - 1, Math.round(b.size) - 1);
  ctx.setLineDash([]);
}
function withChosen(change) {
  if (!chosen) return toast('先點畫面上的家具');
  change(chosen); sfx.tap(); save(); renderDecor();
}
// 清單順序就是畫圖順序：角色後面的排前段，角色前面的排後段
function shift(step) {
  withChosen(it => {
    const list = S.rooms[room()], at = list.indexOf(it), next = list[at + step];
    // 走到分界時，只跨過角色，不換順序
    if (step > 0 && !it.front && (!next || next.front)) it.front = true;
    else if (step < 0 && it.front && (!next || !next.front)) it.front = false;
    else if (next) { list[at] = next; list[at + step] = it; }
  });
}
function sendTo(front) {
  withChosen(it => {
    const list = S.rooms[room()];
    list.splice(list.indexOf(it), 1);
    it.front = front;
    if (front) list.push(it); else list.unshift(it);
  });
}
function renderDecor() {
  const box = $('decor');
  box.innerHTML = '';
  const row = cls => { const d = document.createElement('div'); d.className = cls; box.append(d); return d; };
  const button = (parent, text, fn, off) => {
    const b = document.createElement('button');
    b.textContent = text; b.onclick = fn; lock(b, off); parent.append(b); return b;
  };
  const tip = document.createElement('p');
  tip.textContent = chosen ? `${CATALOG[chosen.id].name}｜在角色${chosen.front ? '前面（會遮住）' : '後面'}${CATALOG[chosen.id].fixed ? '｜固定設備' : ''}` : '拖曳家具調整位置；下面是倉庫';
  box.append(tip);

  const edit = row('drow');
  button(edit, '翻面', () => withChosen(it => (it.f = !it.f)));
  button(edit, '縮小', () => withChosen(it => (it.s = SCALES[Math.max(0, SCALES.indexOf(it.s) - 1)])));
  button(edit, '放大', () => withChosen(it => (it.s = SCALES[Math.min(SCALES.length - 1, SCALES.indexOf(it.s) + 1)])));
  const order = row('drow');
  button(order, '移到最後', () => sendTo(false));
  button(order, '往後', () => shift(-1));
  button(order, '往前', () => shift(1));
  button(order, '移到最前', () => sendTo(true));
  button(edit, '收起', () => withChosen(it => {
    S.rooms[room()].splice(S.rooms[room()].indexOf(it), 1);
    S.furniture[it.id] = (S.furniture[it.id] || 0) + 1; chosen = null;
  }), !chosen ? '先點畫面上的家具' : CATALOG[chosen.id].fixed && '這是固定設備，不能收起來');

  const grid = row('dgrid');
  const stored = Object.entries(S.furniture).filter(([, n]) => n > 0);
  if (!stored.length) grid.textContent = '倉庫是空的';
  for (const [id, n] of stored) {
    const b = button(grid, '', () => {
      const lastBed = BEDS.includes(id) && n + Object.values(S.rooms).flat().filter(it => BEDS.includes(it.id)).length <= 2;
      if (trashing && id === 'desk') return toast('工作桌丟了就不能接案，不能丟');
      if (trashing && lastBed) return toast('家裡至少要留兩張床，大白和丸丸要睡覺');
      if (trashing) return panel(`丟掉一個${CATALOG[id].name}？`, [['丟掉', () => {
        S.furniture[id]--;
        const kept = JSON.parse(before); kept[1][id] = Math.max(0, (kept[1][id] || 0) - 1); before = JSON.stringify(kept); // 取消變更也不會救回來
        renderDecor();
      }]], '丟掉後無法復原，之後可以再到百貨公司買。');
      chosen = { id, x: 40, y: 64, s: 1 };
      const list = S.rooms[room()], split = list.findIndex(i => i.front);
      list.splice(split < 0 ? list.length : split, 0, chosen); S.furniture[id]--; sfx.tap(); save(); renderDecor();
    });
    const c = document.createElement('canvas'); c.width = c.height = 48;
    const i = img(`furn_${id}.png`);
    const paint = () => c.getContext('2d').drawImage(i, 0, 0, 48, 48, 0, 0, 48, 48);
    i.complete ? paint() : i.addEventListener('load', paint, { once: true });
    const label = document.createElement('small'); label.textContent = `${CATALOG[id].name} ×${n}`;
    b.append(c, label);
  }

  const last = row('drow');
  button(last, '取消變更', () => {
    [S.rooms[room()], S.furniture] = JSON.parse(before); save(); sfx.tap(); setMode('home');
  });
  button(last, trashing ? '取消丟掉' : '🗑 丟掉', () => {
    trashing = !trashing; sfx.tap(); renderDecor();
    if (trashing) toast('點倉庫裡要丟的家具（房間裡的先收起）');
  });
  button(last, '完成', () => { save(); sfx.coin(); setMode('home'); toast('房間布置已儲存'); });
}

const decorPoint = e => {
  const r = $('screen').getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * 128, (e.clientY - r.top) / r.height * 128];
};
$('screen').addEventListener('pointerdown', e => {
  if (mode !== 'decor') return;
  const [x, y] = decorPoint(e);
  chosen = furnitureAt(x, y) || null;
  if (chosen) { moving = { x, y, ix: chosen.x, iy: chosen.y }; $('screen').setPointerCapture(e.pointerId); }
  renderDecor();
});
$('screen').addEventListener('pointermove', e => {
  if (!moving || !chosen) return;
  const [x, y] = decorPoint(e), limit = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));
  chosen.x = limit(moving.ix + x - moving.x, -20, 100);
  chosen.y = limit(moving.iy + y - moving.y, -10, 80);
});
for (const type of ['pointerup', 'pointercancel']) $('screen').addEventListener(type, () => { if (moving) { moving = null; save(); } });
