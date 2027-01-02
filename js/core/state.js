const $ = id => document.getElementById(id);
const ctx = $('screen').getContext('2d');
ctx.imageSmoothingEnabled = false; // 像素圖一律最近點，不要平滑
// 遊戲 128 格畫在「螢幕實際像素」上：一格遊戲＝整數個螢幕點，配件放大才不會一格變兩種寬。
function screenStep() {
  return Math.max(1, Math.round($('screen').width / 128));
}
function fitGameCanvas() {
  const c = $('screen'), dpr = devicePixelRatio || 1;
  const css = c.clientWidth || ((parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')) || 3) * 128);
  const px = Math.max(128, Math.round(css * dpr / 128) * 128);
  if (c.width !== px || c.height !== px) { c.width = c.height = px; }
  ctx.setTransform(px / 128, 0, 0, px / 128, 0, 0);
  ctx.imageSmoothingEnabled = false;
}
function keepScreen() {
  const c = $('screen'), t = document.createElement('canvas');
  t.width = c.width; t.height = c.height;
  t.getContext('2d').drawImage(c, 0, 0);
  return t;
}
function restoreScreen(shot) {
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(shot, 0, 0); ctx.restore();
}
function readGamePixels(x, y, w, h) {
  const T = screenStep();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const src = new Uint32Array(ctx.getImageData(x * T, y * T, w * T, h * T).data.buffer);
  ctx.restore();
  const out = new Uint32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) out[j * w + i] = src[j * T * (w * T) + i * T];
  return out;
}
function readGameImage(x, y, w, h) {
  const data = ctx.createImageData(w, h);
  new Uint32Array(data.data.buffer).set(readGamePixels(x, y, w, h));
  return data;
}
const spritePix = new Map();
function pixelsOf(image) {
  let p = spritePix.get(image);
  if (p) return p;
  const c = document.createElement('canvas'); c.width = image.width; c.height = image.height;
  const t = c.getContext('2d', { willReadFrequently: true }); t.imageSmoothingEnabled = false; t.drawImage(image, 0, 0);
  p = t.getImageData(0, 0, c.width, c.height); spritePix.set(image, p); return p;
}
function scaleCell(s, T) {
  s = s || 1;
  const rounded = SCALES.map(n => Math.max(1, Math.round(n * T)));
  const i = SCALES.reduce((best, n, j) => Math.abs(n - s) < Math.abs(SCALES[best] - s) ? j : best, 0);
  if (new Set(rounded).size === SCALES.length) return rounded[i];
  const mid = SCALES.indexOf(1);
  return Math.max(1, T + (i - mid));
}
function furnScale(s) { return scaleCell(s || 1, screenStep()) / screenStep(); }
function blitGrid(g, pix, ox, oy, s, spec = {}) {
  const sx = spec.sx || 0, sy = spec.sy || 0, W = spec.w || pix.width, H = spec.h || pix.height;
  const cx = spec.cx, cy = spec.cy, flipX = spec.flipX, flipY = spec.flipY, pivot = spec.pivot, tint = spec.tint;
  const onScreen = g.canvas === $('screen');
  const T = onScreen ? screenStep() : 1;
  const cell = onScreen ? scaleCell(s, T) : s;
  const vis = cell / T; // 遊戲格子裡一顆原像素多大；再乘現在的變形（上下樓縮小、翻面）
  const m = g.getTransform(), d = pix.data, pw = pix.width;
  const X = (gx, gy) => m.a * gx + m.c * gy + m.e, Y = (gx, gy) => m.b * gx + m.d * gy + m.f;
  g.save();
  g.imageSmoothingEnabled = false;
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (tint) g.fillStyle = tint;
  for (let y = 0; y < H; y++) {
    const iy = sy + (flipY && !pivot ? H - 1 - y : y);
    const gy = pivot ? oy + (y - cy) * vis : oy + y * vis;
    for (let x = 0; x < W; x++) {
      const ix = sx + (flipX && !pivot ? W - 1 - x : x);
      const o = (iy * pw + ix) * 4; if (d[o + 3] < 8) continue;
      const gx = pivot ? ox + (flipX ? (W - cx - (x + 1)) : (x - cx)) * vis : ox + x * vis;
      const x0 = Math.round(X(gx, gy)), y0 = Math.round(Y(gx, gy));
      const tw = Math.round(X(gx + vis, gy + vis)) - x0, th = Math.round(Y(gx + vis, gy + vis)) - y0;
      if (tw === 0 || th === 0) continue;
      if (!tint) g.fillStyle = d[o + 3] === 255 ? 'rgb(' + d[o] + ',' + d[o + 1] + ',' + d[o + 2] + ')' : 'rgba(' + d[o] + ',' + d[o + 1] + ',' + d[o + 2] + ',' + (d[o + 3] / 255) + ')';
      g.fillRect(x0, y0, tw, th);
    }
  }
  g.restore();
}
function litArt(i) { return typeof lit === 'function' ? lit(i) : i; }
// 存檔的鑰匙從此固定：之後不管怎麼改版都不可以換名字或清掉，否則玩家進度會遺失（使用者 2027-01-02）。
const SAVE_KEY = 'daibai-maru-save-v2';
// 只有 7.19 這一版開過一次就清掉舊存檔。下一版請刪掉這段，之後改版不可再清進度。
try {
  if (!localStorage.getItem('daibai-maru-cleared-7.19')) {
    localStorage.removeItem('daibai-maru-save-v1');
    localStorage.removeItem('daibai-maru-save-v2');
    localStorage.removeItem('daibai-maru-save-v2-broken');
    localStorage.setItem('daibai-maru-cleared-7.19', '1');
  }
} catch { /* 無痕模式 */ }
const FLOOR = 116; // 角色腳底在畫面上的高度

// ---------- 存檔與數值 ----------
// 新功能的預設值同時套用於目前進度、新遊戲與匯入的引繼碼。
const featureDefaults = new Map();
function registerState(id, create) {
  if (featureDefaults.has(id) || id in newSave()) throw new Error('重複的進度欄位：' + id);
  featureDefaults.set(id, create);
  S[id] ??= create();
}
function newSave() {
  const stat = extra => ({ full: 80, mood: 80, clean: 90, sleep: 80, toilet: 80, ...extra, room: 'living' });
  return {
    ...Object.fromEntries([...featureDefaults].map(([id, create]) => [id, create()])),
    version: 2, gold: 300, items: { bento: 2, snack: 0, flour: 2, sugar: 2, milk: 1 }, phone: false, camera: true,
    active: 'maru', owned: ['beret', 'ribbon'], furniture: { bigsofa: 1 }, outfit: { daibai: {}, maru: {} }, chars: { daibai: stat({ energy: 80 }), maru: stat({ inspiration: 80 }) },
    lights: {}, asleep: false, sound: true, last: Date.now(),
  };
}
let S, stored = null;
try { stored = localStorage.getItem(SAVE_KEY); S = JSON.parse(stored); } catch { S = null; }
if (!S || !S.chars) { // 讀不出來的內容先另外留一份，不要直接蓋掉
  if (stored) try { localStorage.setItem(SAVE_KEY + '-broken', stored); } catch { /* 存不下就算了 */ }
  S = newSave();
}
// 房間布置、家具倉庫、玩具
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
// 讀檔和匯入引繼碼都走這裡。之後版本新增的欄位在這裡補上預設值，舊進度原樣保留。
// 改版規則：只能「新增」欄位；不可改名、改意思或刪掉玩家已經有的東西。
function migrate(save) {
  const base = newSave();
  delete base.furniture; // 送的家具只在開新遊戲時給，丟掉就不會再冒出來
  for (const [k, v] of Object.entries(base)) if (save[k] === undefined) save[k] = v;
  if (!base.chars[save.active]) save.active = 'maru';
  for (const [k, c] of Object.entries(base.chars)) save.chars[k] = { ...c, ...save.chars[k] };
  if (!Number.isFinite(save.gold) || save.gold < 0) save.gold = 0;
  save.accCount = save.accCount || {};
  save.accBought = [...new Set([...(save.accBought || []), ...save.owned])];
  // 配件不共用：只有一件時，另一隻身上的拿下來（操控中的那隻留著）
  for (const id of Object.keys(save.outfit.daibai || {})) if (save.outfit.maru?.[id] && (save.accCount[id] || 1) < 2) delete save.outfit[save.active === 'daibai' ? 'maru' : 'daibai'][id];
  for (const who of ['daibai', 'maru']) {
    for (const v of Object.values(save.outfit[who] || {})) {
      const L = v.left, R = v.right;
      if (L && R && ((L.x || 0) !== -(R.x || 0) || (L.y || 0) !== (R.y || 0) || (L.z || 1) !== (R.z || 1))) v.sideSplit = true;
    }
  }
  fillHome(save);
  for (const c of Object.values(save.chars)) if (!ROOMS[c.room]) c.room = 'living';
  save.mess = save.mess || {};
  return save;
}
migrate(S);
const DEMO = location.search.includes('demo'); // 網址加 ?demo 可直接試手機與商店，不存檔
function applyDemo(save) {
  if (!DEMO) return;
  fillHome(save); save.gold = 3000; save.phone = true; save.owned = ['beret', 'ribbon', 'crown', 'glasses', 'wings'];
  // 本機試玩：藍色大沙發直接擺在客廳，方便測名場面（使用者 2027-01-02）；線上版照常要自己買
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
    save.furniture.bigsofa = 1;
    save.rooms.living = [...save.rooms.living.filter(f => f.id !== 'spoolsofa' && f.id !== 'sofa'), { id: 'bigsofa', x: 40, y: 52, s: 1 }];
  }
}
if (DEMO) { S = newSave(); applyDemo(S); }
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
function assetFolder(name) {
  const n = String(name).split('?')[0];
  if (n.includes('/') || n.startsWith('.')) return '';
  if (/^food_/.test(n)) return 'food/';
  if (/^(furn_|bed_)/.test(n)) return 'furn/';
  if (/^acc_/.test(n)) return 'acc/';
  if (/^toy_/.test(n)) return 'toy/';
  if (/^(clerk_|courier|chick_|egg\.png$|incubator)/.test(n)) return 'npc/';
  if (/^(bg_|bld_|counter_|park_|walk_|sky_|garden_|porch_|win_|out_|shop_|homebg_|housemap|paper_|opening|planet\.png$)/.test(n)) return 'scene/';
  if (/^(daibai|maru|head_|duopart_|duohand_|scene_)/.test(n)) return 'char/';
  if (/^(vfx_|prop_|gift_|cook_|feather|hand_poke)/.test(n)) return 'fx/';
  return 'ui/';
}
function assetUrl(name) {
  name = String(name);
  const q = name.indexOf('?'), file = q < 0 ? name : name.slice(0, q), extra = q < 0 ? '' : name.slice(q);
  return 'assets/' + assetFolder(file) + file + extra + (ASSET_STAMP ? (extra ? '&' : '?') + 't=' + ASSET_STAMP : '');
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
  blitGrid(ctx, pixelsOf(litArt(i)), Math.round(x), Math.round(y), 1, { sx: ((Math.floor(f) % n) + n) % n * w, sy: 0, w, h });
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
// 雜訊短音（快門聲用）
function hiss(delay, dur, vol, soft, sharp) { // soft＝只留這個頻率以下；sharp＝只留這個頻率以上（清脆、沒有悶響）
  if (!S.sound) return;
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  const n = Math.ceil(audio.sampleRate * dur), b = audio.createBuffer(1, n, audio.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = audio.createBufferSource(), g = audio.createGain();
  g.gain.value = vol; s.buffer = b;
  let from = s;
  if (soft) { const f = audio.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = soft; from.connect(f); from = f; }
  if (sharp) { const f = audio.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = sharp; from.connect(f); from = f; }
  from.connect(g).connect(audio.destination); s.start(audio.currentTime + delay);
}
const sfx = { tap: () => tone(660),
  // 咔嚓：兩下很短的機械聲，不加低音（原本像爆炸，使用者 2027-01-02）
  shutter: () => { hiss(0, .018, .45, 5000, 1500); hiss(.09, .035, .35, 4200, 1200); },
  // 出片：小馬達「滋——」一格一格轉，最後清脆「叮」一聲
  eject: () => { for (let i = 0; i < 26; i++) { tone(96 + (i % 2) * 14, .036, .34 + i * .038, 'square', .028); hiss(.34 + i * .038, .02, .045); } tone(1568, .12, 1.4, 'triangle', .06); tone(2093, .22, 1.48, 'triangle', .05); },
  poke: () => { tone(500, .08); tone(900, .1, .06); }, coin: () => { tone(988); tone(1319, .2, .08); },
  ping: () => { tone(1175, .08); tone(1568, .16, .07); },
  eat: () => [0, .25, .5].forEach(d => tone(220, .08, d, 'square', .04)) };
let music = null;
const toggleMusic = gameAction(function () {
  if (music) { clearInterval(music); music = null; return; }
  const tune = [523, 659, 784, 659, 698, 880, 784, 659];
  let i = 0;
  music = setInterval(() => tone(tune[i++ % tune.length], .22), 280);
});
