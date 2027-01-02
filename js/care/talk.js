// ---------- 看場合說話：兩隻在一起就一問一答，落單才自言自語（使用者 2026-12-31：不要跳出不合適的話） ----------
// 要改、要加對話就改 TALKS。每組第一欄是「什麼場合」，後面輪流說：d＝大白、m＝丸丸。一句最多 9 個字。
const talkNow = () => {
  const h = new Date().getHours(), here = room(), v = (who, key) => S.chars[who][key] | 0;
  return {
    here, h, v,
    morning: h >= 5 && h < 11, noon: h >= 11 && h < 14, afternoon: h >= 14 && h < 17, evening: h >= 17 && h < 20,
    night: h >= 20 || h < 5, late: h >= 22 || h < 5, day: !isNight(),
    season: season(new Date().getMonth() + 1),
    full: who => v(who, 'full'), sleepy: who => v(who, 'sleep') < 45,
    has: id => S.rooms[here]?.some(it => it.id === id),
  };
};
const T = (when, ...turns) => ({ when, turns: turns.map(t => ({ who: t[0] === 'd' ? 'daibai' : 'maru', text: t.slice(2) })) });
const TALKS = [
  // 肚子餓、想睡、心情、清潔
  T(c => c.full('maru') < 45, 'm:肚子餓了～', 'd:我去煮點東西', 'm:太好了！'),
  T(c => c.full('maru') < 45, 'm:有沒有點心呀', 'd:先吃飯再說'),
  T(c => c.full('daibai') < 45, 'd:肚子扁扁的', 'm:一起去找吃的'),
  T(c => c.sleepy('maru'), 'm:眼皮好重喔', 'd:去瞇一下吧', 'm:一下下就好'),
  T(c => c.sleepy('daibai'), 'd:打個呵欠～', 'm:去躺一下啦'),
  T(c => c.v('maru', 'mood') < 45, 'm:今天悶悶的', 'd:我陪你坐一下', 'm:嗯，好多了'),
  T(c => c.v('daibai', 'mood') < 45, 'd:有點沒精神', 'm:我講笑話給你'),
  T(c => c.v('maru', 'clean') < 45, 'm:我毛亂亂的', 'd:去泡個澡吧'),
  // 時間
  T(c => c.morning, 'd:早安', 'm:早……呼……', 'd:起來吃早餐囉'),
  T(c => c.morning && c.full('maru') < 80, 'd:早餐想吃什麼', 'm:玉米的那種'),
  T(c => c.morning, 'm:今天早班耶', 'd:便當幫你裝好了'),
  T(c => c.noon && c.full('maru') < 80, 'm:午餐時間到！', 'd:再等我一下'),
  T(c => c.afternoon, 'd:休息一下吧', 'm:正合我意'),
  T(c => c.afternoon && c.full('maru') < 80, 'm:想喝珍奶', 'd:改天帶你去喝'),
  T(c => c.evening && c.full('daibai') < 80, 'd:晚餐煮湯好嗎', 'm:好！要加玉米'),
  T(c => c.evening, 'm:下班啦！', 'd:辛苦了，先喝水'),
  T(c => c.night && !c.late, 'm:我在數零錢', 'd:數完就睡喔'),
  T(c => c.late, 'd:很晚了喔', 'm:再玩一下下', 'd:一下下就睡'),
  T(c => c.late, 'm:你還不睡嗎', 'd:等你一起關燈'),
  // 房間
  T(c => c.here === 'living', 'd:今天好悠閒', 'm:賴著不想動'),
  T(c => c.here === 'living' && c.has('spoolsofa'), 'm:線軸沙發好坐', 'd:是舊線軸做的喔'),
  T(c => c.here === 'living' && c.has('table'), 'd:桌子擦乾淨了', 'm:我不會弄髒啦'),
  T(c => c.here === 'living' && c.has('speaker'), 'm:要不要放歌', 'd:小小聲就好'),
  T(c => c.has('plant'), 'd:盆栽長新葉了', 'm:我都沒發現'),
  T(c => c.here === 'kitchen', 'm:今晚吃什麼', 'd:看看冰箱再說', 'm:我幫你看'),
  T(c => c.here === 'kitchen', 'd:幫我拿一下糖', 'm:這顆比我大耶'),
  T(c => c.here === 'kitchen' && c.full('maru') < 80, 'm:試吃交給我', 'd:就知道'),
  T(c => c.here === 'bakery', 'd:今天打工順嗎', 'm:被誇獎了！', 'd:好厲害'),
  T(c => c.here === 'bakery', 'm:我的存錢筒呢', 'd:在枕頭旁邊'),
  T(c => c.here === 'studio', 'm:你的房間好整齊', 'd:隨手收一收而已'),
  T(c => c.here === 'yard' && c.day, 'd:今天天氣真好', 'm:曬得好舒服'),
  T(c => c.here === 'yard' && !c.day, 'm:有星星耶', 'd:坐一下再進去'),
  T(c => c.here === 'yard' && farm().chicks.length, 'd:小雞好有精神', 'm:剛剛還啄我'),
  // 季節
  T(c => c.season === 'spring', 'm:春天好想睡', 'd:泡杯茶給你'),
  T(c => c.season === 'summer', 'm:熱到融化啦', 'd:喝點冰的吧'),
  T(c => c.season === 'autumn', 'd:天氣涼了', 'm:想吃烤地瓜'),
  T(c => c.season === 'winter', 'm:手好冰喔', 'd:煮熱湯給你'),
  T(c => c.season === 'winter', 'd:要多穿一點', 'm:毛夠厚啦'),
  // 閒聊
  T(() => true, 'd:打工忙不忙', 'm:今天發傳單', 'd:發完了嗎', 'm:發到手好痠'),
  T(() => true, 'm:下次做大布丁', 'd:多大？', 'm:跟我一樣大', 'd:鍋子放不下啦'),
  T(() => true, 'm:想出去走走', 'd:等等去公園吧'),
  T(() => true, 'd:襪子少一隻', 'm:不是我拿的', 'd:你頭上那是？'),
  T(() => true, 'm:猜我在想什麼', 'd:吃的？', 'm:被猜到了'),
  T(() => true, 'd:被子曬好了', 'm:晚上會香香的'),
  T(() => true, 'm:幫超市理貨了', 'd:累不累', 'm:搬了大番茄'),
  T(() => true, 'm:老闆送我餅乾', 'd:在哪裡？', 'm:在肚子裡'),
  T(() => true, 'd:存錢要買什麼', 'm:祕密', 'd:是大布丁吧'),
  T(() => true, 'm:如果中大獎', 'd:要做什麼', 'm:買一座玉米田'),
  T(() => true, 'd:猜今天吃什麼', 'm:湯！', 'd:怎麼知道', 'm:看到鍋子了'),
  T(() => true, 'm:我今天超乖', 'd:有什麼事嗎', 'm:想吃點心…'),
  T(() => true, 'd:撿到一顆扣子', 'm:可以當盤子', 'd:好主意'),
  T(c => c.day, 'm:雲好像麻糬', 'd:又餓了吧'),
];
// 剛發生的事：做完了、回來了、走進房間
const AFTER = {
  eat: { maru: [['m:吃飽飽了', 'd:合胃口嗎', 'm:超好吃'], ['m:謝謝招待', 'd:不客氣']], daibai: [['d:今天煮得不錯', 'm:下次還要']] },
  bath: { maru: [['m:洗好香香的', 'd:毛要吹乾喔']], daibai: [['d:泡完好舒服', 'm:毛蓬蓬的耶']] },
  sleep: { maru: [['m:睡得好飽', 'd:那就好']], daibai: [['d:睡醒了', 'm:睡得好嗎']] }, // 什麼時候睡醒都合適
  back: { maru: [['m:我回來了', 'd:歡迎回家']], daibai: [['d:我回來了', 'm:有帶點心嗎', 'd:下次帶給你']] },
};

