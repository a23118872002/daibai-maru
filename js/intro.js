// ---------- 開場：標題畫面、搬家劇情、三步新手教學（規格書 2.1） ----------

// 劇情台詞直接改這裡。scene：outside 屋外／living 客廳
const STORY = [
  { scene: 'outside', walk: true, text: '大白和丸丸提著行李，來到了軟綿小窩。' },
  { scene: 'living', face: [6, 6], text: '哇……客廳還空空的，只有幾樣簡單的家具。' },
  { scene: 'living', face: [0, 1], text: '行李裡有 300 G、2 個便當、2 份基礎食材。' },
  { scene: 'living', face: [1, 1], text: '從今天起，兩個人一起好好生活吧！' },
];
const hadSave = !!localStorage.getItem(SAVE_KEY);
let introOpen = false, page = -1, walkFrom = 0; // page -1 是標題畫面
if (!hadSave) S.fresh = true; // 還沒按「開始」之前不存檔

function showTitle() {
  introOpen = true; page = -1; closePanel();
  $('intro').hidden = false;
  $('intro').classList.remove('story');
  $('introText').hidden = true;
  const box = $('introButtons');
  box.innerHTML = '';
  const button = (text, fn, why) => { const b = document.createElement('button'); b.textContent = text; b.onclick = fn; lock(b, why); box.append(b); };
  const canContinue = !S.fresh;
  const fresh = () => button('開始小窩生活（新遊戲）', () => {
    sfx.tap();
    if (!canContinue) return newGame();
    panel('重新開始？', [['是，從頭開始', newGame]], '目前的進度會消失。');
  });
  // 玩過的人「繼續」排最上面、用醒目色，避免按錯；沒玩過的醒目色在「開始」
  if (canContinue) button('繼續照顧（讀取存檔）', () => { sfx.coin(); closeIntro(); });
  fresh();
  if (!canContinue) button('繼續照顧（讀取存檔）', () => {}, '還沒有存檔，先開始新遊戲');
  box.firstChild.classList.add('main');
}
function newGame() {
  S = migrate(newSave());
  S.tutorial = 0; S.tutorialFlags = { learn: S.active === 'maru' ? 'daibai' : 'maru' }; // 第一步教換角色：換成另一隻
  S.chars.maru.full = 30; // 教學第 2 步要餵的
  for (const [k, a] of Object.entries(actor)) Object.assign(a, { x: k === 'daibai' ? 42 : 86, target: null, act: 'idle', until: 0, asleep: false, run: false, climb: null, leaving: false });
  boardWait = 0; $('toast').innerHTML = '';
  introOpen = true; page = 0; $('intro').hidden = false; save(); showPage();
}
function showPage() {
  walkFrom = performance.now();
  $('intro').classList.add('story');
  $('introText').hidden = false;
  $('introText').textContent = STORY[page].text;
  const box = $('introButtons');
  box.innerHTML = '';
  for (const [text, fn] of [[page < STORY.length - 1 ? '下一步 ▸' : '開始生活！', nextPage], ['跳過劇情', wipeIn]]) {
    const b = document.createElement('button'); b.textContent = text; b.onclick = () => { sfx.tap(); fn(); }; box.append(b);
  }
}
const nextPage = () => { if (page < STORY.length - 1) { page++; showPage(); } else wipeIn(); };

