// ---------- 離線 AI：每日作息、雙人互動、小心願、相簿與日記、圓滾滾 ----------

// 作息表：[幾點開始, 做什麼, 在哪裡]。想改他們的一天，改這裡就好
const SCHEDULE = {
  daibai: [[0, 'sleep', 'studio'], [7, 'wake', 'studio'], [8, 'eat', 'kitchen'], [9, 'cook', 'kitchen'], [11, 'rest', 'hall'], [12, 'eat', 'living'],
    [13, 'play', 'living'], [15, 'cook', 'kitchen'], [17, 'rest', 'living'], [19, 'eat', 'kitchen'], [20, 'bath', 'bath'], [21, 'rest', 'living'], [22, 'sleep', 'studio']],
  maru: [[0, 'sleep', 'bakery'], [8, 'wake', 'bakery'], [9, 'eat', 'kitchen'], [10, 'work', 'bakery'], [12, 'eat', 'living'], [13, 'rest', 'living'],
    [15, 'work', 'bakery'], [18, 'play', 'living'], [19, 'eat', 'kitchen'], [20, 'rest', 'hall'], [21, 'bath', 'bath'], [22, 'rest', 'bakery'], [23, 'sleep', 'bakery']],
};
const DOING = { sleep: '睡覺', wake: '剛起床', eat: '吃東西', cook: '做點心', work: '打工', rest: '發呆休息', play: '玩耍', bath: '泡澡' };
const DIARY_LINES = {
  daibai: {
    wake: ['起床第一件事是伸展一下。', '被子摺好了，今天也好好過。', '聞到早上的味道就醒了。'],
    eat: ['吃了飯，肚子暖暖的。', '今天的湯煮得剛剛好。', '多添了半碗飯。'],
    cook: ['研究新的點心口味。', '烤了一盤，香味飄滿整間屋子。', '鹽放多了一點點，下次注意。', '把食譜抄到小本子上。'],
    rest: ['看著窗外發呆了好久。', '泡了一杯熱茶慢慢喝。', '什麼都不做也很棒。'],
    play: ['追著皮球跑了一圈。', '把玩具排成一排。'],
    bath: ['泡澡時跟小鴨鴨聊天。', '洗完毛變得好蓬。'],
    sleep: ['鑽進被窩睡著了。', '想著明天的早餐就睡了。'],
  },
  maru: {
    wake: ['賴床了五分鐘……又五分鐘。', '醒來頭毛是翹的。', '夢到一大桶玉米。'],
    eat: ['偷偷多吃了一口。', '吃到臉上都是。', '今天也想吃玉米罐頭。'],
    work: ['幫超市理貨，番茄比我還大。', '發傳單，發到手好痠。', '甜點店試吃員，我很認真。', '刷油漆，自己也變成彩色的。', '顧店時打了一下下瞌睡。', '老闆誇我很有精神！'],
    rest: ['躺著算存了多少零錢。', '在地板上滾來滾去。', '盯著天花板數圓圈。', '想像一座吃不完的玉米田。'],
    play: ['蹦蹦跳跳玩了好久。', '自己跟自己玩接球。'],
    bath: ['把泡泡堆在頭上。', '在浴缸裡唱歌。'],
    sleep: ['抱著枕頭睡著了。', '抱著存錢筒睡著了。'],
  },
};

// 雙人互動。frames：[大白, 丸丸] 用哪個表情；畫好 assets/duo_名稱.png（每格 128×64）就自動換成你的圖
const DUOS = {
  hug:      { name: '貼貼', gap: 9, frames: ['shy', 'happy'], icon: 'heart' },
  chat:     { name: '聊天', gap: 22, frames: ['happy', 'idle'], icon: 'talk' },
  highfive: { name: '擊掌', gap: 19, frames: ['happy', 'happy'], icon: 'star' },
  play:     { name: '一起玩球', gap: 24, frames: ['happy', 'happy'], icon: 'ball', rooms: ['living', 'hall', 'studio', 'bakery'] },
  snack:    { name: '分享點心', gap: 22, frames: ['eat', 'eat'], icon: 'snack', rooms: EAT_ROOMS },
  sofa:     { name: '靠著打盹', gap: 10, frames: ['sleep', 'shy'], icon: 'note', rooms: ['living'] },
  night:    { name: '睡前說晚安', gap: 21, frames: ['shy', 'shy'], icon: 'moon', rooms: ['studio', 'bakery'], hours: [20, 6] },
};
const DUO_REWARD = 200; // 第一次看到某個名場面的獎勵
const WISHES = { snack: '想吃手作點心', bath: '想泡個澡', park: '想去公園散步', toy: '想玩玩具', hug: '想要貼貼' };

