// ---------- 離線 AI：每日作息、雙人互動、小心願、相簿與日記、圓滾滾 ----------

// 作息表：[幾點開始, 做什麼, 在哪裡]。想改他們的一天，改這裡就好
const SCHEDULE = {
  daibai: [[0, 'sleep', 'studio'], [7, 'wake', 'studio'], [8, 'eat', 'kitchen'], [9, 'cook', 'kitchen'], [11, 'rest', 'hall'], [12, 'eat', 'living'],
    [13, 'play', 'living'], [15, 'cook', 'kitchen'], [17, 'rest', 'living'], [19, 'eat', 'kitchen'], [20, 'bath', 'bath'], [21, 'rest', 'living'], [22, 'sleep', 'studio']],
  maru: [[0, 'sleep', 'bakery'], [8, 'wake', 'bakery'], [9, 'eat', 'kitchen'], [10, 'work', 'bakery'], [12, 'eat', 'living'], [13, 'rest', 'living'],
    [15, 'work', 'bakery'], [18, 'play', 'living'], [19, 'eat', 'kitchen'], [20, 'rest', 'hall'], [21, 'bath', 'bath'], [22, 'rest', 'bakery'], [23, 'sleep', 'bakery']],
};
const DOING = { sleep: '睡覺', wake: '剛起床', eat: '吃東西', cook: '做點心', work: '趕稿', rest: '發呆休息', play: '玩耍', bath: '泡澡' };
const DIARY_LINES = {
  daibai: { wake: ['起床第一件事是伸懶腰。'], eat: ['吃了飯，肚子暖暖的。'], cook: ['研究新的點心口味。', '烤了一盤，香味跑滿整間屋子。'], rest: ['看著窗外發呆了好久。'], play: ['追著皮球跑了一圈。'], bath: ['泡澡時跟小鴨鴨聊天。'], sleep: ['鑽進被窩睡著了。'] },
  maru: { wake: ['賴床了五分鐘……又五分鐘。'], eat: ['偷偷多吃了一口。'], work: ['趕稿中，客戶說想要「再可愛一點」。', '畫到一半靈感來了！'], rest: ['躺著想下一張圖。'], play: ['蹦蹦跳跳玩了好久。'], bath: ['把泡泡堆在雞冠上。'], sleep: ['抱著枕頭睡著了。'] },
};

