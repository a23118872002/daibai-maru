const $ = id => document.getElementById(id);
const ctx = $('screen').getContext('2d');
const SAVE_KEY = 'daibai-maru-save-v1';
const FLOOR = 116; // 角色腳底在畫面上的高度

// ---------- 存檔與數值 ----------
function newSave() {
  const stat = extra => ({ full: 80, mood: 80, clean: 90, sleep: 80, toilet: 80, ...extra, room: 'living' });
  return {
    version: 1, gold: 300, items: { bento: 2, snack: 0, flour: 2, sugar: 2, milk: 1 }, phone: false,
    active: 'maru', owned: ['beret', 'ribbon'], outfit: { daibai: {}, maru: {} }, chars: { daibai: stat({ energy: 80 }), maru: stat({ inspiration: 80 }) },
    lights: {}, asleep: false, sound: true, last: Date.now(),
  };
}
let S;
try { S = JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { S = null; }
if (!S || S.version !== 1) S = newSave();
// 房間布置、家具倉庫、玩具（舊存檔補上預設擺設）
function defaultRooms() {
  return Object.fromEntries(Object.entries(FURNITURE).map(([k, list]) => [k, list.map(f => ({ id: f.img, x: f.x, y: f.y, s: 1 }))]));
}
function fillHome(save) {
  save.rooms = save.rooms || defaultRooms(); save.furniture = save.furniture || {};
  for (const k of Object.keys(ROOMS)) save.rooms[k] = save.rooms[k] || defaultRooms()[k] || []; // 之後新增的房間
  save.toys = save.toys || ['ball'];
  save.paperOwned = save.paperOwned || Object.keys(PAPERS).filter(id => !PAPERS[id].price);
  save.papers = { ...PAPER_HOME, ...save.papers };
}
function roomBg(r) {
  const id = S.papers && S.papers[r];
  return (id && PAPERS[id] && PAPERS[id].file) || ROOMS[r].bg;
}
// 讀檔和匯入引繼碼都走這裡，舊版存檔缺的欄位一次補齊
function migrate(save) {
  const base = newSave();
  for (const [k, v] of Object.entries(base)) if (save[k] === undefined) save[k] = v; // 缺的欄位用預設值
  if (!base.chars[save.active]) save.active = 'maru';
  for (const [k, c] of Object.entries(base.chars)) {
    const old = save.chars[k] || {}, merged = { ...c, ...old };
    if (k === 'daibai' && 'inspiration' in old && !('energy' in old)) delete merged.energy; // 留給下面的舊版轉換
    if (k === 'maru' && 'energy' in old && !('inspiration' in old)) delete merged.inspiration;
    save.chars[k] = merged;
  }
  if (!Number.isFinite(save.gold) || save.gold < 0) save.gold = 0;
  save.owned = save.owned || ['beret', 'ribbon'];
  save.outfit = save.outfit || { daibai: {}, maru: {} };
  // 配件不共用：只有一件時，另一隻身上的拿下來（操控中的那隻留著）
  save.accCount = save.accCount || {};
  save.accBought = [...new Set([...(save.accBought || []), ...save.owned])];
  for (const id of Object.keys(save.outfit.daibai || {})) if (save.outfit.maru?.[id] && (save.accCount[id] || 1) < 2) delete save.outfit[save.active === 'daibai' ? 'maru' : 'daibai'][id];
  // 後院一開始那盆盆栽不再預設放著：沒搬過的收進倉庫（自己搬過的不動）
  const yard = (save.rooms && save.rooms.yard) || [], old = yard.findIndex(it => it.id === 'plant' && ((it.x === 2 && it.y === 62) || (it.x === -4 && it.y === 44)));
  if (!save.yardTidy && old >= 0) { yard.splice(old, 1); save.furniture = save.furniture || {}; save.furniture.plant = (save.furniture.plant || 0) + 1; }
  save.yardTidy = true;
  // 客廳送一張線軸沙發（只送一次）；喇叭沒搬過的話往後靠，才不會被擋住
  const hall = save.rooms && save.rooms.living;
  if (!save.spoolSofa && hall && !hall.some(it => it.id === 'spoolsofa')) {
    const spk = hall.find(it => it.id === 'speaker' && it.x === 74 && it.y === 48);
    if (spk) Object.assign(spk, { x: 82, y: 36 });
    hall.push({ id: 'spoolsofa', x: 70, y: 60, s: 1 });
  }
  save.spoolSofa = true;
  // 浴缸、蓮蓬頭、層架、扶手從背景拆成家具（只補一次）；馬桶沒搬過的挪到新位置
  const wash = save.rooms && save.rooms.bath;
  if (!save.bathSplit && wash) {
    for (const f of FURNITURE.bath) if (!wash.some(it => it.id === f.img) && f.img !== 'toilet' && f.img !== 'bubblemat') wash.unshift({ id: f.img, x: f.x, y: f.y, s: 1 });
    const loo = wash.find(it => it.id === 'toilet' && it.x === 46 && it.y === 46);
    if (loo) loo.x = 64;
  }
  save.bathSplit = true;
  // 浴室地墊（只送一次），墊在最底下
  for (const it of wash || []) if (it.id === 'shower' && it.x === 40 && it.y === 4) it.x = 26; // 蓮蓬頭往左移（使用者 2027-01-01），自己搬過的不動
  if (!save.bubbleMat && wash && !wash.some(it => it.id === 'bubblemat')) wash.unshift({ id: 'bubblemat', x: 26, y: 76, s: 1, back: true });
  save.bubbleMat = true;
  save.items = { bento: 0, snack: 0, ...save.items };
  if ('ingredient' in save.items) { // 舊存檔的「基礎食材」換成麵粉、砂糖、牛奶
    for (const k of ['flour', 'sugar', 'milk']) save.items[k] = (save.items[k] || 0) + save.items.ingredient;
    delete save.items.ingredient;
  }
  const d = save.chars.daibai, m = save.chars.maru;
  if ('inspiration' in d) { d.energy = d.inspiration; delete d.inspiration; } // 分工對調前的存檔
  if ('energy' in m) { m.inspiration = m.energy; delete m.energy; }
  fillHome(save);
  for (const c of Object.values(save.chars)) {
    if (!ROOMS[c.room]) c.room = 'living';
    if (c.sleep == null) c.sleep = 80;
    if (c.toilet == null) c.toilet = 80;
  }
  save.mess = save.mess || {};
  return save;
}
migrate(S);
const DEMO = location.search.includes('demo'); // 網址加 ?demo 可直接試手機與商店，不存檔
if (DEMO) { S = newSave(); fillHome(S); S.gold = 3000; S.phone = true; S.owned = ['beret', 'ribbon', 'crown', 'glasses', 'wings']; }
const save = () => { if (DEMO || S.fresh) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* 無痕模式等存不了 */ } };
const clamp = v => Math.max(0, Math.min(100, v));
const add = (who, key, v) => { if (key in S.chars[who]) S.chars[who][key] = clamp(S.chars[who][key] + v); };
const STAT_ICON = {
  full: ['ico_st_full', '#E09A6C', '飽足'], mood: ['ico_st_mood', '#D98A86', '心情'], clean: ['ico_st_clean', '#7FAAC2', '清潔'],
  sleep: ['ico_st_sleep', '#8A9BB8', '睡眠'], toilet: ['ico_st_toilet', '#C4A07A', '廁所'],
  inspiration: ['ico_st_spark', '#E8C255', '活力'], energy: ['ico_st_bolt', '#E8C255', '精力'],
};
// 所有指數同一套顏色：夠＝綠、變少＝橘黃、快沒了＝紅（和圖示一起）
const statColor = v => (v >= 60 ? '#F6BA38' : v >= 35 ? '#EE8445' : '#C23B4E');
const STAT_KEYS = who => ['full', 'mood', 'clean', 'sleep', 'toilet', CHARS[who].fourth[0]];
let outMess = [];
const roomMess = r => (S.mess ||= {})[r] ||= [];
function drawMess(x, y) { spr('prop_poop', x - 1, y - 3); } // 底邊和原本一樣
function tickAccidents() {
  for (const who of Object.keys(CHARS)) {
    if (who !== S.active) continue; // 沒在操控的會自己去上廁所，不會便在地上
    const c = S.chars[who];
    if ((c.toilet | 0) > 8) continue;
    if (c.room === 'bath' || actor[who]?.act === 'shy') continue;
    if (c.pooped && Date.now() - c.pooped < (DEMO ? 10000 : 90000)) continue;
    const a = actor[who], x = Math.round((a?.x || 64) - 8 + Math.random() * 8);
    const y = 108 + (Math.random() * 6 | 0);
    const here = mode === 'home' && c.room === room();
    const out = who === S.active && ['out', 'shop', 'store', 'door'].includes(mode);
    if (here) {
      if (roomMess(c.room).length >= 4) continue;
      roomMess(c.room).push({ x, y });
    } else if (out) {
      if (outMess.length >= 3) continue;
      outMess.push({ x: 40 + Math.random() * 48 | 0, y: 104 + (Math.random() * 8 | 0) });
    } else if (mode === 'home') {
      if (roomMess(c.room).length >= 4) continue;
      roomMess(c.room).push({ x: 20 + Math.random() * 80 | 0, y });
    } else continue;
    c.toilet = 100; c.lastToilet = c.pooped = Date.now(); // 便完就不急了，和上過廁所一樣
    add(who, 'clean', -12); add(who, 'mood', -6);
    if (here || out) toast(`${CHARS[who].name}沒趕上廁所……`);
    save();
  }
}

// 依經過時間結算。22:00～08:00 衰減只有 0.3 倍，離線最低保底 20。
function settle() {
  const now = Date.now();
  let t = S.last;
  while (t < now) {
    const step = Math.min(now - t, 600000), h = step / 3600000, hour = new Date(t).getHours();
    const rate = hour >= 22 || hour < 8 ? 0.3 : 1;
    for (const c of Object.values(S.chars)) {
      for (const [k, d] of Object.entries(DECAY)) {
        if (!(k in c)) continue;
        const drop = d * h * rate;
        if (k === 'toilet' || k === 'sleep') c[k] = Math.max(0, c[k] - drop);
        else if (c[k] > 20) c[k] = Math.max(20, c[k] - drop);
      }
      if (S.asleep) {
        c.sleep = clamp((c.sleep || 0) + 25 * h);
        if ('energy' in c) c.energy = clamp(c.energy + 20 * h);
        if ('inspiration' in c) c.inspiration = clamp(c.inspiration + 15 * h);
      }
    }
    tickAccidents();
    t += step;
  }
  S.last = now;
}

// ---------- 圖片與聲音 ----------
const IMG = {};
// 圖檔網址每次開頁都換一個記號，瀏覽器就不會拿之前記住的舊圖。sw.js 會把記號拿掉再抓，沒變的圖不必重新下載。
// 程式裡要寫圖檔網址都用 assetUrl('名稱.png')；IMG 的索引仍是原本的檔名
const ASSET_STAMP = location.protocol.startsWith('http') ? Date.now().toString(36) : '';
function assetUrl(name) {
  name = String(name);
  return 'assets/' + name + (ASSET_STAMP ? (name.includes('?') ? '&' : '?') + 't=' + ASSET_STAMP : '');
}
function img(name) {
  if (!IMG[name]) { IMG[name] = new Image(); IMG[name].src = assetUrl(name); }
  return IMG[name];
}
// 小圖（tools/draw_vfx.py、draw_food.py）：照原尺寸畫在 (x, y)。橫排 n 格的圖取第 f 格
function spr(name, x, y, f = 0, n = 1) {
  const i = img(name + '.png');
  if (!i.complete || !i.naturalWidth) return;
  const w = i.naturalWidth / n, h = i.naturalHeight;
  ctx.drawImage(i, ((Math.floor(f) % n) + n) % n * w, 0, w, h, Math.round(x), Math.round(y), w, h);
}
let audio;
function tone(freq, dur = 0.09, delay = 0, type = 'triangle', vol = 0.08) {
  if (!S.sound) return;
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
}
const sfx = { tap: () => tone(660), poke: () => { tone(500, .08); tone(900, .1, .06); }, coin: () => { tone(988); tone(1319, .2, .08); },
  eat: () => [0, .25, .5].forEach(d => tone(220, .08, d, 'square', .04)) };
