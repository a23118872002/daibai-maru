// ---------- 有需求時的表現：每隔幾秒做一下動作，頭上冒出那一項的圖示 ----------
Object.assign(FRAMES, { needToilet: [38, 40], needFull: [36, 3], needClean: [3, 0], needSleep: [16, 16, 0], needMood: [3, 4] });
Object.assign(FRAME_MS, { needToilet: 140, needFull: 420, needClean: 350, needSleep: 700, needMood: 600 });
const NEEDS = [['toilet', 'needToilet', 'ico_st_toilet'], ['full', 'needFull', 'ico_st_full'], ['clean', 'needClean', 'ico_st_clean'],
  ['sleep', 'needSleep', 'ico_st_sleep'], ['mood', 'needMood', 'ico_st_mood']];
const NEED_EVERY = 6000, NEED_SHOW = 3000;
function needNow(who, now) {
  const list = NEEDS.filter(([key]) => (S.chars[who][key] | 0) < STATUS_LOW);
  if (!list.length) return null;
  const t = now + (who === 'maru' ? NEED_EVERY / 2 : 0); // 兩隻錯開
  return t % NEED_EVERY < NEED_SHOW ? list[Math.floor(t / NEED_EVERY) % list.length] : null;
}
// 頭上的小框：放一個圖示或符號
const MARKS = { // 自己點的符號（1＝畫點）
  dots: ['00000000', '00000000', '00000000', '11011011', '11011011'],
  bang: ['00011000', '00011000', '00011000', '00011000', '00000000', '00011000', '00011000'],
  what: ['00111100', '01100110', '00000110', '00001100', '00011000', '00000000', '00011000'],
  grin: ['00000000', '01000010', '10100101', '00000000', '01111110', '00111100'], // ^ ^ 笑
  squint: ['11000011', '00100100', '11000011', '00000000', '00111100'],          // > <
  wow: ['01100110', '01100110', '00000000', '00011000', '00100100', '00011000'], // 哇
};
// 食物或家具的圖縮進框裡（照實際圖案範圍裁，最多 16 格）
const artBubble = gameAction(function (x, y, name) {
  const i = img(name);
  ctx.fillStyle = '#b08a72'; ctx.fillRect(x + 1, y, 18, 20); ctx.fillRect(x, y + 1, 20, 18); ctx.fillRect(x + 8, y + 19, 3, 3);
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(x + 1, y + 1, 18, 18); ctx.fillRect(x + 9, y + 19, 1, 2);
  if (!(i.complete && i.naturalWidth)) return;
  const [bx, by, w, h] = boundsOf(name, i), k = Math.min(1, 16 / Math.max(w, h));
  const dw = Math.round(w * k), dh = Math.round(h * k);
  ctx.drawImage(i, bx, by, w, h, x + 10 - (dw >> 1), y + 10 - (dh >> 1), dw, dh);
});
const headBubble = gameAction(function (x, y, what) {
  ctx.fillStyle = '#b08a72'; ctx.fillRect(x + 1, y, 12, 14); ctx.fillRect(x, y + 1, 14, 12); ctx.fillRect(x + 5, y + 13, 3, 3);
  ctx.fillStyle = '#fffaf0'; ctx.fillRect(x + 1, y + 1, 12, 12); ctx.fillRect(x + 6, y + 13, 1, 2);
  const mark = MARKS[what];
  if (!mark) return spr(what, x + 1, y + 1);
  ctx.fillStyle = '#7e5242'; // 一般咖啡色
  mark.forEach((row, j) => [...row].forEach((v, i) => v === '1' && ctx.fillRect(x + 3 + i, y + 3 + j + (8 - mark.length >> 1), 1, 1)));
});
const bubbleX = who => Math.max(2, Math.min(112, Math.round(actor[who].x) - 7));