// 雙人互動。frames：[大白, 丸丸] 用哪個表情；畫好 assets/duo_名稱.png（每格 128×64）就自動換成你的圖
const DUOS = {
  hug:      { name: '貼貼', gap: 9, frames: ['shy', 'happy'], icon: 'heart' },
  chat:     { name: '聊天', gap: 18, frames: ['happy', 'idle'], icon: 'talk' },
  highfive: { name: '擊掌', gap: 13, frames: ['happy', 'happy'], icon: 'star' },
  play:     { name: '一起玩球', gap: 24, frames: ['happy', 'surprised'], icon: 'ball', rooms: ['living', 'hall', 'studio', 'bakery'] },
  snack:    { name: '分享點心', gap: 14, frames: ['eat', 'eat'], icon: 'snack', rooms: EAT_ROOMS },
  sofa:     { name: '窩在一起休息', gap: 10, frames: ['sleep', 'shy'], icon: 'note', rooms: ['living'] },
  night:    { name: '睡前說晚安', gap: 12, frames: ['shy', 'sleep'], icon: 'moon', rooms: ['studio', 'bakery'], hours: [20, 6] },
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
const wishPending = who => (life().wishDone[who] === today_() ? null : wishOf(who));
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
function startDuo(id, manual) {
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
  const d = DUOS[id], l = life(), ms = 3200;
  nextMeet = Date.now() + 25000 + Math.random() * 20000;
  actor.daibai.x = 64 - d.gap; actor.maru.x = 64 + d.gap;
  actor.daibai.asleep = actor.maru.asleep = false;
  act('daibai', d.frames[0], ms); act('maru', d.frames[1], ms);
  duo = { id, until: performance.now() + ms, start: performance.now() };
  sfx.poke();
  if (S.camera && !l.album[id]) { // 有相機才拍得下名場面
    l.album[id] = Date.now(); S.gold += DUO_REWARD; sfx.coin();
    toast(`解鎖名場面「${d.name}」！+${DUO_REWARD} G`); diary('daibai', `第一次和丸丸「${d.name}」。`);
  } else {
    if (Date.now() - (l.duoAt[id] || 0) > 600000) { for (const k of Object.keys(CHARS)) add(k, 'mood', 5); toast(`${d.name}！心情 +5`); l.duoAt[id] = Date.now(); }
    else if (manual) toast(`${d.name}！`);
  }
  if (manual) { wishDone(S.active, id); wishDone(other(), id); }
  save(); ui();
}
function duoMenu() {
  panel('雙人互動', Object.entries(DUOS).map(([id, d]) => [d.name + (!S.camera || life().album[id] ? '' : ' ✨'), () => startDuo(id, true), duoBlocked(id)]), S.camera ? '✨ 代表相簿裡還沒有' : '');
}
// 使用者畫的雙人動畫；有畫才回傳
let duoArt = () => // grab.js 抓角色時會暫停雙人圖
  duo && performance.now() < duo.until && room() && inRoom().length === 2 ? optional(`duo_${duo.id}.png`) : null;

// ----- 另一隻自己過日子 -----
let nextStep = 0, nextAct = 0, visitUntil = 0, lastSlot = '', togetherSince = 0;
const LINGER = 15000; // 在同一間房碰面後至少多待這麼久才離開
function nextRoom(from, to) { // 沿著房門和樓梯走，一次走一間
  const queue = [[from, []]], seen = new Set([from]);
  while (queue.length) {
    const [at, path] = queue.shift();
    if (at === to) return path[0];
    for (const [side, next] of Object.entries(EXITS[at])) if (!seen.has(next)) { seen.add(next); queue.push([next, [...path, [side, next]]]); }
  }
}
const TOILET_INTERVAL = 4 * 60 * 60 * 1000;
function yieldBathroom() {
  const a = actor[other()];
  if (room() !== 'bath' || !a.bathroomAction) return;
  Object.assign(a, { bathroomAction: false, act: 'idle', until: 0, jump: null });
}

function liveOwnLife() {
  const l = life(), k = other(), c = S.chars[k], a = actor[k], now = Date.now();
  l.seen = now;
  actor[S.active].asleep = false;
  if (c.away) return; // 牠人在外面，等你切回去
  if (introOpen || inTutorial()) return; // 開場和教學時先乖乖待著
  if (S.asleep) return;
  // 不在同一間房時畫面不會更新它，動作到時間要在這裡結束，不然會一直卡著
  if (a.until && performance.now() > a.until) { a.until = 0; a.act = 'idle'; }
  if (!a.until) a.bathroomAction = false;
  yieldBathroom();
  if (a.asleep) rest(k, 1 / 3600); // 照作息睡覺也會回精力／靈感
  const slot = plan(k);
  if (c.room === room() && mode === 'home') togetherSince ||= now; else togetherSince = 0;
  if (lastSlot !== k + slot.doing + slot.where) {
    lastSlot = k + slot.doing + slot.where; nextStep = 0; nextAct = now + 2000;
    const lines = DIARY_LINES[k][slot.doing];
    if (lines && !(l.diary[0] && l.diary[0].who === k && lines.includes(l.diary[0].text))) diary(k, oneOf(lines));
  }
  // 偶爾跑來找你
  if (now > visitUntil + 60000 && slot.doing !== 'sleep' && slot.doing !== 'bath' && c.room !== room() && Math.random() < .012) visitUntil = now + 25000;
  c.lastToilet ??= now;
  const needsToilet = (c.toilet | 0) < 45 || now - c.lastToilet >= TOILET_INTERVAL;
  const needsBath = slot.doing === 'bath' && c.clean < 60;
  const bathroom = room() !== 'bath' && !a.asleep && now >= (a.nextBathroom || 0)
    && (needsToilet ? 'toilet' : needsBath ? 'tub' : false);
  const goal = bathroom ? 'bath' : now < visitUntil && room() !== 'bath' ? room()
    : slot.where === 'bath' ? 'living' : slot.where;
  const awake = a.awakeUntil > now; // 剛被叫醒
  a.asleep = !awake && slot.doing === 'sleep' && c.room === slot.where && !!bedIn(c.room);
  if (!awake && slot.doing === 'sleep' && c.room === slot.where && !a.asleep && !a.until) act(k, 'sick', 3000); // 沒有床
  if (c.room === goal) a.leaving = false;
  if (c.room !== goal) {
    if (now > nextStep && !a.until && !(togetherSince && now - togetherSince < LINGER)) {
      const [side, to] = nextRoom(c.room, goal);
      const stairs = (side === 'up' || side === 'down') && c.room === room() && mode === 'home';
      if (c.room === room() && mode === 'home') { // 你看得到牠：先走到樓梯口或門邊，不要原地不見
        const edge = stairs ? 64 : side === 'left' ? 4 : 124;
        if (!a.leaving) { a.leaving = true; toast(`${CHARS[k].name}去${ROOMS[to].short}了`); }
        if (Math.abs(a.x - edge) > 2) { Object.assign(a, { target: edge, run: !stairs, next: performance.now() + 5000 }); return; }
      }
      a.leaving = false;
      if (stairs) { // 先讓你看到牠走上／走下樓梯
        climb(k, [a.x, FLOOR], side === 'up' ? [64, STAIR.end] : [64, 144], side === 'up'); nextStep = now + 4000;
        return setTimeout(() => { c.room = to; a.climb = null; a.x = 64; save(); }, climbMs(side === 'up'));
      }
      c.room = to; nextStep = now + 4000; save();
      if (to === room() && mode === 'home') comeIn(k, side); // 走進你這間才需要跑給你看
      else Object.assign(a, { x: 64, target: null, run: false });
    }
  } else if (bathroom && !a.until) {
    a.bathroomAction = true;
    a.nextBathroom = now + 60000;
    if (bathroom === 'toilet') useToilet(k);
    else {
      add(k, 'clean', 100);
      act(k, 'bath', 4000);
    }
    save();
  } else if (now > nextAct && !a.until && !a.asleep && c.room === slot.where) {
    nextAct = now + 9000 + Math.random() * 9000;
    if (slot.doing === 'cook') { Object.assign(a, station('kitchen', 'oven')); act(k, 'work', 5000); }
    else if (slot.doing === 'work') {
      if (k === 'maru' && deskRoom() === c.room) { sitDown(); a.until = now + 6000; } // 坐到書桌電腦後面
      else act(k, 'work', 6000);
    }
    else if (slot.doing === 'eat') eat(k, 'bento');
    else if (slot.doing === 'play') act(k, 'happy', 2500);
    else if (slot.doing === 'wake') act(k, 'surprised', 1500);
    else if (S.rooms[c.room].some(i => i.id === 'tv')) watchTV(k);
    else act(k, oneOf(['sit', 'phone', 'sit']), 4000);
  }
  if (mode === 'home' && room() !== 'bath' && inRoom().length === 2 && now > nextMeet && !a.asleep && !actor.daibai.until && !actor.maru.until && !actor.daibai.run && !actor.maru.run) {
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
      if (lines && before.doing !== slot.doing) diary(who, oneOf(lines), t);
      if (slot.doing === 'sleep' && !S.asleep && bedIn(OWN_ROOM[who])) rest(who, 1);
    }
  }
  for (const who of Object.keys(CHARS)) { S.chars[who].room = plan(who).where; delete S.chars[who].away; }
  l.seen = now;
}