let music = null;
function toggleMusic() {
  if (music) { clearInterval(music); music = null; return; }
  const tune = [523, 659, 784, 659, 698, 880, 784, 659];
  let i = 0;
  music = setInterval(() => tone(tune[i++ % tune.length], .22), 280);
}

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
function comeIn(who, side) {
  if (side === 'up') return climb(who, [64, 144], [64, FLOOR], true);   // 從樓梯口爬上來
  if (side === 'down') return climb(who, [64, STAIR.end], [64, FLOOR], false); // 從樓梯走下來
  actor[who].climb = null;
  Object.assign(actor[who], { x: { right: 4, left: 124, up: 64, down: 64 }[side], target: { right: 56, left: 72, up: 40, down: 88 }[side], run: true, until: 0, act: 'walk' });
}
// 上下樓：腳的位置從 from 移到 to，back 是背對鏡頭
const climbMs = back => (back ? 950 : 650); // 上樓（背面）慢一點、下樓快一點
// 客廳往二樓的樓梯（遊戲畫面座標，重畫樓梯後改這三個數字就好）：
// top＝樓梯口上緣，超過就裁掉；end＝走到最上面時腳的高度；scale＝走到最上面時的大小
const STAIR = { top: 27, end: 38, scale: .5 };
function climb(who, from, to, back) {
  const a = actor[who];
  Object.assign(a, { climb: { start: performance.now(), from, to, back }, x: to[0], target: null, run: false, until: 0, act: 'walk' });
}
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
function act(who, name, ms) {
  const a = actor[who];
  a.climb = null;
  if (a.run) { a.x = a.target ?? a.x; a.run = false; } // 跑到一半就要做事：直接到定位
  const steps = ANIMS[who]?.[name]; // 有完整動畫的動作，至少播完一輪
  if (steps) ms = Math.max(ms, steps.reduce((n, s) => n + s[1], 0));
  a.act = name; a.since = performance.now(); a.until = a.since + ms; a.target = null; a.use = null; a.then = null; a.lane = 0;
}
const WALK_SPEED = 0.042; // 每毫秒走幾格
let strollSpot = who => (who === 'daibai' ? 26 : 74) + Math.random() * 28; // 散步要走到哪（兩隻同房時 spacing.js 接手）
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
    const reach = furnBox(it).size * .375 + pad, mid = it.x + 24; // 家具半寬＋腳的半寬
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
    a.use = { ...o, x, end: performance.now() + o.ms };
    a.flip = !!o.flip; a.next = a.use.end;
    if (o.go) o.go();
  };
  if (mode === 'home' && S.chars[who].room === room() && Math.abs(a.x - x) > 2) Object.assign(a, { target: x, then: { x, go, depth: o.depth || 0 }, use: null, until: 0, run: false });
  else { Object.assign(a, { x, target: null, depth: o.depth || 0 }); go(); }
}
// 家具圖裡第 row 排在畫面上的高度
const furnRow = (it, row) => { const b = furnBox(it); return Math.round(b.y + b.size * row / 48); };
const depthAt = feet => Math.max(0, Math.min(40, FLOOR - feet));
const SEAT_ROW = { sofa: 43, spoolsofa: 36, cushion: 40, stool: 36, corncan: 30 };
const seatUse = (who, it, o) => goUse(who, it, { kind: 'seat', it, depth: depthAt(furnRow(it, SEAT_ROW[it.id] || 40)), ...o });
function useDecor(who, it) { // 書櫃看書、盆栽澆水、冰箱開門、餐桌坐到後面吃
  const b = furnBox(it);
  if (it.id === 'shelf') goUse(who, it, { kind: 'shelf', frame: FRAMES.back[1], depth: depthAt(b.y + b.size), ms: 4000 });
  else if (it.id === 'plant') {
    const side = it.x + 24 > 64 ? -1 : 1; // 站在房間中間那一側，面向盆栽
    goUse(who, it, { kind: 'water', dx: side * 28, frame: 10, flip: side < 0, plant: furnRow(it, 14), depth: depthAt(b.y + b.size), ms: 3200 });
  } else if (it.id === 'fridge') goUse(who, it, { kind: 'fridge', frame: FRAMES.back[1], depth: depthAt(b.y + b.size + 14), ms: 1100, go: () => setTimeout(() => { if (mode === 'home' && $('panel').hidden) USE.feed(); }, 800) });
  else if (it.id === 'table') goUse(who, it, { kind: 'table', surface: furnRow(it, 30), depth: depthAt(furnRow(it, 36)), ms: 12000, go: () => USE.feed() });
  else return false;
  return true;
}
function updateActor(who, now, dt) {
  const a = actor[who], c = S.chars[who];
  if (a.use && (a.target !== null || Math.abs(a.x - a.use.x) > 2 || now > a.use.end)) a.use = null;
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
  a.depth = d0 + Math.sign(goal - d0) * Math.min(Math.abs(goal - d0), dt * .022);
  a.vdir = Math.abs(goal - d0) > .5 && a.act !== 'sleep' ? Math.sign(goal - d0) : 0; // 正在往裡走（1）或往外走（-1）
  if (a.climb) { if (now - a.climb.start < climbMs(a.climb.back)) return; a.climb = null; a.act = 'idle'; }
  if ((isSleeping(who) && bedIn(OWN_ROOM[who])) || a.asleep) { a.act = 'sleep'; a.until = 0; a.target = null; return; }
  if (a.until && now > a.until) { a.act = 'idle'; a.until = 0; }
  if (a.until) return;
  if (a.target !== null) {
    if (a.vdir) { a.act = 'walk'; return; } // 先走進去／走出來，再左右走（斜著移會像用飄的）
    const d = (goalX ?? a.target) - a.x;
    if (Math.abs(d) > .01) a.flip = d > 0; // 側面圖只畫朝左
    a.x += Math.sign(d) * Math.min(Math.abs(d), dt * WALK_SPEED); // 全部同一個速度，不會忽快忽慢
    a.act = 'walk';
    if (Math.abs(a.target - a.x) < 1 && !(a.path && a.path.some(p => Math.abs(p.depth - a.depth) > .5))) {
      a.target = null; a.run = false; a.act = 'idle';
      const then = a.then; a.then = null; // 走到了才開始做的事（半路被叫去別處就算了）
      if (then && Math.abs(a.x - then.x) < 2) then.go();
    }
  } else {
    a.act = c.full < 35 ? 'hungry' : Math.min(c.clean, c.mood) < 35 ? 'sick' : 'idle';
    const seat = now > a.next && Math.random() < .12 && S.rooms[c.room].find(i => SEAT_ROW[i.id]);
    const away = !a.then && !a.vdir && freeSpot(c.room, a.x, who);
    if (away) { a.target = away.x; a.lane = away.depth; return; }
    const taken = seat && Object.values(actor).some(o => o !== a && (o.use?.kind === 'seat' || o.then));
    if (seat && !taken && c.room === room() && mode === 'home') return seatUse(who, seat, { frame: 28, ms: 7000 }); // 有沙發有時自己走去坐
    if (now > a.next) { a.next = now + 3000 + Math.random() * 5000; let spot = Math.random() < .6 ? strollSpot(who) : null;
      if (spot === null) return;
      let lane = r3(c.room);
      for (let i = 0; i < 12 && !clearLane(c.room, lane, spot, spot); i++) { spot = strollSpot(who); lane = r3(c.room); } // 不停在家具裡
      if (spot !== null) { a.target = spot; a.lane = lane; }
    }
  }
}
// 上面那格放不下長數字：滿一萬寫成「萬」、滿一億寫成「億」（無條件捨去，不會多報）；手機裡看得到完整數字
const shortGold = n => (n < 10000 ? String(n) : n < 1e8 ? `${Math.floor(n / 1000) / 10}萬` : `${Math.floor(n / 1e7) / 10}億`);
let drawBack = () => {};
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
let decorAway = false, popAt = -1e4, popLift = 0;
function drawPuff(x, y, t) { // 像素煙：先在原地鼓起來蓋住身體，再往外散開、變小（t 0～1）
  const grow = Math.min(1, t / .28), fade = Math.max(0, (t - .28) / .72);
  const size = Math.round(15 * grow * (1 - fade)), far = 9 + fade * 20;
  if (size < 1) return;
  const blob = (cx, cy, s) => {
    const l = Math.round(cx - s / 2), top = Math.round(cy - s / 2);
    ctx.fillStyle = '#c9b29c'; ctx.fillRect(l - 1, top, s + 2, s); ctx.fillRect(l, top - 1, s, s + 2);
    ctx.fillStyle = '#fff8ea'; ctx.fillRect(l, top, s, s);
  };
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; blob(x + Math.cos(a) * far, y + Math.sin(a) * far * .9, size); }
  if (!fade) blob(x, y, size + 4);
}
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
function drawActor(who, now) {
  if (actor[who].climb) return drawClimb(who, now);
  const a = actor[who], own = optional(`${who}_act_${a.act}.png`), def = own ? { count: own.naturalWidth / 64, speed: 380 } : ACTIONS[a.act]; // 你畫的動作圖優先
  let image, sx, sy;
  if (def) { image = own || img(def.file); sx = Math.floor(now / def.speed) % def.count * 64; sy = 0; }
  else {
    const list = FRAMES[a.act] || FRAMES.idle;
    let f = list[(a.act === 'walk' ? Math.floor(Math.abs(a.x) / 4) : Math.floor(now / (FRAME_MS[a.act] || 700))) % list.length];
    if (list === FRAMES.idle) f = idleFrame(now, who);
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
  const stepping = a.vdir && !a.use && !atStove(who); // 換層：背面走進去、正面走出來
  if (stepping) {
    const list = a.vdir > 0 ? FRAMES.back : FRAMES.down, f = list[Math.floor(now / FRAME_MS.walk) % list.length];
    image = img(CHARS[who].sheet); sx = f % 4 * 64; sy = Math.floor(f / 4) * 64; custom = null; dx = 0; dy = 0;
  }
  const bed = a.act === 'sleep' && bedIn(S.chars[who].room), spot = bed && bedSpot(bed, who); // 睡著時躺在床上
  const x = Math.round(bed ? spot.x : a.x), feet = bed ? spot.feet : FLOOR - Math.round(a.depth || 0);
  ctx.save();
  if (bed) clipNest(bed, spot.nest);
  const flip = !stepping && a.flip && ['walk', 'work', 'watch', 'sitside', 'chatting'].includes(a.act);
  const frameNo = def && !stepping ? 0 : sy / 64 * 4 + sx / 64;
  const hop = a.act === 'walk' && !def && frameNo === 9 ? 1 : 0; // 換腳那一下多抬 1 點
  const cooking = atStove(who); // 背對著我們做菜：手很短看不到，整隻上下動就好
  const top = feet - 58 - hop + dy - popLift;
  const use = a.target === null ? a.use : null;
  if (!bed && use?.kind !== 'seat') drawShadow(who, x + dx, feet - 58 + FOOT[who], top + bottomOf(custom ? custom.image : img(CHARS[who].sheet), custom ? custom.sx : sx, custom ? 0 : sy));
  const sip = a.act === 'eat' && a.food && !def && FOODS[a.food.id].drink; // 飲料：不嚼，吸一下抬一下
  const suck = sip && Math.floor(now / 350) % 2 ? 1 : 0;
  const held = use && a.act === 'idle' ? use.frame : undefined; // 用家具時固定背面或側面
  const show = () => drawSprite(who, custom ? 0 : sip ? FRAMES.eat[0] : cooking ? FRAMES.back[1] : held ?? frameNo, x - 32 + dx, top - suck, held !== undefined ? use.flip : flip && !sip && !cooking, custom);
  if (cooking && Math.floor(now / 280) % 2) { // 只有身體往下沉 1 點，腳留在原地（使用者 2026-12-31）
    const clip = (y, h, fn) => { ctx.save(); ctx.beginPath(); ctx.rect(0, y, 128, h); ctx.clip(); fn(); ctx.restore(); };
    clip(top + FEET_ROW, 128, show);
    clip(0, top + FEET_ROW + 2, () => { ctx.translate(0, 1); show(); }); // +2：屁股中間那段黑線在第 FEET_ROW 排，要一起往下
  } else show();
  ctx.restore();
  if (bed) drawNestRim(bed, spot.nest); // 軟窩的前緣蓋在身上，看起來是窩在裡面
  if (cooking) drawCookBits(x, feet, now - a.since);
  if (use) drawUseBits(use, x, feet, now);
  if (a.act === 'eat' && a.food && use?.kind !== 'table') drawMeal(a.food, x + dx - (FOODS[a.food.id].tip || 0), now, sip && top + MOUTH_END[who]); // tip：吸管口對嘴
}
// 食物擺在角色正下方，貼著畫面底邊，一口一口變少；飲料放在正下方、杯口剛好在嘴巴下面，超出畫面一點沒關係（使用者 2026-12-31）
const MOUTH_END = { maru: 39, daibai: 39 }; // 嘴巴下緣在角色圖的第幾排（換新圖後要量一次）
function drawMeal(meal, cx, now, under, surface) {
  const name = `food_${meal.id}.png`, art = img(name);
  if (!art.complete || !art.naturalWidth) return;
  const [bx, by, w, h] = boundsOf(name, art), n = Math.max(0, Math.min(3, Math.floor((now - meal.start) / 800)));
  ctx.drawImage(art, n * 32, 0, 32, 32, Math.round(cx - w / 2) - bx, (surface ? surface - h : under || 127 - h) - by, 32, 32);
}

// ---------- 沒被操控的那隻（作息與互動在 life.js） ----------
const other = () => (S.active === 'daibai' ? 'maru' : 'daibai');

// ---------- 畫面 ----------
const room = () => S.chars[S.active].room;
const isAway = k => !!S.chars[k].away; // 人在外面（切到另一隻時記下來的）
const inRoom = () => Object.keys(CHARS).filter(k => S.chars[k].room === room() && !isAway(k));
function season(m) { return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; }

let prev = performance.now();
// 先排下一格再畫：就算某一格畫到一半出錯，畫面也不會整個停住（使用者遇過當掉要重開）
function frame(now) {
  requestAnimationFrame(frame);
  drawFrame(now);
}
function drawFrame(now) {
  const dt = Math.min(now - prev, 100); prev = now;
  const d = new Date(), isDay = !isNight(), r = room();
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, 128, 128);
  if (mode === 'out') {
    drawOutside(now); for (const p of outMess) drawMess(p.x, p.y);
    if (parcelHere()) { // 外送袋放在家門口，上面有個小驚嘆號
      standBag(); spr('prop_delivery_bag', BAG.x, BAG.y); headBubble(BAG.x + 8, BAG.y - 19 + Math.floor(now / 300) % 2, 'bang');
    }
    return;
  }
  if (mode === 'door') { drawPorch(now); return; }
  if (mode === 'cook') { drawCooking(now); return; }
  if (mode === 'dress') { drawDressRoom(); return; }
  if (mode === 'shop') { drawShop(now); return; }
  if (mode === 'store') { drawStore(now); return; }
  const draw = (name, ...args) => { const i = img(name); if (i.complete && i.naturalWidth) ctx.drawImage(name.startsWith('courier') ? lit(i) : i, ...args); };
  if (r === 'yard') { // 後院：畫法同室內，遠處人家的顏色呼應框外庭院
    drawLayer('sky'); // 和外出、公園同一片天空
    draw(isDay ? 'bg_yard.png' : 'bg_yard_night.png', 0, 0);
  } else {
    draw(`win_${season(d.getMonth() + 1)}_${isDay ? 'day' : 'night'}.png`, 0, -8); // 房間的窗往上移了 8 格，窗景跟著移
    if (!isDay) drawStars(now, 66); // 畫在背景之前，只會從窗戶透出來
    draw(roomBg(r), 0, 0);
  }
  const drawFront = () => { if (r === 'hall') draw('bg_hall_front.png', 0, 0); }; // 走廊欄杆：蓋在角色、家具和地上的東西前面
  // 落地家具照底邊高低分前後（布置時可按後層／中層／前層，或墊底）；掛牆的永遠在角色後面（使用者 2026-12-31）
  const under = it => CATALOG[it.id].wall || CATALOG[it.id].flat || (it.back && !it.front); // flat：地墊永遠在最底下
  const shown = it => !((it.id === 'desk' && actor.maru.act === 'desk') || tucked(r, it)); // 工作中的書桌改畫在丸丸前面
  const piece = it => {
    const type = CATALOG[it.id].type;
    drawFurniture(it, (type === 'toggle' || type === 'tv') && it.on ? 1 : type === 'music' && (music || window.speakerRoom) ? Math.floor(now / 280) % 2 : 0);
  };
  const standing = () => S.rooms[r].filter(it => !under(it) && !it.front && shown(it)); // 照高低排的那些
  const furnish = front => { for (const it of [...S.rooms[r]].sort((a, b) => !!CATALOG[b.id].flat - !!CATALOG[a.id].flat)) if ((front ? it.front && !under(it) : under(it)) && shown(it)) piece(it); };
  furnish(false);
  if (mode === 'decor') { // 布置時放一個剪影：家具拖過去，看它蓋在剪影前面還是後面
    decorAway = true;
    const list = standing().sort((a, b) => a.y - b.y);
    for (const it of list) if (it.y + 48 <= GHOST.feet) piece(it);
    drawGhosts();
    for (const it of list) if (it.y + 48 > GHOST.feet) piece(it);
    furnish(true); drawFront(); drawChosen();
    return;
  }
  if (music && r === 'living') { const k = now / 60 % 14; spr('vfx_note', 107 + Math.sin(now / 200) * 2, 40 - k); }
  drawBack(now); // 站在角色後面的東西
  const together = duoArt(); // 有畫雙人圖就整張換掉兩隻
  // 睡著的先畫，走進來的那隻才會在他前面
  if (decorAway) { decorAway = false; popAt = now; sfx.poke(); } // 布置完：冒煙、跳回來
  const pop = (now - popAt) / 800; // 0～1 是登場中
  popLift = pop < 1 && pop > .28 ? Math.round(Math.sin((pop - .28) / .72 * Math.PI) * 10) : 0; // 影子留在地上
  for (const k of inRoom()) updateActor(k, now, dt);
  // 照腳底高低排：數字小的（裡面）先畫
  const layers = standing().map(it => ({ at: it.y + 48, draw: () => piece(it) }));
  if (!together && pop >= .25) for (const k of inRoom()) layers.push({ at: actorLine(k), draw: () => drawActor(k, now) }); // 煙鼓到最大時才出現
  for (const l of layers.sort((a, b) => a.at - b.at)) l.draw();
  for (const k of inRoom()) { // 坐在餐桌後面：食物放在桌上
    const a = actor[k], u = a.use;
    if (u && u.kind === 'table' && a.act === 'eat' && a.food) drawMeal(a.food, a.x, now, false, u.surface);
  }
  popLift = 0;
  if (pop < 1) for (const k of inRoom()) drawPuff(actor[k].x, FLOOR - 24, pop);
  if (together) { const n = together.naturalWidth / 128; ctx.drawImage(together, Math.floor(now / 380) % n * 128, 0, 128, 64, 0, FLOOR - 58, 128, 64); }
  drawToy(now);
  furnish(true);
  drawLife(now);
  for (const p of roomMess(r)) drawMess(p.x, p.y);
  if (bubbles > now) {
    for (let i = 0; i < 8; i++) { // 少一點，才看得到臉
      const x = (i % 2 ? 39 : 5) + (i * 3) % 6 + Math.sin(now / 250 + i) * 1.5, y = 64 - ((now / 30 + i * 17) % 34); // 泡泡從缸的兩側冒，不擋臉
      spr('vfx_bubble', x - 5, y - 5, (i * 5) % 4, 4);
    }
  }
  if (vacuum) {
    vacuum.x = -32 + (Date.now() - vacuum.start) * 0.035;
    draw('furn_cleaner.png', Math.floor(now / 150) % 2 * 32, 0, 32, 32, Math.round(vacuum.x), 92, 32, 32);
    const bag = roomMess(r);
    for (let i = bag.length - 1; i >= 0; i--) if (bag[i].x < vacuum.x + 26) bag.splice(i, 1);
    for (const x of [30, 58, 86, 110]) if (x > vacuum.x + 26) spr('vfx_dust', x - 2, 116);
    if (vacuum.x > 130) {
      bag.length = 0; vacuum = null;
      for (const k of Object.keys(CHARS)) add(k, 'clean', 15);
      toast('地板乾乾淨淨！清潔 +15'); save(); ui();
    }
  }
  drawFront();
  // 晚上的室內濾鏡、關燈
  nightLight(r, isDay);
}