// 聞得到味道的場合：廚房有人在煮、自己在吃、在賣吃的店裡
const smelling = who => mode === 'cook' || ['diner', 'bakery', 'market'].includes(placePool()) || actor[who].act === 'eat'
  || (mode === 'home' && room() === 'kitchen' && S.chars.daibai.room === 'kitchen' && actor.daibai.act === 'work');
// 落單時的碎念也要合場合：講到睡、吃、飽的句子，狀態對了才說
const suitsNow = (who, text) => {
  const c = S.chars[who], h = new Date().getHours(), late = h >= 21 || h < 8;
  if (/好香(?!香)|香味|聞到|聞起來|聞聞|烤箱好熱|火開/.test(text) && !smelling(who)) return false;
  if (/睡|被窩|呵欠|晚安|眼皮|賴床/.test(text) && !late && (c.sleep | 0) >= 55) return false;
  if (/餓|想吃|點心|咕嚕|嘴饞|肚肚(叫|在)|玉米|宵夜|開飯|珍奶/.test(text) && (c.full | 0) >= 80) return false;
  if (/飽|吃不下/.test(text) && (c.full | 0) < 85) return false;
  if (/陽光|曬|太陽|天氣真好/.test(text) && isNight()) return false;
  // 講到時段的話，只在那個時段說
  if (/早安|早餐|新的一天|早起|早……/.test(text) && !(h >= 5 && h < 11)) return false;
  if (/中午|午餐/.test(text) && !(h >= 11 && h < 14)) return false;
  if (/下午/.test(text) && !(h >= 14 && h < 17)) return false;
  if (/傍晚|晚餐/.test(text) && !(h >= 17 && h < 20)) return false;
  if (/晚安|天黑/.test(text) && !isNight()) return false;
  if (/星星|月亮|晚上|宵夜|熬/.test(text) && !isNight()) return false;
  if (/香香|蓬蓬|清爽|滑溜/.test(text) && (c.clean | 0) < 70) return false;
  if (/打工|上班|老闆|開工/.test(text) && (h >= 23 || h < 7)) return false;
  return true;
};

