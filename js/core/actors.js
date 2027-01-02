// ---------- 角色動作 ----------
// 有畫才用的圖：檔案不存在就回傳 null
const OPT = {};
function optional(name) {
  if (!OPT[name]) { OPT[name] = new Image(); OPT[name].src = assetUrl(name); }
  return OPT[name].complete && OPT[name].naturalWidth ? OPT[name] : null;
}
const actor = {};
for (const k of Object.keys(CHARS)) actor[k] = { x: k === 'daibai' ? 42 : 86, target: null, act: 'idle', until: 0, flip: false, next: 0 };
let vacuum = null, bubbles = 0;
let mode = 'home', place = 0;

// 邊吃邊播四格食物圖
function eat(who, food) {
  const u = actor[who].use;
  act(who, 'eat', 3200);
  if (u && u.kind === 'table') actor[who].use = { ...u, end: performance.now() + 3600 }; // 坐在餐桌後面吃
  actor[who].food = { id: food, start: performance.now() };
}
// 從某一側跑進房間。side 是往哪個方向走過來的
const comeIn = gameAction(function (who, side) {
  if (side === 'up') return climb(who, [64, 144], [64, FLOOR], true);   // 從樓梯口爬上來
  if (side === 'down') return climb(who, [64, STAIR.end], [64, FLOOR], false); // 從樓梯走下來
  actor[who].climb = null;
  Object.assign(actor[who], { x: { right: 4, left: 124, up: 64, down: 64 }[side], target: { right: 56, left: 72, up: 40, down: 88 }[side], run: true, until: 0, act: 'walk' });
});
// 上下樓：腳的位置從 from 移到 to，back 是背對鏡頭
const climbMs = back => (back ? 950 : 650); // 上樓（背面）慢一點、下樓快一點
// 客廳往二樓的樓梯（遊戲畫面座標，重畫樓梯後改這三個數字就好）：
// top＝樓梯口上緣，超過就裁掉；end＝走到最上面時腳的高度；scale＝走到最上面時的大小
const STAIR = { top: 27, end: 38, scale: .5 };
const climb = gameAction(function (who, from, to, back) {
  const a = actor[who];
  Object.assign(a, { climb: { start: performance.now(), from, to, back }, x: to[0], target: null, run: false, until: 0, act: 'walk' });
});
function drawClimb(who, now) {
  const c = actor[who].climb, t = Math.min(1, (now - c.start) / climbMs(c.back)), step = Math.floor(now / 160) % 2;
  const x = Math.round(c.from[0] + (c.to[0] - c.from[0]) * t), feet = Math.round(c.from[1] + (c.to[1] - c.from[1]) * t) - step;
  const list = c.back ? FRAMES.back : FRAMES.down, f = list[Math.floor(now / FRAME_MS.walk) % list.length];
  ctx.save();
  if (Math.min(c.from[1], c.to[1]) < FLOOR) { // 客廳樓梯：越高越小，超出樓梯口的部分裁掉
    const up = Math.max(0, Math.min(1, (FLOOR - feet) / (FLOOR - STAIR.end))), s = 1 - (1 - STAIR.scale) * up;
    ctx.beginPath(); ctx.rect(0, STAIR.top, 128, 128 - STAIR.top); ctx.clip();
    ctx.translate(x, feet); ctx.scale(s, s); ctx.translate(-x, -feet);
  }
  drawSprite(who, f, x - 32, feet - 58); // 背面只畫有背面圖的配件
  ctx.restore();
}
// 各場景共用：站、走、坐、開心都走這一組，店裡公園不要另寫一套。
function act(who, name, ms) {
  const a = actor[who];
  a.climb = null;
  if (a.run) { a.x = a.target ?? a.x; a.run = false; } // 跑到一半就要做事：直接到定位
  const steps = ANIMS[who]?.[name]; // 有完整動畫的動作，至少播完一輪
  if (steps) ms = Math.max(ms, steps.reduce((n, s) => n + s[1], 0));
  a.act = name; a.since = performance.now(); a.until = a.since + ms; a.target = null; a.use = null; a.then = null; a.lane = 0;
}
const WALK_SPEED = 0.042; // 每毫秒走幾格
const strollSpot = gameAction(who => (who === 'daibai' ? 26 : 74) + Math.random() * 28); // 散步要走到哪（兩隻同房時 spacing.js 接手）
// 前後層：depth＝腳比平常那條地板高幾點（越大越裡面），角色不縮放
const STOVE_DEPTH = 10; // 中層
const r3 = r => (r === 'yard' ? 0 : FLOOR - LANES[Math.floor(Math.random() * 3)]); // 散步挑一層
const FEET_ROW = 56; // 角色圖裡從這一排往下是腳
const atStove = who => who === 'daibai' && actor[who].act === 'work' && S.chars[who].room === 'kitchen';
// 澆花：臉旁邊一個小澆水壺，水從壺嘴往下滴（不要從身體中間噴出去）
const CAN = ['..ooo.......', '.o...o......', '.ooooooo....', '.obbbbbo..oo', '.obwbbboooBo', '.obbbbbobbo.', '.obbbbbooo..', '.ooooooo....'];
function drawWatering(use, x, now) {
  const d = use.flip ? 1 : -1, tip = x + d * 29, top = use.plant - 17 + (Math.floor(now / 300) % 2);
  const colors = { o: '#6a3e2e', b: '#8fd0c4', B: '#c9ece6', w: '#ffffff' };
  CAN.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; ctx.fillStyle = colors[ch]; ctx.fillRect(Math.round(tip + d * (i - 11)), top + j, 1, 1); }));
  for (let k = 0; k < 3; k++) { // 水滴
    const u = (now / 420 + k / 3) % 1, px = Math.round(tip + d * (k % 2)), py = Math.round(top + 5 + u * 12);
    ctx.fillStyle = '#3f7fb0'; ctx.fillRect(px, py, 1, 3);
    ctx.fillStyle = '#8fd0f0'; ctx.fillRect(px + d, py + 1, 1, 2);
  }
}
// 用家具時的小特效，都只在身邊
function drawUseBits(use, x, feet, now) {
  if (use.kind === 'water') return drawWatering(use, x, now);
  const dot = (color, px, py, w = 1, h = 1) => { ctx.fillStyle = color; ctx.fillRect(Math.round(px), Math.round(py), w, h); };
  for (let k = 0; k < 3; k++) {
    const u = (now / 700 + k / 3) % 1, side = k % 2 ? 1 : -1;
    if (use.kind === 'shelf') { // 翻書：小書頁往上飄
      const px = x + side * (18 + k * 3), py = feet - 34 - u * 16;
      dot('#6a3e2e', px - 1, py - 1, 7, 7); dot('#ffffff', px, py, 5, 5); dot('#c9b7a6', px + 1, py + 1, 3); dot('#c9b7a6', px + 1, py + 3, 3);
    } else if (use.kind === 'fridge') { // 冷氣
      const px = x + side * (20 + u * 6), py = feet - 40 + u * 14 + k * 4;
      dot('#9fd3e8', px - 1, py, 6, 3); dot('#ffffff', px, py - 1, 4, 3);
    }
  }
}
// 做菜時噴出來的小東西：方糖、麥穗、草莓、麵粉團（o 是外框色）
const BIT_COLORS = { o: '#6a3e2e', w: '#ffffff', c: '#e6ded6', y: '#f2c14e', d: '#c98a2b', r: '#ee6f6a', g: '#7fb069' };
const BITS = [
  ['.ooooo.', 'owwwwwo', 'owwwwco', 'owwwwco', 'owwccco', '.ooooo.'], // 方糖
  ['..ooo..', '.oyyyo.', 'oydydyo', 'oyyyyyo', '.oydyo.', '..ogo..', '...o...'], // 麥穗
  ['..ogo..', '.ogggo.', 'orrrrro', 'orwrrro', '.orrro.', '..ooo..'], // 草莓
  ['.ooo.', 'owwwo', 'owwco', '.ooo.'], // 麵粉團
];
// 丟丟丟地往兩邊噴，飛到半空就閃一下不見，不落地（使用者 2026-12-31）
function drawCookBits(x, feet, t) {
  const life = 540, gap = 180; // 範圍只在身邊、同時最多 3 個，不要滿廚房
  for (let k = 0; k < life / gap; k++) {
    const at = t - k * gap;
    if (at < 0) continue;
    const u = at % life / life, n = Math.floor(at / life) * 5 + k; // n：第幾個噴出來的
    const side = n % 2 ? 1 : -1, lift = [22, 50, 36, 8, 58][n % 5] * Math.PI / 180;
    const d = 21 + (1 - (1 - u) * (1 - u)) * 9; // 噴出去很快、再慢下來
    const bx = x + side * Math.cos(lift) * d, by = feet - 28 - Math.sin(lift) * d;
    const px = (cx, cy, w = 1, h = 1) => ctx.fillRect(Math.round(cx), Math.round(cy), w, h);
    ctx.fillStyle = BIT_COLORS.d;
    if (u > .82) { px(bx - 3, by); px(bx + 3, by); px(bx, by - 3); px(bx, by + 3); continue; } // 消失前的小閃光
    for (const back of [5]) px(x + side * Math.cos(lift) * (d - back), feet - 28 - Math.sin(lift) * (d - back)); // 速度線
    const art = BITS[n % BITS.length], left = Math.round(Math.min(127 - art[0].length, Math.max(1, bx - art[0].length / 2))), top = Math.round(by - art.length / 2);
    art.forEach((row, j) => [...row].forEach((ch, i) => { if (ch === '.') return; ctx.fillStyle = BIT_COLORS[ch]; ctx.fillRect(left + i, top + j, 1, 1); }));
  }
  spr('vfx_steam', Math.round(x) - 6, feet - 68, t / 160, 4);
}
// ---------- 地板的前後 ----------
const LANES = [96, 106, 116], LANE_NAMES = ['後層', '中層', '前層']; // 三層地板，腳踩的高度
// 每件落地家具在腳下佔一小條：那一層、那一段不能走也不能停，免得像站進家具裡（不分家具種類）
// pad＝腳的半寬：停下來要整個在家具外（10）；路過可以擦到左右邊，只是不穿正中間（0）
function clearLane(r, depth, x1, x2, pad = 10) {
  const line = FLOOR - depth;
  return r === 'yard' || !S.rooms[r].some(it => {
    if (CATALOG[it.id].wall || CATALOG[it.id].flat || it.back || it.front || tucked(r, it) || Math.abs(line - (it.y + 48)) >= 5) return false;
    const box = furnBox(it), reach = (box.w || box.size) * .375 + pad, mid = it.x + 24; // 家具半寬＋腳的半寬
    return Math.max(x1, x2) > mid - reach && Math.min(x1, x2) < mid + reach;
  });
}
// ---------- 走路路線 ----------
// 地板當成三條走道（depth 0／10／20）。出發前算好整條路：家具正中間不穿過，左右邊可以擦過，換層次數越少越好。
// 沒有路：散步就停在走得到、最靠近的地方；有事要做（用家具、出門）才硬穿。換層是原地直著走進走出
const DEPTHS = [0, 10, 20];
const nearDepth = d => DEPTHS.reduce((best, v) => (Math.abs(v - d) < Math.abs(best - d) ? v : best));
function planPath(r, x, depth, tx, want, exact, force) {
  const xs = [...new Set([x, tx, ...Array.from({ length: 22 }, (_, i) => 22 + i * 4)])].sort((p, q) => p - q), n = xs.length;
  const shut = xs.map(v => DEPTHS.map(d => !clearLane(r, d, v, v, 0)));
  const cost = Array(n * 3).fill(Infinity), from = [], done = [];
  const id = (i, l) => i * 3 + l, start = id(xs.indexOf(x), DEPTHS.indexOf(nearDepth(depth)));
  cost[start] = 0;
  for (;;) {
    let at = -1;
    for (let k = 0; k < n * 3; k++) if (!done[k] && cost[k] < Infinity && (at < 0 || cost[k] < cost[at])) at = k;
    if (at < 0) break;
    done[at] = true;
    const i = Math.floor(at / 3), l = at % 3;
    for (const [a, b] of [[i - 1, l], [i + 1, l], [i, l - 1], [i, l + 1]]) {
      if (a < 0 || a >= n || b < 0 || b > 2) continue;
      if (!force && !exact && shut[a][b] && !shut[i][l]) continue; // 不走進家具正中間（已經在裡面的可以走出來）
      const walk = a !== i ? Math.abs(xs[a] - xs[i]) : 0;
      const c = cost[at] + (walk ? walk * (shut[a][b] ? (b ? 30 : 20) : 1) : 14 + (shut[a][b] ? 300 : 0));
      if (c < cost[id(a, b)]) { cost[id(a, b)] = c; from[id(a, b)] = at; }
    }
  }
  let t = xs.indexOf(tx);
  const score = l => cost[id(t, l)] + (DEPTHS[l] === nearDepth(want) ? 0 : exact ? 5000 : 8) + (!exact && !clearLane(r, DEPTHS[l], xs[t], xs[t]) ? 200 : 0);
  if ([0, 1, 2].every(l => cost[id(t, l)] === Infinity)) // 過不去：改到走得到、離目的地最近的地方
    t = xs.map((v, i) => i).filter(i => [0, 1, 2].some(l => cost[id(i, l)] < Infinity)).sort((p, q) => Math.abs(xs[p] - tx) - Math.abs(xs[q] - tx))[0];
  let k = id(t, [0, 1, 2].sort((p, q) => score(p) - score(q))[0]);
  const path = [];
  for (; k !== undefined; k = from[k]) path.unshift({ x: xs[Math.floor(k / 3)], depth: DEPTHS[k % 3] });
  // 同一方向的小步併起來
  const out = path.filter((p, i) => !path[i + 1] || !path[i - 1] || (path[i - 1].depth === p.depth) !== (path[i + 1].depth === p.depth));
  if (exact) out.push({ x: tx, depth: want });
  out.end = xs[t];
  return out;
}
// 站著不走時：想站的那層被佔住，就原地走去空的那層
function standDepth(r, x, at, want) {
  if (clearLane(r, want, x, x)) return want;
  const open = d => clearLane(r, d, x, x) && (!(10 > Math.min(at, d) && 10 < Math.max(at, d)) || clearLane(r, 10, x, x));
  const free = [...DEPTHS].sort((p, q) => Math.abs(p - at) - Math.abs(q - at)).find(open);
  return free === undefined ? want : free;
}
const canReach = (r, x, depth, to) => planPath(r, x, depth, to, depth).end === to;
// 三層都被佔住的位置不能停：往旁邊找最近停得下的地方
function freeSpot(r, x, who) {
  if (clearLane(r, nearDepth(actor[who].depth || 0), x, x)) return null;
  const mate = who === 'maru' ? 'daibai' : 'maru', m = S.chars[mate].room === r && !isAway(mate) ? actor[mate].target ?? actor[mate].x : -999;
  for (let d = 3; d <= 84; d += 3) for (const to of [x - d, x + d]) { // 離對方也要夠遠，不然兩隻會疊在一起
    if (to < 22 || to > 106 || Math.abs(to - m) < 42) continue;
    const depth = DEPTHS.find(k => clearLane(r, k, to, to));
    if (depth !== undefined && canReach(r, x, actor[who].depth || 0, to)) return { x: to, depth };
  }
  return null;
}
// 排前後用：坐著、躺著的要畫在那件家具上面
function actorLine(who) {
  const a = actor[who], r = S.chars[who].room;
  const on = a.act === 'sleep' ? bedIn(r) : a.jump ? S.rooms[r].find(i => i.id === 'toilet') : a.target === null && a.use?.kind === 'seat' ? a.use.it : null;
  if (a.jump && a.jump.kind === 'tub') return 999;
  return on ? on.y + 48 + .6 : FLOOR - (a.depth || 0) + .5;
}
// 走到家具旁邊再用它。o：depth 站多裡面、frame 固定哪一格（背面、側面）、kind 哪一種、ms 待多久、go 走到後做什麼
function goUse(who, it, o) {
  const a = actor[who], x = Math.max(22, Math.min(106, Math.round(it.x + 24 + (o.dx || 0))));
  const go = () => {
    act(who, o.act || 'idle', o.ms);
    a.depth = o.depth || 0;
    a.use = { ...o, x, end: performance.now() + o.ms };
    a.flip = !!o.flip; a.next = a.use.end;
    if (o.go) o.go();
  };
  // 用家具一律從前面走過去，到了再換到動作該站的那層（坐下、看書、冰箱都一樣）
  const walk = o.walkDepth ?? 0;
  if (mode === 'home' && S.chars[who].room === room() && Math.abs(a.x - x) > 2) Object.assign(a, { target: x, then: { x, go, depth: walk, it: o.it, side: o.side }, use: null, until: 0, run: false });
  else { Object.assign(a, { x, target: null, depth: o.depth || 0 }); go(); }
}
// 家具圖裡第 row 排在畫面上的高度
const furnRow = (it, row) => { const b = furnBox(it); return Math.round(b.y + (b.h || b.size) * row / 48); };
const depthAt = feet => Math.max(0, Math.min(40, FLOOR - feet));
const SEAT_ROW = { sofa: 43, spoolsofa: 36, cushion: 40, stool: 36, corncan: 30, bigsofa: 36 };
const SEAT_SLOTS = { bigsofa: [{ side: 'left', dx: -8 }] }; // 一次只坐一隻、坐左邊，黃抱枕露出來、不要坐到扶手
const seatSlots = it => SEAT_SLOTS[it.id] || [{ side: 'mid', dx: 0 }];
function seatBusy(it, side) {
  return Object.values(actor).some(a =>
    (a.use?.kind === 'seat' && a.use.it === it && a.use.side === side)
    || (a.then?.it === it && a.then?.side === side));
}
function pickSeat(it) {
  const free = seatSlots(it).filter(s => !seatBusy(it, s.side));
  return free.length ? free[Math.floor(Math.random() * free.length)] : null;
}
function seatUse(who, it, o = {}) {
  const slot = pickSeat(it);
  if (!slot) return false;
  const onBig = it.id === 'bigsofa';
  goUse(who, it, {
    kind: 'seat', it, depth: depthAt(furnRow(it, SEAT_ROW[it.id] || 40)),
    act: onBig ? 'sit' : undefined, frame: onBig ? undefined : 28, ms: 7000,
    ...o, dx: slot.dx, side: slot.side,
  });
  return true;
}
function useDecor(who, it) { // 書櫃看書、盆栽澆水、冰箱開門、餐桌坐到後面吃
  const b = furnBox(it);
  if (it.id === 'shelf') goUse(who, it, { kind: 'shelf', frame: FRAMES.back[1],     depth: depthAt(b.y + (b.h || b.size)), ms: 4000 });
  else if (it.id === 'plant') {
    const side = it.x + 24 > 64 ? -1 : 1; // 站在房間中間那一側，面向盆栽
    goUse(who, it, { kind: 'water', dx: side * 28, frame: 10, flip: side < 0, plant: furnRow(it, 14), depth: depthAt(b.y + (b.h || b.size)), ms: 3200 });
  } else if (it.id === 'fridge') goUse(who, it, { kind: 'fridge', frame: FRAMES.back[1], depth: depthAt(b.y + (b.h || b.size) + 14), ms: 1100, go: () => setTimeout(() => { if (mode === 'home' && $('panel').hidden) USE.feed(); }, 800) });
  else if (it.id === 'table') goUse(who, it, { kind: 'table', surface: furnRow(it, 30), depth: depthAt(furnRow(it, 36)), ms: 12000, go: () => USE.feed() });
  else return false;
  return true;
}
const updateActor = gameAction(function (who, now, dt) {
  const a = actor[who], c = S.chars[who];
  if (a.use && (a.target !== null || Math.abs(a.x - a.use.x) > 2)) {
    a.depth = 0; a.lane = 0; a.use = null; // 中途走開也回到前面
  }
  if (a.climb) { if (now - a.climb.start < climbMs(a.climb.back)) return; a.climb = null; a.act = 'idle'; }
  if ((isSleeping(who) && bedIn(OWN_ROOM[who])) || a.asleep) { a.act = 'sleep'; a.until = 0; a.target = null; return; }
  if (a.until && now > a.until) { a.act = 'idle'; a.until = 0; a.depth = 0; a.lane = 0; a.use = null; } // 站起來回到前面，不要從家具後面走出來
  if (a.until) return;
  // 半路改去別處就走回原本那層
  const calm = !a.until && !pokeMode && !(duo && now < duo.until) && !(playing && now < playing.until); // 互動、玩耍時走回前層
  const deep = atStove(who) ? STOVE_DEPTH : a.use ? a.use.depth || 0 : a.then && a.target === a.then.x ? a.then.depth : calm ? a.lane || 0 : 0, d0 = a.depth || 0;
  // 走路照算好的路線；站著就只需要決定站哪一層
  const free = !atStove(who) && !a.use && !a.climb && a.act !== 'sleep';
  let goal = deep, goalX = a.target;
  if (free && a.target !== null && !a.until) {
    const want = a.then ? a.then.depth : deep;
    const sig = `${c.room}|${a.target}|${want}|${S.rooms[c.room].map(i => `${i.id}${i.x},${i.y},${i.s}${i.back || i.front ? 1 : ''}`).join()}`;
    if (a.pathSig !== sig) {
      a.pathSig = sig; a.path = planPath(c.room, a.x, d0, a.target, want, !!a.then, a.leaving || !!gathering);
      if (a.path.end !== a.target) { a.pathSig = sig.replace(`|${a.target}|`, `|${a.path.end}|`); a.target = a.path.end; }
    }
    while (a.path.length && Math.abs(a.path[0].depth - d0) <= .5 && Math.abs(a.path[0].x - a.x) <= .5) a.path.shift();
    if (a.path.length) { goal = a.path[0].depth; goalX = a.path[0].x; } else goal = d0;
  } else {
    a.pathSig = null;
    if (free) goal = standDepth(c.room, a.x, d0, deep);
  }
  a.depth = d0 + Math.sign(goal - d0) * Math.min(Math.abs(goal - d0), dt * WALK_SPEED);
  a.vdir = Math.abs(goal - d0) > .5 && a.act !== 'sleep' ? Math.sign(goal - d0) : 0; // 正在往裡走（1）或往外走（-1）
  a.stepping = !!a.vdir && (a.target === null || Math.abs((goalX ?? a.target) - a.x) <= .5);
  if (a.target !== null) {
    const d = (goalX ?? a.target) - a.x;
    if (Math.abs(d) > .5) {
      a.flip = d > 0; // 側面圖只畫朝左
      a.x += Math.sign(d) * Math.min(Math.abs(d), dt * WALK_SPEED); // 全部同一個速度，不會忽快忽慢
    } else if (a.vdir) { a.act = 'walk'; return; }
    a.act = 'walk';
    if (Math.abs(a.target - a.x) < 1 && !(a.path && a.path.some(p => Math.abs(p.depth - a.depth) > .5))) {
      a.target = null; a.run = false; a.act = 'idle';
      const then = a.then; a.then = null; // 走到了才開始做的事（半路被叫去別處就算了）
      if (then && Math.abs(a.x - then.x) < 2) then.go();
    }
  } else {
    a.act = c.full < 35 ? 'hungry' : Math.min(c.clean, c.mood) < 35 ? 'sick' : 'idle';
    const seat = now > a.next && Math.random() < .12 && S.rooms[c.room].find(i => SEAT_ROW[i.id] && pickSeat(i));
    const away = !a.then && !a.vdir && freeSpot(c.room, a.x, who);
    if (away) { a.target = away.x; a.lane = away.depth; return; }
    if (seat && c.room === room() && mode === 'home') return seatUse(who, seat, { ms: 7000 }); // 有人坐了就換下一張空椅子
    if (now > a.next) { a.next = now + 3000 + Math.random() * 5000; let spot = Math.random() < .6 ? strollSpot(who) : null;
      if (spot === null) return;
      let lane = nearDepth(d0);
      if (!clearLane(c.room, lane, spot, spot)) lane = r3(c.room);
      for (let i = 0; i < 12 && !clearLane(c.room, lane, spot, spot); i++) { spot = strollSpot(who); lane = nearDepth(d0); if (!clearLane(c.room, lane, spot, spot)) lane = r3(c.room); } // 不停在家具裡
      if (spot !== null) { a.target = spot; a.lane = lane; }
    }
  }
});
// 上面那格放不下長數字：滿一萬寫成「萬」、滿一億寫成「億」（無條件捨去，不會多報）；手機裡看得到完整數字
const shortGold = n => (n < 10000 ? String(n) : n < 1e8 ? `${Math.floor(n / 1000) / 10}萬` : `${Math.floor(n / 1e7) / 10}億`);