// ---------- 進房間的開門聲（只要聲音、不要畫面，使用者 2027-01-01） ----------
function doorSound() { tone(196, .04, 0, 'triangle', .08); tone(523, .14, .07, 'sine', .055); tone(659, .22, .17, 'sine', .045); } // 輕輕喀噠、兩個柔和的上行音

// ---------- 晚上的光線 ----------
const FORCE_NIGHT = location.search.includes('night'); // ?demo&night 可以在白天預覽夜景
const FORCE_GOLD = (location.search.match(/[?&](dawn|dusk)\b/) || [])[1]; // ?demo&dawn、?demo&dusk 預覽
const isNight = () => { const h = new Date().getHours(); return !FORCE_GOLD && (FORCE_NIGHT || h < 5 || h >= 19); };
// 日出 5～7 點、黃昏 17～19 點（使用者 2027-01-01）：只改戶外和窗外的天空、景色，房間照舊
const goldPhase = () => { if (FORCE_GOLD) return FORCE_GOLD; const h = new Date().getHours(); return FORCE_NIGHT ? null : h >= 5 && h < 7 ? 'dawn' : h >= 17 && h < 19 ? 'dusk' : null; };
const GOLD_SKY = { // 天空五層（上到下），和白天、晚上一樣一層層過渡
  dawn: { bands: ['c0c6ee', 'cec9ed', 'ddcdea', 'ecd3e4', 'f8dade'], cloud: 'fff2ea', shade: 'ffdcd8', sun: 'ffd98a', sunX: 110, mul: [1, .95, .95], add: [6, 0, 6] },
  dusk: { bands: ['f3a477', 'f6ad76', 'f9b777', 'fbc17b', 'fdcc84'], cloud: 'ffe2bc', shade: 'ffd0a0', sun: 'fff0a8', sunX: 17, mul: [1, .86, .71], add: [10, 2, 0] },
};
// 各張圖裡屬於天空的顏色 → 第幾層
const SKY_BAND = {};
[['8ad0ea', '9cd6e9', '9edcee'], ['9adaee', 'a8dcea', 'afdaf8', 'a8d8f4'], ['ace2ee', 'b5e2ea', 'bae1f9'], ['c2ecee', 'c2e8ea', 'c7e7fa'], ['e0f4fa', 'c9e2dc', 'd5edfb', 'cae6f5', 'e4f6fc']]
  .forEach((list, n) => list.forEach(h => { SKY_BAND[parseInt(h, 16)] = n; }));
const hexRgb = h => [1, 3, 5].map(i => parseInt(('#' + h).slice(i, i + 2), 16));
const goldRgb = (rgb, look, k) => rgb.map((v, i) => Math.min(255, Math.round(v * (1 - (1 - look.mul[i]) * k) + look.add[i] * k)));
function goldTone(hex, k = 1) { // 程式畫的色塊（草地、矮牆、布幔）跟著染色
  const phase = goldPhase();
  if (!phase) return hex;
  const look = GOLD_SKY[phase], n = parseInt(hex.slice(1), 16), band = SKY_BAND[n];
  return '#' + (band != null ? look.bands[band] : goldRgb(hexRgb(hex.slice(1)), look, k).map(v => v.toString(16).padStart(2, '0')).join(''));
}
const golds = { dawn: new WeakMap(), dusk: new WeakMap() };
function golden(i, kind = 'bg') { // 傳回染成日出／黃昏的版本；kind：sky 天空、bg 景色、thing 角色和物件（染淡一點）
  const phase = goldPhase();
  if (!phase || !i.width || i.complete === false) return i;
  let c = golds[phase].get(i);
  if (c) return c;
  const look = GOLD_SKY[phase], cloud = hexRgb(look.cloud), shade = hexRgb(look.shade), bands = look.bands.map(hexRgb), sun = hexRgb(look.sun);
  c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
  const g = c.getContext('2d'); g.drawImage(i, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height), d = data.data, k = kind === 'thing' ? .45 : 1;
  for (let p = 0; p < d.length; p += 4) {
    if (!d[p + 3]) continue;
    const n = (d[p] << 16) | (d[p + 1] << 8) | d[p + 2], x = p / 4 % c.width, y = Math.floor(p / 4 / c.width);
    let out = kind !== 'thing' && SKY_BAND[n] != null ? bands[SKY_BAND[n]] : null;
    if (kind === 'park' && n === 0x90c8ee) out = bands[0]; // 池塘水邊的陰影色
    if (kind === 'sky') {
      if (n === 0xffffff) out = cloud; else if (n === 0xe2f0fc) out = shade;
      else if (out && (x - look.sunX) ** 2 + (y - 36) ** 2 <= 68) out = sun;
    }
    out = out || goldRgb([d[p], d[p + 1], d[p + 2]], look, k);
    d[p] = out[0]; d[p + 1] = out[1]; d[p + 2] = out[2];
  }
  g.putImageData(data, 0, 0);
  golds[phase].set(i, c);
  return c;
}
// 晚上在戶外（星球、門口、公園、後院）時，角色和所有擺在外面的東西跟著壓暗一點；室內不變
const outdoors = () => mode === 'out' || mode === 'door' || (mode === 'shop' && inside === 'park') || ((mode === 'home' || mode === 'decor') && room() === 'yard');
const outdoorNight = () => isNight() && outdoors();
const dimmed = new WeakMap();
function lit(i) { // 傳回這張圖現在該用的版本
  if (goldPhase() && outdoors()) return golden(i, 'thing');
  if (!outdoorNight() || !i.width) return i;
  let c = dimmed.get(i);
  if (!c) {
    c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
    const g = c.getContext('2d'); g.drawImage(i, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(24,30,84,.28)'; g.fillRect(0, 0, c.width, c.height);
    dimmed.set(i, c);
  }
  return c;
}
// 凡是貼到遊戲畫面上的角色和物件圖都在這裡統一壓暗（背景自己有夜晚圖、星星愛心這類發光的不壓）
const OUTDOOR_THINGS = /\/(furn_|toy_|food_|prop_(?!path)|chick_|courier|acc_|clerk_|daibai_|maru_|bed_|incubator|egg|feather|hand_)/;
const rawDraw = ctx.drawImage.bind(ctx);
// 日出、黃昏要染色的戶外景色和窗外（白天版的圖；晚上有自己的圖）
const GOLD_ART = /\/(sky_day|out_far_day|out_plants_day|walk_(far|near|front)_day|park_(long|front)_day|bg_in_park_day|bg_yard|bg_porch|porch_door|bld_[a-z]+|win_[a-z]+_day)\.png/;
ctx.drawImage = (src, ...rest) => {
  if (src instanceof HTMLImageElement) {
    if (OUTDOOR_THINGS.test(src.src)) src = lit(src);
    else if (GOLD_ART.test(src.src) && src.complete) src = golden(src, src.src.includes('/sky_day') ? 'sky' : /park_long|bg_in_park/.test(src.src) ? 'park' : 'bg');
  }
  return rawDraw(src, ...rest);
};
const STARS = [[8, 30], [19, 12], [31, 44], [40, 22], [47, 52], [55, 9], [61, 36], [70, 18], [76, 48], [84, 29], [92, 11], [99, 41], [108, 24], [116, 50], [123, 15], [14, 56], [66, 58], [103, 60]];
function drawStars(now, depth) {
  STARS.forEach(([x, y], i) => {
    if (y > depth) return;
    const k = Math.floor(now / 420 + i * 1.7) % 4; // 一閃一閃
    ctx.fillStyle = k ? '#fff6c8' : '#9aa8e0'; ctx.fillRect(x, y, 1, 1);
    if (k === 2) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
  });
}
// 單一顏色的黃光：一排一排畫方塊，邊緣是清楚的像素，不用漸層
function glow(cx, cy, rx, ry, color = 'rgba(255,214,120,.2)') {
  ctx.fillStyle = color;
  for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(128, cy + ry); y += 2) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y + 1 - cy) / ry) ** 2)) / 2) * 2;
    ctx.fillRect(Math.round(cx) - half, y, half * 2, 2);
  }
}
function nightLamp() { // 只有光、沒有燈的物件（使用者 2027-01-01：免得和買來的燈混在一起）
  glow(64, 0, 40, 24, 'rgba(255,170,76,.2)'); glow(64, 0, 24, 15, 'rgba(255,190,92,.26)'); glow(64, 0, 11, 7, 'rgba(255,214,128,.34)');
}
// 只有大白和丸丸自己的房間晚上會變暗，其他地方照樣亮著
// 房間晚上照樣亮著，只有有人睡覺的房間才關燈（使用者 2026-12-31）
function nightLight(r, isDay) {
  // 自己照作息去睡的那隻（act 是 sleep）也要關燈，不只是按「睡覺」的時候
  const asleepHere = inRoom().some(k => actor[k].act === 'sleep') || Object.keys(CHARS).some(k => isSleeping(k) && OWN_ROOM[k] === r);
  if (isDay || !asleepHere) return; // 白天睡覺也不變暗
  ctx.fillStyle = 'rgba(62,34,58,.54)'; ctx.fillRect(0, 0, 128, 128); // 暗下來偏暖紫，不要冷藍
  if (!S.asleep || !Object.values(OWN_ROOM).includes(r)) return;
  nightLamp(); // 天花板的小黃光（使用者 2027-01-01，不要光束）
  for (const it of S.rooms[r].filter(it => it.id === 'lamp' && it.on && !tucked(r, it))) { const b = furnBox(it), cx = b.x + b.size / 2, cy = b.y + b.size * .35; glow(cx, cy, 24, 21, 'rgba(255,178,84,.2)'); glow(cx, cy, 14, 12, 'rgba(255,198,104,.24)'); }
}
// ---------- 外出 ----------
// 腳下是一顆小星球：換地點時整個地面轉動，建築跟著轉出去、下一棟轉進來
const PLANET = { x: 64, y: 194, r: 104 }, SWING = 1.2, TURN_MS = 700;
let turning = null, planetAngle = 0;
let outFacing = -1;
let outChar = { ox: 32, oy: 58, cx: 64, right: false, gap: 26 }; // 外出時角色＋小雞整組置中用

