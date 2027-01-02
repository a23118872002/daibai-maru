// ---------- 長按角色：像素手把他抓起來 ----------
// 角色用現成的驚訝兩格，整隻繞著捏住的點輕輕擺、身體軟軟地彎；手是 ui_hand_grab.png（tools/make_ui6.py 產生）。
// 之後自己畫抓握的手，存成 assets/hand_grab.png 就會自動換掉。
const HOLD_MS = 420;
const GRABBABLE = ['maru', 'daibai'];
let held = null, pressing = null, swallowClick = false;
const gamePoint = e => {
  const r = $('screen').getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * 128, (e.clientY - r.top) / r.height * 128];
};
// 站著那一格，頭頂在第幾排
const heads = {};
function headRow(who) {
  if (heads[who] !== undefined) return heads[who];
  const i = img(CHARS[who].sheet);
  if (!i.complete || !i.naturalWidth) return 8;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, 64, 64, 0, 0, 64, 64);
  const px = g.getImageData(0, 0, 64, 64).data;
  let y = 0; while (y < 63 && !Array.from({ length: 64 }, (_, x) => px[(y * 64 + x) * 4 + 3]).some(v => v > 100)) y++;
  return (heads[who] = y);
}
// 把角色（含配件）單獨畫一次存起來，放大 4 倍備用，之後整隻一起轉才不會扭曲
const BOX = 96, K = 4, NECK = 61; // 角色放在 96×96 的正中間（圖的第 n 排＝這裡的 n+16）；脖子在圖的第 45 排
function scale2x(src, w, h) {
  const out = new Uint32Array(w * h * 4), at = (x, y) => src[Math.max(0, Math.min(h - 1, y)) * w + Math.max(0, Math.min(w - 1, x))];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = at(x, y), a = at(x, y - 1), b = at(x + 1, y), c = at(x - 1, y), d = at(x, y + 1), o = y * 4 * w + x * 2;
    out[o] = c === a && c !== d && a !== b ? a : p; out[o + 1] = a === b && a !== c && b !== d ? b : p;
    out[o + w * 2] = d === c && d !== b && c !== a ? c : p; out[o + w * 2 + 1] = b === d && b !== a && d !== c ? d : p;
  }
  return out;
}
function snapshot(who, frame) {
  const keep = keepScreen();
  ctx.clearRect(0, 0, 128, 128);
  drawSprite(who, frame, 32, 32);
  const px = readGamePixels(16, 16, BOX, BOX);
  restoreScreen(keep);
  let top = -1, sum = 0, n = 0; // 最高的那一撮＝捏住的地方
  for (let y = 0; y < BOX && (top < 0 || y < top + 3); y++) for (let x = 0; x < BOX; x++) if (px[y * BOX + x] >>> 24 > 100) { if (top < 0) top = y; sum += x + .5; n++; }
  const pinch = n ? [Math.round(sum / n), top + 3] : [48, 24];
  return { px: scale2x(scale2x(px, BOX, BOX), BOX * 2, BOX * 2), pinch, stretch: who === 'daibai' ? stretchRow(px, pinch[1]) : pinch[1] - 1 };
}
// 大白沒有雞冠：拉長要挑額頭上「兩側線幾乎是直的、中間沒有五官」的那兩排，不然頭頂的弧線會被撐成黑色尖角
function stretchRow(px, py) {
  const dark = (x, y) => { const v = px[y * BOX + x]; return v >>> 24 > 100 && (v & 255) * .3 + (v >>> 8 & 255) * .59 + (v >>> 16 & 255) * .11 < 140; };
  const edges = y => { let a = 0, b = BOX - 1; while (a < b && !(px[y * BOX + a] >>> 24 > 100)) a++; while (b > a && !(px[y * BOX + b] >>> 24 > 100)) b--; return [a, b]; };
  let best = py + 8, score = 99;
  for (let y = py + 4; y <= py + 14; y++) {
    const [a, b] = edges(y), [c, d] = edges(y + COMB);
    let face = false;
    for (let x = a + 4; x <= b - 4; x++) if (dark(x, y) || dark(x, y + 1)) face = true;
    const slope = Math.abs(a - c) + Math.abs(b - d);
    if (!face && slope < score) { score = slope; best = y; }
  }
  return best;
}
const turned = document.createElement('canvas'); turned.width = turned.height = BOX + 32;
// 抓起來的表情三段：先嚇一跳 → 瞇成 > < → 呆呆地任人抓（豆豆眼）
const SQUINT = 3, CALM = 0, STARTLE_MS = 700, SQUINT_MS = 1700;
const COMB = 2; // 只拉雞冠中段這 2 排（沒有橫向黑線的地方），底部的線才不會被撐粗
// 整隻連著彎，不裁切：以捏住的點轉 angle；脖子附近開始再漸漸多彎 bend，到身體才彎足
// (sx, sy) 是捏住的點在畫面上的位置
function drawTurned(pose, sx, sy, angle, bend, pull) {
  const size = BOX + 32, g = turned.getContext('2d'), out = g.createImageData(size, size), o = new Uint32Array(out.data.buffer);
  const [px, py] = pose.pinch, cos = Math.cos(angle), sin = Math.sin(angle), mid = size / 2, big = BOX * K;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = x + .5 - mid, dy = y + .5 - 40, hu = px + dx * cos + dy * sin, hv = py - dx * sin + dy * cos;
    let u = hu, v = hv;
    for (let pass = 0; pass < 2; pass++) { // 往回推這一點原本在圖的哪裡
      const w = Math.max(0, Math.min(1, (v - (NECK - 10)) / 20)), t = bend * w * w * (3 - 2 * w), c = Math.cos(t), n = Math.sin(t);
      u = px + (hu - px) * c + (hv - NECK) * n; v = NECK - (hu - px) * n + (hv - NECK) * c;
    }
    const from = pose.stretch, d = v - from; // 雞冠（大白是額頭）被捏著拉長：中段撐開 pull 格，以下整隻往下掉 pull 格
    if (d > 0 && pull) v = from + (d < COMB + pull ? d * COMB / (COMB + pull) : d - pull);
    const iu = Math.floor(u * K), iv = Math.floor(v * K);
    if (iu >= 0 && iv >= 0 && iu < big && iv < big) o[y * size + x] = pose.px[iv * big + iu];
  }
  // 轉完凸出來的單顆像素拿掉
  const solid = i => o[i] >>> 24 > 100, stray = [];
  for (let i = size; i < o.length - size; i++) if (solid(i) && solid(i - 1) + solid(i + 1) + solid(i - size) + solid(i + size) <= 1) stray.push(i);
  for (const i of stray) o[i] = 0;
  g.putImageData(out, 0, 0);
  ctx.drawImage(turned, Math.round(sx - mid), Math.round(sy - 40));
}
function grab(who, x, y) {
  const a = actor[who];
  wake();
  Object.assign(a, { target: null, until: 0, run: false, climb: null, act: 'idle' });
  held = { who, room: room(), x: Math.round(a.x), feet: FLOOR - (a.depth || 0), tx: x, ty: y, dy: FLOOR - (a.depth || 0) - y, start: performance.now(), last: performance.now(), drop: false, vy: 0, land: 0, lean: 0, swing: 0, tail: 0, flick: 0, pull: 0 };
  held.pose = FRAMES.surprised.map(f => snapshot(who, f));
  held.squint = snapshot(who, SQUINT);
  held.calm = snapshot(who, CALM);
  swallowClick = true; sfx.poke();
}
function letGo() {
  pressing = null;
  if (held && !held.drop) { held.drop = true; held.vy = 0; held.last = performance.now(); }
  if (swallowClick) setTimeout(() => (swallowClick = false), 80);
}
function stepHeld(now) {
  const h = held, a = actor[h.who], dt = Math.min(50, now - h.last), from = h.x;
  h.last = now;
  if (mode !== 'home' || room() !== h.room) { held = null; return; }
  if (!h.drop) { // 跟著手指走，稍微慢半拍才有重量
    const up = Math.min(1, Math.max(0, (now - h.start - 120) / 160)); // 手先下來，再往上提
    const wantX = Math.max(20, Math.min(108, h.tx)), wantFeet = Math.max(62, Math.min(FLOOR, h.ty + h.dy) - 12 * up);
    h.x += (wantX - h.x) * Math.min(1, dt / 60); h.feet += (wantFeet - h.feet) * Math.min(1, dt / 60);
  } else if (!h.land) { // 放手：越掉越快
    h.vy += dt * .0009; h.feet += h.vy * dt;
    if (h.feet >= FLOOR) { h.feet = FLOOR; h.land = now; h.lean = h.swing = 0; sfx.tap(); }
  } else if (now - h.land >= LAND_END) { held = null; a.x = h.x; act(h.who, 'happy', 1200); return; }
  a.x = h.x;
  // 頭跟手跟得緊、擺得小；身體慢半拍甩過去，停手後多晃一下。幅度都設上限，甩再快也不會變形
  if (dt > 0 && !h.land) {
    const v = h.drop ? 0 : (h.x - from) / dt, clamp = (n, m) => Math.max(-m, Math.min(m, n));
    h.swing += ((clamp(v * .9, .16) - h.lean) * .00014 - h.swing * .01) * dt;
    h.lean = clamp(h.lean + h.swing * dt, .18);
    h.flick += ((h.lean + clamp(v * 2.2, .32) - h.tail) * .00006 - h.flick * .0032) * dt;
    h.tail = clamp(h.tail + h.flick * dt, .45);
    const want = h.drop || now - h.start < 120 ? 0 : 4 + Math.min(4, Math.abs(v) * 40); // 甩得越快拉得越長（使用者喜歡長一點）
    h.pull += (want - h.pull) * Math.min(1, dt / 90);
  }
}
function drawHeld(now) {
  if (!held) return;
  const who = held.who;
  stepHeld(now);
  if (!held) { if (mode === 'home' && inRoom().includes(who)) drawFree(who, now); return; } // 結束那一格也要畫，不然會閃一下
  const h = held, x = Math.round(h.x), feet = Math.round(h.feet);
  const beat = Math.floor(now / 220) % 2, age = now - h.start, pose = age > SQUINT_MS ? h.calm : age > STARTLE_MS ? h.squint : h.pose[h.drop ? 0 : beat];
  // 影子留在地上：拉得越高越小、越淡
  const ground = FLOOR - 58 + FOOT[h.who], lift = FLOOR - h.feet, sw = Math.max(6, Math.round(28 - lift * .45));
  ctx.fillStyle = `rgba(90,60,40,${Math.max(.1, .22 - lift * .002)})`;
  ctx.fillRect(Math.round(x - sw / 2) + 2, ground - 1, sw - 4, 1); ctx.fillRect(Math.round(x - sw / 2), ground, sw, 2);
  if (h.land) {
    const p = landing(now - h.land, age > SQUINT_MS ? CALM : age > STARTLE_MS ? SQUINT : FRAMES.surprised[0]);
    return drawSquashed(h.who, p.frame, x, feet - 58 - p.up, p.squash);
  }
  // 捏住的點在畫面上的位置（角色原本的左上角是 x-32, feet-58）
  const sx = x - 48 + pose.pinch[0], sy = feet - 74 + pose.pinch[1];
  const step = n => Math.round(n / .03) * .03, a = step(h.lean);
  drawTurned(pose, sx, sy, a, Math.max(-.34, Math.min(.34, step(h.tail - h.lean))), Math.round(h.pull));
  if (h.drop) return;
  const hand = optional('hand_grab.png') || img('ui_hand_grab.png');
  if (!hand.complete || !hand.naturalWidth) return;
  const reach = Math.max(0, 1 - (now - h.start) / 120); // 一開始從上面伸下來
  ctx.drawImage(hand, Math.round(sx - hand.naturalWidth / 2), Math.round(sy + 4 - hand.naturalHeight - reach * 14));
}

