// ---------- 沒在操控的那隻會自己說話（台詞可以直接改這裡） ----------
const LINES = {
  yard:    { daibai: ['草地軟軟的～', '今天天氣真好'], maru: ['小雞們跑得好快', '曬曬太陽再工作', '小雞，過來～'] },
  // 身體狀況不好時優先說
  full:  { daibai: ['肚子咕嚕咕嚕……', '想吃點什麼～'], maru: ['好餓喔……', '有沒有點心？'] },
  clean: { daibai: ['毛毛黏黏的', '想泡澡了'], maru: ['我是不是臭臭的？', '該洗澡了啦'] },
  mood:  { daibai: ['有點無聊……', '陪我一下嘛'], maru: ['哼，都不理我', '想出去走走'] },
  tired: { daibai: ['好累，想睡一下', '沒力氣做菜了……'], maru: ['腦袋空空的……', '想不出靈感了'] },
  // 依所在房間
  living:  { daibai: ['今天也很悠閒呢', '沙發最舒服了'], maru: ['休息一下再工作', '要不要一起坐？'] },
  kitchen: { daibai: ['今天做什麼點心好呢？', '烤箱熱好囉～'], maru: ['聞起來好香！', '可以偷吃一口嗎？'] },
  bath:    { daibai: ['水溫剛剛好', '小鴨鴨借我玩'], maru: ['泡泡好多～', '不要偷看啦'] },
  studio:  { daibai: ['還是自己的床好', '被子好軟～'], maru: ['大白的房間好香', '借我躺一下'] },
  bakery:  { daibai: ['工作加油喔', '要不要幫你泡茶？'], maru: ['稿子快畫完了！', '靈感快來呀～'] },
  hall:    { daibai: ['要去誰的房間呢', '窗外天氣不錯'], maru: ['散步一下腦袋', '嗯～伸個懶腰'] },
  morning: { daibai: ['早安！睡得好嗎？'], maru: ['早……再五分鐘'] },
  night:   { daibai: ['該睡覺囉', '晚安要說喔'], maru: ['晚上比較有靈感', '再一下下就睡'] },
};

function pickLine(who) {
  if (actor[who].asleep) return 'Zzz……';
  if (plan(who).doing === 'sleep' && !bedIn(OWN_ROOM[who])) return '沒有床可以睡……';
  const wish = wishPending(who);
  if (wish && Math.random() < .25) return `${WISHES[wish]}……`;
  const c = S.chars[who], hour = new Date().getHours();
  const pools = [];
  if (c.full < 40) pools.push('full');
  if (c.clean < 40) pools.push('clean');
  if (c.mood < 40) pools.push('mood');
  if (c[CHARS[who].fourth[0]] < 30) pools.push('tired');
  if (!pools.length) {
    pools.push(c.room);
    if (hour >= 6 && hour < 10) pools.push('morning');
    if (hour >= 21 || hour < 6) pools.push('night');
  }
  const list = pools.flatMap(k => LINES[k][who]).filter(t => t !== saying.text);
  return list[Math.random() * list.length | 0];
}

const saying = { who: null, text: '', until: 0, next: Date.now() + 3000 };
function chatter() {
  const now = Date.now(), who = other(), here = mode === 'home' && !S.asleep && !isAway(who) && S.chars[who].room === room();
  const bubble = $('bubble');
  // 不在同一間、或剛切換角色時收起泡泡
  const dozing = actor[who].asleep || actor[who].act === 'sleep'; // 睡覺只冒像素 Z，不出對話框
  if (!here || dozing || (saying.who && saying.who !== who)) { saying.who = null; bubble.hidden = true; }
  if (here && !dozing && now > saying.next) {
    saying.who = who; saying.text = pickLine(who); saying.until = now + 3500; saying.next = now + 8000 + Math.random() * 7000;
    bubble.textContent = saying.text; bubble.hidden = false;
  }
  if (saying.who && now > saying.until) { saying.who = null; bubble.hidden = true; }
  if (saying.who) bubble.style.left = `${Math.max(24, Math.min(76, actor[who].x / 128 * 100))}%`; // 泡泡跟著角色走
}
addEventListener('DOMContentLoaded', () => setInterval(chatter, 100));
