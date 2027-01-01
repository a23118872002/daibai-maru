// ---------- 丸丸的打工小遊戲（規格書 4.3），每次隨機一款 ----------
function work() {
  if (S.active !== 'maru') return toast('打工是丸丸的工作，先切換成丸丸');
  if (room() !== 'bakery') return toast('要回丸丸的房間才能工作');
  const d = S.chars.maru;
  if (d.inspiration < 20) return toast('丸丸沒活力了，吃點心補一下');
  wake();
  d.inspiration -= 20; Object.assign(actor.maru, station('bakery', 'desk')); act('maru', 'work', 20000); save(); ui();
  oneOf([jobRush, jobPlate, jobColor])();
}
// 中途按關閉＝放棄這次委託
let jobOpen = false;
$('close').addEventListener('click', () => {
  if (!jobOpen) return;
  jobOpen = false; actor.maru.until = 0; toast('這次打工先不做了');
});
function jobScreen(title, html) {
  jobOpen = true;
  $('panelTitle').textContent = title;
  $('panelBody').innerHTML = html; $('panelBody').className = 'minigame'; $('panel').dataset.shop = '';
  $('panel').hidden = false;
}
// 還沒買手機：沒有簡訊，做完直接跳訊息、錢馬上拿到
const plainNote = (title, text) => panel(title, [['知道了', () => {}]], text);
function jobEnd(pay, extra = '') {
  jobOpen = false; closePanel();
  act('maru', pay ? 'happy' : 'sick', 2000);
  if (!pay) { tone(220, .18); tone(165, .3, .2); return S.phone ? showNote('工作失敗', extra || '來不及做完了…', false) : plainNote('工作失敗', extra || '來不及做完了…'); }
  if (!S.phone) {
    S.gold += pay; sfx.coin(); diary('maru', `打工下班，拿到 ${pay} G。`); save(); ui();
    return plainNote('工作完成', `獲得 ${pay} G${extra}`);
  }
  // 錢不馬上拿到：過一下手機亮起來，說入帳了才進錢包
  S.wage = { gold: (S.wage?.gold || 0) + pay, at: Date.now() + PAY_WAIT };
  sfx.tap(); toast(`收工！等一下入帳${extra}`);
  diary('maru', `打工下班，等 ${pay} G 入帳。`); save(); ui();
}
const PAY_WAIT = DEMO ? 5000 : 30000;
let bankUntil = 0;
// 手機通知卡：綠色牌子寫標題，下面米白框寫內容
function showNote(title, text, coin) {
  $('bankTitle').textContent = title; $('bankGold').textContent = text; $('bankCoin').hidden = !coin;
  bankUntil = Date.now() + 6000;
}
// 小遊戲、開門、做點心的時候先不跳通知，忙完再入帳
const bankBusy = () => mode === 'door' || mode === 'cook' || !$('panel').hidden || !($('intro')?.hidden ?? true);
function checkPay() {
  const wage = S.wage;
  if (wage && Date.now() >= wage.at && !bankBusy()) {
    S.gold += wage.gold; delete S.wage;
    if (!S.phone) { toast(`獲得 ${wage.gold} G`); sfx.coin(); save(); return ui(); }
    showNote('工作完成', `存入 ${wage.gold} G`, true);
    tone(1319, .08); tone(1760, .08, .09); tone(2093, .3, .18); // 叮鈴～入帳
    save(); ui();
  }
  $('bank').hidden = Date.now() >= bankUntil || bankBusy();
}
$('bank').onclick = () => { sfx.tap(); bankUntil = 0; $('bank').hidden = true; };
setInterval(checkPay, 200);
const jobButton = (parent, text, fn) => { const b = document.createElement('button'); b.textContent = text; b.onclick = fn; $(parent).append(b); };