function life() {
  S.life = S.life || { album: {}, diary: [], duoAt: {}, wishDone: {}, chubby: 0, streak: 0, seen: Date.now() };
  return S.life;
}
function plan(who, date = new Date()) {
  const [, doing, where] = [...SCHEDULE[who]].reverse().find(s => date.getHours() >= s[0]);
  return { doing, where };
}
function diary(who, text, at = Date.now()) {
  const list = life().diary;
  list.unshift({ t: at, who, text });
  list.length = Math.min(list.length, 40);
}
const oneOf = list => list[Math.random() * list.length | 0];
const today_ = () => new Date().toDateString();

// ----- 小心願：每天每隻一個 -----
function wishOf(who) {
  const keys = Object.keys(WISHES), day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
  return keys[(day * 3 + (who === 'maru' ? 2 : 0)) % keys.length];
}
const wishPending = who => (!S.phone || life().wishDone[who] === today_() ? null : wishOf(who)); // 有手機才有心願
function wishDone(who, id) {
  if (wishPending(who) !== id) return;
  life().wishDone[who] = today_();
  S.gold += 50; add(who, 'mood', 10);
  diary(who, `今天的心願「${WISHES[id]}」實現了！`);
  setTimeout(() => { toast(`${CHARS[who].name}的心願達成！+50 G`); sfx.coin(); save(); ui(); }, 1600);
}

// ----- 丸丸圓滾滾 -----
function isChubby() {
  const l = life();
  return !!l.chubby && Date.now() - l.chubby < 7200000 && S.chars.maru.full >= 80;
}
function afterSnack(who) {
  if (who !== 'maru') return;
  const l = life();
  l.streak = S.chars.maru.full >= 90 ? l.streak + 1 : 0;
  if (l.streak >= 2 && !isChubby()) { l.chubby = Date.now(); l.streak = 0; diary('maru', '吃太多，變得圓滾滾了。'); setTimeout(() => toast('丸丸吃到圓滾滾了！'), 2000); }
}

// ----- 雙人互動 -----
let duo = null, nextMeet = Date.now() + 6000;
function duoBlocked(id) {
  const d = DUOS[id], hour = new Date().getHours();
  if (S.chars[other()].room !== room() || isAway(other())) return `要先跟${CHARS[other()].name}在同一個房間`;
  if (d.rooms && !d.rooms.includes(room())) return `要在${d.rooms.filter(r => ROOMS[r]).map(r => ROOMS[r].short).join('、')}才能${d.name}`;
  if (d.hours && hour < d.hours[0] && hour >= d.hours[1]) return '晚上 8 點以後才能說晚安';
  return '';
}
const startDuo = gameAction(function (id, manual) {
  if (manual) {
    const why = duoBlocked(id);
    if (why) return toast(why);
    if (id === 'snack') {
      if (S.items.snack < 1) return toast('沒有點心可以分，讓大白做一份');
      S.items.snack--;
      for (const k of Object.keys(CHARS)) { add(k, 'full', 20); add(k, 'inspiration', 15); wishDone(k, 'snack'); }
    }
    wake();
  }
  const d = DUOS[id], l = life(), ms = typeof DUO_PARTS !== 'undefined' && DUO_PARTS[id] ? DUO_PARTS[id].length * DUO_MS : 3200;
  nextMeet = Date.now() + 25000 + Math.random() * 20000;
  actor.daibai.x = 64 - d.gap; actor.maru.x = 64 + d.gap;
  actor.daibai.asleep = actor.maru.asleep = false;
  act('daibai', d.frames[0], ms); act('maru', d.frames[1], ms);
  duo = { id, until: performance.now() + ms, start: performance.now() };
  sfx.poke();
  if (S.camera && !l.album[id]) { // 有相機才拍得下名場面
    l.album[id] = Date.now(); S.gold += DUO_REWARD; sfx.coin();
    toast(`相簿多了「${d.name}」！+${DUO_REWARD} G`); diary('daibai', `第一次和丸丸「${d.name}」。`);
  } else {
    if (Date.now() - (l.duoAt[id] || 0) > 600000) { for (const k of Object.keys(CHARS)) add(k, 'mood', 5); toast(`${d.name}！心情 +5`); l.duoAt[id] = Date.now(); }
    else if (manual) toast(`${d.name}！`);
  }
  if (manual) { wishDone(S.active, id); wishDone(other(), id); }
  save(); ui();
});
function duoMenu() {
  panel('雙人互動', Object.entries(DUOS).map(([id, d]) => [d.name + (!S.camera || life().album[id] ? '' : ' ✨'), () => startDuo(id, true), duoBlocked(id)]), S.camera ? '✨ 代表相簿裡還沒有' : '');
}
// 使用者畫的雙人動畫；有畫才回傳
const duoArt = gameAction(() => // grab.js 抓角色時會暫停雙人圖
  duo && performance.now() < duo.until && room() && inRoom().length === 2 ? optional(`duo_${duo.id}.png`) : null);