freshLine.around(anyLine => (who, lists) => anyLine(who, lists.map(l => l.filter(t => t && suitsNow(who, t)))));

const urgentNeed = who => needKeys(who).urgent;
const pairReady = () => mode === 'home' && !S.asleep && together() && !acting() && !held && !pairChat && !gathering
  && calm('daibai') && calm('maru') && onFloor('daibai') && onFloor('maru') && !actor.daibai.run && !actor.maru.run;
// 兩隻在一起時，不再各說各的（很急的需求除外），改由下面的一問一答

pickLine.around(soloLine => who => (sameRoom() && !urgentNeed(who) ? null : soloLine(who)));

let convo = null, nextConvo = Date.now() + 5000, pending = null;
const talked = []; // 最近聊過的，輪過一圈才重複
function chooseTalk() {
  const c = talkNow(), fit = TALKS.filter(t => t.when(c));
  let left = fit.filter(t => !talked.includes(t));
  if (!left.length) { talked.length = 0; left = fit; }
  // 跟需求、時間、房間有關的比純閒聊優先
  const special = left.filter(t => !/^\(\) => true$/.test(String(t.when)));
  const pool = special.length && Math.random() < .75 ? special : left;
  const pick = pool[Math.random() * pool.length | 0];
  talked.push(pick);
  return pick.turns;
}
const parse = list => T(null, ...list).turns;
function stepConvo() {
  const now = Date.now();
  if (!convo) {
    if (pending && now > pending.until) pending = null;
    if (!pairReady() || talkBusy(now) || Math.abs(actor.daibai.x - actor.maru.x) < 20) return;
    if (!pending && now < nextConvo) return;
    // 兩隻都站定、沒有卡在家具前後才開口
    if (['daibai', 'maru'].some(k => actor[k].target !== null || !clearLane(room(), nearDepth(actor[k].depth || 0), actor[k].x, actor[k].x))) return;
    convo = { turns: pending ? pending.turns : chooseTalk(), i: 0, at: now, room: room() };
    pending = null;
  }
  if (!pairReady() || room() !== convo.room) { convo = null; nextConvo = now + 10000; return; } // 被打斷就算了
  for (const who of ['daibai', 'maru']) { // 面對面站好
    const a = actor[who], mate = actor[who === 'daibai' ? 'maru' : 'daibai'];
    Object.assign(a, { act: 'chatting', target: null, until: performance.now() + 400, flip: mate.x > a.x, since: 0 });
  }
  nextPairChat = performance.now() + 9000; // 符號聊天先等等
  saying.next = selfSay.next = now + 6000;
  if (now < convo.at) return;
  const turn = convo.turns[convo.i++];
  if (!turn) { convo = null; nextConvo = now + 16000 + Math.random() * 14000; return; }
  const line = { who: turn.who, text: turn.text, script: false, until: now + 2200 };
  if (turn.who === S.active) { saying.who = null; $('bubble').hidden = true; Object.assign(selfSay, line); }
  else { selfSay.who = null; $('talk').hidden = true; Object.assign(saying, line); }
  convo.at = now + 2500;
}
setInterval(stepConvo, 200);

