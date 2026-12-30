// ---------- 兩隻都會自己說話（台詞可以直接改這裡） ----------
const LINES = {
  // 指數低：越低越急。full 飽足、clean 清潔、mood 心情、tired 精力／靈感
  full2:  { daibai: ['好餓……', '肚子好空'], maru: ['好餓喔……', '想吃飯'] },
  full1:  { daibai: ['有點餓了', '想吃點東西'], maru: ['肚子咕嚕叫', '有沒有點心'] },
  clean2: { daibai: ['該洗澡了', '毛毛好黏'], maru: ['好想洗澡', '黏黏的'] },
  clean1: { daibai: ['想洗個臉', '該整理一下'], maru: ['有點髒髒的', '想沖一下'] },
  toilet: { daibai: ['想上廁所', '先去一下'], maru: ['想上廁所……', '等我一下'] },
  mood2:  { daibai: ['沒精神……', '提不起勁'], maru: ['好悶喔', '不想動'] },
  mood1:  { daibai: ['有點無聊', '想換換心情'], maru: ['有點煩', '想出去走走'] },
  tired2: { daibai: ['好累……', '想躺一下'], maru: ['腦袋空空', '畫不動了'] },
  tired1: { daibai: ['有點累', '想歇一會兒'], maru: ['靈感不夠', '休息一下'] },
  // 指數高時偶爾說
  full0:  { daibai: ['吃得好飽', '肚子暖暖的'], maru: ['吃飽了', '好滿足'] },
  mood0:  { daibai: ['心情不錯', '今天很舒服'], maru: ['心情好好', '好有精神'] },
  // 房間／外出：通用、不指向另一隻
  living:  { daibai: ['客廳好安靜', '沙發軟軟的'], maru: ['休息一下', '發呆剛好'] },
  kitchen: { daibai: ['今天煮什麼好呢', '烤箱熱好了'], maru: ['好香喔', '有點心嗎'] },
  bath:    { daibai: ['水溫剛剛好', '泡一下好舒服'], maru: ['泡泡好多', '洗完清爽多了'] },
  studio:  { daibai: ['還是自己房間好', '想躺一下'], maru: ['進來晃晃', '這裡好安靜'] },
  bakery:  { daibai: ['工作加油', '要不要喝水'], maru: ['稿子快好了', '靈感快來'] },
  hall:    { daibai: ['走廊風不錯', '要去哪一間'], maru: ['伸個懶腰', '走走好了'] },
  yard:    { daibai: ['草地軟軟的', '天氣真好'], maru: ['小雞跑得好快', '曬一下太陽'] },
  morning: { daibai: ['早安', '新的一天'], maru: ['早……', '再一下下'] },
  night:   { daibai: ['該睡覺了', '今晚早點休息'], maru: ['晚上比較清醒', '再畫一下'] },
  mall:    { daibai: ['東西真多', '慢慢逛'], maru: ['這個好看', '再看看'] },
  market:  { daibai: ['食材很新鮮', '買點菜吧'], maru: ['好香', '有沒有點心'] },
  park:    { daibai: ['風好舒服', '走走正好'], maru: ['跑一跑', '好舒服'] },
  diner:   { daibai: ['好香喔', '想吃熱的'], maru: ['肚子又叫了', '想喝珍奶'] },
  nursery: { daibai: ['好多蛋', '要輕輕的'], maru: ['好可愛', '會孵出誰呢'] },
  porch:   { daibai: ['今天去哪裡', '出門囉'], maru: ['走吧', '先去玩'] },
};

function placePool() {
  if (mode === 'home' || mode === 'cook') return mode === 'cook' ? 'kitchen' : room();
  if (mode === 'door') return 'porch';
  if (mode === 'out') return PLACES[place]?.id === 'home' ? 'porch' : PLACES[place]?.id;
  if (mode === 'shop' || mode === 'store') return inside;
  return null;
}

function pickLine(who) {
  if (actor[who].asleep) return null;
  const c = S.chars[who], n = k => c[k] | 0, fourth = CHARS[who].fourth[0], hour = new Date().getHours();
  const pools = [];
  if (n('full') < 25) pools.push('full2');
  else if (n('full') < 45) pools.push('full1');
  if (n('clean') < 25) pools.push('clean2');
  else if (n('clean') < 45) pools.push('clean1');
  if (n('toilet') < 30) pools.push('toilet');
  else if (n('toilet') < 50) pools.push('toilet');
  if (n('sleep') < 25) pools.push('tired2');
  else if (n('sleep') < 45) pools.push('tired1');
  if (n('mood') < 25) pools.push('mood2');
  else if (n('mood') < 45) pools.push('mood1');
  if (n(fourth) < 25) pools.push('tired2');
  else if (n(fourth) < 40) pools.push('tired1');
  if (!pools.length) {
    const loc = placePool();
    if (loc && LINES[loc]) pools.push(loc);
    if (hour >= 6 && hour < 10) pools.push('morning');
    if (hour >= 21 || hour < 6) pools.push('night');
    if (n('full') >= 85) pools.push('full0');
    if (n('mood') >= 85) pools.push('mood0');
  }
  const used = [saying.text, selfSay.text];
  const list = pools.flatMap(k => LINES[k]?.[who] || []).filter(t => t && !used.includes(t));
  return list.length ? list[Math.random() * list.length | 0] : null;
}