// ----- 另一隻自己過日子 -----
// 每隻角色各自記住短期行程；只存在記憶體，不改存檔格式。
function dailyState(a) {
  return a.daily ??= { nextStep: 0, nextAct: 0, visitUntil: 0, togetherSince: 0, breaks: {} };
}

// 作息是預設行程。短休與散心有結束時間，處理完需求就回到當下的作息。
function chooseRoutine(c, a, slot, now, occupied) {
  const d = dailyState(a);
  if (slot.doing === 'sleep') {
    d.pause = null;
    return slot;
  }
  if (!occupied && now >= (a.nextBathroom || 0) && c.toilet < 45)
    return { doing: 'toilet', where: 'bath', need: true };
  if (slot.doing === 'bath' && !occupied && c.clean < 60 && now >= (a.nextBathroom || 0))
    return { ...slot, need: true };
  if (d.pause && now >= d.pause.end) d.pause = null;
  if (!d.pause && !a.until && !a.trip && !a.climb && !a.then && c.room !== 'bath') {
    const tired = Math.min(c.sleep ?? 100, c.energy ?? c.inspiration ?? 100) < 30;
    const kind = tired ? 'rest' : c.mood < 35 ? 'play' : null;
    if (kind && now >= (d.breaks[kind] || 0)) {
      d.pause = { doing: kind, where: kind === 'play' ? 'living' : c.room, end: now + 90000, need: true };
      d.breaks[kind] = now + 30 * 60000;
    }
  }
  if (d.pause) return d.pause;
  if (slot.doing === 'bath' || slot.doing === 'eat')
    return { doing: 'rest', where: slot.doing === 'bath' ? 'living' : slot.where };
  return slot;
}

const DAILY_LABELS = { ...DOING, toilet: '上廁所', tv: '看電視', phone: '滑手機', sit: '坐著休息', visit: '找你玩' };
function dailyStatus(k) {
  const a = actor[k], d = a.daily;
  if (a.asleep) return DOING.sleep;
  if (a.trip) return '準備出門';
  if (d?.action && a.until > performance.now() && d.action.since === a.since) return DAILY_LABELS[d.action.id];
  if (d?.goal && d.goal !== S.chars[k].room) return '前往' + ROOMS[d.goal].short;
  return DAILY_LABELS[d?.doing] || DOING[plan(k).doing];
}

// 新增日常動作時，play 負責播放；可選的 draw 在每幀畫特效，不參與決策。
const DAILY_ACTIONS = {
  toilet: { play: k => useToilet(k) },
  bath: { play: k => act(k, 'bath', 4000) },
  eat: { play: k => eat(k, 'bento') },
  cook: { play: k => act(k, 'work', 6000) },
  work: { play(k) {
    if (k === 'maru' && deskRoom() === S.chars[k].room) { sitDown(); actor[k].until = performance.now() + 6000; }
    else act(k, 'work', 6000);
  } },
  play: { play: k => act(k, 'happy', 2500) },
  wake: { play: k => act(k, 'happy', 1500) },
  sit: { play: k => act(k, 'sit', 4000) },
  phone: { play: k => act(k, 'phone', 4000) },
  tv: { play: k => watchTV(k) },
};
function startDailyAction(k, id) {
  const a = actor[k], d = dailyState(a);
  DAILY_ACTIONS[id].play(k);
  // 看電視可能先走到沙發；到定位後才開始算特效時間。
  if (a.then) {
    const arrive = a.then.go;
    a.then.daily = true;
    a.then.go = () => {
      if (k === S.active || a.daily !== d) return;
      arrive();
      d.action = { id, since: a.since };
    };
  } else d.action = { id, since: a.since };
  if (id === 'bath') add(k, 'clean', 100);
  const kind = ['sit', 'phone', 'tv'].includes(id) ? 'rest' : id;
  const lines = DIARY_LINES[k][kind];
  if (lines && d.recorded !== kind) {
    diary(k, oneOf(lines));
    d.recorded = kind;
  }
  if (['eat', 'bath', 'toilet'].includes(id)) save();
}
function runRoutine(k, slot) {
  const a = actor[k], c = S.chars[k], d = dailyState(a);
  let id = slot.doing;
  if (id === 'rest') {
    const options = ['sit', 'phone'];
    if (S.rooms[c.room].some(i => i.id === 'tv')) options.push('tv');
    id = oneOf(options.filter(x => x !== d.action?.id));
  }
  if (id === 'cook') {
    const x = station('kitchen', 'oven').center;
    if (mode === 'home' && room() === c.room) {
      const go = () => {
        if (k !== S.active && c.room === 'kitchen' && d.doing === 'cook') startDailyAction(k, 'cook');
      };
      Object.assign(a, { target: x, then: { x, go, daily: true, depth: STOVE_DEPTH }, run: false, next: performance.now() + 8000 });
      return;
    }
    Object.assign(a, { x, depth: STOVE_DEPTH, target: null });
  }
  startDailyAction(k, id);
}
const LINGER = 15000; // 在同一間房碰面後至少多待這麼久才離開
// 自己偷吃點心（使用者 2027-01-01）：只是小動作，不看飽足、不加數值，而且要很少出現。單位是分鐘
const SNACK = { first: [5, 15], gap: [20, 40] };
function nextRoom(from, to) { // 沿著房門和樓梯走，一次走一間
  const queue = [[from, []]], seen = new Set([from]);
  while (queue.length) {
    const [at, path] = queue.shift();
    if (at === to) return path[0];
    for (const [side, next] of Object.entries(EXITS[at])) if (!seen.has(next)) { seen.add(next); queue.push([next, [...path, [side, next]]]); }
  }
}
function yieldBathroom() {
  const a = actor[other()];
  if (room() !== 'bath' || !a.bathroomAction) return;
  Object.assign(a, { bathroomAction: false, act: 'idle', until: 0, jump: null });
}