// ----- 畫面上的小符號 -----
function pixelZ(x, y, n) { // 咖啡色線條的像素 Z，外面包一圈白，晚上也看得到
  const dots = [];
  for (let i = 0; i < n; i++) dots.push([i, 0], [n - 1 - i, i], [i, n - 1]);
  ctx.fillStyle = '#fff'; for (const [a, b] of dots) ctx.fillRect(x + a - 1, y + b - 1, 3, 3);
  ctx.fillStyle = '#622818'; for (const [a, b] of dots) ctx.fillRect(x + a, y + b, 1, 1);
}
function drawLife(now) {
  for (const k of inRoom()) if (actor[k].act === 'sleep') {
    const bed = bedIn(S.chars[k].room), box = bed && furnBox(bed); // 跟 drawActor 同一個位置
    const x = Math.round(bed ? box.x + box.size / 2 : actor[k].x), feet = bed ? Math.round(box.y + box.size - 6) : FLOOR;
    for (let i = 0; i < 3; i++) { // 從頭頂往上飄，越飄越大
      const t = (now / 2800 + i / 3) % 1, n = 3 + Math.floor(t * 3);
      pixelZ(Math.round(x - 6 + t * 12), Math.round(feet - 34 - t * 20), n);
    }
  }
  if (!duo || now > duo.until || inRoom().length < 2) return;
  const y = Math.round(62 - Math.abs(Math.sin((now - duo.start) / 260)) * 8), icon = DUOS[duo.id].icon;
  const box = (x, yy, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, yy, w, h); };
  if (icon === 'heart') for (const [dx, dy, w] of [[1, 0, 2], [4, 0, 2], [0, 1, 7], [0, 2, 7], [1, 3, 5], [2, 4, 3], [3, 5, 1]]) box(61 + dx, y + dy, w, 1, '#e8607a');
  else if (icon === 'star') { box(62, y - 3, 4, 10, '#ffd65a'); box(59, y, 10, 4, '#ffd65a'); }
  else if (icon === 'talk') for (let i = 0; i < 3; i++) box(57 + i * 6, y + (Math.floor(now / 300) % 3 === i ? -2 : 0), 3, 3, '#6a5a8a');
  else if (icon === 'ball') { const t = (now / 500) % 2, x = Math.round(48 + (t < 1 ? t : 2 - t) * 26), by = Math.round(96 - Math.sin((t % 1) * Math.PI) * 34); box(x, by + 1, 7, 5, '#f06e78'); box(x + 1, by, 5, 7, '#f06e78'); box(x + 1, by + 3, 5, 1, '#fff'); }
  else if (icon === 'snack') { box(59, 98, 10, 6, '#e8b068'); box(60, 96, 8, 2, '#f6a8b8'); box(63, 94, 2, 2, '#d0485a'); }
  else if (icon === 'moon') { box(61, y - 2, 6, 8, '#ffe08a'); box(59, y, 10, 4, '#ffe08a'); box(64, y - 2, 5, 5, '#6a5a8a'); }
  else { box(62, y + 4, 4, 3, '#6a4a8a'); box(65, y - 4, 1, 9, '#6a4a8a'); box(65, y - 4, 4, 2, '#6a4a8a'); }
}

// ----- 手機：相簿與日記 -----
function openAlbum() {
  const l = life(), ids = Object.keys(DUOS);
  panel('軟綿小窩相簿', [], `已收集 ${ids.filter(i => l.album[i]).length} / ${ids.length}<br><br>` + ids.map(id => {
    const d = DUOS[id], at = l.album[id];
    return at ? `📷 <b>${d.name}</b>　${new Date(at).toLocaleDateString('zh-TW')}` : `❔ ？？？　<small>${d.rooms ? `提示：${d.rooms.map(r => ROOMS[r].short).join('、')}` : '提示：待在同一間房'}</small>`;
  }).join('<br>'));
}
function openDiary() {
  const rows = life().diary.map(e => {
    const t = new Date(e.t);
    return `<small>${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}</small> <b>${CHARS[e.who].name}</b>：${e.text}`;
  });
  panel('交換日記', [], rows.length ? rows.join('<br>') : '還沒有日記。');
}

catchUp();
setInterval(liveOwnLife, 1000);