// 星球後面的風景：遠山、樹、雲都沿著圓弧排，跟著星球轉
const SKY_ART = {};
function skyArt(key, w, h, paint) {
  if (SKY_ART[key]) return SKY_ART[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const dot = (color, x, y, bw = 1, bh = 1) => { g.fillStyle = color; g.fillRect(x, y, bw, bh); };
  const blob = (color, cx, cy, rx, ry, floor = h) => {
    for (let y = 0; y < Math.min(h, floor); y++) for (let x = 0; x < w; x++) if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1) dot(color, x, y);
  };
  paint(dot, blob);
  return (SKY_ART[key] = c);
}
function treeArt(kind, isDay) {
  const [dark, mid, light, trunk] = isDay ? ['#5fa868', '#7cc474', '#a4dc8c', '#a8785a'] : ['#2f4a48', '#3b5a52', '#4a6c5e', '#4e4048'];
  if (kind === 1) return skyArt(`pine${isDay}`, 16, 38, dot => { // 尖尖的樹
    dot(trunk, 7, 30, 3, 8);
    for (const [top, len, wide] of [[17, 15, 8], [9, 14, 6.5], [0, 14, 5]]) for (let i = 0; i < len; i++) {
      const half = Math.max(1, Math.round((i + 1) / len * wide));
      dot(dark, 8 - half, top + i, half * 2, 1); dot(mid, 8 - half, top + i, Math.max(1, half + 1), 1);
    }
  });
  if (kind === 2) return skyArt(`bush${isDay}`, 20, 10, (dot, blob) => {
    blob(dark, 6, 9, 6, 6); blob(dark, 13, 9, 7, 8); blob(mid, 6, 9, 5, 5); blob(mid, 12, 9, 6, 7); blob(light, 11, 5, 2.5, 1.5);
  });
  return skyArt(`tree${isDay}`, 20, 34, (dot, blob) => { // 圓圓的樹
    dot(trunk, 8, 16, 4, 18);
    blob(dark, 10, 10, 10, 10); blob(mid, 9, 9, 8.5, 8.5); blob(light, 7, 6, 3.5, 2.5);
  });
}
// 每一站兩旁固定的草叢：[離這一站的角度, 種類, 1＝站在地面]
const TREES = [[-.52, 2, 1], [.46, 2, 1]];
function drawBushes(spin, isDay) {
  const stop = Math.round(-spin / SWING);
  for (let s = stop - 1; s <= stop + 1; s++) for (const [off, kind, near] of TREES) {
    const a = s * SWING + off + spin;
    if (!near || Math.abs(a) > 1) continue;
    ctx.save(); ctx.translate(PLANET.x, PLANET.y); ctx.rotate(a);
    ctx.drawImage(isDay ? golden(treeArt(kind, isDay)) : treeArt(kind, isDay), -10, -PLANET.r - 7);
    ctx.restore();
  }
}
// 蓋住房子底邊的草皮和兩角的草叢（畫在已經轉好角度的畫布上，跟著房子走）
function drawBase(isDay) {
  const top = x => Math.round(-Math.sqrt((PLANET.r - 10) ** 2 - x * x)); // 比房子的平底彎一點點
  ctx.fillStyle = isDay ? goldTone('#96d682') : '#4b6b50';
  for (let x = -24; x < 24; x++) { const y = top(x); if (y < -PLANET.r + 13) ctx.fillRect(x, y, 1, -PLANET.r + 13 - y); }
  ctx.fillStyle = isDay ? goldTone('#74bc66') : '#3a5642';
  for (const x of [-46, -39, -31, -18, 15, 29, 38, 44]) {
    const y = Math.min(top(x), -PLANET.r + 13);
    ctx.fillRect(x, y - 2, 1, 3); ctx.fillRect(x + 2, y - 3, 1, 4); ctx.fillRect(x + 4, y - 1, 1, 2);
  }
}
// 建築圖：晚上用 bld_地點_night.png，沒有這張（或還沒載好）就用白天的 bld_地點.png
function bldArt(id) {
  const night = isNight() && img(`bld_${id}_night.png`);
  return night && night.complete && night.naturalWidth ? night : img(`bld_${id}.png`);
}
// 戶外分層：天空（整個遊戲共用，換天氣只換 sky_*.png）→ 遠景 → 近景。圖由 tools/export_scenes.py 產生
function drawLayer(name, x = 0) {
  const i = img(`${name}_${isNight() ? 'night' : 'day'}.png`);
  if (i.complete && i.naturalWidth) ctx.drawImage(i, x, 0);
}
function drawOutside(now) {
  const isDay = !isNight();
  let t = 1;
  if (turning) {
    t = Math.min(1, (Date.now() - turning.start) / TURN_MS);
    if (t === 1) { planetAngle -= turning.dir * SWING; turning = null; }
  }
  const ease = t * t * (3 - 2 * t);
  const spin = planetAngle - (turning ? turning.dir * SWING * ease : 0);
  drawLayer('sky');
  drawLayer('out_far');
  drawLayer('out_plants');
  ctx.save(); ctx.translate(PLANET.x, PLANET.y); ctx.rotate(spin);
  ctx.fillStyle = isDay ? goldTone('#96d682') : '#4b6b50';
  ctx.beginPath(); ctx.arc(0, 0, PLANET.r, 0, 7); ctx.fill();
  // 草叢和小花跟著地面轉，看得出在轉
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2, rr = PLANET.r - 6 - (i * 7) % 18;
    ctx.fillStyle = i % 3 ? (isDay ? goldTone('#74bc66') : '#3a5642') : (isDay ? goldTone('#fff4b8') : '#8a8a78');
    ctx.fillRect(Math.round(Math.sin(a) * rr), Math.round(-Math.cos(a) * rr), 3, 2);
  }
  ctx.restore();
  drawBushes(spin, isDay);
  const drawPlace = (index, angle) => {
    const p = PLACES[index];
    const b = bldArt(p.id);
    ctx.save(); ctx.translate(PLANET.x, PLANET.y); ctx.rotate(angle);
    if (b.complete && b.naturalWidth) ctx.drawImage(b, -44, -PLANET.r - 74); // 房子底部埋進地面一點，才像長在星球上
    if (p.locked) ctx.drawImage(img('ico_lock.png'), -16, -PLANET.r - 46, 32, 32);
    drawBase(isDay);
    ctx.restore();
  };
  if (turning) {
    drawPlace(turning.from, -turning.dir * SWING * ease);
    drawPlace(place, turning.dir * SWING * (1 - ease));
  } else drawPlace(place, 0);
  // 換地點時才走路（面向前進方向）；停下來就正面待機、微微呼吸
  if (turning) outFacing = turning.dir;
  const list = turning ? FRAMES.walk : FRAMES.idle;
  const i = Math.floor(now / (turning ? 120 : 700)) % list.length;
  const n = typeof taken === 'function' ? taken().length : 0, right = outFacing > 0, gap = 26;
  const span = n * gap, cx = 64 + (right ? span : -span) / 2, oy = turning ? 58 - i % 2 : 58;
  outChar = { ox: Math.round(cx - 32), oy, cx, right, gap };
  if (!turning && typeof drawPal === 'function') drawPal(now); // 另一隻在外面自己走動
  standShadow(S.active, outChar.ox, oy, 58);
  const joy = now - outJoy < 1600 && !turning; // 拿到外送：開心跳
  if (joy) drawSprite(S.active, FRAMES.happy[Math.floor(now / 160) % FRAMES.happy.length], outChar.ox, oy - Math.round(Math.abs(Math.sin((now - outJoy) / 130)) * 9));
  else drawSprite(S.active, turning ? list[i] : idleFrame(now, S.active), outChar.ox, oy, turning && right); // 側面圖只畫朝左
}
// 換裝在外面也能用：換完回到原本的地方
let dressFrom = 'home';
function leaveDress() {
  setMode(dressFrom);
  if (dressFrom === 'store') renderStore();
}
function setMode(m) {
  if (m !== mode) outMess.length = 0;
  mode = m; S.asleep = false; vacuum = null; bubbles = 0;
  if (m === 'home') delete S.chars[S.active].away;
  $('toast').innerHTML = '';
  if (m === 'phone') openPhone();
  ui();
}
function closeGoList() { const el = $('goList'); if (el) el.hidden = true; }
function openGoList() {
  closeGoList();
  panel('要去哪裡', PLACES.map((p, i) => [
    i === place ? `▸ ${p.name}` : p.name,
    () => jumpTo(i),
    p.locked || '',
  ]));
}
function jumpTo(i) {
  closeGoList(); closePanel();
  if (turning || i === place) return;
  outMess.length = 0;
  const n = PLACES.length;
  let d = (i - place + n) % n;
  if (d > n / 2) d -= n;
  turning = { from: place, dir: Math.sign(d) || 1, start: Date.now() };
  place = i;
  $('toast').innerHTML = ''; sfx.tap(); ui();
}
function turn(dir) {
  if (turning) return;
  outMess.length = 0;
  closeGoList();
  turning = { from: place, dir, start: Date.now() };
  place = (place + dir + PLACES.length) % PLACES.length;
  $('toast').innerHTML = ''; sfx.tap(); ui();
}
function enter() {
  if (turning) return;
  const p = PLACES[place];
  sfx.tap();
  if (p.locked) return toast(p.locked);
  if (p.id === 'home') { go('living'); return; }
  enterPlace(p.id);
}
function stroll() {
  if (Date.now() - (S.strolled || 0) < 3600000) return toast('剛散步過，晚點再來');
  S.strolled = Date.now(); wishDone(S.active, 'park');
  add(S.active, 'mood', 20); add(S.active, 'inspiration', 20);
  sfx.coin(); toast(`散步真舒服！心情 +20${S.active === 'maru' ? '、活力 +20' : ''}`); save(); ui();
}
$('oL').onclick = () => turn(-1);
$('oR').onclick = () => turn(1);
$('oMenu').onclick = e => { e.stopPropagation(); sfx.tap(); if ($('panel').hidden) openGoList(); else closePanel(); };
$('oGo').onclick = enter;
$('oHome').onclick = () => { sfx.tap(); closeGoList(); setMode('home'); };

