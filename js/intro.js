// ---------- 開場：標題畫面、搬家劇情、三步新手教學（規格書 2.1） ----------

// 開場動畫在 opening.js，台詞在 tools/draw_opening_game.py
const hadSave = !!localStorage.getItem(SAVE_KEY);
let introOpen = false, page = -1; // page -1 是標題畫面，0 是開場動畫
if (!hadSave) S.fresh = true; // 還沒按「開始」之前不存檔

function showTitle() {
  introOpen = true; page = -1; closePanel(); openingMusic('title');
  if (window.holdTitle) holdTitle(false);
  $('introButtons').style.visibility = '';
  $('intro').hidden = false;
  $('intro').classList.remove('story');
  $('introText').hidden = true;
  paintMusicButton();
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
  if (canContinue) button('繼續照顧（讀取存檔）', wipeIn); // 同樣用圓圈收進去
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
  introOpen = true; page = 0; $('intro').hidden = false; save(); startOpening();
}
// 從「設定」重看片頭：只播動畫，進度不變
let replaying = false;
function replayStory() {
  if (music) toggleMusic();
  setMode('home'); replaying = true; introOpen = true; page = 0; $('intro').hidden = false; startOpening();
}
// 劇情結束：畫面朝著小星球收成一個圓，像走進去；再從中間一圈圈打開就是家裡
let wiping = false, irisAt = 0; // irisAt 有值時，小星球跟著放大（opening.js 的 drawPlanet）
function wipeIn(door) {
  if (wiping) return;
  const through = Array.isArray(door); // 從進場轉場接過來：圓圈收在家門口
  if (!through && (page === -1 || openingAt === 'end')) return diveHome(); // 標題和劇情結尾：先飛向我們的家
  wiping = true; if (!through) sfx.coin();
  const dpr = devicePixelRatio || 1, u = Math.max(2, Math.round(Math.min(innerWidth, innerHeight) / 130 * dpr)) / dpr;
  const c = document.createElement('canvas'), w = c.width = Math.ceil(innerWidth / u), h = c.height = Math.ceil(innerHeight / u);
  c.id = 'wipe'; c.style.width = `${w * u}px`; c.style.height = `${h * u}px`;
  $('app').append(c);
  const g = c.getContext('2d');
  // 圓心：標題畫面對準小星球，劇情中途按跳過就用畫面中央
  const scene = $('scene'), box = scene.getBoundingClientRect();
  let from = [w / 2, h / 2];
  if (through) {
    const su = parseFloat(scene.style.width) / scene.width;
    from = [(box.left + door[0] * su) / u, (box.top + door[1] * su) / u];
  }
  const dark = (page === 0 && !through) || isNight(); // 晚上（含開場故事）用夜空藍，白天用米色
  const IN = 700, HOLD = through ? 0 : 160, OUT = 700;
  const ease = t => t * t * (3 - 2 * t);
  const start = performance.now();
  irisAt = 0;
  let swapped = false, to = [w / 2, h / 2];
  const swap = () => {
    if (swapped) return;
    swapped = true; irisAt = 0; closeIntro();
    const stage = $('stage').getBoundingClientRect();
    to = [(stage.left + stage.width / 2) / u, (stage.top + stage.height / 2) / u];
  };
  const done = () => { swap(); c.remove(); wiping = false; updateGuide(); };
  const safety = setTimeout(done, IN + HOLD + OUT + 1500); // 切到背景時動畫會停，保險收尾
  const paint = now => {
    if (!c.isConnected) return;
    const t = Math.max(0, now - start);
    if (t >= IN) swap();
    if (t >= IN + HOLD + OUT) { clearTimeout(safety); return done(); }
    const closing = t < IN + HOLD, [cx, cy] = (closing ? from : to).map(Math.round);
    const far = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy)) + 4;
    const r = far * (closing ? 1 - ease(Math.min(1, t / IN)) : ease(Math.min(1, (t - IN - HOLD) / OUT)));
    // 晚上夜空藍，白天米色
    g.clearRect(0, 0, w, h);
    const rings = [[dark ? '#2b2f5c' : '#fff6e4', 0]]; // 只有一個顏色，圓圈不鑲邊
    for (let y = 0; y < h; y++) {
      for (const [color, out] of rings) {
        const R = r + out, dy = y + .5 - cy;
        const half = r > 0 && Math.abs(dy) < R ? Math.round(Math.sqrt(R * R - dy * dy)) : 0;
        g.fillStyle = color;
        g.fillRect(0, y, cx - half, 1); g.fillRect(cx + half, y, w - cx - half, 1);
      }
    }
    requestAnimationFrame(paint);
  };
  requestAnimationFrame(paint);
}
function closeIntro() {
  introOpen = false; page = -1; replaying = false; $('intro').hidden = true; openingMusic('');
  dive = null; planetFrame = null; $('intro').classList.remove('diving');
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
  const lift = H / W > 1.7 ? spot.height * .12 : 0; // 狹長螢幕：星球往上提，不要貼著底部
  const ox = Math.round(w / 2 - 64), oy = Math.round((spot.top + spot.height / 2 - lift) / u - 74);
  placeTitleButtons((oy + 74 + 76 + 12) * u, H, dpr, k);
  return { w, h, ox, oy };
}
// 木桌還很空的話，標題的按鈕放到木桌中間並放大（只移位置，不影響版面計算）
function placeTitleButtons(desk, H, dpr, k) {
  const box = $('introButtons'), title = !$('intro').classList.contains('story'), room = H - desk;
  const big = title && room > 40 * k / dpr;
  $('intro').classList.toggle('roomy-title', big);
  if (big) $('intro').style.setProperty('--fbig', 12 * (Math.max(1, Math.round(k * 6.4 / 12)) + 1) / dpr + 'px');
  const up = title ? Math.max(0, Math.round(box.offsetTop + box.offsetHeight / 2 - (desk + H) / 2)) : 0;
  box.style.transform = up ? `translateY(${-up}px)` : '';
}
// ----- 進場轉場：鏡頭飛向小星球上的家 → 圓圈收在小屋上 → 進房間 -----
const DIVE_MS = 800, HOUSE_UP = 41; // HOUSE_UP：小屋在星球中心上方幾格
let dive = null;
function diveHome() {
  if (dive) return;
  const now = performance.now(), night = openingAt === 'end' || isNight();
  dive = { at: now, night, from: Math.floor(Math.max(0, now - spinFrom) / 150) % 120, door: null };
  $('intro').classList.add('diving');
  sfx.tap();
  if (S.sound) { softNoise(.1, 1.6, .05, 1200); chime([523, 659, 784, 1047, 1319], .26, .9, .04); }
  openingMusic('');
  setTimeout(() => dive && wipeIn(dive.door || [$('scene').width / 2, $('scene').height / 2]), DIVE_MS);
}
function drawDive(now) {
  const { w, h, ox, oy } = fitScene(), g = $('scene').getContext('2d'), t = now - dive.at;
  const step = (a, b) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
  const cx = ox + 64, cy = oy + 74;
  g.imageSmoothingEnabled = false;
  // 1 星球轉到小屋朝上，鏡頭一邊推近
  const turn = dive.from > 60 ? 120 - dive.from : -dive.from;
  planetFrame = (Math.round(dive.from + turn * step(0, 550)) + 120) % 120;
  const z = 1 + 3.6 * step(150, 1500) ** 2, fy = cy - 8 - HOUSE_UP, ty = fy + (h / 2 - fy) * step(100, 800);
  g.save();
  g.translate(Math.round(cx - cx * z), Math.round(ty - fy * z)); g.scale(z, z);
  drawGarden(g, w, h, cx, cy, now, dive.night, true);
  drawPlanet(g, cx, cy, now, dive.night);
  g.restore();
  // 2 推到小屋跟前，直接從小屋收圓圈進室內（不再換成另一張大房子）
  dive.door = [cx, Math.round(ty + 4)];
}
function drawIntro(now) {
  if (introOpen) {
    if (dive) drawDive(now);
    else if (page === 0) drawOpening(now);
    else {
      const { w, h, ox, oy } = fitScene(), g = $('scene').getContext('2d');
      g.imageSmoothingEnabled = false;
      drawGarden(g, w, h, ox + 64, oy + 74, now, isNight()); // 標題：庭院和會轉的小星球，晚上換夜景
    }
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
  if (S.asleep) return say('按「互動」\n叫大家起床', button('互動'), ['起床', '叫醒他'], '按「起床」');

  if (S.tutorial === 0) {
    if (S.active !== learn) return swapTo(learn);
    if (pokeMode) return say(`點一下畫面裡的${CHARS[learn].name}\n戳戳他`, $('stage'));
    return say('按「互動」\n選「戳戳臉」', button('互動'), ['戳戳臉'], '按「戳戳臉」');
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
    panel('第一個目標', [['知道了！', () => {}]], `教學完成！獲得 ${pay} G。<br><br>存到 <b>500 G</b>，到百貨公司「家具店 → 電器」買一支智慧型手機吧。<br><br>現在有 ${S.gold} G`);
  }
};

addEventListener('DOMContentLoaded', () => {
  if (!DEMO || location.search.includes('title')) showTitle();
  requestAnimationFrame(drawIntro);
  setInterval(updateGuide, 100);
});
