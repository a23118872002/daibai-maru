// ---------- 開場動畫、標題的庭院和小星球（圖和時間表由 tools/draw_opening_game.py 產生） ----------
// 台詞和時間改那支程式；這裡只負責播放、畫庭院、放音樂和音效。

// ----- 聲音：軟軟的音樂盒，不用方波 -----
function softNote(freq, at = 0, dur = .6, vol = .06, type = 'sine', to = 0, out = null) {
  if (!S.sound) return;
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === 'suspended') audio.resume();
  const t = audio.currentTime + at, g = audio.createGain();
  g.gain.setValueAtTime(.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + .012);
  g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  g.connect(out || audio.destination);
  for (const [mult, level] of [[1, 1], [2, .18]]) { // 加一點泛音，像音樂盒
    const o = audio.createOscillator(), part = audio.createGain();
    o.type = type; part.gain.value = level;
    o.frequency.setValueAtTime(freq * mult, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to * mult, t + dur);
    o.connect(part).connect(g); o.start(t); o.stop(t + dur + .05);
  }
}
function softNoise(at, dur, vol, freq) { // 沙沙聲（推方糖、揮手、風）
  if (!S.sound || !audio) return;
  const n = Math.ceil(audio.sampleRate * dur), buf = audio.createBuffer(1, n, audio.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const src = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  src.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol;
  src.connect(f).connect(g).connect(audio.destination); src.start(audio.currentTime + at);
}
const chime = (notes, gap, dur, vol, type) => notes.forEach((f, i) => f && softNote(f, i * gap, dur, vol, type));
const OPENING_SFX = {
  thud: () => { softNote(150, 0, .45, .3, 'sine', 45); softNoise(0, .18, .25, 300); },
  click: () => { softNote(1800, 0, .05, .07, 'triangle'); softNote(900, .04, .06, .06, 'triangle'); },
  lamp: () => chime([523, 659, 784, 1047], .07, .7, .06),
  whoosh: () => softNoise(0, .45, .12, 900),
  surprise: () => { softNote(520, 0, .16, .09, 'sine', 980); softNote(520, .18, .2, .07, 'sine', 1100); },
  slide: () => softNoise(0, .9, .1, 2200),
  chirp: () => { softNote(880, 0, .12, .07, 'sine', 1180); softNote(988, .14, .14, .06, 'sine', 1320); },
  quack: () => { softNote(520, 0, .16, .08, 'triangle', 430); softNote(560, .18, .18, .07, 'triangle', 460); },
  nod: () => chime([659, 784], .12, .3, .05),
  hop: () => [0, .36, .72, 1.08].forEach(d => softNote(440, d, .12, .05, 'sine', 700)),
  sparkle: () => chime([1319, 1568, 1976, 2637], .09, .5, .035),
  flyin: () => { softNoise(0, 2.2, .07, 1400); chime([587, 698, 880, 1047, 1175, 1397], .38, .9, .035); },
  lift: () => { softNoise(0, 1.6, .025, 900); chime([523, 659, 784, 1047], .39, 1.5, .028); }, // 大手捧起來：輕輕往上的和弦
  wave: () => [0, .4, .8, 1.2].forEach(d => softNoise(d, .25, .07, 1100)),
  windstop: () => chime([784, 659, 523, 392], .2, .5, .05),
  land: () => { softNote(220, 0, .3, .14, 'sine', 110); chime([784, 988, 1175], .08, .6, .04); },
};
// 旋律（0＝休息）和低音。night：書桌的晚上；home：回到小星球和標題
const OPENING_MUSIC = {
  night: { step: 430, lead: [659, 0, 784, 0, 880, 784, 659, 0, 587, 0, 659, 0, 523, 0, 0, 0], bass: [262, 220, 175, 196] },
  title: { step: 390, lead: [523, 0, 659, 784, 0, 659, 880, 0, 784, 0, 659, 587, 0, 659, 0, 0], bass: [262, 175, 196, 262] },
  home: { step: 390, lead: [784, 880, 1047, 0, 880, 784, 659, 0, 698, 784, 880, 0, 784, 0, 0, 0], bass: [262, 196, 175, 262] },
};
// 每首曲子有自己的音量旋鈕：換曲時舊的邊彈邊變小、新的慢慢浮上來，不會突然斷掉
const FADE_OUT = 1.6, FADE_IN = 1.4; // 秒
let tuneName = '', tuneNow = null;
function openingMusic(name) {
  if (name === tuneName) return;
  const old = tuneNow; tuneName = name || ''; tuneNow = null;
  if (old) {
    clearTimeout(old.wait);
    if (old.bus) {
      const t = audio.currentTime;
      old.bus.gain.setValueAtTime(old.bus.gain.value, t);
      old.bus.gain.linearRampToValueAtTime(0, t + FADE_OUT);
    }
    setTimeout(() => { clearInterval(old.timer); old.bus?.disconnect(); }, FADE_OUT * 1000);
  }
  const tune = OPENING_MUSIC[tuneName];
  if (!tune) return;
  // 主畫面先試著直接出聲；瀏覽器不准的話，第一次點畫面就會開始
  if (S.sound) { try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); audio.resume(); } catch { /* 沒有聲音裝置 */ } }
  const me = tuneNow = { bus: null, timer: 0, wait: 0 }, isTitle = tuneName === 'title';
  let n = 0;
  const beat = () => {
    if (isTitle && (!audio || audio.state !== 'running')) return; // 還沒點過畫面：先不排音符
    if (titleMute) return;
    const i = n++ % tune.lead.length;
    if (tune.lead[i]) softNote(tune.lead[i], 0, tune.step / 1000 * 2.4, .034, 'sine', 0, me.bus);
    if (i % 4 === 0) softNote(tune.bass[i / 4], 0, tune.step / 1000 * 4, .045, 'sine', 0, me.bus);
  };
  const start = () => {
    if (audio) {
      me.bus = audio.createGain(); me.bus.connect(audio.destination);
      if (old) { me.bus.gain.setValueAtTime(0, audio.currentTime); me.bus.gain.linearRampToValueAtTime(1, audio.currentTime + FADE_IN); }
    }
    beat(); me.timer = setInterval(beat, tune.step);
  };
  if (old) me.wait = setTimeout(start, 600); else start(); // 換曲時等舊曲先小聲一點
}