const FOOT = { daibai: 60, maru: 60 }; // 站著時腳底在 64 格裡的第幾排
const bottoms = new WeakMap(); // 每張圖每一格最下面畫到哪一排
function bottomOf(sheet, sx, sy) {
  if (!sheet.complete || !sheet.naturalWidth) return 58;
  let map = bottoms.get(sheet); if (!map) bottoms.set(sheet, (map = {}));
  const key = `${sx},${sy}`;
  if (map[key] === undefined) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(sheet, sx, sy, 64, 64, 0, 0, 64, 64);
    const px = g.getImageData(0, 0, 64, 64).data;
    let y = 63; while (y > 0 && !Array.from({ length: 64 }, (_, x) => px[(y * 64 + x) * 4 + 3]).some(v => v > 100)) y--;
    map[key] = y + 1;
  }
  return map[key];
}
let decorAway = false, popAt = -1e4, popLift = 0; // 布置完重新登場
function drawShadow(who, x, ground, foot) {
  const lift = Math.max(0, ground - foot), w = Math.max(10, 28 - lift * 2);
  ctx.fillStyle = 'rgba(90,60,40,.22)';
  ctx.fillRect(Math.round(x - w / 2) + 2, ground - 1, w - 4, 1);
  ctx.fillRect(Math.round(x - w / 2), ground, w, 2);
}
// 家以外的畫面用：ox 是角色左上角，base 是站在地上時的 oy（跳起來影子留在地上、變小）
const standShadow = (who, ox, oy, base = oy) => drawShadow(who, ox + 32, base + FOOT[who], oy + FOOT[who]);
// 待機動畫：呼吸，約每 5.6 秒快速眨一下眼。任何畫面裡角色站著不動都用這個，不要整張圖上下移
// 兩隻呼吸、眨眼的快慢和起點錯開，站在一起才不像複製的
const BEAT = { daibai: { breath: 860, shift: 430, blink: 6900, at: 2100 }, maru: { breath: 700, shift: 0, blink: 5600, at: 4300 } };
function idleFrame(now, who) {
  const b = BEAT[who] || BEAT.maru, t = now % b.blink;
  return t >= b.at && t < b.at + 150 ? 16 : FRAMES.idle[Math.floor((now + b.shift) / b.breath) % FRAMES.idle.length];
}
// 坐著休息（使用者 2027-01-02：不要每次都害羞）：平常臉坐著，偶爾轉頭看旁邊眨眨眼、舉手揮兩下
function sitFrame(now, who) {
  const t = (now + (who === 'maru' ? 0 : 5200)) % 14000;
  if (t > 6000 && t < 8200) return t > 6900 && t < 7100 ? 30 : 29;
  if (t > 11000 && t < 12600) return Math.floor(t / 400) % 2 ? 27 : 28;
  return 28;
}
// 睡姿看睡的地方（使用者 2027-01-01）：床用正躺，軟窩（bed_pink）用趴睡；沒有床就趴著睡
const sleepsOnBack = who => { const bed = bedIn(S.chars[who].room); return !!bed && bed.id !== 'bed_pink'; };
// 坐姿：27、28 坐著做事（28 也用在公園長椅）、29、30 側坐看電視、33、34 坐沙發／馬桶／被放下
const SIT_FRAMES = [27, 28, 29, 30, 33, 34];
// HEAD_DY 是照大白草稿的臉量的；丸丸現在的圖這幾格頭沒動
const HEAD_DY_OWN = { maru: { 3: 0, 4: 0 }, daibai: { 1: 0, 2: 0, 3: 0, 4: 0 } };
// 配件跟著頭：眨眼那格頭沒動；呼吸那幾格頭低 1 點；坐姿照每隻自己的圖量頭頂低了幾格
const headShift = (who, f) => {
  if (f === 16) return 0;
  const sitting = SIT_FRAMES.includes(f);
  if (!sitting && (f < 22 || f > 26)) return HEAD_DY_OWN[who]?.[f] ?? (HEAD_DY[f] || 0);
  const sheet = img(CHARS[who].sheet);
  if (!sheet.complete || !sheet.naturalWidth) return 0;
  const key = `${who}${f}`;
  if (headShifts[key] === undefined) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d', { willReadFrequently: true });
    const top = n => { g.clearRect(0, 0, 64, 64); g.drawImage(sheet, n % 4 * 64, Math.floor(n / 4) * 64, 64, 64, 0, 0, 64, 64); const px = g.getImageData(0, 0, 64, 64).data; let i = 3; while (i < px.length && px[i] < 100) i += 4; return Math.floor(i / 256); };
    // 側坐跟換裝飾時看的側面站姿比，玩家調好的側面位置才接得上
    const base = sitting && viewOf(f) !== 'front' ? 10 : 0;
    headShifts[key] = Math.max(0, Math.min(sitting ? 12 : 2, top(f) - top(base)));
  }
  return headShifts[key];
};
const headShifts = {};
// 家以外的地方（店裡、門口）站著：有動作就播和家裡一樣的動畫，沒有就待機
function drawStanding(who, ox, oy, now, name, since) {
  if (!name) return drawSprite(who, idleFrame(now, who), ox, oy);
  const steps = since && !(who === 'maru' && isChubby()) && ANIMS[who]?.[name], strip = steps && img(`${who}_anim.png`);
  if (strip && strip.complete && strip.naturalWidth) {
    let t = now - since, k = 0;
    while (k < steps.length - 1 && t >= steps[k][1]) t -= steps[k++][1];
    const [cell, , x1, y1, nod] = steps[k];
    return drawSprite(who, 0, ox + x1, oy + y1, false, { image: strip, sx: cell * 64, nod });
  }
  const list = FRAMES[name] || FRAMES.idle;
  drawSprite(who, list[Math.floor(now / (FRAME_MS[name] || 700)) % list.length], ox, oy);
}
const drawActor = gameAction(function (who, now) {
  if (actor[who].climb) return drawClimb(who, now);
  const a = actor[who], own = clothesOn(who) ? null : optional(`${who}_act_${a.act}.png`), def = own ? { count: own.naturalWidth / 64, speed: 380 } : ACTIONS[a.act]; // 你畫的動作圖優先
  let image, sx, sy;
  if (def) { image = own || img(def.file); sx = Math.floor(now / def.speed) % def.count * 64; sy = 0; }
  else {
    const list = a.act === 'sleep' && sleepsOnBack(who) ? FRAMES.sleepBack : FRAMES[a.act] || FRAMES.idle;
    let f = list[(a.act === 'walk' ? Math.floor(Math.abs(a.x) / 4) : Math.floor(now / (FRAME_MS[a.act] || 700))) % list.length];
    if (list === FRAMES.idle) f = idleFrame(now, who);
    if (list === FRAMES.sit) f = sitFrame(now, who);
    image = img(CHARS[who].sheet); sx = f % 4 * 64; sy = Math.floor(f / 4) * 64;
  }
  let dx = 0, dy = 0, custom = def ? { image, sx, asleep: a.act === 'sleep' } : null;
  const steps = a.since && !def && !(who === 'maru' && isChubby()) && ANIMS[who]?.[a.act];
  if (steps) { // 依序播，每一步有自己的停留時間和位移；播完停在最後一步
    let t = now - a.since, k = 0;
    while (k < steps.length - 1 && t >= steps[k][1]) t -= steps[k++][1];
    const [cell, , x1, y1, nod] = steps[k], strip = img(`${who}_anim.png`);
    if (strip.complete && strip.naturalWidth) { custom = { image: strip, sx: cell * 64, nod }; dx = x1; dy = y1; }
  }
  const stepping = a.stepping && !a.use && !atStove(who); // 換層：原地背面走進去、正面走出來
  if (stepping) {
    const list = a.vdir > 0 ? FRAMES.back : FRAMES.down, f = list[Math.floor(now / FRAME_MS.walk) % list.length];
    image = img(CHARS[who].sheet); sx = f % 4 * 64; sy = Math.floor(f / 4) * 64; custom = null; dx = 0; dy = 0;
  }
  const bed = a.act === 'sleep' && bedIn(S.chars[who].room), spot = bed && bedSpot(bed, who); // 睡著時躺在床上
  const x = Math.round(bed ? spot.x : a.x), feet = bed ? spot.feet : FLOOR - Math.round(a.depth || 0);
  ctx.save();
  if (bed) clipNest(bed, spot.nest);
  const flip = bed && bed.id !== 'bed_pink' ? !!bed.f : !stepping && a.flip && ['walk', 'work', 'watch', 'sitside', 'chatting'].includes(a.act); // 床翻面，躺的方向跟著翻
  const frameNo = def && !stepping ? 0 : sy / 64 * 4 + sx / 64;
  const hop = a.act === 'walk' && !def && frameNo === 9 ? 1 : 0; // 換腳那一下多抬 1 點
  const cooking = atStove(who); // 背對著我們做菜：手很短看不到，整隻上下動就好
  const top = feet - 58 - hop + dy - popLift;
  const use = a.target === null ? a.use : null;
  if (!bed && use?.kind !== 'seat') drawShadow(who, x + dx, feet - 58 + FOOT[who], top + bottomOf(custom ? custom.image : img(CHARS[who].sheet), custom ? custom.sx : sx, custom ? 0 : sy));
  const sip = a.act === 'eat' && a.food && !def && FOODS[a.food.id].drink; // 飲料：不嚼，吸一下抬一下
  const suck = sip && Math.floor(now / 350) % 2 ? 1 : 0;
  const held = use && a.act === 'idle' ? (use.kind === 'seat' && use.frame === 28 ? sitFrame(now, who) : use.frame) : undefined; // 用家具時固定背面或側面
  const show = () => drawSprite(who, custom ? 0 : sip ? FRAMES.eat[0] : cooking ? FRAMES.back[1] : held ?? frameNo, x - 32 + dx, top - suck, held !== undefined ? use.flip : flip && !sip && !cooking, custom);
  // 坐著也有呼吸：平常坐姿（28 格）慢慢沉 1 點再回來（使用者 2027-01-02）
  const sitBreath = !custom && (held ?? frameNo) === 28 && Math.floor((now + (who === 'maru' ? 0 : 430)) / 860) % 2;
  if (sitBreath || (cooking && Math.floor(now / 280) % 2)) { // 只有身體往下沉 1 點，腳留在原地（使用者 2026-12-31）
    const clip = (y, h, fn) => { ctx.save(); ctx.beginPath(); ctx.rect(0, y, 128, h); ctx.clip(); fn(); ctx.restore(); };
    clip(top + FEET_ROW, 128, show);
    clip(0, top + FEET_ROW + 2, () => { ctx.translate(0, 1); show(); }); // +2：屁股中間那段黑線在第 FEET_ROW 排，要一起往下
  } else show();
  ctx.restore();
  if (bed) drawNestRim(bed, spot.nest); // 軟窩的前緣蓋在身上，看起來是窩在裡面
  if (cooking) drawCookBits(x, feet, now - a.since);
  if (use) drawUseBits(use, x, feet, now);
  if (a.act === 'eat' && a.food && use?.kind !== 'table') drawMeal(a.food, x + dx - (FOODS[a.food.id].tip || 0), now, sip && top + MOUTH_END[who]); // tip：吸管口對嘴
});
// 食物擺在角色正下方，貼著畫面底邊，一口一口變少；飲料放在正下方、杯口剛好在嘴巴下面，超出畫面一點沒關係（使用者 2026-12-31）
const MOUTH_END = { maru: 39, daibai: 39 }; // 嘴巴下緣在角色圖的第幾排（換新圖後要量一次）
function drawMeal(meal, cx, now, under, surface) {
  const name = `food_${meal.id}.png`, art = img(name);
  if (!art.complete || !art.naturalWidth) return;
  const [bx, by, w, h] = boundsOf(name, art), n = Math.max(0, Math.min(3, Math.floor((now - meal.start) / 800)));
  blitGrid(ctx, pixelsOf(litArt(art)), Math.round(cx - w / 2) - bx, (surface ? surface - h : under || 127 - h) - by, 1, { sx: n * 32, w: 32, h: 32 });
}

// ---------- 沒被操控的那隻（作息與互動在 life.js） ----------
const other = () => (S.active === 'daibai' ? 'maru' : 'daibai');
