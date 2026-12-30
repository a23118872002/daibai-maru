// ---------- 開場：標題畫面、搬家劇情、三步新手教學（規格書 2.1） ----------

// 劇情台詞直接改這裡。scene：outside 屋外／living 客廳
const STORY = [
  { scene: 'outside', walk: true, text: '大白和丸丸提著行李，來到了軟綿小窩。' },
  { scene: 'living', face: [6, 6], text: '哇……客廳還空空的，只有幾樣簡單的家具。' },
  { scene: 'living', face: [0, 1], text: '行李裡有 300 G、2 個便當、2 份基礎食材。' },
  { scene: 'living', face: [1, 1], text: '從今天起，兩個人一起好好生活吧！' },
];
const hadSave = !!localStorage.getItem(SAVE_KEY);
let introOpen = false, page = -1; // page -1 是標題畫面
if (!hadSave) S.fresh = true; // 還沒按「開始」之前不存檔

function showTitle() {
  introOpen = true; page = -1; closePanel();
  $('intro').hidden = false;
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
  S.tutorial = 0; S.tutorialFlags = {};
  S.chars.maru.full = 30; // 教學第 2 步要餵的
  for (const a of Object.values(actor)) Object.assign(a, { target: null, act: 'idle', until: 0, asleep: false });
  introOpen = true; page = 0; $('intro').hidden = false; save(); showPage();
}
function showPage() {
  $('introText').hidden = false;
  $('introText').textContent = STORY[page].text;
  const box = $('introButtons');
  box.innerHTML = '';
  for (const [text, fn] of [[page < STORY.length - 1 ? '下一步 ▸' : '開始生活！', nextPage], ['跳過劇情', closeIntro]]) {
    const b = document.createElement('button'); b.textContent = text; b.onclick = () => { sfx.tap(); fn(); }; box.append(b);
  }
}
const nextPage = () => (++page < STORY.length ? showPage() : closeIntro());
function closeIntro() {
  introOpen = false; $('intro').hidden = true;
  nextMeet = Date.now() + 8000;
  setMode('home'); save();
}