// 劇情結束：幾道斜線條從左上刷滿整個畫面，蓋住時換成遊戲，再往右下刷開
let wiping = false;
function wipeIn() {
  if (wiping) return;
  wiping = true; sfx.coin();
  const dpr = devicePixelRatio || 1, u = Math.max(2, Math.round(Math.min(innerWidth, innerHeight) / 80 * dpr)) / dpr;
  const c = document.createElement('canvas'), w = c.width = Math.ceil(innerWidth / u), h = c.height = Math.ceil(innerHeight / u);
  c.id = 'wipe'; c.style.width = `${w * u}px`; c.style.height = `${h * u}px`;
  $('app').append(c);
  const g = c.getContext('2d');
  const bands = [['#7E5A42', 1], ['#F4A284', 7], ['#FFE9A8', 7], ['#9DB89A', 7], ['#A9D4E6', 7], ['#FFF8EA', 0]];
  const edge = bands.reduce((n, b) => n + b[1], 0), span = w + h + edge, IN = 650, HOLD = 120, OUT = 650;
  const ease = t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;
  const start = performance.now();
  let swapped = false;
  const swap = () => { if (!swapped) { swapped = true; closeIntro(); } };
  const done = () => { swap(); c.remove(); wiping = false; updateGuide(); };
  const safety = setTimeout(done, IN + HOLD + OUT + 1500); // 切到背景時動畫會停，保險收尾
  const paint = now => {
    if (!c.isConnected) return;
    const t = Math.max(0, now - start);
    if (t >= IN) swap();
    if (t >= IN + HOLD + OUT) { clearTimeout(safety); return done(); }
    const covering = t < IN + HOLD;
    const p = Math.round(ease(Math.min(1, covering ? t / IN : (t - IN - HOLD) / OUT)) * span) - (covering ? 0 : edge);
    g.clearRect(0, 0, w, h);
    for (let y = 0; y < h; y++) {
      // 這一排上，斜線位置 = x + y
      let at = p - y, dir = covering ? -1 : 1;
      for (const [color, size] of bands) {
        const len = size || span + edge, from = dir < 0 ? at - len : at;
        g.fillStyle = color; g.fillRect(from, y, len, 1);
        at += dir * len;
      }
    }
    requestAnimationFrame(paint);
  };
  requestAnimationFrame(paint);
}
function closeIntro() {
  introOpen = false; $('intro').hidden = true;
  nextMeet = Date.now() + 8000;
  setMode('home'); save(); updateGuide();
}