// 看有沒有剛發生的事可以聊
const lastState = {};
setInterval(() => {
  for (const who of ['daibai', 'maru']) {
    const a = actor[who], away = isAway(who), was = lastState[who];
    const act = a.asleep || a.act === 'sleep' ? 'sleep' : a.act;
    const what = was && (was.away && !away ? 'back' : was.act !== act && ['eat', 'bath', 'sleep'].includes(was.act) ? was.act : null);
    if (what && !S.fresh && !inTutorial()) {
      const list = AFTER[what][who];
      pending = { turns: parse(list[Math.random() * list.length | 0]), until: Date.now() + 12000 };
    }
    lastState[who] = { act, away };
  }
}, 500);

// 他們自己發起的互動也要合時機：有急事不玩、聊天用上面的對話、不要太常

const DUO_OK = {
  night: c => c.late, sofa: c => c.night || c.sleepy('maru') || c.sleepy('daibai'),
  play: c => c.day && !c.sleepy('maru') && !c.sleepy('daibai'), chat: () => false,
};
// 公園碰面：看到對方就打招呼、聊幾句（使用者 2027-01-01）
const PARK_TALKS = [
  [['d', '你也來啦'], ['m', '公園好舒服'], ['d', '一起走走']],
  [['m', '大白！'], ['d', '風好舒服'], ['m', '嗯！']],
  [['d', '要不要坐一下'], ['m', '長椅空著耶']],
  [['m', '要不要溜滑梯'], ['d', '你先去玩']],
  [['d', '池塘好安靜'], ['m', '我想放葉子船']],
  [['m', '今天天氣真好'], ['d', '曬得好舒服']],
  [['d', '晚上的公園'], ['m', '星星好多']],
];
let parkTalk = null, nextParkTalk = 0, parkWasNear = false;
function parkNear() {
  if (mode !== 'shop' || inside !== 'park' || typeof PARKWALK === 'undefined' || typeof palNow !== 'function') return false;
  if (['climb', 'slide', 'top', 'hop', 'land', 'move'].includes(PARKWALK.state)) return false;
  const pal = palNow();
  if (!pal || typeof friendAt !== 'function' || !friendAt('park')) return false;
  const sx = pal.x - Math.round(PARKWALK.cam);
  return sx > 10 && sx < 118 && Math.abs(PARKWALK.x - pal.x) < 50;
}
function stepParkTalk() {
  const now = Date.now(), near = parkNear();
  if (!near) {
    if (parkTalk) { parkTalk = null; if (typeof palFree === 'function') palFree(); }
    parkWasNear = false;
    return;
  }
  if (parkTalk && typeof palFace === 'function') palFace(PARKWALK.x);
  if (!parkTalk) {
    if (parkWasNear) return;
    if (now < nextParkTalk || talkBusy(now) || hushed() || acting()) return;
    const hour = new Date().getHours(), night = hour >= 19 || hour < 6;
    const pool = PARK_TALKS.filter(t => night ? t[0][1] !== '今天天氣真好' : t[0][1] !== '晚上的公園');
    const turns = pool[Math.random() * pool.length | 0].map(([w, text]) => ({ who: w === 'd' ? 'daibai' : 'maru', text }));
    parkTalk = { turns, i: 0, at: now };
    parkWasNear = true;
  }
  if (hushed() || acting()) { parkTalk = null; nextParkTalk = now + 12000; if (typeof palFree === 'function') palFree(); return; }
  if (now < parkTalk.at) return;
  const turn = parkTalk.turns[parkTalk.i++];
  if (!turn) { parkTalk = null; nextParkTalk = now + 28000 + Math.random() * 16000; if (typeof palFree === 'function') palFree(); return; }
  const line = { who: turn.who, text: turn.text, script: true, until: now + 2200 };
  if (turn.who === S.active) { saying.who = null; $('bubble').hidden = true; Object.assign(selfSay, line); }
  else { selfSay.who = null; $('talk').hidden = true; Object.assign(saying, line); }
  parkTalk.at = now + 2500;
}
setInterval(stepParkTalk, 200);

startDuo.around(anyDuo => (id, manual) => {
  if (manual) { convo = null; return anyDuo(id, manual); }
  const rest = () => { nextMeet = Date.now() + 40000; };
  if (convo || urgentNeed('daibai') || urgentNeed('maru') || DUO_OK[id]?.(talkNow()) === false) return rest();
  anyDuo(id, manual);
  nextMeet = Date.now() + 70000 + Math.random() * 60000;
});
