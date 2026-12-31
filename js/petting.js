// ---------- 戳戳臉：大手從點的那一邊戳一下，指尖陷進臉裡、彈回來，手就收走 ----------
// 圖由 tools/draw_hand_fx.py 產生；TIP＝指尖在圖裡的位置
const TIP = [3, 212];
const IN = 170, HOLD = 420, OUT = 500, END = 760; // 伸到臉、壓住、放開、收完（毫秒）
let handFx = null; // { who, side：1 右邊、-1 左邊, y：戳的高度, start, edge：臉的外緣（逐列） }
let lastTap = null;

addEventListener('pointerdown', e => {
  if (e.target !== $('screen')) return;
  const r = $('screen').getBoundingClientRect();
  lastTap = { x: (e.clientX - r.left) / r.width * 128, y: (e.clientY - r.top) / r.height * 128, at: performance.now() };
}, true);

const pokeBeforeHand = poke;
poke = who => {
  pokeBeforeHand(who);
  act(who, 'idle', 900);
  const cx = actor[who].x, now = performance.now();
  const tap = lastTap && now - lastTap.at < 800 && Math.abs(lastTap.x - cx) < 30 ? lastTap : null; // 從選單按的就沒有點的位置
  handFx = {
    who, start: now, edge: [],
    side: tap ? (tap.x >= cx ? 1 : -1) : (cx > 70 ? -1 : 1),
    y: Math.round(tap ? Math.max(FLOOR - 34, Math.min(FLOOR - 18, tap.y)) : FLOOR - 26),
  };
};

// 臉凹多深：伸到時一下壓進去，放開後凸出來再晃回去（Q 彈）
function dentAt(t) {
  if (t < IN) return 0;
  if (t < HOLD) return 4 * Math.min(1, (t - IN) / 70);
  const k = t - HOLD;
  return 4 * Math.exp(-k / 130) * Math.cos(k / 48);
}
const DIMPLE = 8; // 凹洞的上下半徑
const bumpAt = d => Math.abs(d) < DIMPLE ? Math.cos(d / DIMPLE * Math.PI / 2) ** 2 : 0;

// 戳臉模式：只有從「互動」選單按了「戳戳臉」才戳得到，按「結束」、換房間或離開就收掉
let pokeMode = null; // { room }
const pokeEnd = document.createElement('button');
pokeEnd.id = 'pokeEnd'; pokeEnd.type = 'button'; pokeEnd.className = 'center'; pokeEnd.textContent = '結束戳臉'; pokeEnd.hidden = true;
$('stage').append(pokeEnd);
function pokeHint() {
  wake(); sfx.tap(); toast('點點他的臉頰');
  pokeMode = { room: room() }; pokeEnd.hidden = false;
  updateGuide();
}
function endPoke() {
  if (!pokeMode) return;
  pokeMode = null; pokeEnd.hidden = true; updateGuide();
}
pokeEnd.onclick = () => { sfx.tap(); endPoke(); };

const fxLayer = document.createElement('canvas');
fxLayer.width = fxLayer.height = 128;
const spriteBeforeHand = drawSprite;
drawSprite = (who, frame, ox, oy, flip = false, custom = null) => {
  const h = handFx, t = h ? performance.now() - h.start : 0;
  if (!h || h.who !== who || mode !== 'home' || t < IN) return spriteBeforeHand(who, frame, ox, oy, flip, custom);
  if (t < 900) { frame = FRAMES.shy[1]; custom = null; } // > <
  // 先把他單獨畫出來，再一格一格搬到變形後的位置（不縮放，像素保持方正）
  const keep = ctx.getImageData(0, 0, 128, 128);
  ctx.clearRect(0, 0, 128, 128);
  spriteBeforeHand(who, frame, ox, oy, flip, custom);
  const src = ctx.getImageData(0, 0, 128, 128);
  ctx.putImageData(keep, 0, 0);
  const g = fxLayer.getContext('2d'), dst = g.createImageData(128, 128);
  const from = new Uint32Array(src.data.buffer), to = new Uint32Array(dst.data.buffer);
  const cx = actor[who].x, side = h.side, dent = dentAt(t), k = t - IN;
  const sy = 1 + .07 * Math.exp(-k / 220) * Math.sin(k / 55), wide = 1 + (1 - sy) * .8;
  const lean = -side * 3 * Math.exp(-k / 260) * Math.sin(k / 65);
  h.edge = [];
  for (let y = 0; y < 128; y++) { // 整隻壓一下、晃一下
    const up = Math.max(0, Math.min(1, (FLOOR - y) / 52));
    const v = Math.floor(FLOOR - (FLOOR - y - .5) / sy);
    if (v < 0 || v >= 128) continue;
    for (let x = 0; x < 128; x++) {
      const u = Math.floor(cx + (x + .5 - cx) / wide - lean * up);
      if (u >= 0 && u < 128) to[y * 128 + x] = from[v * 128 + u];
    }
  }
  if (dent > 0) cheek(h, to, dent);
  g.putImageData(dst, 0, 0);
  ctx.drawImage(fxLayer, 0, 0);
};