// 標題右上角的音樂開關：只管開場和主畫面的音樂，記在這台裝置
const MUSIC_KEY = 'daibai-maru-title-music';
let titleMute = false;
try { titleMute = localStorage.getItem(MUSIC_KEY) === 'off'; } catch { /* 無痕模式 */ }
function paintMusicButton() {
  const b = $('titleMusic');
  const off = titleMute || !S.sound;
  b.classList.toggle('mute', off);
  b.setAttribute('aria-label', off ? '打開音樂' : '關掉音樂');
}
$('titleMusic').onclick = e => {
  e.stopPropagation();
  titleMute = !(titleMute || !S.sound);
  try { localStorage.setItem(MUSIC_KEY, titleMute ? 'off' : 'on'); } catch { /* 無痕模式 */ }
  if (!titleMute && !S.sound) { S.sound = true; save(); } // 整個音效關著時，打開音樂要聽得到
  paintMusicButton(); sfx.tap();
};

// 瀏覽器要先點一下才讓出聲
document.addEventListener('pointerdown', () => {
  if (!S.sound) return;
  audio = audio || new (window.AudioContext || window.webkitAudioContext)();
  if (audio.state === 'suspended') audio.resume();
});

// ----- 庭院和小星球 -----
// (cx, cy) 是小星球中心在畫布上的位置
let planetFrame = null; // 有值時星球停在這一格（進場轉場把小屋轉到最上面用）
let spinFrom = 0; // 星球從這個時間開始轉（拉遠時先停在小屋朝上）
function drawPlanet(g, cx, cy, now, night, size = 1) {
  const planet = img('planet.png');
  if (!planet.complete || !planet.naturalWidth) return;
  const i = planetFrame ?? Math.floor(Math.max(0, now - spinFrom) / 150) % 120, s = Math.round(120 * size * (irisAt ? 1 + .4 * Math.min(1, (now - irisAt) / 700) ** 2 : 1));
  const y = cy - 8 + Math.round(Math.sin(now / 900) * 2);
  g.drawImage(planet, i % 10 * 120, (Math.floor(i / 10) + (night ? 12 : 0)) * 120, 120, 120, Math.round(cx - s / 2), Math.round(y - s / 2), s, s);
}
// 開場那扇書桌窗的放大版：米白窗框、藍色點點窗簾、木窗台（顏色同 tools/draw_opening2.py 的 window_shot）
const WIN = { wall: '#8f8fd0', cream: ['#ffffff', '#fff6e4', '#f0dcc0', '#d8bca0'], blue: ['#d4ecfa', '#a4ccee', '#80acdc', '#6488c0'], wood: ['#f2c894', '#dca46e', '#c0855a', '#9c6444'] };
const nightColor = hex => '#' + [176, 184, 222].map((m, i) => Math.floor(parseInt(hex.substr(1 + i * 2, 2), 16) * m / 255).toString(16).padStart(2, '0')).join('');
let curtainAt = 0; // 畫面載好才開始拉開窗簾
function drawWindowFrame(g, w, h, cy, night, now, noDesk) {
  if (!curtainAt && $('loading').hidden) curtainAt = now;
  const pull = curtainAt ? Math.min(1, Math.max(0, now - curtainAt - 600) / 2600) : 0;
  const away = Math.round(pull * pull * (3 - 2 * pull) * 15); // 窗簾寬 13 格，往外退到看不見（使用者 2027-01-02）
  const c = hex => night ? nightColor(hex) : hex;
  const box = (color, x, y, bw, bh) => { g.fillStyle = color; g.fillRect(x, y, bw, bh); };
  const [hi, base, lo, line] = WIN.cream.map(c), [bHi, bBase, bLo, bLine] = WIN.blue.map(c), [wHi, wBase, wLo, wLine] = WIN.wood.map(c);
  const sill = Math.round(cy) + 76;
  // 窗框：左右和上面，外圈靠畫面邊
  for (const x of [0, w - 8]) { box(line, x, 0, 8, sill); box(base, x + 1, 0, 6, sill); box(hi, x + 2, 0, 1, sill); box(lo, x + 5, 0, 2, sill); }
  box(line, 0, 0, w, 8); box(base, 1, 0, w - 2, 7); box(hi, 1, 1, w - 2, 1); box(lo, 1, 5, w - 2, 2);
  // 窗簾：掛在左右兩邊，下面圓角，有白點點
  const curtain = left => {
    const width = y => (y > sill - 16 ? 13 - Math.round((y - sill + 16) * .5) : 13); // 窗簾不飄
    const hem = width(sill - 5);
    for (let y = 0; y < sill - 4; y++) {
      const n = width(y), x = left ? -away : w - n + away;
      box(bLine, x, y, n, 1); box(bBase, left ? x : x + 1, y, n - 1, 1);
      box(bHi, left ? x + 2 : x + n - 3, y, 1, 1); box(bLo, left ? x + n - 4 : x + 2, y, 2, 1);
    }
    box(bLine, left ? -away : w - hem + away, sill - 4, hem, 1);
    for (let y = ((sill - 90) % 17 + 17) % 17 - 3; y < sill - 16; y += 17) { box('#ffffff', left ? 4 - away : w - 6 + away, y, 2, 2); box('#ffffff', left ? 8 - away : w - 10 + away, y + 8, 2, 2); }
  };
  if (away < 15) { curtain(true); curtain(false); }
  if (noDesk) return; // 主畫面：窗簾下面接院子，不畫木桌
  // 窗台和下面的淡色木桌面（顏色要淡、要軟，按鈕才跳得出來）
  const [desk, grain, shine, edge] = ['#f6e3c4', '#e8cda4', '#fcf0da', '#b99a78'].map(c);
  box(desk, 0, sill + 12, w, h);
  box(c('#e3c8a2'), 0, sill + 12, w, 3); // 窗台落下的淡影子
  for (let y = sill + 28, k = 0; y < h; y += 16, k++) {
    box(grain, 0, y, w, 1); box(shine, 0, y + 1, w, 1);
    for (let x = (k * 37) % 61; x < w; x += 61) box(grain, x, y - 15, 1, 15);
    for (let x = (k * 53) % 47; x < w; x += 47) box(grain, x, y - 7, 7, 1);
  }
  box(edge, 0, sill, w, 12); box(c('#f1d8b4'), 0, sill + 1, w, 10); box(shine, 0, sill + 1, w, 2); box(c('#ddbd94'), 0, sill + 9, w, 2);
}
// 窗外的小花：花梗底不動，花朵偶爾輕輕晃
const FLOWERS = [[-60, 58, '#ffffff'], [-40, 68, '#ffd86a'], [-22, 56, '#f7a8b8'], [30, 70, '#ffd86a'], [44, 58, '#f7a8b8'], [56, 69, '#ffffff']];
function drawFlowers(g, cx, cy, night, now) {
  const c = hex => night ? nightColor(hex) : hex;
  const dot = (color, x, y, bw, bh) => { g.fillStyle = color; g.fillRect(x, y, bw, bh); };
  FLOWERS.forEach(([dx, dy, petal], i) => {
    const sway = Math.round(Math.sin(now / 420 + i * 1.7) * (0.4 + 1.8 * Math.max(0, Math.sin(now / 1900 + i * .5)) ** 2));
    const x = Math.round(cx) + dx, y = Math.round(cy) + dy;
    for (let k = 0; k < 8; k++) dot(c('#6f9c50'), x + Math.round(sway * (8 - k) / 8), y + k, 1, 1);
    dot(c('#6f9c50'), x + 1, y + 5, 2, 1);
    for (const [px, py] of [[-3, -2], [2, -2], [0, -4], [-2, 1], [1, 1]]) {
      dot(c('#b08878'), x + sway + px - 1, y + py, 4, 2); dot(c('#b08878'), x + sway + px, y + py - 1, 2, 4);
      dot(c(petal), x + sway + px, y + py, 2, 2);
    }
    dot(c('#f2b84b'), x + sway - 1, y - 1, 3, 3);
  });
}
// 天上的雲：慢慢往右飄，飄出去再從左邊回來
const CLOUDS = [[20, -126, 1], [150, -92, .8], [250, -146, .7], [335, -110, 1]]; // [起點, 比星球中心高多少, 大小]
function drawClouds(g, w, cy, night, now) {
  CLOUDS.forEach(([start, dy, k]) => {
    const span = Math.max(w, 260) + 80;
    const x = Math.round((start + now / (260 / k)) % span) - 50, y = Math.round(cy) + dy;
    const balls = [[10, 4, 8], [21, -1, 11], [33, 4, 8], [2, 7, 5]];
    const paint = (color, lift) => {
      g.fillStyle = color;
      for (const [bx, by, br] of balls) {
        const r = Math.round(br * k);
        for (let j = -r; j <= r; j++) {
          const half = Math.round(Math.sqrt(r * r - j * j));
          g.fillRect(x + Math.round(bx * k) - half, y + Math.round(by * k) + j - lift, half * 2 + 1, 1);
        }
      }
    };
    const gold = !night && goldPhase() && GOLD_SKY[goldPhase()];
    paint(night ? '#5d79b4' : gold ? '#' + gold.shade : '#dbeefd', 0);
    paint(night ? '#6b86bf' : gold ? '#' + gold.cloud : '#ffffff', 2);
  });
}
function drawGarden(g, w, h, cx, cy, now, night, bare) {
  const bg = img(night ? 'garden_night.png' : 'garden_day.png');
  g.fillStyle = night ? '#24426c' : goldTone('#afdaf8'); g.fillRect(0, 0, w, h);
  g.fillStyle = night ? '#625254' : goldTone('#e1b89c'); g.fillRect(0, cy + 90, w, h);
  const x = Math.round(cx) - 256, y = Math.round(cy) - 200;
  if (bg.complete && bg.naturalWidth) for (let k = -2; k <= 2; k++) g.drawImage(night ? bg : golden(bg), x + k * 512, y); // 很寬的螢幕往兩邊接
  drawClouds(g, w, cy, night, now);
  drawFlowers(g, cx, cy, night, now);
  drawWindowFrame(g, w, h, cy, night, now);
  if (!bare) drawPlanet(g, cx, cy, now, night);
}