// 開場畫面鋪滿整個螢幕：天空和草地（或客廳的牆和地板）延伸到四邊，房子和角色畫在中間那塊
const INTRO_H = 110; // 中間那塊要放得下的高度（原本 128 格裡的第 19～129 排）
function fitScene() {
  const c = $('scene'), dpr = devicePixelRatio || 1, W = innerWidth, H = innerHeight;
  // 主畫面標題放大：約佔螢幕寬度的七成，字的每一格仍是整數個螢幕像素
  const size = `${12 * Math.max(2, Math.floor(Math.min(W * .17, H * .1, 96) * dpr / 12)) / dpr}px`;
  if ($('intro').style.getPropertyValue('--title') !== size) $('intro').style.setProperty('--title', size);
  const spot = $('sceneSpot').getBoundingClientRect();
  const k = Math.max(1, Math.floor(Math.min(W / 128, Math.max(spot.height, 120) / INTRO_H, 560 / 128) * dpr + .01));
  const u = k / dpr, w = Math.ceil(W / u), h = Math.ceil(H / u);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  c.style.width = `${w * u}px`; c.style.height = `${h * u}px`;
  const ox = Math.round(w / 2 - 64), oy = Math.round((spot.top + spot.height / 2) / u - 74);
  return { w, h, ox, oy };
}
function drawIntroSky(g, w, h, ox, oy, now) {
  const box = (color, x, y, bw, bh) => { g.fillStyle = color; g.fillRect(Math.round(x), Math.round(y), bw, bh); };
  const ground = oy + 100;
  box('#a8dcfc', 0, 0, w, ground);
  // 雲慢慢飄
  const span = w + 60;
  [[10, 4, 1], [84, 26, .8], [150, -30, 1.1], [40, -58, .9], [210, 40, .8]].forEach(([x, y, s], i) => {
    const cx = Math.round(((x + now / (900 + i * 250)) % span) - 40), cy = oy + y, n = v => Math.round(v * s);
    if (cy < -12) return;
    box('#ffffff', cx, cy, n(30), n(5)); box('#ffffff', cx + n(5), cy - n(4), n(18), n(4));
    box('#ffffff', cx + n(10), cy - n(7), n(9), n(3)); box('#e4f4fe', cx + 2, cy + n(5), n(26), 1);
  });
  // 遠方的小山丘
  for (let x = 0; x < w; x += 2) {
    const t = x - ox;
    const far = Math.round(16 + 7 * Math.sin(t / 23) + 4 * Math.sin(t / 9 + 1));
    box('#b9e3a4', x, ground - far, 2, far);
    const near = Math.round(7 + 4 * Math.sin(t / 15 + 2));
    box('#a6dc90', x, ground - near, 2, near);
  }
  box('#96d682', 0, ground, w, h - ground);
  box('#86cc74', 0, ground, w, 1);
  // 草叢和小花
  let i = 0;
  for (let y = ground + 6; y < h; y += 11) for (let x = (i % 2) * 9; x < w; x += 19, i++) {
    const j = (x * 7 + y * 13) % 17, px = x + j % 9, py = y + j % 6;
    if (j % 4 === 0) { box(j % 8 ? '#ffffff' : '#fff0a0', px, py, 3, 1); box(j % 8 ? '#ffffff' : '#fff0a0', px + 1, py - 1, 1, 3); box('#f2b84b', px + 1, py, 1, 1); }
    else { box('#74bc66', px, py, 1, 2); box('#74bc66', px + 2, py - 1, 1, 3); box('#74bc66', px + 4, py, 1, 2); }
  }
}
function drawIntroRoom(g, w, h, ox, oy) {
  const box = (color, x, y, bw, bh) => { g.fillStyle = color; g.fillRect(x, y, bw, bh); };
  const mod = (a, n) => ((a % n) + n) % n;
  box('#ffe8ba', 0, 0, w, oy + 76);
  for (let x = mod(ox + 6, 14) - 14; x < w; x += 14) box('#fadca4', x, 0, 4, oy + 76);
  box('#b07c52', 0, oy + 76, w, 5);
  box('#deaa74', 0, oy + 81, w, h - oy - 81);
  [[81, 90, 10], [91, 101, 23], [102, 114, 36]].forEach(([a, b, s]) => {
    box('#b07c52', 0, oy + b, w, 1);
    for (let x = mod(ox + s, 40); x < w; x += 40) box('#b07c52', x, oy + a, 1, b - a);
  });
  for (let y = oy + 115, r = 0; y < h; y += 14, r++) {
    box('#b07c52', 0, y + 13, w, 1);
    for (let x = mod(ox + 10 + r * 13, 40); x < w; x += 40) box('#b07c52', x, y, 1, 13);
  }
  const room = img('bg_living.png');
  if (room.complete && room.naturalWidth) g.drawImage(room, 0, 8, 128, 120, ox, oy + 8, 128, 120);
  box('#c48a5c', 0, 0, w, 7); box('#e0aa76', 0, 1, w, 1); box('#643e2e', 0, 7, w, 1);
  for (let x = mod(ox + 19, 44); x < w; x += 44) box('#966444', x, 2, 2, 5);
}