// 臉頰凹下去：凹線以外的擦掉，只留一條 1 點的線
function cheek(h, px, dent) {
  const side = h.side, top = h.y - DIMPLE, bottom = h.y + DIMPLE;
  const outer = y => { // 這一列最外側的點
    for (let x = side > 0 ? 127 : 0; x >= 0 && x < 128; x -= side) if (px[y * 128 + x] >>> 24 > 100) return x;
  };
  let prev;
  for (let y = top; y <= bottom; y++) {
    const e0 = outer(y);
    if (e0 === undefined) continue;
    const e = e0 - side * Math.round(dent * bumpAt(y - h.y)); // 順著原本的臉形往內凹
    if (prev === undefined) prev = e;
    for (let x = e + side; x >= 0 && x < 128; x += side) px[y * 128 + x] = 0;
    for (let x = prev; ; x += Math.sign(e - x)) { // 和上一列接起來
      if (x !== prev || x === e) px[y * 128 + x] = 0xff1e2c64; // #642c1e
      if (x === e) break;
    }
    h.edge[y] = prev = e;
  }
}

function drawHandFx(now) {
  if (pokeMode) {
    if (mode !== 'home' || room() !== pokeMode.room || S.asleep) endPoke();
    else if (!handFx) for (const who of inRoom()) { // 戳臉的時候乖乖站好
      const w = actor[who];
      if (w.act === 'walk' || w.act === 'idle') { w.target = null; w.next = now + 2500; w.act = 'idle'; }
    }
  }
  if (!handFx) return;
  const h = handFx, t = now - h.start, side = h.side;
  if (t >= END || mode !== 'home' || S.chars[h.who].room !== room()) { handFx = null; return; }
  const a = actor[h.who];
  a.target = null; a.next = now + 2500; // 戳的時候他站好
  const art = img('hand_poke.png');
  if (!art.complete || !art.naturalWidth) return;
  const pressing = t >= IN && t < HOLD;
  const face = h.edge[h.y] ?? Math.round(a.x + side * 23);
  const away = t < IN ? (1 - t / IN) ** 2 * 30 : t > OUT ? ((t - OUT) / (END - OUT)) ** 2 * 90 : Math.max(0, t - HOLD) / (OUT - HOLD) * 9;
  const tx = (pressing ? face - side * 2 : a.x + side * 21) + side * away, ty = h.y - away * .7;
  ctx.save();
  if (pressing) { // 指尖陷進臉裡：臉外緣以內的部分被臉蓋住
    ctx.beginPath();
    for (let y = 0; y < 128; y++) {
      const e = h.edge[y];
      if (e === undefined || Math.abs(y - h.y) > DIMPLE) ctx.rect(0, y, 128, 1);
      else side > 0 ? ctx.rect(e + 1, y, 127 - e, 1) : ctx.rect(0, y, e, 1);
    }
    ctx.clip();
  }
  ctx.translate(Math.round(tx), Math.round(ty));
  ctx.scale(side, 1);
  ctx.drawImage(art, -TIP[0], -TIP[1]);
  ctx.restore();
}

// 愛心往上飄
function drawHandHearts(now) {
  const h = handFx;
  if (!h) return;
  for (let i = 0; i < 2; i++) {
    const t = (now - h.start - IN - i * 120) / 500;
    if (t < 0 || t >= 1) continue;
    spr(i ? 'vfx_heart_s' : 'vfx_heart', Math.round(actor[h.who].x - h.side * (18 + i * 7)) - 4, Math.round(FLOOR - 40 - t * 22));
  }
}
const lifeBeforeHand = drawLife;
drawLife = now => { lifeBeforeHand(now); drawHandFx(now); drawHandHearts(now); };