// ---------- 兩隻在同一間房時，偶爾面對面聊一下（只出符號，沒有文字） ----------
FRAMES.chatting = [10, 10]; // 10＝兩腳放平那格（8、9 是走路抬腳）
const FACES_TALK = ['ico_st_mood', 'ico_st_spark', 'ico_st_full', 'dots', 'bang', 'grin', 'squint', 'wow']; // 問號少出現（使用者）
// 聊什麼：吃的、房間裡的東西、或一個表情
function topic() {
  const r = Math.random(), one = list => list[Math.random() * list.length | 0];
  if (r < .2) return `food_${one(Object.keys(FOODS))}.png`;
  if (r < .35) return `food_raw_${one(Object.keys(INGREDIENTS))}.png`; // 食材
  const things = S.rooms[room()].map(it => it.id);
  if (r < .55 && things.length) return `furn_${one(things)}.png`;
  if (r < .72) return `acc_${one(Object.keys(ACCESSORIES).filter(id => id !== 'wings' && id !== 'butterfly'))}.png`; // 飾品
  return one(FACES_TALK);
}
const CHAT_TURN = 1300;
let pairChat = null, nextPairChat = performance.now() + 4000;
const calm = who => !actor[who].climb && !actor[who].asleep && ['idle', 'hungry', 'sick', 'sit', 'phone', 'chatting'].includes(actor[who].act);
const onFloor = who => !actor[who].use && (actor[who].depth || 0) < 5; // 坐在沙發上不要站著講話，看起來像踩上去
function canChat() {
  return !S.asleep && together() && !acting() && !held && calm('daibai') && calm('maru') && onFloor('daibai') && onFloor('maru') && Math.abs(actor.daibai.x - actor.maru.x) >= 20;
}
function stopChat(now) {
  for (const who of ['daibai', 'maru']) if (actor[who].act === 'chatting') { actor[who].act = 'idle'; actor[who].until = 0; }
  pairChat = null; nextPairChat = now + 8000 + Math.random() * 8000;
}
function stepChat(now) {
  if (!pairChat) {
    if (now < nextPairChat || !canChat() || talkBusy(Date.now())) return;
    const first = Math.random() < .5 ? 'daibai' : 'maru', turns = 4 + (Math.random() * 3 | 0);
    let last = '';
    pairChat = { start: now, room: room(), turns: Array.from({ length: turns }, (_, i) => {
      let next = topic();
      for (let n = 0; next === last && n < 5; n++) next = topic();
      last = next;
      return { who: i % 2 ? (first === 'daibai' ? 'maru' : 'daibai') : first, what: last };
    }) };
  }
  const turn = Math.floor((now - pairChat.start) / CHAT_TURN);
  if (turn >= pairChat.turns.length || room() !== pairChat.room || !canChat()) return stopChat(now);
  for (const who of ['daibai', 'maru']) {
    const a = actor[who], mate = actor[who === 'daibai' ? 'maru' : 'daibai'];
    Object.assign(a, { act: 'chatting', target: null, until: now + 200, flip: mate.x > a.x, since: 0 });
  }
  saying.next = selfSay.next = Date.now() + 2500; // 聊天時不冒文字
}


drawActor.around(drawCalm => (who, now) => {
  stepChat(now);
  const a = actor[who];
  if (pairChat && a.act === 'chatting') {
    const t = now - pairChat.start, turn = pairChat.turns[Math.floor(t / CHAT_TURN)];
    drawCalm(who, now);
    if (turn?.who === who && t % CHAT_TURN > 150) {
      const up = t % CHAT_TURN < 300 ? 1 : 0;
      if (turn.what.endsWith('.png')) artBubble(bubbleX(who) - 3, FLOOR - 78 - up - Math.round(actor[who].depth || 0), turn.what);
      else headBubble(bubbleX(who), FLOOR - 70 - up - Math.round(actor[who].depth || 0), turn.what);
    }
    return;
  }
  const need = mode === 'home' && !S.asleep && !a.climb && ['idle', 'hungry', 'sick'].includes(a.act) && needNow(who, now);
  if (!need) return drawCalm(who, now);
  const was = a.act, since = a.since, [, pose, icon] = need;
  a.act = pose; a.since = 0;
  drawCalm(who, now);
  a.act = was; a.since = since;
  headBubble(bubbleX(who), FLOOR - 68 - Math.round(actor[who].depth || 0) + (Math.floor(now / 300) % 2), icon);
});