// ----- 另一隻自己出門走走 -----
// gap：回來後多久才會再出門；stay：在外面待多久；left：被你留在外面的過多久自己回家（單位都是分鐘）
const WANDER = { gap: [6, 10], stay: [2, 4], left: 5, chance: 1 / 90 };
const WANDER_PLACES = { // 作息做什麼時，可能跑去哪裡
  daibai: { wake: ['park'], cook: ['market'], eat: ['diner'], rest: ['park', 'mall'], play: ['park', 'mall'] },
  maru: { wake: ['park'], work: ['park'], eat: ['diner'], rest: ['park', 'mall'], play: ['park', 'mall'] },
};
const minutes = ([from, to]) => (from + Math.random() * (to - from)) * 60000;
function wanderTime() { const h = new Date().getHours(); return !isNight() && h >= 8 && h < 20; }
// 你現在的畫面看不看得到那個地方
const watching = a => (a.shop ? (mode === 'shop' && inside === a.shop) || (mode === 'store' && a.shop === 'mall') : mode === 'out' && place === a.place);

function startTrip(k, id) {
  const index = PLACES.findIndex(p => p.id === id), name = PLACES[index].name;
  S.chars[k].away = { shop: id, place: index, self: true, until: Date.now() + minutes(WANDER.stay) };
  Object.assign(actor[k], { trip: null, leaving: false, x: 64, target: null, run: false });
  if (mode === 'home') toast(`${CHARS[k].name}出門去${name}了`);
  diary(k, `自己去${name}走走。`);
  save(); ui();
}
function awayLife(k, c) {
  const away = c.away, now = Date.now();
  away.until ??= now + WANDER.left * 60000;
  if (watching(away)) { away.until = Math.max(away.until, now + 20000); return; } // 你看著的時候不會突然消失
  if (now < away.until && wanderTime()) return;
  delete c.away;
  c.room = 'living';
  if (away.self) { // 出去一趟的收穫
    if (away.shop === 'market' || away.shop === 'diner') add(k, 'full', 20);
    add(k, 'mood', 8);
  }
  life().tripAt = now + minutes(WANDER.gap);
  Object.assign(actor[k], { asleep: false, act: 'idle', until: 0, climb: null, leaving: false, x: 64, target: null, run: false });
  if (mode === 'home') {
    toast(`${CHARS[k].name}回來了`);
    if (room() === 'living') comeIn(k, 'right');
  }
  save(); ui();
}