// 落地：壓扁 → 彈一小下 → 再壓一下 → 坐著回神 → 站起來
const LAND_END = 1620;
function landing(t, frame) { // 回傳 { frame, up: 離地幾格, squash: 正數壓扁、負數拉長 }
  if (t < 90) return { frame, up: 0, squash: 4 };
  if (t < 330) { const p = (t - 90) / 240; return { frame, up: Math.round(Math.sin(p * Math.PI) * 6), squash: p < .5 ? -2 : 0 }; }
  if (t < 420) return { frame: FRAMES.sit[0], up: 0, squash: 3 };
  if (t < 1500) return { frame: FRAMES.sit[Math.floor((t - 420) / 360) % 2], up: 0, squash: 0 };
  return { frame: FRAMES.idle[0], up: 0, squash: -2 };
}
// 壓扁／拉長：上半身整段往下或往上移幾格，不縮放，像素保持方正
function drawSquashed(who, frame, x, top, d) {
  const cut = 45, part = (y, h, shift) => {
    ctx.save(); ctx.beginPath(); ctx.rect(0, top + y + shift, 128, h); ctx.clip();
    drawSprite(who, frame, x - 32, top + shift); ctx.restore();
  };
  if (!d) return drawSprite(who, frame, x - 32, top);
  part(cut, 40, 0);
  if (d < 0) part(cut, -d, d); // 拉長時空出來的幾排用腰部補上
  part(-16, cut + 16, d);
}