// 超市理貨：15 秒內照順序按方向
function jobRush(title = '超市理貨！', count = 8, secs = 15) {
  const arrows = ['←', '↑', '↓', '→'], seq = Array.from({ length: count }, () => oneOf(arrows));
  let at = 0, miss = 0, left = secs;
  jobScreen(title, '<p id="wt"></p><p class="big" id="ws"></p><div class="row" id="wk"></div>');
  const show = () => { $('wt').textContent = `剩 ${left} 秒`; $('ws').textContent = seq.slice(at).join(''); };
  for (const a of arrows) jobButton('wk', a, () => {
    if (a === seq[at]) { at++; sfx.tap(); } else { miss++; tone(150, .15); }
    at === seq.length ? jobEnd(100 + (miss ? 0 : 30)) : show();
  });
  show();
  panelTimer = setInterval(() => { left--; left <= 0 ? jobEnd(0) : show(); }, 1000);
}

// 甜點店擺盤：記住順序再照著點
function jobPlate() {
  const sweets = ['🍰', '🍩', '🍮', '🧁', '🍓', '🍪'], order = [...sweets].sort(() => Math.random() - .5).slice(0, 3);
  let at = 0, miss = 0, look = 3;
  jobScreen('甜點店擺盤', '<p id="wt"></p><p class="big plate" id="ws"></p><div class="row sweets" id="wk"></div>');
  const slots = n => order.map((s, i) => `<span>${i < n ? s : '？'}</span>`).join(''); // 三格固定位置
  $('ws').innerHTML = slots(3);
  const tick = () => ($('wt').textContent = `店長交代的順序，記住！${look}`);
  tick();
  panelTimer = setInterval(() => {
    if (--look > 0) return tick();
    clearInterval(panelTimer);
    $('wt').textContent = '照順序點'; $('ws').innerHTML = slots(0);
    for (const s of sweets) jobButton('wk', s, () => {
      if (s !== order[at]) { tone(150, .15); if (++miss >= 2) jobEnd(0, '擺錯太多，店長搖搖頭…'); else $('wt').textContent = '不對喔，再錯一次就重來'; return; }
      at++; sfx.tap(); $('ws').innerHTML = slots(at);
      if (at === 3) { addGroceries(2); jobEnd(130, '、食材 +2'); }
    });
  }, 1000);
}

// 刷油漆：游標到色區時按確認，中 3 次
function jobColor(title = '刷油漆對對碰', width = 24, speed = 0.8, pay = 160) {
  let hits = 0, zone = 20 + Math.random() * 45, start = Date.now(), pos = 0;
  jobScreen(title, '<p id="wt"></p><div id="bar"><i id="zone"></i><b id="mark"></b></div><div class="row" id="wk"></div>');
  const show = () => { $('zone').style.left = `${zone}%`; $('zone').style.width = `${width}%`; };
  show();
  jobButton('wk', '確認！', () => {
    if (pos >= zone && pos <= zone + width) { hits++; sfx.tap(); zone = 10 + Math.random() * 60; show(); } else tone(150, .15);
    if (hits === 3) jobEnd(pay);
  });
  panelTimer = setInterval(() => {
    const t = (Date.now() - start) / 1000, p = (t * speed) % 2;
    pos = (p < 1 ? p : 2 - p) * 100;
    $('mark').style.left = `${pos}%`;
    $('wt').textContent = `抓中 ${hits} / 3　剩 ${Math.max(0, Math.ceil(20 - t))} 秒`;
    if (t > 20) jobEnd(0);
  }, 30);
}

const mixUp = list => [...list].sort(() => Math.random() - .5);
const countDown = (secs, show) => { let left = secs; show(left); panelTimer = setInterval(() => { --left <= 0 ? jobEnd(0) : show(left); }, 1000); };