function liveOwnLife() {
  const l = life(), k = other(), c = S.chars[k], a = actor[k], now = Date.now();
  const d = dailyState(a);
  l.seen = now;
  a.nextSnack ??= now + minutes(SNACK.first);
  const player = actor[S.active];
  if (player.then?.daily) { player.then = null; player.target = null; }
  if (player.daily && player.leaving) { player.target = null; player.run = false; }
  player.daily = null;
  Object.assign(actor[S.active], { asleep: false, trip: null, leaving: false });
  if (introOpen || inTutorial()) return; // 開場和教學時先乖乖待著
  if (c.away) return awayLife(k, c); // 他人在外面
  if (S.asleep) return;
  // 不在同一間房時畫面不會更新它，動作到時間要在這裡結束，不然會一直卡著
  if (a.until && performance.now() > a.until) { a.until = 0; a.act = 'idle'; }
  if (!a.until && a.bathroomAction) { a.bathroomAction = false; a.jump = null; }
  yieldBathroom();
  if (a.asleep) rest(k, 1 / 3600); // 照作息睡覺也會回精力／靈感
  const slot = chooseRoutine(c, a, plan(k), now, room() === 'bath');
  const bathroom = slot.where === 'bath';
  if (c.room !== 'bath' && c.room === room() && mode === 'home') d.togetherSince ||= now; else d.togetherSince = 0;
  if (d.lastSlot !== slot.doing + slot.where) {
    d.lastSlot = slot.doing + slot.where;
    d.nextAct = now + (slot.need ? 0 : 2000);
    d.recorded = null;
    if (slot.need || slot.doing === 'sleep') d.visitUntil = 0;
  }
  if (slot.need || slot.doing === 'sleep') a.trip = null;
  // 正在照顧自己的時候不臨時改去串門子。
  if (!slot.need && now > d.visitUntil + 60000 && slot.doing !== 'sleep' && c.room !== room() && Math.random() < .012) d.visitUntil = now + 25000;
  // 偶爾想出門：先走到客廳，再從畫面邊走出去
  if (!wanderTime() || bathroom) a.trip = null;
  l.tripAt ??= now + 60000;
  if (!a.trip && now > l.tripAt && !slot.need && !a.asleep && !a.until && wanderTime() && WANDER_PLACES[k][slot.doing] && Math.random() < WANDER.chance) a.trip = oneOf(WANDER_PLACES[k][slot.doing]);
  if (a.trip && c.room === 'living' && !a.until && !(d.togetherSince && now - d.togetherSince < LINGER)) {
    if (c.room !== room() || mode !== 'home') return startTrip(k, a.trip);
    a.leaving = true;
    if (Math.abs(a.x - 4) > 2) { Object.assign(a, { target: 4, run: true, next: performance.now() + 5000 }); return; }
    return startTrip(k, a.trip);
  }
  const goal = slot.need ? slot.where : a.trip ? 'living' : now < d.visitUntil && room() !== 'bath' ? room()
    : slot.where;
  d.goal = goal;
  d.doing = goal !== slot.where ? 'visit' : slot.doing;
  if (a.climb) return;
  if (a.then?.daily && (c.room !== goal || c.room !== room() || mode !== 'home' || bathroom || slot.doing === 'eat')) {
    a.then = null; a.target = null;
  }
  const awake = a.awakeUntil > now; // 剛被叫醒
  a.asleep = !awake && slot.doing === 'sleep' && c.room === slot.where && !!bedIn(c.room);
  if (a.asleep && d.recorded !== 'sleep') {
    diary(k, oneOf(DIARY_LINES[k].sleep)); d.recorded = 'sleep';
  }
  if (!awake && slot.doing === 'sleep' && c.room === slot.where && !a.asleep && !a.until) act(k, 'sick', 3000); // 沒有床
  if (c.room === goal && !a.trip) a.leaving = false;
  if (c.room !== goal) {
    if (now > d.nextStep && !a.until && (slot.need || !(d.togetherSince && now - d.togetherSince < LINGER))) {
      const [side, to] = nextRoom(c.room, goal);
      const stairs = (side === 'up' || side === 'down') && c.room === room() && mode === 'home';
      if (c.room === room() && mode === 'home') { // 你看得到他：先走到樓梯口或門邊，不要原地不見
        const edge = stairs ? 64 : side === 'left' ? 4 : 124;
        if (!a.leaving) { a.leaving = true; toast(`${CHARS[k].name}去${ROOMS[to].short}了`); }
        if (Math.abs(a.x - edge) > 2) { Object.assign(a, { target: edge, run: !stairs, next: performance.now() + 5000 }); return; }
      }
      a.leaving = false;
      if (stairs) { // 先讓你看到他走上／走下樓梯
        climb(k, [a.x, FLOOR], side === 'up' ? [64, STAIR.end] : [64, 144], side === 'up'); d.nextStep = now + 4000;
        return setTimeout(() => { c.room = to; a.climb = null; a.x = 64; save(); }, climbMs(side === 'up'));
      }
      c.room = to; d.nextStep = now + 4000; save();
      if (to === room() && mode === 'home') comeIn(k, side); // 走進你這間才需要跑給你看
      else Object.assign(a, { x: 64, target: null, run: false });
    }
  } else if (bathroom && !a.until) {
    a.bathroomAction = true;
    a.nextBathroom = now + 60000;
    startDailyAction(k, slot.doing);
  } else if (now >= a.nextSnack && !slot.need && slot.doing !== 'sleep' && !a.until && !a.asleep && !a.trip && !a.then && EAT_ROOMS.includes(c.room) && c.room === room() && mode === 'home') {
    a.nextSnack = now + minutes(SNACK.gap); // 等到你看得到才吃
    d.nextAct = now + 15000;
    startDailyAction(k, 'eat');
  } else if (now >= d.nextAct && !a.until && !a.asleep && !a.trip && !a.then && c.room === slot.where && slot.doing !== 'sleep') {
    // 起床只伸展一次，工作與料理之間留時間走動。
    d.nextAct = slot.doing === 'wake' ? Infinity : now + 15000 + Math.random() * 15000;
    runRoutine(k, slot);
  }
  if (!slot.need && !a.leaving && !a.then && mode === 'home' && room() !== 'bath' && inRoom().length === 2 && now > nextMeet && !a.trip &&!a.asleep && !actor.daibai.until && !actor.maru.until && !actor.daibai.run && !actor.maru.run) {
    startDuo(oneOf(Object.keys(DUOS).filter(id => id !== 'snack' && !duoBlocked(id))), false);
  }
}

