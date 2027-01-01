// 小動畫、特效和公園的聲音。動畫畫在 game.js 每一格畫完之後；建築的燈畫在房子上、角色後面。
(() => {
const rnd = (i, n) => ((i * 9301 + 49297) % 233280) / 233280 * n; // 固定的假亂數，位置不會每格亂跳
const dot = (x, y, c, a = 1, s = 1) => {
  ctx.globalAlpha = Math.max(0, Math.min(1, a)); ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), s, s); ctx.globalAlpha = 1;
};
const spark = (x, y, k, c = '#fffdf0') => { // k 0~1：小十字閃一下
  if (k <= 0) return;
  dot(x, y, c, k); if (k > .5) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) dot(x + dx, y + dy, c, k - .35);
};
const blink = (now, period, phase) => Math.max(0, Math.sin((now / period + phase) * Math.PI * 2));

// ----- 晚上的建築：亮的地方輕輕一閃一閃 -----
const lamps = new Map(); // 圖 → 三組燈的小畫布
function lampLayers(img) {
  if (lamps.has(img.src)) return lamps.get(img.src);
  const w = img.naturalWidth, h = img.naturalHeight, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, w, h).data;
  const layers = [0, 1, 2].map(() => Object.assign(document.createElement('canvas'), { width: w, height: h }));
  const gs = layers.map(l => { const x = l.getContext('2d'); x.fillStyle = '#fff8d8'; return x; });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    if (px[i + 3] === 255 && px[i] > 235 && px[i + 1] > 180 && px[i + 2] < 185) gs[(Math.floor(x / 9) + Math.floor(y / 14)) % 3].fillRect(x, y, 1, 1);
  }
  lamps.set(img.src, layers);
  return layers;
}
let lastBld = null;
const plainBld = bldArt, plainBase = drawBase;
bldArt = id => (lastBld = plainBld(id));
drawBase = isDay => {
  if (!isDay && lastBld && lastBld.complete && lastBld.naturalWidth) {
    const now = performance.now();
    lampLayers(lastBld).forEach((l, i) => {
      ctx.globalAlpha = .08 + .3 * blink(now, 2600, i / 3);
      ctx.drawImage(l, -44, -PLANET.r - 74);
    });
    ctx.globalAlpha = 1;
  }
  plainBase(isDay);
};

// ----- 戶外：晚上星星閃、螢火蟲；白天飄花瓣 -----
function stars(now) {
  for (let i = 0; i < 9; i++) spark(6 + rnd(i + 3, 116), 4 + rnd(i * 7 + 1, 30), blink(now, 2400 + i * 170, i * .37) - .35);
}
function fireflies(now, y0, h, n = 6) {
  for (let i = 0; i < n; i++) {
    const x = 8 + rnd(i + 11, 112) + Math.sin(now / 1100 + i * 2) * 7, y = y0 + rnd(i * 5 + 2, h) + Math.cos(now / 900 + i) * 4;
    const a = .25 + .75 * blink(now, 1900, i * .29);
    dot(x - 1, y - 1, '#e8ff9a', a * .25, 3); dot(x, y, '#fbffd0', a);
  }
}
function petals(now, n = 3) {
  for (let i = 0; i < n; i++) {
    const t = now / 1000 + i * 4.3, y = (t * (7 + i * 2)) % 110 - 6, x = (rnd(i + 5, 128) + t * 6 + Math.sin(t * 2) * 5) % 132 - 2;
    dot(x, y, '#ffc4d4', .9, 2); dot(x + 1, y + 1, '#f59ab4', .9);
  }
}