function drawIntro(now) {
  if (introOpen) {
    const g = $('scene').getContext('2d'), slide = STORY[page];
    g.imageSmoothingEnabled = false;
    const draw = (name, ...args) => { const i = img(name); if (i.complete && i.naturalWidth) g.drawImage(i, ...args); };
    const person = (who, f, x, y, flip) => {
      g.save();
      if (flip) { g.translate(x + 32, 0); g.scale(-1, 1); g.translate(-x - 32, 0); }
      draw(CHARS[who].sheet, f % 4 * 64, Math.floor(f / 4) * 64, 64, 64, x, y, 64, 64);
      g.restore();
    };
    const slow = Math.floor(now / 1400) % 2; // 慢一點換表情，畫面才不會一直抖
    if (!slide || slide.scene === 'outside') {
      g.fillStyle = '#a8dcfc'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#96d682'; g.fillRect(0, 100, 128, 28);
      draw('bld_home.png', 20, 16);
      if (slide && slide.walk) { // 提著行李走向小屋
        const t = Math.min(1, (now % 4000) / 3000), step = [8, 9, 8, 10][Math.floor(now / 160) % 4];
        for (const [who, from, to] of [['daibai', -52, 4], ['maru', 116, 60]]) {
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
      draw('win_spring_day.png', 0, 0); draw('bg_living.png', 0, 0);
      person('daibai', slide.face[0], 8, 62);
      person('maru', slide.face[1], 56, 62);
    }
  }
  requestAnimationFrame(drawIntro);
}

// ----- 新手教學：做到了就自動進下一步 -----
const inTutorial = () => S.tutorial !== undefined;
function endTutorial() {
  delete S.tutorial; delete S.tutorialFlags;
  save(); ui();
}
function tutorialStep() {
  const flags = S.tutorialFlags || (S.tutorialFlags = {}), here = room();
  if (S.tutorial === 0) {
    if (S.active === 'maru') flags.switched = true;
    if (flags.switched && flags.poked) { S.tutorial = 1; sfx.coin(); save(); return tutorialStep(); }
    return !flags.switched ? ['1 / 3　按右上角的名字，切換成丸丸', $('who')] : ['1 / 3　點一下角色的臉，戳戳看', $('stage')];
  }
  const button = name => [...$('buttons').children].find(b => b.textContent === name);
  if (mode === 'out') return ['先回家，再繼續教學', $('oHome')];
  if (mode === 'phone') return ['先按「返回」，再繼續教學', $('pBack')];
  // 第三個值是「選單打開後要點哪一個」，箭頭會跟著指過去
  if (S.tutorial === 1) {
    if (!S.items.bento && !S.items.snack) S.items.bento = 1;
    if (S.active !== 'maru') return ['2 / 3　丸丸肚子餓了！先切換成丸丸', $('who')];
    return ['2 / 3　按「餵食」，給丸丸一個便當', button('餵食'), ['便當', '手作點心', '去客廳吃']];
  }
  if (S.chars.maru.inspiration < 20) S.chars.maru.inspiration = 80;
  if (S.active !== 'maru') return ['3 / 3　切換成丸丸去工作', $('who')];
  if (actor.maru.act === 'desk' && $('panel').hidden) return ['3 / 3　丸丸坐好了，等一下看板就出來', null];
  return ['3 / 3　按「互動 → 看打工看板」，挑一件委託做完', button('互動'), ['看打工看板', '★']];
}
let hinted = null;
function updateGuide() {
  const show = inTutorial() && !introOpen;
  $('guide').hidden = !show; $('logo').hidden = show;
  const [text, target, inMenu] = show ? tutorialStep() || [] : [];
  if (hinted !== target) { if (hinted) hinted.classList.remove('hint'); hinted = target; if (hinted) hinted.classList.add('hint'); }
  if (text) {
    const [, step, words] = text.match(/^(\d) \/ 3\s*(.*)$/) || [0, 1, text];
    $('guideText').textContent = words;
    [...$('guideDots').children].forEach((dot, i) => dot.className = i < step - 1 ? 'done' : i === step - 1 ? 'now' : '');
  }
  pointAt(target, inMenu);
}
// 一個上下跳的小箭頭指著要按的地方；指畫面時指在角色頭上
function pointAt(target, inMenu) {
  const arrow = $('point');
  if (!$('panel').hidden) { // 選單開著：指向裡面該點的那一顆
    const choices = [...$('panelBody').querySelectorAll('button:not([data-why])')];
    target = (inMenu || []).map(word => choices.find(b => b.textContent.includes(word))).find(Boolean);
  }
  arrow.hidden = !target;
  if (arrow.hidden) return;
  const r = (target === $('stage') ? $('screen') : target).getBoundingClientRect();
  const onScene = target === $('stage');
  const x = onScene ? r.left + actor[S.active].x / 128 * r.width : r.left + r.width / 2;
  const y = onScene ? r.top + (FLOOR - 40) / 128 * r.height : r.top; // 箭頭尖端落在臉上
  if (onScene) actor[S.active].next = performance.now() + 3000; // 教戳臉時先別亂走
  arrow.style.left = `${Math.round(x - 14)}px`;
  arrow.style.top = `${Math.round(y - 30)}px`;
}
$('skipGuide').onclick = () => { sfx.tap(); endTutorial(); updateGuide(); };

// 在原本的動作後面記一下進度
const plainPoke = poke, plainFeed = feed, plainJobEnd = jobEnd;
poke = who => { plainPoke(who); if (S.tutorial === 0) S.tutorialFlags.poked = true; };
feed = food => {
  const before = S.items[food];
  plainFeed(food);
  if (S.tutorial === 1 && S.active === 'maru' && S.items[food] < before) { S.tutorial = 2; save(); }
};
jobEnd = (pay, extra) => {
  plainJobEnd(pay, extra);
  if (S.tutorial === 2 && pay) {
    endTutorial();
    panel('第一個目標', [['知道了！', () => {}]], `教學完成！<br><br>存到 <b>500 G</b>，到百貨公司「家具店 → 電器」<br>買一支智慧型手機吧。（現在有 ${S.gold} G）`);
  }
};

addEventListener('DOMContentLoaded', () => {
  if (!DEMO || location.search.includes('title')) showTitle();
  requestAnimationFrame(drawIntro);
  setInterval(updateGuide, 100);
});
