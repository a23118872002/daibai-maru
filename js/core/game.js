// ---------- 玩法 ----------
function wake() { S.asleep = false; }
const feed = gameAction(function (food) {
  if (!EAT_ROOMS.includes(room())) return toast('這裡不能吃東西');
  const f = FOODS[food], who = S.active;
  wake(); S.items[food]--;
  add(who, 'full', f.full); add(who, 'mood', dinerMood(food, who)); // 最愛的餐點心情多加
  add(who, 'inspiration', f.inspiration || 0);
  if (food === 'snack') { wishDone(who, 'snack'); afterSnack(who); }
  eat(who, food); sfx.eat(); toast(`${CHARS[who].name}${f.drink ? '喝' : '吃'}了${f.name}`);
});
const tubItem = () => S.rooms.bath.find(i => i.id === 'tub') || { id: 'tub', x: 0, y: 44, s: 1 }; // 浴缸是家具，泡澡跟著它走
const bath = gameAction(function () {
  if (room() !== 'bath') return toast('要到浴室才能洗澡');
  if (furnBusy(S.active)) return toast('等他忙完再洗');
  yieldBathroom();
  wake(); vacuum = null;
  actor[S.active].jump = null; act(S.active, 'bath', SCRUB_WAIT); startScrub(S.active); // 跳進浴缸、拿海綿搓的畫面在 bathroom.js
  if (typeof taskDid === 'function') taskDid('bath'); // 按清潔洗澡、點浴缸跳進去，都算洗一次
});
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
const sit = it => {
  wake();
  if (it) { if (!seatUse(S.active, it, { ms: 6000 })) return toast('位子坐滿了'); }
  else act(S.active, 'sit', 6000);
  toast('坐著休息一下');
};
const USE = { work: () => work(), bake: () => openRecipes(), sleep, toilet, sit, bath: () => bath(), feed: () => BUTTONS[0][1]() };

const buy = (price, fn, again) => () => { S.gold -= price; fn(); sfx.coin(); again(); };
const market = gameAction(function () { // 熟食櫃：和餐廳一樣的圖卡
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
});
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
  ['餵食', 'feed', () => EAT_ROOMS.includes(room())
    ? panel('餵食', myFoods().map(k => [`${FOODS[k].name} ×${S.items[k] || 0}`, () => feed(k), !(S.items[k] > 0) && FOODS[k].empty, `food_${k}.png`]))
    : panel('餵食', [['去客廳吃', () => go('living')], ['去廚房吃', () => go('kitchen')]], `${ROOMS[room()].name}不能吃東西。`)],
  ['清潔', 'clean', () => room() === 'bath'
    ? panel('清潔', [['洗澡', bath], ['上廁所', toilet]])
    : room() === 'yard' ? panel('清潔', [['去浴室（洗澡、廁所）', () => go('bath')]])
    : panel('清潔', [['啟動掃地機', () => { wake(); vacuum = { x: -32, start: Date.now() }; }], ['去浴室（洗澡、廁所）', () => go('bath')]])],
  ['互動', 'interact', () => actMenu()],
  ['換裝', 'dress', () => openDress()],
  ['布置', 'decor', () => openDecor()],
  ['外出', 'out', () => { place = 0; turning = null; setMode('out'); }],
  ['手機', 'phone', () => { if (mode !== 'phone') beforePhone = mode; setMode('phone'); }],
  ['設定', 'settings', () => settings()], // 在 backup.js
].map(([label, id, run]) => [label, gameAction(run), id]);

for (const [label, run, id] of BUTTONS) {
  const button = document.createElement('button');
  button.dataset.action = id;
  button.textContent = label;
  button.onclick = () => { sfx.tap(); run(); };
  $('buttons').append(button);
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
const poke = gameAction(function (who) {
  wake(); add(who, 'mood', 5); act(who, 'shy', 1200); sfx.poke(); save(); ui();
});
// 點角色：閒著的跳一下或害羞一下，做事中的只回一句話，不打斷手上的事
let tapAt = 0;
function tapActor(who) {
  const a = actor[who], now = performance.now();
  if (a.climb || a.jump || now - tapAt < 900) return;
  tapAt = now; sfx.poke();
  if (['idle', 'walk', 'hungry', 'sick', 'chatting'].includes(a.act) && !a.use && !a.then) act(who, Math.random() < .5 ? 'happy' : 'shy', 1100);
  replySay(who, TAP_LINES[who]);
}
const screenTap = gameAction(e => {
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
      if (!area || ['kitchen', 'studio', 'bakery'].includes(room())) return false; // 這三間沒畫門，用畫面邊的按鈕走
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
});
$('screen').onclick = screenTap;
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

// 後登記的點擊區先判斷，命中後結束這次點擊。
function registerTapArea(matches, run) {
  screenTap.around(next => event => {
    const rect = $('screen').getBoundingClientRect();
    const x = (event.clientX - rect.left) * 128 / rect.width;
    const y = (event.clientY - rect.top) * 128 / rect.height;
    if (matches(x, y, mode)) return run(x, y);
    return next(event);
  });
}