function rest(who, hours) {
  const c = S.chars[who];
  c.sleep = clamp((c.sleep || 0) + 25 * hours);
  if ('energy' in c) c.energy = clamp(c.energy + 20 * hours);
  if ('inspiration' in c) c.inspiration = clamp(c.inspiration + 15 * hours);
}
// 離開一陣子回來：補寫這段時間的日記，讓兩隻出現在該在的地方
function catchUp() {
  const l = life(), now = Date.now(), away = now - l.seen;
  if (away < 1800000) return;
  for (let t = Math.max(l.seen, now - 86400000) + 3600000; t < now; t += 3600000) {
    for (const who of Object.keys(CHARS)) {
      const at = new Date(t), before = plan(who, new Date(t - 3600000)), slot = plan(who, at), lines = DIARY_LINES[who][slot.doing];
      if (lines && !['bath', 'eat'].includes(slot.doing) && before.doing !== slot.doing) diary(who, oneOf(lines), t);
      if (slot.doing === 'sleep' && !S.asleep && bedIn(OWN_ROOM[who])) rest(who, 1);
    }
  }
  for (const who of Object.keys(CHARS)) { const where = plan(who).where; S.chars[who].room = where === 'bath' ? 'living' : where; delete S.chars[who].away; }
  l.seen = now;
}

// ----- 畫面上的小符號 -----
function pixelZ(x, y, n) { // 咖啡色線條的像素 Z，外面包一圈白，晚上也看得到
  const dots = [];
  for (let i = 0; i < n; i++) dots.push([i, 0], [n - 1 - i, i], [i, n - 1]);
  ctx.fillStyle = '#fff'; for (const [a, b] of dots) ctx.fillRect(x + a - 1, y + b - 1, 3, 3);
  ctx.fillStyle = '#6a3e2e'; for (const [a, b] of dots) ctx.fillRect(x + a, y + b, 1, 1);
}
const drawLife = gameAction(function (now) {
  const who = other(), a = actor[who], action = a.daily?.action;
  if (action && action.since === a.since && now < a.until && inRoom().includes(who)) {
    const draw = DAILY_ACTIONS[action.id].draw;
    if (draw) { ctx.save(); try { draw(who, a, now - a.since); } finally { ctx.restore(); } }
  }
  for (const k of inRoom()) if (actor[k].act === 'sleep' && !actor[k].changing) { // 換睡衣中還沒躺下
    const bed = bedIn(S.chars[k].room), spot = bed && bedSpot(bed, k); // 跟 drawActor 同一個位置
    const x = Math.round(bed ? spot.x : actor[k].x), feet = bed ? spot.feet : FLOOR;
    for (let i = 0; i < 3; i++) { // 從頭頂往上飄，越飄越大
      const t = (now / 2800 + i / 3) % 1, n = 3 + Math.floor(t * 3);
      pixelZ(Math.round(x - 6 + t * 12), Math.round(feet - 34 - t * 20), n);
    }
  }
  if (!duo || now > duo.until || inRoom().length < 2 || duoParts(now)) return; // 分層動畫自己帶符號
  const y = Math.round(62 - Math.abs(Math.sin((now - duo.start) / 260)) * 8), icon = DUOS[duo.id].icon;
  const up = y - 8; // 丸丸的頭比較高，符號再往上一點
  if (icon === 'heart') { spr('vfx_heart', 60, up); spr('vfx_heart_s', 71, up + 4 - Math.floor(now / 260) % 2); }
  else if (icon === 'star') { spr('vfx_star', 57, up - 3); spr('vfx_spark', 46, up + 1, now / 120, 4); spr('vfx_spark', 69, up - 6, now / 120 + 2, 4); }
  else if (icon === 'talk') spr('vfx_talk', 54, up - 4, now / 300, 3);
  else if (icon === 'ball') { const t = (now / 500) % 2, x = 48 + (t < 1 ? t : 2 - t) * 26, by = 96 - Math.sin((t % 1) * Math.PI) * 34; spr('prop_ball', x - 2, by - 2, now / 100, 3); }
  else if (icon === 'snack') spr('prop_snack', 57, 96);
  else if (icon === 'moon') spr('vfx_moon', 57, up - 3);
  else spr('vfx_notes', 59, up - 2);
});