// 果園摘果子：一堆裡面找出指定的那一個，找 3 次
function jobFind() {
  const all = ['🍓', '🍪', '🍩', '🍮', '🧁', '🍰'];
  let round = 0, want = '';
  jobScreen('果園摘果子', '<p id="wt"></p><p class="big" id="ws"></p><div class="pick" id="wk"></div>');
  const next = () => {
    want = oneOf(all);
    const other = mixUp(all.filter(x => x !== want)), cells = mixUp([want, ...Array.from({ length: 11 }, (_, i) => other[i % other.length])]);
    $('ws').textContent = `找 ${want}`; $('wk').innerHTML = '';
    for (const c of cells) jobButton('wk', c, () => {
      if (c !== want) return tone(150, .15);
      sfx.tap(); ++round === 3 ? jobEnd(120) : next();
    });
  };
  next();
  countDown(15, left => ($('wt').textContent = `剩 ${left} 秒`));
}

// 幫忙顧小雞：看牠們跑過去，數幾隻
function jobCount() {
  const n = 3 + (Math.random() * 5 | 0);
  let shown = 0;
  jobScreen('幫忙顧小雞', '<p id="wt">仔細看，跑過幾隻？</p><p class="big" id="ws">　</p><div class="row" id="wk"></div>');
  panelTimer = setInterval(() => {
    if (shown < n) { shown++; $('ws').textContent = ''; setTimeout(() => { if (jobOpen) { $('ws').textContent = '🐣'; tone(900, .05); } }, 150); return; }
    clearInterval(panelTimer); $('ws').textContent = '？'; $('wt').textContent = '剛剛有幾隻？';
    for (const k of mixUp([n - 1, n, n + 1])) jobButton('wk', `${k} 隻`, () => (k === n ? jobEnd(130) : jobEnd(0, '數錯了，老師笑了一下。')));
  }, 550);
}

// 麵包店揉麵：8 秒內按 25 下
function jobDough() {
  let n = 0;
  jobScreen('麵包店揉麵', '<p id="wt"></p><p class="big" id="ws">0 / 25</p><div class="row" id="wk"></div>');
  jobButton('wk', '揉！', () => {
    $('ws').textContent = `${++n} / 25`; tone(220 + n * 12, .04);
    if (n === 25) { addGroceries(1); jobEnd(100, '、食材 +1'); }
  });
  countDown(8, left => ($('wt').textContent = `快揉！剩 ${left} 秒`));
}

// 玩具店整理：翻牌找出三對
function jobPair() {
  const cards = mixUp(['🧸', '🎵', '✨', '🧸', '🎵', '✨']);
  let first = null, done = 0, wait = false;
  jobScreen('玩具店整理', '<p id="wt"></p><div class="pick three" id="wk"></div>');
  for (const c of cards) jobButton('wk', '？', e => {
    const b = e.currentTarget;
    if (wait || b.dataset.open) return;
    b.textContent = c; b.dataset.open = 1; sfx.tap();
    if (!first) return (first = { b, c });
    if (first.c === c) { first = null; if (++done === 3) jobEnd(140); return; }
    wait = true;
    const a = first.b; first = null;
    setTimeout(() => { for (const x of [a, b]) { x.textContent = '？'; delete x.dataset.open; } wait = false; }, 600);
  });
  countDown(20, left => ($('wt').textContent = `找出三對　剩 ${left} 秒`));
}

// 餐廳洗盤子：髒盤子冒出來就點掉，點到乾淨的不算
function jobWash() {
  let washed = 0, miss = 0;
  jobScreen('餐廳洗盤子', '<p id="wt"></p><div class="pick three" id="wk"></div>');
  const cells = Array.from({ length: 6 }, (_, i) => {
    jobButton('wk', '乾淨', () => {
      const b = cells[i];
      if (!b.dataset.dirty) { tone(150, .15); if (++miss >= 3) jobEnd(0, '打破盤子了……'); return; }
      delete b.dataset.dirty; b.textContent = '乾淨'; sfx.tap();
      if (++washed === 8) return jobEnd(150);
      soil();
    });
    return $('wk').lastChild;
  });
  const soil = () => { const c = oneOf(cells.filter(b => !b.dataset.dirty)); c.dataset.dirty = 1; c.textContent = '髒'; };
  soil(); soil();
  countDown(18, left => ($('wt').textContent = `點髒盤子　${washed} / 8　剩 ${left} 秒`));
}
