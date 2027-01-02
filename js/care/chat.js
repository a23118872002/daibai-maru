// ---------- 兩隻都會自己說話（台詞在 lines.js） ----------
function placePool() {
  if (mode === 'home' || mode === 'cook') return mode === 'cook' ? 'kitchen' : room() === 'bakery' ? 'maruroom' : room(); // 房間 bakery 是丸丸房，別和麵包屋的台詞混在一起
  if (mode === 'door') return 'porch';
  if (mode === 'out') return PLACES[place]?.id === 'home' ? 'porch' : PLACES[place]?.id;
  if (mode === 'shop' || mode === 'store') return inside;
  return null;
}

const OUTDOOR = ['yard', 'park', 'porch'];
const said = { daibai: [], maru: [] }; // 最近說過的，盡量不重複
const chance = p => Math.random() < p;
const ALONE = /靜悄悄|好安靜/; // 一個人待著才會說的話
const sameRoom = () => mode === 'home' && !isAway(other()) && S.chars[other()].room === room(); // 兩隻在同一間房
const freshLine = gameAction(function (who, lists) {
  const pair = sameRoom(), all = lists.flat().filter(t => t && !(pair && ALONE.test(t)));
  if (!all.length) return null;
  const used = said[who];
  let left = all.filter(t => !used.includes(t));
  if (!left.length) left = [all.sort((x, y) => used.indexOf(x) - used.indexOf(y))[0]]; // 都說過了：挑最久以前那句
  return left[Math.random() * left.length | 0];
});
function needKeys(who) {
  const c = S.chars[who], n = k => c[k] | 0, keys = [];
  let urgent = false;
  const add = (key, v, low, mid) => { if (v < low) { keys.push(key + '2'); urgent = true; } else if (v < mid) keys.push(key + '1'); };
  add('toilet', n('toilet'), 30, 50); add('full', n('full'), 25, 45); add('clean', n('clean'), 25, 45);
  add('sleep', n('sleep'), 25, 45); add('mood', n('mood'), 25, 45); add('tired', n(CHARS[who].fourth[0]), 25, 40);
  return { keys, urgent };
}
const pickLine = gameAction(function (who) {
  if (actor[who].asleep) return null;
  const c = S.chars[who], now = new Date(), h = now.getHours(), { keys, urgent } = needKeys(who);
  if (keys.length && (urgent || chance(.6))) return freshLine(who, keys.map(k => NEED_LINES[k][who]));
  const act = actor[who].act;
  if (ACT_LINES[act] && chance(.7)) return freshLine(who, [ACT_LINES[act][who]]);
  const loc = placePool(), night = isNight(), here = PLACE_LINES[loc];
  const time = h < 5 || h >= 23 ? 'late' : h < 11 ? 'morning' : h < 14 ? 'noon' : h < 17 ? 'afternoon' : h < 19 ? 'evening' : 'night';
  const lists = [], put = (weight, list) => { if (list?.length) lists.push([weight, list]); };
  put(4, IDLE_LINES[who]);
  if (here) put(5, [...here.any[who], ...((night ? here.night : here.day)?.[who] || [])]);
  put(2, TIME_LINES[time][who]);
  put(2, SEASON_LINES[season(now.getMonth() + 1)][OUTDOOR.includes(loc) ? 'out' : 'in'][who]);
  for (const key of dateKeys(now)) put(2, DATE_LINES[key][who]);
  put(3, WEATHER_LINES[weatherNow()]?.[who]);
  if (typeof music !== 'undefined' && music && loc === 'living') put(3, MUSIC_LINES[who]);
  if (who === 'maru' && isChubby()) put(1, CHUBBY_LINES[who]);
  if (loc === 'yard' && farm().chicks.length) put(3, CHICKS_HERE_LINES[who]);
  for (const key of ['full', 'mood', 'clean', 'sleep']) if ((c[key] | 0) >= 85) put(.5, GOOD_LINES[key][who]);
  const pair = sameRoom(), unused = lists.filter(([, l]) => l.some(t => !said[who].includes(t) && !(pair && ALONE.test(t)))), from = unused.length ? unused : lists; // 先挑還有沒講過的那幾類
  let r = Math.random() * from.reduce((n, [w]) => n + w, 0);
  const [, list] = from.find(([w]) => (r -= w) < 0) || [0, []];
  return freshLine(who, [list]);
});
// 說出口的才記下來
function remember(who, text) { const u = said[who]; u.push(text); if (u.length > 60) u.shift(); }