// ----- 手機：相簿與日記 -----
// 照片牆：拍立得夾在麻繩上。照片用遊戲裡的房間背景和兩隻的動作拼（圖：tools/draw_album.py）
const ALBUM = {
  hug: ['bg_living', '抱一下就有精神了。'], chat: ['bg_kitchen', '講到忘記時間。'], highfive: ['bg_hall', '啪！手心熱熱的。'],
  play: ['bg_living', '球滾到沙發底下了。'], snack: ['bg_kitchen', '最後一口讓給你。'], sofa: ['bg_living', '不小心一起睡著了。'], night: ['bg_maru_room', '晚安，明天見。'],
};
const PW = 76, PH = 54; // 照片本身的大小（原圖點數）
function albumPhoto(id, zoom) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), d = DUOS[id];
  c.width = PW; c.height = PH; c.style.width = `${PW * zoom}px`; c.style.height = `${PH * zoom}px`;
  const paint = () => {
    g.clearRect(0, 0, PW, PH); g.imageSmoothingEnabled = false;
    g.drawImage(img(ALBUM[id][0] + '.png'), 26, 62, PW, PH, 0, 0, PW, PH);
    const dx = Math.max(13, Math.min(18, d.gap));
    ['daibai', 'maru'].forEach((who, i) => {
      const f = FRAMES[d.frames[i]][0];
      g.drawImage(img(CHARS[who].sheet), f % 4 * 64, Math.floor(f / 4) * 64, 64, 64, PW / 2 + (i ? dx : -dx) - 32, PH - 62, 64, 64);
    });
  };
  paint();
  for (const n of [ALBUM[id][0] + '.png', CHARS.daibai.sheet, CHARS.maru.sheet]) if (!img(n).complete) img(n).addEventListener('load', paint);
  return c;
}
function openAlbum() {
  if (helpAuto && !inTutorial() && !(S.seenHelp ||= {}).album) { // 第一次打開先說明
    S.seenHelp.album = true; save(); helpPanel('album', 0, openAlbum); return;
  }
  sceneSeen(); // 打開相簿就收掉紅點
  const l = life(), ids = Object.keys(DUOS);
  panel('小窩相簿', []);
  const body = $('panelBody');
  body.className = 'album';
  const make = (parent, tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const u = parseFloat(getComputedStyle($('panel')).getPropertyValue('--u')) || 3;
  const small = Math.max(1, Math.round(u * 2 / 3)), big = Math.max(small + 1, Math.floor(u * 108 / PW));
  const wall = () => {
    body.innerHTML = ''; body.classList.remove('one'); body.scrollTop = 0;
    const count = make(body, 'div', 'center count', `收集了 ${ids.filter(i => l.album[i]).length + Object.keys(sceneAlbum()).length} / ${ids.length + Object.keys(SCENE_LIST).length} 張`);
    let row = null;
    Object.entries(SCENE_LIST).forEach(([id, sc], i) => { // 名場面放最上面（scenes.js）
      if (i % 2 === 0) row = make(body, 'div', 'line');
      const got = sceneAlbum()[id], ready = !got && sc.has(), card = make(row, 'button', 'polaroid' + (got ? '' : ' empty') + (ready ? ' ready' : ''));
      card.type = 'button';
      make(card, 'i', 'clip');
      const photo = make(card, got ? 'canvas' : 'span', got ? '' : 'center blank', got ? '' : ready ? sc.tip : '？');
      Object.assign(photo.style, { width: `${PW * small}px`, height: `${PH * small}px` });
      if (got) {
        photo.width = PW; photo.height = PH;
        const strip = img(sc.strip), paint = () => photo.getContext('2d').drawImage(strip, 3 * 128 + sc.thumb[0], sc.thumb[1], PW, PH, 0, 0, PW, PH);
        if (strip.complete && strip.naturalWidth) paint(); else strip.addEventListener('load', paint);
      }
      make(card, 'b', 'center', got || ready ? sc.name : '？？？');
      card.onclick = () => {
        sfx.tap();
        if (got) return playScene(id);
        count.textContent = sc.hint;
        body.scrollTop = 0;
      };
    });
    ids.forEach((id, i) => {
      if (i % 2 === 0) row = make(body, 'div', 'line');
      const got = l.album[id], d = DUOS[id], card = make(row, 'button', 'polaroid' + (got ? '' : ' empty'));
      card.type = 'button';
      make(card, 'i', 'clip');
      if (got) card.append(albumPhoto(id, small));
      else { const q = make(card, 'span', 'center blank', '？'); q.style.width = `${PW * small}px`; q.style.height = `${PH * small}px`; }
      make(card, 'b', 'center', got ? d.name : '？？？');
      card.onclick = () => {
        sfx.tap();
        if (got) return one(id);
        count.textContent = d.rooms ? `提示：在${d.rooms.filter(r => ROOMS[r]).map(r => ROOMS[r].short).join('、')}` : '提示：待在同一間房';
        body.scrollTop = 0;
      };
    });
  };
  const one = id => {
    body.innerHTML = ''; body.classList.add('one');
    const card = make(body, 'div', 'polaroid');
    card.append(albumPhoto(id, big));
    const at = new Date(l.album[id]);
    make(card, 'b', 'center', `${DUOS[id].name}　${at.getMonth() + 1}/${at.getDate()}`);
    make(body, 'div', 'center word', ALBUM[id][1]);
    const back = make(body, 'button', 'center back', '回相簿');
    back.type = 'button';
    back.onclick = () => { sfx.tap(); wall(); };
  };
  wall();
}
// 日記只負責排版：把一則整理成 { who, name, time, text }。缺的欄位留空，看不懂的格式整段當內文
function diaryEntry(e) {
  const str = v => (typeof v === 'string' ? v : typeof v === 'number' && isFinite(v) ? String(v) : '');
  const find = v => Object.keys(CHARS).find(k => k === v || CHARS[k].name === v) || '';
  if (typeof e === 'string') {
    const m = e.match(/^\s*(\d{1,2}\/\d{1,2}\s+\d{1,2}:\d{2})\s+([^\s：:]{1,6})\s*[：:]\s*([\s\S]+)$/);
    return m ? { who: find(m[2]), name: m[2], time: m[1], text: m[3] } : { who: '', name: '', time: '', text: e };
  }
  if (!e || typeof e !== 'object') return { who: '', name: '', time: '', text: str(e) };
  const t = new Date(typeof e.t === 'number' || (typeof e.t === 'string' && e.t) ? e.t : NaN), who = find(e.who);
  const time = isNaN(t) ? '' : `${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  return { who, name: who ? CHARS[who].name : str(e.who), time, text: str(e.text) };
}
function openDiary() {
  const list = life().diary, rows = (Array.isArray(list) ? list : []).map(diaryEntry).filter(r => r.text.trim());
  panel('交換日記', []);
  const body = $('panelBody');
  body.className = 'diary';
  const make = (parent, tag, cls, text = '') => { const el = document.createElement(tag); el.className = cls; el.textContent = text; parent.append(el); return el; };
  const page = make(body, 'div', 'diaryPage');
  if (!rows.length) {
    const empty = make(page, 'div', 'diaryEmpty');
    const icon = make(empty, 'i', 'ico');
    icon.style.backgroundImage = `url(${assetUrl('ico_diary.png')})`;
    make(empty, 'span', 'center', '還沒有日記。');
  }
  for (const r of rows) {
    const item = make(page, 'div', 'diaryItem');
    if (r.who) item.dataset.who = r.who;
    if (r.name || r.time) {
      const head = make(item, 'div', 'diaryHead');
      head.dataset.center = 'y'; // 名字靠左、時間靠右，只看上下
      if (r.name) make(head, 'b', 'diaryWho', r.name);
      if (r.time) make(head, 'span', 'diaryTime', r.time);
    }
    make(item, 'div', 'diaryText', r.text).dataset.center = 'off'; // 日記內文靠左讀
  }
  body.scrollTop = 0;
}

catchUp();
setInterval(liveOwnLife, 1000);