// 抓著的時候：他自己不走動、不演雙人動作，畫在家具前面
const drawFree = drawActor.current();
updateActor.around(updateFree => (who, now, dt) => { if (!held || held.who !== who) updateFree(who, now, dt); });
drawActor.around(drawFree => (who, now) => { if (!held || held.who !== who) drawFree(who, now); });
duoArt.around(duoFree => () => (held ? null : duoFree()));
drawLife.after(now => { drawHeld(now); });

$('screen').addEventListener('pointerdown', e => {
  if (mode !== 'home' || held) return;
  const [x, y] = gamePoint(e);
  const who = inRoom().find(k => GRABBABLE.includes(k) && actor[k].act !== 'sleep' && !actor[k].climb && Math.abs(actor[k].x - x) < 20 && y > FLOOR - (actor[k].depth || 0) - 52 && y < FLOOR - (actor[k].depth || 0) + 8);
  if (!who) return;
  const id = e.pointerId;
  pressing = { x, y, timer: setTimeout(() => {
    if (!pressing || mode !== 'home') return;
    try { $('screen').setPointerCapture(id); } catch {}
    grab(who, pressing.x, pressing.y); pressing = null;
  }, HOLD_MS) };
});
$('screen').addEventListener('pointermove', e => {
  const [x, y] = gamePoint(e);
  if (held && !held.drop) { held.tx = x; held.ty = y; }
  else if (pressing && Math.hypot(x - pressing.x, y - pressing.y) > 6) { clearTimeout(pressing.timer); pressing = null; } // 滑動不算長按
});
for (const type of ['pointerup', 'pointercancel']) $('screen').addEventListener(type, () => { if (pressing) clearTimeout(pressing.timer); letGo(); });
$('screen').addEventListener('contextmenu', e => e.preventDefault()); // 長按不要跳出瀏覽器選單
// 抓到一半跑去別的畫面（布置、百貨…）：直接放下

setMode.around(modeFree => (...args) => { if (args[0] !== 'home') held = pressing = null; return modeFree(...args); });
// 抓完放手不算「戳一下」
screenTap.around(tapped => e => { if (swallowClick) { swallowClick = false; return; } tapped(e); });
$('screen').style.touchAction = 'none';