function drawIntro(now) {
  if (introOpen) {
    const { w, h, ox, oy } = fitScene();
    const g = $('scene').getContext('2d'), slide = STORY[page];
    g.imageSmoothingEnabled = false;
    const outside = !slide || slide.scene === 'outside';
    (outside ? drawIntroSky : drawIntroRoom)(g, w, h, ox, oy, now);
    g.save(); g.translate(ox, oy);
    const draw = (name, ...args) => { const i = img(name); if (i.complete && i.naturalWidth) g.drawImage(i, ...args); };
    const person = (who, f, x, y, flip) => {
      g.save();
      if (flip) { g.translate(x + 32, 0); g.scale(-1, 1); g.translate(-x - 32, 0); }
      draw(CHARS[who].sheet, f % 4 * 64, Math.floor(f / 4) * 64, 64, 64, x, y, 64, 64);
      g.restore();
    };
    const slow = Math.floor(now / 1400) % 2; // 慢一點換表情，畫面才不會一直抖
    if (outside) {
      draw('bld_home.png', 20, 16);
      if (slide && slide.walk) { // 提著行李從畫面兩邊走向小屋
        const t = Math.min(1, Math.max(0, now - walkFrom) / 3000), step = t < 1 ? [8, 9, 8, 10][Math.floor(now / 160) % 4] : 8;
        for (const [who, from, to] of [['daibai', -ox - 64, 4], ['maru', w - ox, 60]]) {
          const x = Math.round(from + (to - from) * t), flip = who === 'daibai';
          person(who, step, x, 66, flip);
          const bx = x + (flip ? 6 : 46);
          g.fillStyle = '#622818'; g.fillRect(bx, 108, 14, 12); g.fillRect(bx + 4, 105, 6, 3);
          g.fillStyle = who === 'daibai' ? '#78a0d2' : '#e88a8a'; g.fillRect(bx + 1, 109, 12, 10);
        }
      } else { // 標題：兩隻在門口揮手
        person('daibai', slow ? 1 : 0, 2, 66);
        person('maru', slow ? 0 : 1, 62, 66);
      }
    } else {
      person('daibai', slide.face[0], 8, 62);
      person('maru', slide.face[1], 56, 62);
    }
    g.restore();
  }
  requestAnimationFrame(drawIntro);
}