// ---------- 手機 ----------
// 手機最上面的狀態列：時間、日期、訊號和電池
function phoneClock() {
  const d = new Date(), pad = n => String(n).padStart(2, '0');
  $('pDate').textContent = `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  $('pDate').classList.toggle('night', isNight());
  $('pGold').textContent = S.gold; // 左邊的太陽月亮之後換成天氣圖示
}
setInterval(() => { if (!$('phone').hidden) phoneClock(); }, 5000);
function openPhone() {
  const d = new Date();
  phoneClock();
}
for (const [icon, name] of APPS) {
  const cell = document.createElement('div'), b = document.createElement('button');
  b.textContent = icon; b.setAttribute('aria-label', name);
  b.onclick = () => { sfx.tap(); name === '音樂播放器' ? openPlayer() : name === '外送叫餐' ? orderFood() : name === '小窩相簿' ? (S.camera ? openAlbum() : panel(name, [], '還沒有相機。到百貨公司「家具店 → 電器」買一台，才能拍下名場面。')) : name === '交換日記' ? openDiary() : name === '每日任務' ? openTasks() : name === '網購' ? openWeb() : openDex(); };
  cell.append(b, name); $('apps').append(cell);
}
let beforePhone = 'home';
$('pBack').onclick = () => { sfx.tap(); setMode(beforePhone); };

// ---------- 外送 ----------
let doorStart = 0, rang = false;
function orderFood() {
  if (S.delivery) return panel('外送叫餐', [], `外送員已經帶著${FOODS[S.order || 'bento'].name}${orderList().length > 1 ? `等 ${orderList().length} 樣` : ''}在路上了。`);
  openDelivery(); // 有圖的菜單在 diner.js
}
const orderList = () => (S.orderList?.length ? S.orderList : [S.order || 'bento']); // 這一趟點的全部
// 現在這一趟送的是哪一樣（畫面上拿的就是它的圖）
let doorDish = 'bento';
const myFoods = () => Object.keys(FOODS).filter(k => STOCK_FOODS.includes(k) || S.items[k] > 0); // 食物櫃裡看得到的
// 到了會按鈴三次，都沒人開門就放在門口
const RING_EVERY = DEMO ? 7000 : 30000, RINGS = 3;
const atDoor = () => !!S.delivery && Date.now() >= S.delivery; // 外送員還在門外等
const awayFromHome = () => ['out', 'shop', 'store'].includes(mode === 'phone' ? beforePhone : mode);
// 人剛好站在自己家門口（也算在門口滑手機）
const atHomeDoor = () => (mode === 'out' || (mode === 'phone' && beforePhone === 'out')) && !turning && PLACES[place].id === 'home';
// 在家：按鈴三次，開門跟外送員拿；沒開門就放在門口。站在家門口：當面交給你。其他地方：直接放門口（使用者 2027-01-01）
function checkDoor() {
  if (atDoor() && atHomeDoor()) { closePanel(); openDoor(true); }
  const away = awayFromHome(), inside_ = (mode === 'home' || mode === 'phone') && !away; // 在外面滑手機也不算在屋裡
  if (atDoor() && mode !== 'door' && mode !== 'cook') { // 手上在忙，做完再響
    const count = 1 + Math.floor((Date.now() - S.delivery) / RING_EVERY);
    if (away || count > RINGS) {
      S.delivery = null; rang = 0; S.parcel = (S.parcel || 0) + orderList().length; S.sms = true;
      (S.parcelFood = S.parcelFood || []).push(...orderList()); S.orderList = [];
      tone(880, .3); tone(659, .45, .2); tone(1319, .25, .5); save(); ui();
    } else if (count > rang) { rang = count; tone(880, .35); tone(659, .5, .3); ui(); }
  }
  $('smsGo').hidden = !inside_; // 人在外面只有「等等回家拿」
  const later = away ? '等等回家拿' : '等等再拿';
  if ($('smsLater').textContent !== later) $('smsLater').textContent = later;
  $('bell').hidden = !(atDoor() || S.parcel) || !inside_;
  $('sms').hidden = !(S.sms && S.parcel) || mode === 'door' || !($('intro')?.hidden ?? true);
  const label = atDoor() ? '🔔 叮咚！開門' : '📦 拿門口的外送';
  if ($('bell').dataset.label !== label) { $('bell').dataset.label = label; $('bell').textContent = label; } // 字變了才重寫，小圖示才不會一直重建
  showRide();
}
// 門口的外送袋：點了直接收下，開心跳一跳
const BAG = { x: 83, y: 93, w: 20, h: 22 };
let outJoy = 0;
function standBag() { ctx.fillStyle = 'rgba(90,60,40,.22)'; ctx.fillRect(BAG.x - 1, BAG.y + BAG.h - 1, BAG.w + 2, 2); }
const parcelHere = () => !!S.parcel && !turning && PLACES[place].id === 'home';
function takeParcel() {
  const got = Array.from({ length: S.parcel || 0 }, (_, i) => S.parcelFood?.[i] || 'bento');
  S.parcel = 0; S.parcelFood = []; S.sms = false;
  for (const k of got) S.items[k] = (S.items[k] || 0) + 1;
  outJoy = performance.now(); sfx.coin(); tone(784, .1, .15); tone(1047, .25, .25); save(); ui(); checkDoor();
  const names = [...new Set(got)].map(k => `${FOODS[k].name}×${got.filter(v => v === k).length}`);
  toast(`拿到${names.length > 2 ? `${got.length} 份外送` : names.join('、')}！放進食物櫃了`);
}
function showRide() {
  const ride = $('ride');
  if (!ride) return;
  const on = !!S.delivery;
  ride.hidden = !on;
  const playing = $('app').classList.contains('playing');
  $('app').classList.toggle('riding', on && !playing);
  if (!on) return;
  const left = Math.max(0, S.delivery - Date.now());
  const p = atDoor() ? 1 : Math.max(0, Math.min(1, 1 - left / DELIVERY.wait));
  const track = $('rideTrack').clientWidth, bike = $('rideBike').offsetWidth;
  $('rideBike').style.left = `${Math.round(p * Math.max(0, track - bike))}px`;
}
// 拿外送：外送員還在就開門收；已經放門口就自己走出去拿
function answerDoor() {
  closePanel();
  if (atDoor()) return openDoor();
  if (S.parcel && mode !== 'door') startPickup();
}
// 外送員還在門外：按鈴、開門、交便當。點畫面可以跳過
const DOOR_MS = 9100;
let doorTimer = null, doorCues = [], pickup = false, face = false; // pickup：外送員走了，自己開門拿；face：人在門口，當面收
function openDoor(outside = false) {
  face = outside;
  doorDish = S.order || 'bento'; doorStart = Date.now(); setMode('door'); $('bell').hidden = true;
  const cue = (at, fn) => doorCues.push(setTimeout(fn, at));
  cue(100, () => { tone(520, .12); tone(520, .12, .18); toast(face ? '啊，外送員來了！' : '叩叩～外送來了'); });
  if (!face) cue(2700, () => { tone(880, .3); tone(659, .45, .25); });
  cue(4400, () => toast(face ? '「剛好遇到，您的餐點～」' : '「您的餐點到囉～」'));
  cue(6000, () => { sfx.coin(); toast('「謝謝你！」'); });
  cue(7900, () => { tone(520, .1); toast('「下次見！」'); });
  doorTimer = setTimeout(endDelivery, DOOR_MS);
}
function endDelivery() {
  if (!doorTimer) return;
  clearTimeout(doorTimer); doorCues.forEach(clearTimeout); doorTimer = null; doorCues = [];
  let got = [doorDish];
  if (pickup) {
    pickup = false;
    got = Array.from({ length: S.parcel || 0 }, (_, i) => S.parcelFood?.[i] || 'bento');
    S.parcel = 0; S.parcelFood = [];
  } else { got = orderList(); S.orderList = []; S.delivery = null; rang = false; }
  for (const k of got) S.items[k] = (S.items[k] || 0) + 1;
  sfx.coin(); save();
  if (face) { // 在門口收的：人留在外面，不跳回家
    face = false; outJoy = performance.now(); setMode('out'); checkDoor();
    return toast(`拿到${got.length > 1 ? `${got.length} 份外送` : FOODS[got[0]].name}！放進食物櫃了`);
  }
  setMode('home'); go('living'); act(S.active, 'happy', 2000);
  checkDoor(); ui();
  if (!got.length) return;
  const key = got[got.length - 1], name = FOODS[key].name;
  panel(got.length > 1 ? '外送全部到齊！' : `拿到${name}了！`, [
    [`現在吃（給${CHARS[S.active].name}）`, () => feed(key)],
    ['收進冰箱，晚點再吃', () => toast(`冰箱裡現在有 ${S.items[key]} 份${name}`)],
  ], got.length > 1 ? `一共 ${got.length} 份，現在吃的話先吃${name}` : '要怎麼處理呢？');
}

// ----- 外送動畫 -----
// 門開著：左右張望 → 發現便當 → 蹦過去 → 伸手拿起 → 舉高歡呼 → 聞一聞，就回到屋裡
// 時間軸從 PICKUP_FROM 秒開始算（開門出來和走回去的動畫拿掉了，使用者 2027-01-01）
const PICKUP_FROM = 1.5, PICKUP_MS = 6900;
function startPickup() {
  pickup = true; doorDish = S.parcelFood?.[S.parcelFood.length - 1] || 'bento'; doorStart = Date.now() - PICKUP_FROM * 1000; setMode('door'); $('bell').hidden = $('sms').hidden = true;
  const cue = (at, fn) => doorCues.push(setTimeout(fn, at));
  cue(800, () => { tone(880, .08); tone(1319, .18, .08); toast('啊！送來了！'); });
  for (const at of [2450, 2950]) cue(at, () => tone(330, .08));
  cue(3500, () => tone(220, .12));
  cue(4350, () => { tone(523, .1); tone(784, .1, .1); tone(1047, .25, .2); toast('拿到啦～'); });
  cue(6000, () => toast('好香……'));
  doorTimer = setTimeout(endDelivery, PICKUP_MS);
}
// 門口的圖：晚上換成 _night 那張
function porchArt(name) {
  const night = isNight() && img(`${name}_night.png`);
  return night && night.complete && night.naturalWidth ? night : img(`${name}.png`);
}
function drawBentoBox(x, y) { // 便當用盒子的圖，其他餐點畫自己的圖；底邊對齊同一個位置
  const name = `food_${doorDish}.png`, i = img(name);
  if (doorDish === 'bento' || !(i.complete && i.naturalWidth)) return spr('prop_bento_box', x - 1, y - 3);
  const [bx, by, w, h] = boundsOf(name, i);
  ctx.drawImage(i, bx, by, w, h, Math.round(x + 8 - w / 2), y + 12 - h, w, h);
}
function drawPorchBg() { const i = porchArt('bg_porch'); if (i.complete && i.naturalWidth) ctx.drawImage(i, 0, 0); }
// 門板往左邊收：0 全關、1 全開
function drawDoorLeaf(open) {
  const art = porchArt('porch_door');
  if (!(art.complete && art.naturalWidth)) return;
  const w = Math.round(art.naturalWidth * (1 - open * .85));
  ctx.drawImage(art, 11, 39, w, art.naturalHeight);
}
const drawClosedDoor = () => drawDoorLeaf(0);
// 只露出拱門洞裡的部分（門口地面以下照樣看得到腳），裁切線貼著紅色門框
function clipDoor() {
  ctx.beginPath();
  for (let y = 39; y < 55; y++) { const h = Math.round(Math.sqrt(256 - (54.5 - y) ** 2)); ctx.rect(27 - h, y, h * 2, 1); }
  ctx.rect(11, 55, 32, 73); ctx.clip();
}
function drawBang(x, y) { // 驚嘆號
  ctx.fillStyle = '#6a3e2e'; ctx.fillRect(x - 1, y - 1, 5, 11); ctx.fillRect(x - 1, y + 10, 5, 5);
  ctx.fillStyle = '#ffd86a'; ctx.fillRect(x, y, 3, 9); ctx.fillRect(x, y + 11, 3, 3);
}
function drawDust(x, y, k) { // 落地揚起的灰
  if (k <= 0 || k >= 1) return;
  spr('vfx_dust', Math.round(x - 12 - k * 7), Math.round(y - 3 - k * 3));
  spr('vfx_dust', Math.round(x + 6 + k * 7), Math.round(y - 3 - k * 3));
}
function drawPickup(now) {
  const t = (Date.now() - doorStart) / 1000, who = S.active;
  const part = (from, to) => Math.max(0, Math.min(1, (t - from) / (to - from)));
  const arc = k => Math.sin(Math.PI * k);
  const DOOR_X = -4, FRONT = 20, BOX = [62, 96], feet = 110;
  drawPorchBg();
  drawDoorLeaf(1);
  let x = DOOR_X, lift = 0, frame = null, flip = false;
  if (t < 2.3) { // 左右張望
    if (t < 1.85) { frame = FRAMES.walk[0]; flip = true; } else if (t < 2.15) frame = FRAMES.walk[0];
    lift = Math.round(2 * arc(part(1.5, 1.7)) + 2 * arc(part(1.85, 2.05)));
  } else if (t < 3.8) { frame = FRAMES.walk[0]; flip = true; lift = Math.round(2 * arc(part(2.3, 2.55))); } // 發現了：側身看著便當
  else if (t < 4.95) { // 兩下大蹦過去
    const k = part(3.8, 4.8), h = (k * 2) % 1;
    x = Math.round(DOOR_X + (FRONT - DOOR_X) * k);
    lift = k < 1 ? Math.round(11 * arc(h)) : 0;
    frame = FRAMES.walk[lift > 3 ? 1 : 0]; flip = true;
  } else if (t < 5.8) { // 站到便當旁，伸手去拿
    x = FRONT; frame = FRAMES.walk[t > 5.15 ? 1 : 0]; flip = true;
  } else if (t < 7.4) { // 舉高歡呼，跳兩下
    x = FRONT;
    const k = part(6.1, 7.3), h = (k * 2) % 1;
    lift = k > 0 && k < 1 ? Math.round(12 * arc(h)) : 0;
    frame = 2;
  } else { x = FRONT; frame = FRAMES.eat[Math.floor(t * 4) % 2]; } // 抱在懷裡聞一聞
  const mid = x + 32;
  standShadow(who, x, 50 - lift, 50);
  drawSprite(who, frame ?? idleFrame(now, who), x, 50 - lift, flip);
  // 便當
  if (t < 5.45) {
    const wiggle = t > 5.2 || (t > 2.3 && t < 2.8) ? (Math.floor(t * 20) % 2 ? 1 : -1) : 0;
    drawBentoBox(BOX[0] + wiggle, BOX[1]);
  } else if (t < 5.8) { const k = part(5.45, 5.8); drawBentoBox(Math.round(BOX[0] - 12 * k), Math.round(BOX[1] - 6 * k)); }
  else if (t < 7.4) { // 舉到頭上
    const k = 1 - (1 - part(5.8, 6.05)) ** 2;
    drawBentoBox(Math.round(50 - 7 * k), Math.round(90 - 49 * k) - lift);
  } else { const k = part(7.4, 7.65); drawBentoBox(44, Math.round(41 + 52 * k)); }
  // 特效
  if (t > 2.3 && t < 3.3) drawBang(mid + 18, 46 - Math.round(3 * arc(part(2.3, 2.6))));
  if (t > 2.3 && t < 3.1) spr('vfx_spark', 74, 80, (t - 2.3) * 8, 4);
  for (const at of [4.3, 4.8, 6.7, 7.3]) drawDust(mid, feet, (t - at) / .3);
  if (t > 5.8 && t < 7.4) {
    const r = Math.round(10 * part(5.8, 6.3));
    spr('vfx_spark', mid - 26 - r, 42 - r, t * 8, 4); spr('vfx_spark', mid + 10 + r, 38 - r, t * 8 + 2, 4);
    spr('vfx_heart', mid + 22, Math.round(66 - part(6.1, 7.4) * 18)); spr('vfx_note', mid - 30, Math.round(70 - part(6.3, 7.4) * 16));
  }
  if (t > 7.55 && t < 8.4) { spr('vfx_steam', mid - 6, Math.round(78 - part(7.55, 8.4) * 8), now / 160, 4); spr('vfx_heart', mid + 20, Math.round(70 - part(7.8, 8.4) * 12)); }
}

// 外送員（瓢蟲）：爬到 → 按門鈴 → 開門 → 打招呼 → 拋便當 → 拍手 → 爬走
function drawPorch(now) {
  if (pickup) return drawPickup(now);
  const t = (Date.now() - doorStart) / 1000, step = Math.floor(now / 160) % 2, who = S.active;
  const part = (from, to) => Math.max(0, Math.min(1, (t - from) / (to - from)));
  const arc = k => Math.sin(Math.PI * k), lerp = (a, b, k) => Math.round(a + (b - a) * k);
  const draw = (name, ...args) => { const i = img(name); if (i.complete && i.naturalWidth) ctx.drawImage(name.startsWith('courier') ? lit(i) : i, ...args); };
  drawPorchBg();
  drawDoorLeaf(face ? 0 : part(3, 3.4)); // 當面收：人已經在外面，門不用開
  // 角色
  if (face || t >= 3.2) {
    let x = -4, lift = 0, frame = null, anim = null, since = 0, flip = true; // 外送員在右邊
    if (t < 3.2) frame = null; // 當面收：先站著等
    else if (t < 4.6) { frame = FRAMES.walk[0]; lift = Math.round(2 * arc(part(3.4, 3.65))); }
    else if (t < 5.3) { lift = Math.round(4 * arc((part(4.6, 5.2) * 2) % 1)); frame = FRAMES.walk[lift > 1 ? 1 : 0]; } // 跟外送員打招呼
    else if (t < 6) frame = FRAMES.walk[1]; // 往前接便當
    else if (t < 7.8) { anim = 'happy'; since = doorStart + 5500; lift = Math.round(5 * arc(part(6.1, 6.5))); }
    else { lift = Math.round(3 * arc((t * 2) % 1)); frame = FRAMES.walk[lift > 1 ? 1 : 0]; }
    ctx.save();
    if (!face && t < 3.7) { x = Math.round(-4 - 22 * (1 - part(3.2, 3.7))); clipDoor(); } // 從門框後面走出來
    standShadow(who, x, 50 - lift, 50);
    if (anim) drawStanding(who, x, 50 - lift, now, anim, since);
    else drawSprite(who, frame ?? idleFrame(now, who), x, 50 - lift, flip);
    ctx.restore();
    if (t > 3.3 && t < 4.2) drawBang(48, 46);
  }
  // 外送員瓢蟲：爬進來 → 抬頭按鈴 → 退到旁邊 → 把便當拋給角色 → 掉頭爬走
  const leaving = t >= 7.7, crawling = t < 2.4 || (t > 3 && t < 3.8) || leaving;
  let cx = 62, cy = 66;
  if (t < 2.4) cx = lerp(132, 46, 1 - (1 - part(0, 2.4)) ** 2);
  else if (t < 3) { cx = 46; if (!face) cy -= Math.round(5 * arc(part(2.6, 2.95))); } // 蹦一下按門鈴
  else if (!leaving) { cx = lerp(46, 62, part(3, 3.8)); cy -= Math.round(4 * (arc(part(4.6, 5.2)) + arc(part(6.6, 6.9)))); }
  else cx = lerp(62, 134, part(7.7, 9.1) ** 2);
  const bug = img('courier_bug.png'), cell = (t >= 5.3 ? 2 : 0) + (crawling ? Math.floor(now / 160) % 2 : 0);
  if (bug.complete && bug.naturalWidth) {
    ctx.fillStyle = 'rgba(90,60,40,.22)'; ctx.fillRect(cx + 16, cy + 45, 40, 2); // 腳下影子
    ctx.save();
    if (leaving) { ctx.translate(cx * 2 + 64, 0); ctx.scale(-1, 1); }
    ctx.drawImage(bug, cell * 64, 0, 64, 48, cx, cy, 64, 48);
    ctx.restore();
    if (crawling) drawDust(cx + (leaving ? 8 : 56), 110, (t * 3) % 1);
  }
  // 按鈴的音波
  if (!face && t > 2.7 && t < 3.5) {
    ctx.fillStyle = '#ffd86a';
    for (const r of [5 + Math.floor((t - 2.7) * 14) % 6, 11 + Math.floor((t - 2.7) * 14) % 6]) {
      ctx.fillRect(52 + r, 52 - 3, 2, 6); ctx.fillRect(52 + r - 2, 52 - 6, 2, 3); ctx.fillRect(52 + r - 2, 52 + 3, 2, 3);
    }
    spr('vfx_note', 66, Math.round(44 - part(2.7, 3.5) * 10));
  }
  // 便當：背在殼上 → 高高拋過去 → 放在角色腳邊
  if (t >= 5.3 && t < 6) { const k = part(5.3, 5.9); drawBentoBox(lerp(96, 24, k), lerp(76, 92, k) - Math.round(30 * arc(k))); }
  else if (t >= 6) drawBentoBox(44, 98);
  if (t > 5.9 && t < 6.6) { spr('vfx_spark', 10, 72, (t - 5.9) * 8, 4); spr('vfx_spark', 46, 66, (t - 5.9) * 8 + 2, 4); }
  if (t > 6.2 && t < 7.8) { spr('vfx_heart', 48, Math.round(66 - part(6.2, 7.8) * 20)); spr('vfx_note', 8, Math.round(70 - part(6.6, 7.8) * 16)); }
}
$('bell').onclick = () => { sfx.tap(); answerDoor(); };
// 外送訊息本身不能點；人在外面只有「等等回家拿」，不會一下子跳回家
const closeSms = () => { S.sms = false; $('sms').hidden = true; save(); };
$('smsLater').onclick = () => { sfx.tap(); closeSms(); };
$('smsGo').onclick = () => { sfx.tap(); closeSms(); if (S.parcel && (mode === 'home' || mode === 'phone') && !awayFromHome()) answerDoor(); };
setInterval(checkDoor, 200);

// ---------- 介面 ----------
let toastTimer;
function toast(text) {
  $('toast').innerHTML = `<span>${text}</span>`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => ($('toast').innerHTML = ''), 2200);
}
const NAVS = [['navL', 'left', '◀'], ['navR', 'right', '▶'], ['navU', 'up', '▲'], ['navD', 'down', '▼']];
// 換房間按鈕：畫面上只放箭頭，房間名留給讀屏軟體
const navLabel = (el, arrow, text) => { el.textContent = ''; el.setAttribute('aria-label', text); el.title = text; };
const exitTo = side => EXITS[room()][side];
function walkThrough(side) {
  const to = exitTo(side);
  if (!to) return;
  go(to, side);
}
// 房子剖面圖：快速跳到任一房間（現在由 housemap.js 接手，這裡是舊版）
function houseMap() {
  panel('我們的小窩', []);
  const body = $('panelBody');
  body.innerHTML = '<div><div id="roof"></div><div id="house"></div></div>';
  for (const [key, r] of Object.entries(ROOMS).sort((a, b) => b[1].floor - a[1].floor || a[1].col - b[1].col)) {
    const b = document.createElement('button');
    const who = Object.keys(CHARS).filter(k => S.chars[k].room === key && !isAway(k)); // 誰在這間，放大頭圖示
    b.innerHTML = `${r.short}<span class="faces"></span>`;
    for (const k of who) {
      const face = document.createElement('canvas');
      face.width = face.height = 48; face.title = CHARS[k].name; face.setAttribute('aria-label', CHARS[k].name);
      paintFace(face, k); b.querySelector('.faces').append(face);
    }
    if (key === room()) b.className = 'here';
    b.onclick = () => { closePanel(); go(key); };
    // 後院在屋外，放在房子右下角
    if (key === 'yard') { b.id = 'yardTile'; $('house').parentNode.append(b); } else $('house').append(b);
  }
}

// 灰色按鈕：看起來不能按，點下去會說明原因
function lock(b, why) {
  if (why) b.dataset.why = why; else delete b.dataset.why;
  b.classList.toggle('off', !!why);
  b.setAttribute('aria-disabled', !!why);
}
let tipTimer;
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-why]');
  if (!b) return;
  e.stopPropagation(); e.preventDefault();
  $('tip').textContent = b.dataset.why; $('tip').hidden = false; sfx.tap();
  // 平常放在遊戲畫面上半部，不擋角色和按鈕；選單開著時放在選單下緣；標題畫面放在畫面下方
  const r = $('stage').getBoundingClientRect(), inGame = r.height > 0 && ($('intro')?.hidden ?? true), low = inGame && !$('panel').hidden;
  $('tip').style.top = inGame && !low ? `calc(${r.top}px + 28 * var(--u))` : '';
  $('tip').style.bottom = !inGame ? '' : low ? `calc(${innerHeight - r.bottom}px + 30 * var(--u))` : 'auto';
  clearTimeout(tipTimer); tipTimer = setTimeout(() => ($('tip').hidden = true), 2600);
}, true);
const short = price => (S.gold < price ? `金幣不夠，還差 ${price - S.gold} G` : '');
const NONE_LEFT = { boba: '沒有珍奶了，到食材超市買', bento: '便當吃完了，可以去食材超市買，或用手機叫外送', snack: '沒有點心了，讓大白在廚房做' };

function ui() {
  if (mode === 'dress') picked = S.outfit[S.active][picked] ? picked : null;
  const c = S.chars[S.active], info = CHARS[S.active];
  $('roomName').textContent = mode === 'store' ? STORES[store].name : mode === 'shop' ? PLACES.find(p => p.id === inside).name : mode === 'out' ? '外出' : mode === 'phone' ? '手機' : mode === 'door' ? '家門口' : mode === 'cook' ? '廚房' : mode === 'dress' ? '換裝飾' : ROOMS[room()].name;
  $('roomName').classList.toggle('long', $('roomName').textContent.length > 5);
  $('dress').hidden = mode !== 'dress'; $('decor').hidden = mode !== 'decor'; $('store').hidden = mode !== 'store'; $('dressOver').hidden = mode !== 'dress'; $('stats').hidden = $('buttons').hidden = false; // 換裝、布置、百貨都在正方形畫面裡，下面八格固定不動
  $('out').hidden = mode !== 'out'; if (mode !== 'out') closeGoList();
  $('shop').hidden = mode !== 'shop'; $('phone').hidden = mode !== 'phone';
  $('place').textContent = (PLACES[place].locked ? '🔒 ' : '') + PLACES[place].name;
  
  // 外出或滑手機時，家裡的按鈕先鎖住
  for (const b of $('buttons').children) {
    if (b.tagName !== 'BUTTON') continue;
    const name = b.textContent;
    const at = mode === 'dress' ? dressFrom : mode; // 換裝中照換裝前在哪裡算
    const homeOnly = ['餵食', '清潔', '互動', '布置'].includes(name);
    const park = mode === 'shop' && inside === 'park';
    // 換裝、布置、手機、商店這幾層要先離開，才能按下面的按鈕（使用者 2027-01-01：不要一層疊一層）
    const layer = mode === 'dress' ? '先按「返回」離開換裝' : mode === 'decor' ? '先按「完成」結束布置' : mode === 'phone' ? '先按「返回」離開手機' : mode === 'store' ? '先離開商店畫面' : '';
    lock(b, layer ? layer : name === '手機' && !S.phone ? '還沒有手機喔。存到 500 G，到百貨公司「家具店 → 電器」購買'
      : mode === 'door' ? '正在拿外送，等一下再按'
      : mode === 'cook' ? '正在做點心，做完再按'
      : name === '外出' && ['out', 'shop', 'store'].includes(at) ? '已經在外面了，先回家再出門'
      : homeOnly && at !== 'home' && !(park && name === '互動') ? `要回到家裡才能「${name}」` : '');
  }
  $('gold').textContent = shortGold(S.gold);
  $('who').innerHTML = `${info.name}<i class="swap"></i>`;
  // 另一隻任何一項太低時亮紅點
  const o = S.chars[other()], low = STAT_KEYS(other()).some(k => o[k] < 35);
  $('who').classList.toggle('alert', low);
  $('who').title = low ? `${CHARS[other()].name}需要照顧` : '';
  $('stats').innerHTML = STAT_KEYS(S.active).map(k => {
    const n = Math.ceil((c[k] || 0) / 20);
    const [icon, , label] = STAT_ICON[k], color = statColor(c[k] || 0);
    return `<div data-stat="${k}" title="${label}"><i class="sicon" style="background-image:url(${assetUrl(icon + '.png?v=6')})"></i><div class="bar${n <= 1 ? ' low' : ''}" style="--c:${color}">${[0, 1, 2, 3, 4].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div></div>`;
  }).join('');
  // 狀態列最前面放目前角色的小圓頭像
  const mini = document.createElement('canvas');
  mini.id = 'mini'; mini.width = mini.height = 48;
  const status = document.createElement('button');
  status.className = 'active-status';
  status.type = 'button';
  status.title = `目前操控：${info.name}，查看兩隻的狀態`;
  status.onclick = () => { sfx.tap(); showStatus(); };
  lock(status, mode === 'cook' ? '正在做點心，做完再查看' : mode === 'door' ? '正在拿外送，等一下再查看' : '');
  status.append(mini);
  $('stats').prepend(status);
  paintFace(mini, S.active, true);
  for (const [id, side, arrow] of NAVS) {
    const to = exitTo(side), el = $(id);
    el.hidden = mode !== 'home' || !to;
    lock($('who'), mode === 'decor' ? '布置中不能換角色，先按「完成」' : mode === 'door' ? '正在拿外送，等一下再換' : mode === 'cook' ? '正在做點心，做完再換' : '');
    if (to) navLabel(el, arrow, to === 'yard' ? '去後院' : room() === 'yard' ? '回屋裡' : side === 'up' ? '上二樓' : side === 'down' ? '下樓' : ROOMS[to].short);
  }
  $('map').hidden = true; // 小窩地圖改從上面的房間名打開，畫面裡不再放按鈕
  $('roomName').classList.toggle('map', mode === 'home');
}
// 目前操作的角色換房間，另一隻留在原地
let leaving = false; // 正在走上／走下樓梯
function go(key, side) {
  if (leaving) return;
  const from = S.chars[S.active].room, who = S.active;
  const stairs = (from === 'living' && key === 'hall') || (from === 'hall' && key === 'living');
  if (!stairs || mode !== 'home') return arrive(key, side);
  leaving = true; sfx.tap();
  climb(who, [actor[who].x, FLOOR], key === 'hall' ? [64, STAIR.end] : [64, 144], key === 'hall');
  setTimeout(() => {
    leaving = false;
    if (S.active === who && mode === 'home') return arrive(key, side);
    S.chars[who].room = key; actor[who].climb = null; save(); // 途中切換了畫面
  }, climbMs(key === 'hall'));
}
// 從小窩地圖跳過來時，照房子的構造進場：二樓走廊走樓梯上來，只有一扇門的房間從那扇門進
function entrySide(from, key) {
  const upstairs = k => ROOMS[k].floor === 2;
  if (key === 'hall' && !upstairs(from)) return 'up';
  if (key === 'living' && upstairs(from)) return 'down';
  return { studio: 'left', bath: 'left', bakery: 'right', kitchen: 'right', yard: 'right' }[key]
    || (ROOMS[key].col >= ROOMS[from].col ? 'right' : 'left');
}
function arrive(key, side) {
  outMess.length = 0;
  const from = S.chars[S.active].room;
  // 從隔壁房間來就照門的方向，跳著走（房子圖、選單）就看左右位置
  side = side || Object.keys(EXITS[from]).find(k => EXITS[from][k] === key) || entrySide(from, key);
  mode = 'home'; S.asleep = false; vacuum = null; bubbles = 0;
  delete S.chars[S.active].away;
  S.chars[S.active].room = key; if (from !== key) comeIn(S.active, side);
  const stairs = [from, key].sort().join() === 'hall,living';
  if (from !== key && !stairs) doorSound(); else sfx.tap(); save(); ui();
}

function panel(title, items, note) {
  $('panel').classList.remove('tap-close', 'compact');
  $('panelTitle').textContent = title;
  const body = $('panelBody'); body.innerHTML = ''; body.className = '';
  if (note) { const p = document.createElement('p'); p.innerHTML = note; body.append(p); }
  for (const [label, fn, off, pic] of items) {
    const b = document.createElement('button');
    b.textContent = label; lock(b, off === true ? '目前還不能使用' : off);
    if (pic) { const i = document.createElement('i'); i.className = 'pic'; i.style.backgroundImage = `url(${assetUrl(pic)})`; b.prepend(i); b.classList.add('center', 'withPic'); }
    b.onclick = () => { closePanel(); sfx.tap(); fn(); save(); ui(); };
    body.append(b);
  }
  body.classList.toggle('two', items.length > 3 || items.some(i => i[3])); // 選項多就排兩欄，才不會被切掉
  // 只有一顆確認鈕的視窗用綠色（style.css 檔尾）；重置、丟掉這類不標
  if (items.length === 1 && /^(開始做點心|購買|便當 \d|讀取|歡迎你|就叫這個|知道了)/.test(items[0][0])) body.lastElementChild.classList.add('ok');
  $('panel').hidden = false;
  fitPanel();
}
// 彈出的視窗只蓋在正方形遊戲畫面上，不佔滿整支手機（標題畫面除外）
function fitPanel() {
  const r = $('stage').getBoundingClientRect(), p = $('panel').style, inside = r.height > 0 && ($('intro')?.hidden ?? true);
  Object.assign(p, inside ? { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px`, right: 'auto', bottom: 'auto' } : { top: '', left: '', width: '', height: '', right: '', bottom: '' });
  $('panel').classList.toggle('inStage', inside);
  $('panel').classList.toggle('app', inside && mode === 'phone'); // 手機裡打開的畫面一律滿版，不再多一層框（style.css 檔尾）
  $('panel').dataset.shop = mode === 'shop' && typeof shopNow === 'function' ? shopNow() : ''; // 店裡開的視窗換成那家店的底
}
addEventListener('resize', () => setTimeout(() => !$('panel').hidden && !/^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName) && fitPanel(), 50));
let panelTimer = null;
const closePanel = () => { $('panel').hidden = true; $('panel').dataset.shop = ''; $('panel').classList.remove('tap-close', 'compact', 'app'); clearInterval(panelTimer); };
$('close').onclick = e => { e.stopPropagation(); closePanel(); };
$('panel').onclick = e => {
  if (e.target === $('panel') || $('panel').classList.contains('tap-close')) closePanel();
};