// ----- 室內：熱氣、亮晶晶、泡泡 -----
function steam(now, x, y, i = 0) {
  for (let k = 0; k < 3; k++) {
    const p = ((now / 1600) + k / 3 + i * .17) % 1;
    dot(x + Math.sin(p * 7 + i) * 2, y - p * 12, '#ffffff', .75 * (1 - p), p < .5 ? 2 : 1);
  }
}
const twinkle = (now, spots) => spots.forEach(([x, y], i) => spark(x, y, blink(now, 2100 + i * 230, i * .41) - .3));
const SHOP_FX = {
  diner: now => { steam(now, 30, 56); steam(now, 96, 56, 2); },
  bakery: now => { steam(now, 34, 58); steam(now, 100, 52, 1); twinkle(now, [[107, 14], [14, 40]]); },
  market: now => twinkle(now, [[14, 18], [24, 40], [108, 22], [118, 40], [98, 8]]),
  mall: now => twinkle(now, [[73, 10], [86, 15], [116, 12], [8, 26], [92, 40], [68, 9]]),
  nursery: now => {
    const x = (now / 260) % 150 - 16; // 蛋殼裂縫外面飄過一朵雲
    for (const [dx, dy, w] of [[2, 0, 7], [0, 2, 12], [1, 4, 10]]) { ctx.globalAlpha = .85; ctx.fillStyle = '#fff'; ctx.fillRect(Math.round(x + dx), 1 + dy, w, 2); ctx.globalAlpha = 1; }
    twinkle(now, [[105, 32], [119, 30], [84, 45], [12, 34]]);
  },
};
function bubbles(now) {
  for (let i = 0; i < 4; i++) {
    const p = (now / (4200 + i * 700) + i * .27) % 1, x = 14 + i * 9 + Math.sin(p * 9 + i) * 3, y = 60 - p * 46, a = .9 * (1 - p);
    for (const [dx, dy] of [[0, -2], [-1, -1], [1, -1], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, 2]]) dot(x + dx, y + dy, '#a8d4e8', a);
    dot(x - 1, y, '#ffffff', a);
  }
}

// ----- 公園的聲音：電子機風格的小曲子，白天有鳥叫、晚上蟲鳴 -----
let bus = null;
function note8(freq, dur, type, vol, delay = 0, to = 0) {
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  if (!bus) { bus = audio.createBiquadFilter(); bus.type = 'lowpass'; bus.frequency.value = 3200; bus.connect(audio.destination); } // 把刺耳的高音濾掉
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + delay;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(bus); o.start(t); o.stop(t + dur + .02);
}
const MELODY = [659, 0, 784, 0, 880, 784, 659, 0, 587, 659, 784, 0, 659, 0, 0, 0, 523, 0, 659, 0, 784, 659, 587, 0, 523, 587, 659, 0, 523, 0, 0, 0];
const BASS = [262, 330, 196, 262, 175, 220, 196, 262]; // 每四拍一個
const chirp = () => { [0, .11, .22].forEach((at, i) => note8(1900 + i * 140, .07, 'sine', .03, at, 2600 + i * 120)); };
const cricket = () => { for (let i = 0; i < 4; i++) note8(2700, .035, 'triangle', .012, i * .06); };
let beat = 0, nextBeat = 0, nextCall = 0, birdSaid = false;
function parkSound(now) {
  const inPark = (mode === 'shop' && inside === 'park') && !document.hidden;
  if (!inPark || !S.sound || music || song) { nextBeat = 0; birdSaid = false; return; }
  if (!nextBeat) { beat = 0; nextBeat = now + 250; nextCall = now + 1800; }
  const night = isNight();
  if (now >= nextBeat) {
    const f = MELODY[beat % MELODY.length];
    if (f) note8(night ? f / 2 : f, night ? .5 : .24, night ? 'triangle' : 'square', night ? .03 : .018);
    if (beat % 4 === 0) note8(BASS[(beat / 4) % BASS.length] / (night ? 2 : 1), .55, 'triangle', .035);
    beat++; nextBeat = now + (night ? 430 : 300);
  }
  if (now >= nextCall) { night ? cricket() : chirp(); nextCall = now + (night ? 900 + Math.random() * 900 : 4000 + Math.random() * 5000); }
  if (outing && outing.kind === 'bench' && (now - outing.start) / 1000 > 2.7) { if (!birdSaid) { birdSaid = true; chirp(); } }
  else birdSaid = false;
}

function fx(now) {
  requestAnimationFrame(fx);
  parkSound(now);
  if (document.hidden) return;
  const night = isNight();
  if (mode === 'out') { if (night) { stars(now); fireflies(now, 88, 30, 4); } else petals(now); }
  else if (mode === 'shop' && inside === 'park') {
    if (night) { stars(now); fireflies(now, 40, 70, 8); }
    else if (!outing) petals(now, 2);
    const p = (now / 2600) % 1, w = 3 + p * 9; // 池塘的漣漪
    if (!(outing && outing.kind === 'stroll')) for (let a = 0; a < 6.3; a += .35) dot(343 - Math.round(PARKWALK.cam) + Math.cos(a) * w, 110 + Math.sin(a) * w * .4, '#ffffff', .6 * (1 - p));
  } else if (mode === 'shop' && SHOP_FX[inside]) SHOP_FX[inside](now);
  else if ((mode === 'home' || mode === 'decor') && room() === 'bath') bubbles(now);
}
addEventListener('DOMContentLoaded', () => requestAnimationFrame(fx));
})();