// ----- 播放 -----
const ZOOM_MS = 2600;
let openingStep = 0, openingStepAt = 0, zoomAt = 0, openingAt = 'play'; // play 播放中／zoom 拉遠／end 結尾
function startOpening() {
  if (typeof stopSong === 'function') stopSong();
  openingStep = 0; openingAt = 'play'; $('introButtons').style.visibility = ''; spinFrom = 0; openingMusic('');
  $('intro').classList.add('story');
  $('introText').style.visibility = 'hidden';
  $('introText').hidden = false; $('introText').textContent = '';
  openingEnter();
}
function openingButtons(list) {
  const box = $('introButtons');
  box.innerHTML = '';
  for (const [text, fn] of list) {
    const b = document.createElement('button'); b.textContent = text;
    if (text === '跳過劇情') { b.className = 'skip'; b.textContent = '跳過'; } /* 右上角小按鈕，避免誤按 */ b.onclick = () => { sfx.tap(); fn(); }; box.append(b);
  }
}
function openingEnter() {
  const s = OPENING[openingStep];
  openingStepAt = performance.now();
  if (s.text !== undefined) $('introText').textContent = s.text;
  $('introText').style.visibility = $('introText').textContent ? '' : 'hidden'; // 沒台詞就不出框（位置留著，畫面才不會跳）
  if (s.music) openingMusic(s.music);
  if (s.sfx) OPENING_SFX[s.sfx]();
  openingButtons(s.wait ? [[s.wait, openingNext], ['跳過劇情', skipOpening]] : [['跳過劇情', skipOpening]]);
  if (s.wait) $('introButtons').firstChild.classList.add('ok'); // 主要按鈕用綠色
}
function openingNext() {
  if (openingStep < OPENING.length - 1) { openingStep++; return openingEnter(); }
  lastZoom = fitOpening();
  title = measureTitle();
  openingAt = 'zoom'; zoomAt = performance.now(); spinFrom = zoomAt + ZOOM_MS;
  $('introText').textContent = '小小的星球，在院子裡慢慢轉著。';
  OPENING_SFX.sparkle();
  openingButtons([['跳過劇情', skipOpening]]);
}
function skipOpening() { openingMusic(''); wipeIn(); }
// 先量好標題畫面的排法（格子大小、小星球的位置），拉遠和滑過去用同一種格子大小，才不會突然縮放
let title = null;
function measureTitle() {
  const intro = $('intro'), text = $('introText'), story = intro.classList.contains('story'), hid = text.hidden;
  intro.classList.remove('story'); text.hidden = true;
  const s = fitScene(), u = parseFloat($('scene').style.width) / s.w;
  intro.classList.toggle('story', story); text.hidden = hid;
  return { w: s.w, h: s.h, u, x: s.ox + 64, y: s.oy + 74 };
}
// 星球先滑到主畫面的位置，名字再彈出來，最後才出現按鈕
const GLIDE_MS = 1400;
let glide = null;
function endOpening() {
  if (!lastZoom || !title) { lastZoom = fitOpening(); title = measureTitle(); } // 沒經過拉遠就直接到結尾時
  glide = { at: performance.now(), u: lastZoom.u, x: lastZoom.cx * lastZoom.u, y: lastZoom.cy * lastZoom.u };
  openingAt = 'glide';
  holdTitle(true);
  $('intro').classList.remove('story'); // 版面換成標題的排法
  $('introText').hidden = true;
  openingButtons([[replaying ? '回到小窩' : '開始生活！', skipOpening]]);
  $('introButtons').firstChild.classList.add('ok');
  $('introButtons').style.visibility = 'hidden';
}
function drawArrive(g, now) {
  const { w, h, ox, oy } = fitScene(), u = parseFloat($('scene').style.width) / w;
  const t = openingAt === 'glide' ? Math.min(1, (now - glide.at) / GLIDE_MS) : 1, e = t * t * (3 - 2 * t);
  const mix = (a, b) => a + (b - a) * e;
  const cx = Math.round(mix(glide.x / u, ox + 64)), cy = Math.round(mix(glide.y / u, oy + 74));
  g.imageSmoothingEnabled = false;
  drawGarden(g, w, h, cx, cy, now, true, true);
  drawPlanet(g, cx, cy, now, true, mix(glide.u / u, 1));
  if (openingAt === 'glide' && t >= 1) {
    openingAt = 'end';
    popTitle(i => i ? OPENING_SFX.sparkle() : OPENING_SFX.nod(), () => { $('introButtons').style.visibility = ''; });
  }
}