// ---------- 玩法 ----------
function wake() { S.asleep = false; }
function feed(food) {
  if (!EAT_ROOMS.includes(room())) return toast('這裡不能吃東西');
  const f = FOODS[food], who = S.active;
  wake(); S.items[food]--;
  add(who, 'full', f.full); add(who, 'mood', dinerMood(food, who)); // 最愛的餐點心情多加
  add(who, 'inspiration', f.inspiration || 0);
  if (food === 'snack') { wishDone(who, 'snack'); afterSnack(who); }
  eat(who, food); sfx.eat(); toast(`${CHARS[who].name}${f.drink ? '喝' : '吃'}了${f.name}`);
}
const tubItem = () => S.rooms.bath.find(i => i.id === 'tub') || { id: 'tub', x: 0, y: 44, s: 1 }; // 浴缸是家具，泡澡跟著它走
function bath() {
  if (room() !== 'bath') return toast('要到浴室才能洗澡');
  if (furnBusy(S.active)) return toast('等他忙完再洗');
  yieldBathroom();
  wake(); vacuum = null;
  actor[S.active].jump = null; act(S.active, 'bath', SCRUB_WAIT); startScrub(S.active); // 跳進浴缸、拿海綿搓的畫面在 bathroom.js
  if (typeof taskDid === 'function') taskDid('bath'); // 按清潔洗澡、點浴缸跳進去，都算洗一次
}
function toilet() {
  if (room() !== 'bath') return toast('要到浴室');
  if (furnBusy(S.active)) return toast('等他忙完再上');
  yieldBathroom();
  wake(); useToilet(S.active);
  if (Date.now() - (S.flushed || 0) > 1800000) { S.flushed = Date.now(); add(S.active, 'mood', 5); }
  [320, 260, 200, 160].forEach((f, i) => tone(f, .18, .9 + i * .12, 'sine', .06));
  toast('嘩啦～沖乾淨了！');
}
function useToilet(who) {
  const a = actor[who], to = station('bath', 'toilet').center;
  S.chars[who].lastToilet = Date.now();
  add(who, 'toilet', 100);
  act(who, 'shy', 3000);
  a.jump = { kind: 'toilet', from: a.x, start: performance.now(), ms: 3000 };
  a.x = to;
}
const bedIn = roomId => S.rooms[roomId].find(i => BEDS.includes(i.id));
// 晚上 9 點到早上 7 點想睡；其他時間只有累了（精力／靈感低於 60）才肯睡
const isSleeping = who => S.asleep && (S.sleepers || Object.keys(CHARS)).includes(who);
function sleepy(who) {
  const h = new Date().getHours(), c = S.chars[who];
  return FORCE_NIGHT || h >= 21 || h < 7 || (c.energy ?? c.inspiration) < 60 || (c.sleep | 0) < 45;
}
function sleep() {
  if (S.asleep) { S.asleep = false; const h = new Date().getHours(); return toast(h >= 5 && h < 11 ? '早安！' : '睡醒啦～'); } // 早上才說早安
  if (!bedIn(OWN_ROOM[S.active])) return toast('沒有床沒辦法睡覺，先按「布置」放一張');
  if (!sleepy(S.active)) return toast(`「我現在還不想睡～」`);
  // 想睡的各自回房睡
  go(OWN_ROOM[S.active]);
  const noBed = [];
  S.sleepers = Object.keys(CHARS).filter(k => k === S.active || sleepy(k));
  for (const k of S.sleepers) {
    if (!bedIn(OWN_ROOM[k])) { noBed.push(CHARS[k].name); continue; }
    S.chars[k].room = OWN_ROOM[k]; delete S.chars[k].away; actor[k].awakeUntil = 0; actor[k].target = null; actor[k].until = 0;
  }
  S.asleep = true; toast(noBed.length ? `${noBed.join('、')}沒有床，睡不著…` : isNight() ? '關燈了，晚安…' : '瞇一下，午安…');
}
// 看電視：有沙發或坐墊就坐著看，沒有就側身站著看
function watchTV(who) {
  const list = S.rooms[S.chars[who].room], tv = list.find(i => i.id === 'tv');
  if (!tv) return;
  tv.on = true;
  const seat = list.find(i => i.id === 'spoolsofa' || i.id === 'sofa' || i.id === 'cushion' || i.id === 'stool');
  if (seat) seatUse(who, seat, { act: 'sitside', flip: tv.x > seat.x, ms: 12000 });
  else { Object.assign(actor[who], station(S.chars[who].room, 'tv')); act(who, 'watch', 12000); }
  if (who === S.active && Date.now() - (S.watched || 0) > 1800000) { S.watched = Date.now(); add(who, 'mood', 8); toast('看電視好開心！心情 +8'); }
}
const sit = it => { wake(); if (it) seatUse(S.active, it, { frame: 28, ms: 6000 });  else act(S.active, 'sit', 6000); // 走到點的那張沙發上坐
   toast('坐著休息一下'); };