// 點家具：會去做動作的（坐、睡、洗澡…）不喊「我要坐了」；只有擺設才偶爾碎念。專屬句子例外。
const FURN_SAY_CHANCE = 0.4;
const FURN_ACTING = new Set(['use', 'tv', 'music', 'toggle']);
let furnWant = null;
const furnSay = gameAction(function (it) {
  furnWant = null;
  const f = CATALOG[it.id] || {};
  const special = FURN_SPECIAL[it.id];
  if (!special && FURN_ACTING.has(f.type)) return;
  if (Math.random() >= FURN_SAY_CHANCE) return;
  const who = S.active;
  const list = (special || FURN_LINES[furnLineTag(it.id)] || FURN_LINES.other)[who];
  if (!list || !list.length) return;
  if (busyScreen()) { furnWant = { who, list, until: Date.now() + 8000 }; return; } // 開了選單：關掉再說
  if (!$('toast').textContent.includes('+')) $('toast').textContent = ''; // 用角色的話回應，不另外跳提示
  replySay(who, list);
});
function furnTalk() {
  if (!furnWant) return;
  const now = Date.now();
  if (now > furnWant.until || furnWant.who !== S.active) { furnWant = null; return; }
  if (hushed() || busyScreen()) return;
  const text = freshLine(furnWant.who, [furnWant.list]);
  saying.who = null; saying.until = 0; $('bubble').hidden = true;
  Object.assign(selfSay, { who: furnWant.who, text, script: true, until: now + 2600, next: now + 10000 });
  remember(furnWant.who, text); furnWant = null;
}

const saying = { who: null, text: '', until: 0, next: Date.now() + 10000 };
const selfSay = { who: null, text: '', until: 0, next: Date.now() + 12000 };

const busyScreen = gameAction(function () {
  return !$('intro')?.hidden || !$('panel')?.hidden || ['phone', 'dress', 'store'].includes(mode);
});

// 畫面上一次只能有一個對話：提示訊息、手機通知出現時，泡泡讓位
function hushed() {
  return noticeOpen();
}
// 正在做活動或開著任何介面：角色和小雞不自己開口
function acting() {
  return busyScreen() || !['home', 'out', 'shop'].includes(mode) || !$('guide').hidden
    || !!outing || jobOpen || (duo && performance.now() < duo.until) || !!held || !!sweeping || !!ball;
}
function talkBusy(now) {
  const gap = 1000; // 一句說完，隔一下才換下一個
  return hushed()
    || now < saying.until + gap || now < selfSay.until + gap
    || (typeof charSay !== 'undefined' && charSay && now < charSay.until + gap)
    || (typeof chickSay !== 'undefined' && chickSay && now < chickSay.until + gap);
}

function showBubble(el, on, xPct, yPct, text) {
  el.hidden = !on;
  if (!on) return;
  el.textContent = text;
  el.dataset.x = String(xPct);
  el.style.top = `${yPct}%`;
}

// 說話的人現在站在畫面哪裡（遊戲格）。對話框每一格都問這裡，角色走了就跟著走
const speakerScreen = gameAction(function (who) {
  if (!who || typeof actor === 'undefined') return { x: 64, y: 57 };
  if (mode === 'shop' && inside === 'park' && typeof PARKWALK !== 'undefined') {
    if (who === S.active) return { x: PARKWALK.screenX(), y: 57 - (61 - PARKWALK.oy) / 1.28 };
    const pal = typeof palNow === 'function' ? palNow() : null;
    if (pal && pal.who === who) return { x: pal.x - Math.round(PARKWALK.cam), y: 57 };
  }
  if (mode === 'out' && typeof outChar !== 'undefined') {
    if (who === S.active) return { x: outChar.ox + 32, y: 57 };
    const pal = typeof palNow === 'function' ? palNow() : null;
    if (pal && pal.who === who) return { x: pal.x, y: 57 };
  }
  if (mode === 'shop' || mode === 'store') {
    if (who === S.active) return { x: 36, y: 57 };
    const pal = typeof palNow === 'function' ? palNow() : null;
    if (pal && pal.who === who) return { x: pal.x, y: 57 };
    return { x: 74, y: 57 };
  }
  const a = actor[who];
  let x = a.x, y = 57 - (mode === 'home' ? (a.depth || 0) / 1.28 : 0);
  if (a.act === 'sleep' && typeof bedIn === 'function') {
    const bed = bedIn(S.chars[who].room), spot = bed && typeof bedSpot === 'function' ? bedSpot(bed, who) : null;
    if (spot) { x = spot.x; y = (spot.feet - 50) / 128 * 100; }
  }
  if (who === 'maru' && typeof move !== 'undefined' && move && move.who === who && move.name === 'crawl') y += 15 / 1.28; // 趴著頭比較低
  if (a.act === 'bath') y = 50;
  return { x, y };
});
function speakerWho(id) {
  if (id === 'talk') return (selfSay.who) || (typeof charSay !== 'undefined' && charSay && Date.now() < charSay.until ? charSay.who : null);
  if (id === 'bubble') return saying.who;
  return null;
}
function headY(who) { return speakerScreen(who).y; }