// ----- 新手教學：做到了就自動進下一步 -----
const inTutorial = () => S.tutorial !== undefined;
let boardWait = 0; // 按了「看打工看板」，正在等看板打開
function endTutorial() {
  delete S.tutorial; delete S.tutorialFlags; boardWait = 0;
  save(); ui(); updateGuide();
}
// 回傳 [第幾步, 說明, 要指的地方, 選單裡要點的字, 選單打開後的說明]
function tutorialStep() {
  const flags = S.tutorialFlags || (S.tutorialFlags = {});
  const learn = flags.learn || 'maru'; // 舊存檔沒有 learn，照原本教丸丸
  if (S.tutorial === 0) {
    if (S.active === learn) flags.switched = true;
    if (flags.switched && flags.poked) { S.tutorial = 1; sfx.coin(); save(); }
  }
  const n = S.tutorial + 1, say = (text, target, inMenu, menuText) => [n, text, target, inMenu, menuText];
  const button = name => [...$('buttons').children].find(b => b.textContent === name);
  const swapTo = (who, text) => say(text || `按右上角的名字\n換成${CHARS[who].name}`, $('who'));

  if (mode === 'out') return say('先按「回家」\n再繼續教學', $('oHome'));
  if (mode === 'shop') return say('先按「離開」\n再回家繼續教學', outing ? null : $('shop').lastElementChild);
  if (mode === 'store') return say('先返回\n再回家繼續教學', $('store').querySelector('button.back'));
  if (mode === 'phone') return say('先按「返回」\n再繼續教學', $('pBack'));
  if (mode === 'dress') return say('先按「返回」\n再繼續教學', $('dressOver').querySelector('.dBack'));
  if (mode === 'decor') return say('先離開這裡\n再繼續教學', $('decor').querySelector('button.ok') || $('decor').querySelector('button.back'));
  if (mode !== 'home') return say('做完這件事\n再繼續教學', null);
  if (S.asleep) return say('按「互動」\n叫大家起床', button('互動'), ['起床', '叫醒牠'], '按「起床」');

  if (S.tutorial === 0) {
    if (S.active !== learn) return swapTo(learn);
    return say(`點一下畫面裡的${CHARS[learn].name}\n戳戳牠`, $('stage'), ['戳戳臉'], '按「戳戳臉」');
  }
  if (S.tutorial === 1) {
    if (!S.items.bento && !S.items.snack) S.items.bento = 1;
    if (S.active !== 'maru') return swapTo('maru', '丸丸肚子餓了！\n按名字換回丸丸');
    const food = S.items.bento ? '便當' : '點心';
    return say(`按「餵食」\n給丸丸${food === '便當' ? '一個便當' : '點心'}`, button('餵食'), ['便當', '手作點心', '去客廳吃'],
      EAT_ROOMS.includes(room()) ? `選「${S.items.bento ? FOODS.bento.name : FOODS.snack.name}」\n給丸丸吃` : '這裡不能吃\n先去客廳');
  }
  if (S.chars.maru.inspiration < 20) S.chars.maru.inspiration = 80;
  if (S.active !== 'maru') return swapTo('maru', '按右上角的名字\n換丸丸去工作');
  if (!$('panel').hidden) boardWait = 0;
  if (jobOpen && !$('panel').hidden) return say('照畫面的說明\n把委託做完', null, [], '照畫面的說明\n把委託做完');
  if (!$('panel').hidden && $('panelBody').querySelector('.job')) return say('挑一件委託來做', null, ['★☆☆'], '挑一件委託\n一顆星的最簡單');
  if ($('panel').hidden && performance.now() < boardWait) return say('丸丸去工作桌了\n馬上開看板', null);
  return say('按「互動」\n讓丸丸去接案', button('互動'), ['看打工看板'], '按「看打工看板」');
}
let hinted = null, menuHint = null, guideFit = '';
const guideUnit = () => parseFloat(document.documentElement.style.getPropertyValue('--u')) || 3;
function updateGuide() {
  const show = inTutorial() && !introOpen, app = $('app');
  $('guide').hidden = !show; $('logo').hidden = show;
  app.classList.toggle('guiding', show);
  const [step, text, target, inMenu, menuText] = show ? tutorialStep() : [];
  const open = show && !$('panel').hidden;
  let pick = null;
  if (open) {
    const choices = [...$('panelBody').querySelectorAll('button:not([data-why])')];
    pick = (inMenu || []).map(word => choices.find(b => b.textContent.includes(word))).find(Boolean) || null;
  }
  if (show) {
    const words = !open ? text : pick || (inMenu && !inMenu.length) ? menuText : '關掉這個視窗\n再繼續教學';
    if ($('guideText').textContent !== words) $('guideText').textContent = words;
    fitGuide();
  } else { guideFit = ''; app.classList.remove('guide-tight'); }
  const aim = open ? null : target || null;
  if (hinted !== aim) { if (hinted) hinted.classList.remove('hint'); hinted = aim; }
  if (hinted) hinted.classList.add('hint');
  if (menuHint !== pick) { if (menuHint) menuHint.classList.remove('guide-pick'); menuHint = pick; if (pick) pick.classList.add('guide-pick'); }
  if (show) [...$('guideDots').children].forEach((dot, i) => dot.className = i < step - 1 ? 'done' : i === step - 1 ? 'now' : '');
  pointAt(open ? pick : aim, open);
}
// 螢幕夠高：教學卡自己一列，狀態列照常顯示。不夠高：教學卡暫借狀態列的位置
function fitGuide() {
  const key = `${innerWidth}x${innerHeight}x${guideUnit()}x${document.fonts.size}`;
  if (key === guideFit) return;
  guideFit = key;
  const app = $('app'), css = getComputedStyle(document.documentElement);
  const room = ((window.visualViewport && visualViewport.height) || innerHeight)
    - (parseFloat(css.getPropertyValue('--sat')) || 0) - (parseFloat(css.getPropertyValue('--sab')) || 0);
  app.classList.remove('guide-tight');
  const used = $('buttons').getBoundingClientRect().bottom - $('guide').getBoundingClientRect().top + 4 * guideUnit();
  app.classList.toggle('guide-tight', used > room);
  if (!$('panel').hidden) fitPanel();
}
// 頭頂離腳底幾格（看待機那一格實際畫到哪）
const headTops = {};
function headTop(who) {
  if (headTops[who] !== undefined) return headTops[who];
  const sheet = img(CHARS[who].sheet);
  if (!sheet.complete || !sheet.naturalWidth) return FLOOR - 44;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.drawImage(sheet, 0, 0, 64, 64, 0, 0, 64, 64);
  const px = g.getImageData(0, 0, 64, 64).data;
  let y = 0; while (y < 60 && !Array.from({ length: 64 }, (_, x) => px[(y * 64 + x) * 4 + 3]).some(v => v > 100)) y++;
  return (headTops[who] = FLOOR - 58 + y);
}
// 一個跳動的小箭頭。dir：down 在上面往下指、up 在下面往上指、right 在左邊往右指
function pointAt(target, inMenu) {
  const arrow = $('point'), u = guideUnit();
  const onScene = target === $('stage'), a = actor[S.active];
  const r = target && (onScene ? $('screen') : target).getBoundingClientRect();
  // 右上角名字的小箭頭畫在按鈕裡面（style.css），不會超出螢幕或壓到別的東西；委託卡只亮黃底，箭頭會擋字
  let hide = !target || target === $('who') || target.classList.contains('job') || !r.width || swapping || wiping || (onScene && (a.climb || leaving));
  if (!hide && inMenu) { const body = $('panelBody').getBoundingClientRect(); hide = r.top < body.top - 1 || r.bottom > body.bottom + 1; }
  arrow.hidden = hide;
  if (hide) return;
  const snap = v => Math.round(v / u) * u;
  let dir = 'down', x = r.left + r.width / 2, y = r.top;
  if (onScene) { // 指在頭頂上方
    x = r.left + a.x / 128 * r.width; y = r.top + (headTop(S.active) - 1) / 128 * r.height;
    a.next = performance.now() + 3000; // 教戳臉時先別亂走
  } else if (inMenu) { // 選單裡從左邊指，不壓到上一顆
    dir = 'right'; y = r.top + r.height / 2;
    x = r.left + 14 * u;
  } else if (target.parentElement === $('buttons')) {
    y = r.top + u;
  } else if (target === $('oHome') || target.parentElement === $('store')) {
    y = r.top;
  } else { // 畫面裡其他按鈕：從側邊指
    dir = 'right'; y = r.top + r.height / 2; x = r.left + 4 * u;
  }
  if (arrow.dataset.dir !== dir) arrow.dataset.dir = dir;
  const left = dir === 'right' ? x - 10 * u : x - 5.5 * u;
  const top = dir === 'right' ? y - 5.5 * u : dir === 'up' ? y : y - 10 * u;
  arrow.style.left = `${snap(left)}px`;
  arrow.style.top = `${snap(top)}px`;
}
$('skipGuide').onclick = () => { sfx.tap(); endTutorial(); };