const saying = { who: null, text: '', until: 0, next: Date.now() + 3000 };
const selfSay = { who: null, text: '', until: 0, next: Date.now() + 5000 };

function busyScreen() {
  return !$('intro')?.hidden || !$('panel')?.hidden || ['phone', 'dress', 'store'].includes(mode);
}

// 畫面上一次只能有一個對話：提示訊息、手機通知出現時，泡泡讓位
function hushed() {
  return !!$('toast').textContent || !$('sms').hidden || !$('bank').hidden;
}
// 正在做活動或開著任何介面：角色和小雞不自己開口
function acting() {
  return busyScreen() || !['home', 'out', 'shop'].includes(mode) || !$('guide').hidden
    || !!outing || jobOpen || !!duo || !!held || !!sweeping || !!ball;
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

function headY() { // 對話框底邊靠近頭，兩隻同一高度
  return 57;
}

function chatter() {
  const now = Date.now(), o = other(), me = S.active;
  const farmTalk = typeof charSay !== 'undefined' && charSay && now < charSay.until && charSay.who === me;
  const dozing = who => actor[who].asleep || actor[who].act === 'sleep';
  const quiet = hushed() || acting();
  if (quiet) { // 把隨口聊天收掉；活動裡安排好的台詞（script）照常
    if (saying.who) { saying.who = null; saying.until = now; $('bubble').hidden = true; }
    if (selfSay.who && !selfSay.script) { selfSay.who = null; selfSay.until = now; $('talk').hidden = true; }
  }

  const otherHere = mode === 'home' && !S.asleep && !isAway(o) && S.chars[o].room === room() && !dozing(o) && !busyScreen();
  if (!otherHere || (saying.who && saying.who !== o)) { saying.who = null; $('bubble').hidden = true; }
  if (otherHere && !quiet && now > saying.next && !talkBusy(now)) {
    const text = pickLine(o);
    if (text) {
      saying.who = o; saying.text = text; saying.until = now + 3500; saying.next = now + 8000 + Math.random() * 7000;
      selfSay.next = Math.max(selfSay.next, saying.until + 1200);
    } else saying.next = now + 4000;
  }
  if (saying.who && now > saying.until) { saying.who = null; $('bubble').hidden = true; }
  if (saying.who) showBubble($('bubble'), true, actor[o].x / 128 * 100, headY(), saying.text);

  const meOk = !S.asleep && !dozing(me) && !busyScreen() && ['home', 'out', 'shop', 'door', 'cook'].includes(mode);
  if (farmTalk) return;
  if (!meOk || (selfSay.who && selfSay.who !== me)) { selfSay.who = null; $('talk').hidden = true; }
  if (meOk && !quiet && now > selfSay.next && !talkBusy(now)) {
    const text = pickLine(me);
    if (text) {
      selfSay.who = me; selfSay.script = false; selfSay.text = text; selfSay.until = now + 3500; selfSay.next = now + 9000 + Math.random() * 8000;
      saying.next = Math.max(saying.next, selfSay.until + 1200);
    } else selfSay.next = now + 5000;
  }
  if (selfSay.who && now > selfSay.until) { selfSay.who = null; $('talk').hidden = true; }
  if (selfSay.who) {
    const x = mode === 'out' ? outChar.ox + 32 : mode === 'shop' || mode === 'store' ? 36 : actor[me].x;
    showBubble($('talk'), true, x / 128 * 100, headY(), selfSay.text);
  }
}
addEventListener('DOMContentLoaded', () => setInterval(chatter, 100));

// 提示或通知一出現，泡泡當場收掉（不用等下一次檢查）
addEventListener('DOMContentLoaded', () => {
  const watch = new MutationObserver(() => { if (hushed()) for (const id of ['bubble', 'talk', 'chickBubble']) $(id).hidden = true; });
  watch.observe($('toast'), { childList: true });
  for (const id of ['sms', 'bank']) watch.observe($(id), { attributeFilter: ['hidden'] });
});