const USE = { work: () => work(), bake: () => openRecipes(), sleep, toilet, sit, bath: () => bath(), feed: () => BUTTONS[0][1]() };

const buy = (price, fn, again) => () => { S.gold -= price; fn(); sfx.coin(); again(); };
function market() { // 熟食櫃：和餐廳一樣的圖卡
  panel('熟食櫃', []);
  const body = $('panelBody'); body.className = 'diner';
  const make = (parent, tag, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const tabs = make(body, 'div', 'dinerTabs');
  make(tabs, 'button', 'center on', '熟食櫃');
  make(tabs, 'button', 'center back', '返回').onclick = () => { sfx.tap(); closePanel(); };
  const list = make(body, 'div', 'dishes');
  for (const key of ['bento', 'boba']) {
    const f = FOODS[key], price = f.price, b = make(list, 'button', 'dish');
    b.dataset.center = 'y';
    make(b, 'span', 'dishPic').append(dishArt(key));
    const text = make(b, 'span', 'dishText'), top = make(text, 'span', 'dishTop');
    make(top, 'b', '', f.name);
    const tag = make(top, 'span', 'dishPrice'); make(tag, 'i', 'ico coin'); tag.append(`${price}`);
    make(make(text, 'span', 'dishGain'), 'span', '', `家裡有 ${S.items[key] || 0}`);
    lock(b, short(price));
    b.onclick = () => buy(price, () => (S.items[key] = (S.items[key] || 0) + 1), () => { save(); ui(); market(); })();
  }
}
const soon = what => () => panel(what, [], '這個功能還在製作中。');
function statSay(key, n) {
  const i = n >= 70 ? 0 : n >= 40 ? 1 : 2;
  return ({
    full: ['肚子還飽飽的。', '有點餓了，去吃點東西吧。', '好餓喔，快去餵食。'],
    mood: ['心情還不錯。', '有點悶，陪他玩一下。', '心情好差，快陪陪他。'],
    clean: ['身上還香香的。', '有點髒了。', '好髒，該去洗澡了。'],
    sleep: ['睡得還夠。', '有點睏了。', '好想睡，該上床了。'],
    toilet: ['還不急著上廁所。', '有點想上廁所了。', '快忍不住了，快去浴室！'],
    inspiration: ['活力滿滿，可以去打工。', '活力有點不夠了。', '沒活力了，吃點心或去睡一覺。'],
    energy: ['力氣還夠做點心。', '有點累了。', '沒力氣了，該去睡覺。'],
  })[key][i];
}
function showStatTip(key, who = S.active) {
  const c = S.chars[who], [,, label] = STAT_ICON[key];
  const n = Math.round(c[key] || 0);
  panel(`${CHARS[who].name}的${label}`, [], `現在 ${n}%<br>${statSay(key, n)}`);
  $('panel').classList.add('tap-close', 'compact');
}
$('stats').onclick = e => {
  const cell = e.target.closest('[data-stat]');
  if (!cell) return;
  sfx.tap(); showStatTip(cell.dataset.stat);
};
function statBar(k, label, n, color, icon) {
  const segs = [0, 1, 2, 3, 4].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
  return `<div class="stat" data-stat="${k}" title="${label}"><i class="sicon" style="background-image:url(${assetUrl(icon + '.png?v=6')})"></i><div class="bar${n <= 1 ? ' low' : ''}" style="--c:${color}">${segs}</div></div>`;
}
function showStatus() {
  panel('狀態', []);
  $('panel').classList.add('tap-close');
  const body = $('panelBody');
  body.className = 'status-sheet';
  body.innerHTML = '';
  for (const [k, i] of Object.entries(CHARS)) {
    const c = S.chars[k];
    const doing = k === S.active ? '跟著你' : c.away ? `在${PLACES[c.away.place].name}` : DOING[plan(k).doing];
    const keys = STAT_KEYS(k);
    const card = document.createElement('div');
    card.className = 'who-card' + (k === S.active ? ' me' : '');
    const face = document.createElement('canvas');
    face.width = face.height = 48;
    paintFace(face, k, true);
    const info = document.createElement('div');
    info.className = 'who-info';
    info.innerHTML = `<b>${i.name}</b><div class="who-bars">${keys.map(key => {
      const [icon, color, label] = STAT_ICON[key];
      return statBar(key, label, Math.ceil(c[key] / 20), color, icon);
    }).join('')}</div><small>${ROOMS[c.room].name} · ${doing}</small>`;
    card.append(face, info);
    body.append(card);
  }
}
// 互動分兩組：一起玩、小日常
function actMenu() {
  if (mode === 'shop' && inside === 'park') return toyBox(); // 公園裡只能玩玩具
  const play = [['戳戳臉', () => pokeHint(S.active)],
    [`和${CHARS[other()].name}互動`, duoMenu, S.chars[other()].room !== room() && `要先跟${CHARS[other()].name}在同一個房間`],
    ...(S.rooms[room()].some(i => i.id === 'tv') ? [['看電視', () => { wake(); watchTV(S.active); }]] : []),
    ...(S.toys.length ? [['玩具箱', () => toyBox()]] : [])];
  const life = [S.active === 'maru' ? ['看打工看板', work] : (room() === 'kitchen' ? ['做料理', () => openRecipes()] : ['去廚房做料理', () => go('kitchen')]),
    [S.asleep ? '起床' : isNight() ? '關燈睡覺' : '睡個午覺', sleep]];
  panel('互動', [...play, ...life]);
  const body = $('panelBody'), all = [...body.children];
  body.className = 'acts';
  for (const [name, list] of [['一起玩', all.slice(0, play.length)], ['小日常', all.slice(play.length)]]) {
    const head = document.createElement('h3'), box = document.createElement('div');
    head.textContent = name; box.append(...list); body.append(head, box);
  }
}
const BUTTONS = [
  ['餵食', () => EAT_ROOMS.includes(room())
    ? panel('餵食', myFoods().map(k => [`${FOODS[k].name} ×${S.items[k] || 0}`, () => feed(k), !(S.items[k] > 0) && NONE_LEFT[k], `food_${k}.png`]))
    : panel('餵食', [['去客廳吃', () => go('living')], ['去廚房吃', () => go('kitchen')]], `${ROOMS[room()].name}不能吃東西。`)],
  ['清潔', () => room() === 'bath'
    ? panel('清潔', [['洗澡', bath], ['上廁所', toilet]])
    : room() === 'yard' ? panel('清潔', [['去浴室（洗澡、廁所）', () => go('bath')]])
    : panel('清潔', [['啟動掃地機', () => { wake(); vacuum = { x: -32, start: Date.now() }; }], ['去浴室（洗澡、廁所）', () => go('bath')]])],
  ['互動', () => actMenu()],
  ['換裝', () => openDress()],
  ['布置', () => openDecor()],
  ['外出', () => { place = 0; turning = null; setMode('out'); }],
  ['手機', () => { if (mode !== 'phone') beforePhone = mode; setMode('phone'); }],
  ['設定', () => settings()], // 在 backup.js
];

for (const [label, fn] of BUTTONS) {
  const b = document.createElement('button');
  b.textContent = label; b.onclick = () => { sfx.tap(); fn(); };
  $('buttons').append(b);
}

// 選單還開著時，下面八顆按了沒有反應，要先關掉選單
$('buttons').addEventListener('click', e => {
  if (!$('panel').hidden && e.target.closest('#buttons > button')) { e.stopPropagation(); e.preventDefault(); }
}, true);

function wakeUp(who) {
  const a = actor[who];
  a.asleep = false; a.awakeUntil = Date.now() + 600000; a.act = 'idle'; a.until = 0; // 叫醒後十分鐘內不會自己睡回去
  S.sleepers = (S.sleepers || Object.keys(CHARS)).filter(k => k !== who);
  if (!S.sleepers.length) S.asleep = false;
  act(who, 'idle', 1800); sfx.poke(); toast(`${CHARS[who].name}醒來了`); save(); ui();
}
function poke(who) {
  wake(); add(who, 'mood', 5); act(who, 'shy', 1200); sfx.poke(); save(); ui();
}
// 點角色：閒著的跳一下或害羞一下，做事中的只回一句話，不打斷手上的事
let tapAt = 0;
function tapActor(who) {
  const a = actor[who], now = performance.now();
  if (a.climb || a.jump || now - tapAt < 900) return;
  tapAt = now; sfx.poke();
  if (['idle', 'walk', 'hungry', 'sick', 'chatting'].includes(a.act) && !a.use && !a.then) act(who, Math.random() < .5 ? 'happy' : 'shy', 1100);
  replySay(who, TAP_LINES[who]);
}
$('screen').onclick = e => {
  if (mode === 'store') return; // 商品格的點和滑在 store.js
  if (mode === 'door') return endDelivery(); // 點一下跳過外送動畫
  if (mode === 'out') {
    if (!$('goList').hidden) return closeGoList();
    if (parcelHere()) {
      const r = $('screen').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 128, y = (e.clientY - r.top) / r.height * 128;
      if (x > BAG.x - 6 && y > BAG.y - 12 && y < BAG.y + BAG.h + 4) return takeParcel();
    }
    const r = $('screen').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 128, y = (e.clientY - r.top) / r.height * 128;
    if (x < 30 || x > 98 || y < 36 || y > 100) return; // 只有房子中間那塊能進去，右上角的選單才不會按錯
    return enter();
  }
  if (mode !== 'home') return;
  const r = $('screen').getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 128, y = (e.clientY - r.top) / r.height * 128;
  const who = inRoom().find(k => { // 睡著時身體畫在床上，要照床的位置算
    const bed = actor[k].act === 'sleep' && bedIn(S.chars[k].room), spot = bed && bedSpot(bed, k);
    const cx = bed ? spot.x : actor[k].x, feet = bed ? spot.feet : FLOOR - (actor[k].depth || 0);
    return Math.abs(cx - x) < 20 && y > feet - 52 && y < feet + 8;
  });
  if (who) { // 點另一隻只會有反應，要按右上角名字才換人控制
    if (actor[who].act !== 'sleep') return pokeMode ? poke(who) : tapActor(who); // 要先選「戳戳臉」才戳得到
    sfx.tap();
    return panel(`${CHARS[who].name}正在睡覺`, [['叫醒他', () => wakeUp(who)], ['讓他繼續睡', () => {}]]);
  }
  const it = furnitureAt(x, y), f = it && CATALOG[it.id];
  // 上一個家具的動作和話還沒結束：先不換（同一盞燈、電視、音響可以再點一次關掉）
  if (f && furnBusy(S.active) && !(it === lastFurn && ['toggle', 'tv', 'music'].includes(f.type))) return;
  if (!f) {
    const side = Object.keys(EXITS[room()]).find(k => { // 客廳兩側沒有門（用畫面邊的按鈕走），樓梯比較小，down 是後門
      const area = room() === 'living' ? { up: [48, 26, 80, 66], down: [21, 34, 41, 84] }[k] : room() === 'hall' && k === 'down' ? [32, 104, 96, 128] : EXIT_AREAS[k];
      if (!area) return false;
      const [x1, y1, x2, y2] = area; return x >= x1 && x <= x2 && y >= y1 && y <= y2; });
    return side && walkThrough(side);
  }
  if (f.type === 'toggle') {
    it.on = !it.on; sfx.tap();
  } else if (f.type === 'tv') {
    sfx.tap();
    if (it.on) it.on = false; else { wake(); watchTV(S.active); }
  } else if (f.type === 'music') { sfx.tap(); speakerPanel(); } // 音響：和手機播放器同樣的歌可以選（music.js）
  else if (f.action === 'sleep' && room() !== OWN_ROOM[S.active]) return toast(`這不是${CHARS[S.active].name}的床`);
  else if ((f.action === 'feed' || f.type === 'decor') && EAT_ROOMS.includes(room())) { wake(); if (!useDecor(S.active, it) && f.type === 'use') USE[f.action](); }
  else if (f.type === 'use') USE[f.action](f.action === 'sit' ? it : undefined);
  lastFurn = it; actor[S.active].furnUntil = performance.now() + 2600;
  furnSay(it); save(); ui();
};
let lastFurn = null;
function furnBusy(who) {
  const a = actor[who], now = performance.now();
  return now < (a.furnUntil || 0) || !!a.then || !!a.use || !!(a.jump && now < a.jump.start + a.jump.ms)
    || (['bath', 'sit', 'sitside', 'watch', 'eat'].includes(a.act) && now < a.until);
}
for (const [id, side] of NAVS) $(id).onclick = () => walkThrough(side);
$('map').onclick = () => { sfx.tap(); houseMap(); };
$('roomName').onclick = () => { if (mode === 'home') $('map').onclick(); };
// 切換角色：大頭貼蓋滿畫面，換好後淡出
let swapping = false;
// 大頭貼：整顆頭放進 48×48；ring＝畫一圈像素圓框（超出圓的部分裁掉）
// 大頭貼一律用和狀態頁、小窩地圖同一組小頭（head_*.png 14×12），放大 3 倍放在 48 點畫布中間
function paintFace(canvas, who) {
  const c = canvas.getContext('2d'), i = img(`head_${who}.png`);
  const paint = () => { c.imageSmoothingEnabled = false; c.clearRect(0, 0, 48, 48); c.drawImage(i, 3, 6, 42, 36); };
  if (i.complete && i.naturalWidth) paint(); else i.addEventListener('load', paint, { once: true });
}
// 換角色轉場用：整顆頭放進 48×48；ring＝畫一圈像素圓框（超出圓的部分裁掉）
function paintRound(canvas, who, ring) {
  const c = canvas.getContext('2d'), i = img(CHARS[who].sheet);
  const paint = () => {
    const cell = document.createElement('canvas'); cell.width = cell.height = 64;
    const g = cell.getContext('2d'); g.drawImage(i, 0, 0, 64, 64, 0, 0, 64, 64); // 待機那一格
    const px = g.getImageData(0, 0, 64, 64).data;
    let x0 = 64, x1 = 0, y0 = 64;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (px[(y * 64 + x) * 4 + 3] > 100) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, 48, 48);
    const circle = (r, color) => { c.fillStyle = color; for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) if (Math.hypot(x - 23.5, y - 23.5) <= r) c.fillRect(x, y, 1, 1); };
    if (ring) { circle(24, '#6a3e2e'); circle(23, '#ffeece'); } // 框跟角色描邊同色、同樣 1 點粗
    // 頭頂往下約 20 點是臉的中心，對到圓心
    const dx = 24 - Math.round((x0 + x1 + 1) / 2), dy = 24 - (y0 + 20);
    for (let y = 0; y < 48; y++) for (let x = 0; x < 48; x++) {
      if (ring && Math.hypot(x - 23.5, y - 23.5) > 23) continue;
      const sx = x - dx, sy = y - dy;
      if (sx >= 0 && sx < 64 && sy >= 0 && sy < 64) c.drawImage(cell, sx, sy, 1, 1, x, y, 1, 1);
    }
  };
  if (i.complete && i.naturalWidth) paint(); else i.addEventListener('load', paint, { once: true });
}
function drawFace(who) {
  paintRound($('face'), who, true);
  $('faceName').textContent = CHARS[who].name;
}
// 換人控制：畫面跳到那隻角色現在的地方，兩隻的位置都不動
function changeTo(next) {
  const from = mode === 'phone' ? beforePhone : mode, c = S.chars[S.active];
  if (['out', 'shop', 'store'].includes(from)) c.away = { shop: from === 'out' ? null : inside, place };
  S.active = next;
  const away = S.chars[next].away;
  if (away) {
    place = away.place; turning = null;
    if (away.shop) enterPlace(away.shop); else setMode('out');
  } else if (mode === 'dress') { picked = null; renderDress(); }
  else setMode('home');
  save(); ui();
}
function switchChar() {
  if (swapping || mode === 'door' || mode === 'cook') return;
  swapping = true;
  const next = other(), cover = $('swap');
  drawFace(next); cover.hidden = false; void cover.offsetWidth; cover.classList.add('show');
  sfx.poke();
  setTimeout(() => {
    changeTo(next);
  }, 250);
  setTimeout(() => cover.classList.remove('show'), 850);
  setTimeout(() => { cover.hidden = true; swapping = false; }, 1050);
}
$('who').onclick = switchChar;

delete S.chars[S.active].away; // 重開遊戲從家裡開始
settle(); save(); ui();
// 等所有程式檔（含 dress.js）載入完才開始畫
addEventListener('DOMContentLoaded', () => requestAnimationFrame(frame));
setInterval(() => { settle(); save(); ui(); }, 6000);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js');