// 教戳臉時先不要冒對話框，免得和箭頭疊在一起
const plainBusy = busyScreen;
busyScreen = () => plainBusy() || hinted === $('stage');

// 在原本的動作後面記一下進度
const plainPoke = poke, plainFeed = feed, plainJobEnd = jobEnd, plainWork = work;
poke = who => {
  plainPoke(who);
  if (S.tutorial === 0 && S.active === ((S.tutorialFlags || {}).learn || 'maru')) {
    S.tutorialFlags.poked = true;
    saying.next = selfSay.next = Date.now() + 2500;
  }
};
feed = food => {
  const before = S.items[food];
  plainFeed(food);
  if (S.tutorial === 1 && S.active === 'maru' && S.items[food] < before) { S.tutorial = 2; save(); }
};
work = () => {
  if (S.tutorial === 2 && S.active === 'maru' && deskRoom()) boardWait = performance.now() + (room() !== deskRoom() ? 2700 : 1100);
  plainWork();
};
jobEnd = (pay, extra) => {
  plainJobEnd(pay, extra);
  boardWait = 0;
  if (S.tutorial === 2 && pay) {
    endTutorial();
    panel('第一個目標', [['知道了！', () => {}]], `教學完成！<br><br>存到 <b>500 G</b>，到百貨公司「家具店 → 電器」買一支智慧型手機吧。<br><br>現在有 ${S.gold} G`);
  }
};

addEventListener('DOMContentLoaded', () => {
  if (!DEMO || location.search.includes('title')) showTitle();
  requestAnimationFrame(drawIntro);
  setInterval(updateGuide, 100);
});