function chatter() {
  const now = Date.now(), o = other(), me = S.active;
  const farmTalk = typeof charSay !== 'undefined' && charSay && now < charSay.until && charSay.who === me;
  const dozing = who => actor[who].asleep || actor[who].act === 'sleep';
  const quiet = hushed() || acting();
  if (quiet) { // 把隨口聊天收掉；活動裡安排好的台詞（script）照常
    if (saying.who && !saying.script) { saying.who = null; saying.until = now; $('bubble').hidden = true; }
    if (selfSay.who && !selfSay.script) { selfSay.who = null; selfSay.until = now; $('talk').hidden = true; }
  }

  const otherHere = mode === 'home' && !S.asleep && !isAway(o) && S.chars[o].room === room() && !dozing(o) && !busyScreen();
  const parkFriend = mode === 'shop' && inside === 'park' && typeof friendAt === 'function' && friendAt('park');
  const keepBubble = saying.who && (otherHere || parkFriend || saying.script);
  if (!keepBubble || (saying.who && saying.who !== o && !parkFriend)) { saying.who = null; $('bubble').hidden = true; }
  if (otherHere && !quiet && now > saying.next && !talkBusy(now)) {
    const text = pickLine(o);
    if (text) {
      remember(o, text); saying.who = o; saying.text = text; saying.until = now + 3500; saying.next = now + 22000 + Math.random() * 14000;
      selfSay.next = Math.max(selfSay.next, saying.until + 1200);
    } else saying.next = now + 8000;
  }
  if (saying.who && now > saying.until) { saying.who = null; $('bubble').hidden = true; }
  if (saying.who) { const at = speakerScreen(saying.who); showBubble($('bubble'), true, at.x / 128 * 100, at.y, saying.text); }

  furnTalk();
  const meOk = (selfSay.script || (!S.asleep && !dozing(me))) && !busyScreen() && ['home', 'out', 'shop', 'door', 'cook'].includes(mode);
  if (farmTalk) return;
  if (!meOk || (selfSay.who && selfSay.who !== me)) { selfSay.who = null; $('talk').hidden = true; }
  if (meOk && !quiet && now > selfSay.next && !talkBusy(now)) {
    const text = pickLine(me);
    if (text) {
      remember(me, text); selfSay.who = me; selfSay.script = false; selfSay.text = text; selfSay.until = now + 3500; selfSay.next = now + 24000 + Math.random() * 16000;
      saying.next = Math.max(saying.next, selfSay.until + 1200);
    } else selfSay.next = now + 10000;
  }
  if (selfSay.who && now > selfSay.until) { selfSay.who = null; $('talk').hidden = true; }
  if (selfSay.who) { const at = speakerScreen(selfSay.who); showBubble($('talk'), true, at.x / 128 * 100, at.y, selfSay.text); }
}
addEventListener('DOMContentLoaded', () => setInterval(chatter, 100));

// 提示或通知一出現，泡泡當場收掉（不用等下一次檢查）
addEventListener('DOMContentLoaded', () => {
  // 回應玩家的話（script）不收掉，否則會一閃一閃
  const watch = new MutationObserver(() => { if (hushed()) for (const id of ['bubble', 'talk', 'chickBubble']) if (!(id === 'talk' && selfSay.who && selfSay.script) && !(id === 'bubble' && saying.who && saying.script)) $(id).hidden = true; });
  watch.observe($('toast'), { childList: true });
  for (const id of ['sms', 'bank']) watch.observe($(id), { attributeFilter: ['hidden'] });
});

// 回應玩家的一句話（點角色、點家具）：打斷正在說的閒聊，當場換成這一句
function replySay(who, list) {
  const text = freshLine(who, [list]);
  if (!text) return;
  const until = Date.now() + 2600;
  if (typeof convo !== 'undefined') convo = null;
  pairChat = null;
  saying.who = null; saying.until = 0; $('bubble').hidden = true;
  Object.assign(selfSay, { who: null, until: 0 });
  if (who === S.active) Object.assign(selfSay, { who, text, script: true, until, next: until + 6000 });
  else Object.assign(saying, { who, text, until, next: until + 6000 });
  remember(who, text);
}
