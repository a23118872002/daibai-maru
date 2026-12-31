// ---------- 丸丸的接案小遊戲（規格書 4.3），每次隨機一款 ----------
function work() {
  if (S.active !== 'maru') return toast('接案是丸丸的專長，先切換成丸丸');
  if (room() !== 'bakery') return toast('要回丸丸的房間才能工作');
  const d = S.chars.maru;
  if (d.inspiration < 20) return toast('丸丸沒靈感了，吃點心補一下');
  wake();
  d.inspiration -= 20; Object.assign(actor.maru, station('bakery', 'desk')); act('maru', 'work', 20000); save(); ui();
  oneOf([jobRush, jobPlate, jobColor])();
}
// 中途按關閉＝放棄這次委託
let jobOpen = false;
$('close').addEventListener('click', () => {
  if (!jobOpen) return;
  jobOpen = false; actor.maru.until = 0; toast('放棄了這次委託');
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
  if (!pay) { tone(220, .18); tone(165, .3, .2); return S.phone ? showNote('工作失敗', extra || '來不及交稿了…', false) : plainNote('工作失敗', extra || '來不及交稿了…'); }
  if (!S.phone) {
    S.gold += pay; sfx.coin(); diary('maru', `交稿了，拿到 ${pay} G。`); save(); ui();
    return plainNote('工作完成', `獲得 ${pay} G${extra}`);
  }
  // 錢不馬上拿到：過一下手機亮起來，說入帳了才進錢包
  S.wage = { gold: (S.wage?.gold || 0) + pay, at: Date.now() + PAY_WAIT };
  sfx.tap(); toast(`交稿成功！等一下入帳${extra}`);
  diary('maru', `交稿了，等 ${pay} G 入帳。`); save(); ui();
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

// 急件趕稿：15 秒內照順序按方向
function jobRush() {
  const arrows = ['←', '↑', '↓', '→'], seq = Array.from({ length: 8 }, () => oneOf(arrows));
  let at = 0, miss = 0, left = 15;
  jobScreen('急件趕稿！', '<p id="wt"></p><p class="big" id="ws"></p><div class="row" id="wk"></div>');
  const show = () => { $('wt').textContent = `剩 ${left} 秒`; $('ws').textContent = seq.slice(at).join(''); };
  for (const a of arrows) jobButton('wk', a, () => {
    if (a === seq[at]) { at++; sfx.tap(); } else { miss++; tone(150, .15); }
    at === seq.length ? jobEnd(100 + (miss ? 0 : 30)) : show();
  });
  show();
  panelTimer = setInterval(() => { left--; left <= 0 ? jobEnd(0) : show(); }, 1000);
}

// 甜點宣傳照：記住順序再照著點
function jobPlate() {
  const sweets = ['🍰', '🍩', '🍮', '🧁', '🍓', '🍪'], order = [...sweets].sort(() => Math.random() - .5).slice(0, 3);
  let at = 0, miss = 0, look = 3;
  jobScreen('甜點宣傳照擺盤', '<p id="wt"></p><p class="big plate" id="ws"></p><div class="row sweets" id="wk"></div>');
  const slots = n => order.map((s, i) => `<span>${i < n ? s : '？'}</span>`).join(''); // 三格固定位置
  $('ws').innerHTML = slots(3);
  const tick = () => ($('wt').textContent = `客戶指定的順序，記住！${look}`);
  tick();
  panelTimer = setInterval(() => {
    if (--look > 0) return tick();
    clearInterval(panelTimer);
    $('wt').textContent = '照順序點'; $('ws').innerHTML = slots(0);
    for (const s of sweets) jobButton('wk', s, () => {
      if (s !== order[at]) { tone(150, .15); if (++miss >= 2) jobEnd(0, '擺錯太多，客戶不滿意…'); else $('wt').textContent = '不對喔，再錯一次就退件'; return; }
      at++; sfx.tap(); $('ws').innerHTML = slots(at);
      if (at === 3) { addGroceries(2); jobEnd(130, '、食材 +2'); }
    });
  }, 1000);
}

// 配色靈感：游標到色區時按確認，中 3 次
function jobColor() {
  let hits = 0, zone = 20 + Math.random() * 45, start = Date.now(), pos = 0;
  jobScreen('配色靈感抓抓樂', '<p id="wt"></p><div id="bar"><i id="zone"></i><b id="mark"></b></div><div class="row" id="wk"></div>');
  const show = () => { $('zone').style.left = `${zone}%`; };
  show();
  jobButton('wk', '確認！', () => {
    if (pos >= zone && pos <= zone + 24) { hits++; sfx.tap(); zone = 10 + Math.random() * 60; show(); } else tone(150, .15);
    if (hits === 3) jobEnd(160);
  });
  panelTimer = setInterval(() => {
    const t = (Date.now() - start) / 1000, p = (t * 0.8) % 2;
    pos = (p < 1 ? p : 2 - p) * 100;
    $('mark').style.left = `${pos}%`;
    $('wt').textContent = `抓中 ${hits} / 3　剩 ${Math.max(0, Math.ceil(20 - t))} 秒`;
    if (t > 20) jobEnd(0);
  }, 30);
}