// 劇情畫面的格子：整數倍放大，放在文字框上面的空位中間
function fitOpening() {
  const c = $('scene'), dpr = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
  const spot = $('sceneSpot').getBoundingClientRect();
  const k = Math.max(1, Math.floor(Math.min(W, spot.height, 640) / 128 * dpr + .01));
  const u = k / dpr, w = Math.ceil(W / u), h = Math.ceil(H / u);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  c.style.width = `${w * u}px`; c.style.height = `${h * u}px`;
  return { w, h, u, cx: Math.round(w / 2), cy: Math.round((spot.top + spot.height / 2) / u) };
}
let lastView = null, lastZoom = null;
function drawOpening(now) {
  const g = $('scene').getContext('2d');
  if (openingAt === 'glide' || openingAt === 'end') return drawArrive(g, now);
  if (openingAt === 'zoom') {
    const { w, h, u } = title, c = $('scene'), k = lastZoom.u / u; // k：劇情的一格是標題的幾格
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    c.style.width = `${w * u}px`; c.style.height = `${h * u}px`;
    g.imageSmoothingEnabled = false;
    const cx = Math.round(lastZoom.cx * k), cy = Math.round(lastZoom.cy * k);
    const t = Math.min(1, (now - zoomAt) / ZOOM_MS), e = t * t * (3 - 2 * t);
    drawGarden(g, w, h, cx, cy, now, true, true);
    // 最後一格從四角慢慢收成圓、縮小淡掉，同時整顆星球浮出來
    const mix = Math.min(1, Math.max(0, (t - .35) / .45));
    g.globalAlpha = 1 - Math.min(1, t / .4);
    g.fillStyle = '#14121e'; g.fillRect(0, 0, w, h);
    g.globalAlpha = mix;
    drawPlanet(g, cx, cy, now, true, (1.5 - .5 * e) * k);
    const last = img('opening_group.png');
    if (mix < 1 && last.complete && last.naturalWidth) {
      const size = Math.round(128 * k * (1 - e * .45)), y = Math.round(cy - 8 * k * e);
      const r = Math.round((92 - 60 * Math.min(1, t / .7)) * k);
      g.save();
      g.beginPath();
      for (let j = -r; j < r; j++) { // 一格一格的圓，邊緣維持像素感
        const half = Math.round(Math.sqrt(r * r - (j + .5) * (j + .5)));
        g.rect(cx - half, y + j, half * 2, 1);
      }
      g.clip();
      g.globalAlpha = 1 - mix;
      g.drawImage(last, cx - (size >> 1), y - (size >> 1), size, size);
      g.restore();
    }
    g.globalAlpha = 1;
    if (t >= 1) endOpening();
    return;
  }
  const { w, h, cx, cy } = lastView = fitOpening();
  g.imageSmoothingEnabled = false;
  const s = OPENING[openingStep];
  if (!s.wait && now - openingStepAt >= s.ms) { openingNext(); if (openingAt !== 'play') return; }
  const cur = OPENING[openingStep];
  let k = Math.floor((now - openingStepAt) / cur.ms);
  if (cur.loop) { if (k >= cur.f.length) k = cur.loop + (k - cur.loop) % (cur.f.length - cur.loop); }   // 前段只播一次（說話），後段一直重播（閉嘴眨眼）
  const f = cur.f[k % cur.f.length];
  g.fillStyle = '#14121e'; g.fillRect(0, 0, w, h);
  const sheet = img('opening.png');
  if (sheet.complete && sheet.naturalWidth) g.drawImage(sheet, f % 8 * 128, Math.floor(f / 8) * 128, 128, 128, cx - 64, cy - 64, 128, 128);
}
