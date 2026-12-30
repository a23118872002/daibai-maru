// 大白做點心小遊戲（攪拌 → 進烤箱抓時機 → 出爐），和丸丸的打工看板

// ---------- 做點心 ----------
const STIRS = 8, ZONE = [.42, .68]; // 要攪幾下、指針停在這段算剛剛好
let chef = null; // { step: 'mix' | 'bake' | 'done', taps, start, needle, great, last }

const cookUI = document.createElement('div');
cookUI.id = 'cookUI'; cookUI.hidden = true;
cookUI.innerHTML = '<p id="cookHint"></p><button id="cookBtn"></button>';
$('stage').append(cookUI);

function cook() { // 食材和精力在 bake() 裡扣好了
  S.cooking = true; save();
  chef = { step: 'mix', taps: 0, start: performance.now(), needle: 0, great: false, last: 0 };
  setMode('cook'); showCook('攪拌麵糊！連點下面的按鈕', '攪拌');
}
function showCook(hint, label) {
  cookUI.hidden = false; $('cookHint').textContent = hint;
  $('cookBtn').textContent = label || ''; $('cookBtn').hidden = !label;
}
function cookTap() {
  if (!chef) return;
  const now = performance.now();
  chef.last = now;
  if (chef.step === 'mix') {
    chef.taps++; tone(300 + chef.taps * 40, .05, 0, 'square', .05);
    if (chef.taps < STIRS) return showCook(`攪拌麵糊！${chef.taps} / ${STIRS}`, '攪拌');
    chef.step = 'bake'; chef.start = now;
    showCook('進烤箱！指針走到綠色時出爐', '出爐！');
  } else if (chef.step === 'bake' && now - chef.start > 500) serve(chef.needle >= ZONE[0] && chef.needle <= ZONE[1]);
}
function serve(great) {
  const c = chef;
  c.step = 'done'; c.great = great; c.start = performance.now();
  S.items.snack += great ? 2 : 1; delete S.cooking; sfx.coin(); save();
  if (great) tone(1568, .25, .2, 'square', .05);
  showCook(great ? '烤得剛剛好！點心 ×2' : '做好一份點心！', '');
  setTimeout(() => {
    if (chef !== c) return;
    chef = null; cookUI.hidden = true; setMode('home'); act('daibai', 'happy', 2000);
    toast(great ? '大成功！拿到 2 份點心' : '拿到 1 份點心');
  }, 2200);
}
$('cookBtn').onclick = cookTap;
if (S.cooking) { delete S.cooking; S.items.snack++; save(); }

function drawCooking(now) {
  if (!chef) return;
  const box = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const frameOut = (color, x, y, w, h) => { box('#622818', x - 1, y - 1, w + 2, h + 2); box(color, x, y, w, h); };
  const bg = img(roomBg('kitchen'));
  box('#cfe8d8', 0, 0, 128, 128);
  if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0);
  const t = now - chef.start, beat = now - chef.last < 120; // 剛點完的瞬間有反應
  const face = chef.step === 'done' ? FRAMES.happy[Math.floor(now / 300) % 2] : chef.step === 'bake' && chef.needle > ZONE[1] ? FRAMES.surprised[0] : FRAMES.idle[0];
  drawSprite('daibai', face, chef.step === 'bake' ? 6 : 32, 26 + (beat ? 2 : Math.floor(now / 400) % 2));
  frameOut('#c48a5c', 0, 86, 128, 42); box('#dcaa78', 0, 86, 128, 6); // 料理檯
  // 廚師帽
  const hx = chef.step === 'bake' ? 28 : 54, hy = 30 + (beat ? 2 : 0);
  frameOut('#ffffff', hx, hy, 20, 10); frameOut('#ffffff', hx + 2, hy + 10, 16, 4);

  if (chef.step === 'mix') {
    const a = chef.taps * 1.7 + (beat ? t / 40 : 0), fill = 5 + chef.taps;
    frameOut('#f7f2ea', 44, 92, 40, 20); box('#d8cfc4', 44, 106, 40, 6);
    frameOut('#ffe08a', 47, 92, 34, fill > 12 ? 12 : fill);
    frameOut('#9a7a5a', 62 + Math.cos(a) * 11, 76 + Math.sin(a) * 2, 3, 20); // 攪拌棒
    frameOut('#c8c8d4', 60 + Math.cos(a) * 11, 92 + Math.sin(a) * 3, 7, 6);
    if (beat) for (const [dx, dy] of [[-24, -4], [24, -8], [-16, -14], [18, -2]]) box('#ffffff', 64 + dx, 92 + dy, 3, 3); // 麵粉噴起來
    for (let i = 0; i < STIRS; i++) frameOut(i < chef.taps ? '#8cc060' : '#f7f2ea', 33 + i * 8, 118, 5, 5);
  } else if (chef.step === 'bake') {
    const k = (t / 1600) % 2; chef.needle = k < 1 ? k : 2 - k; // 指針來回跑
    frameOut('#b8b8c8', 70, 44, 50, 46); frameOut('#4a3a4a', 76, 56, 38, 26);
    for (let i = 0; i < 3; i++) box('#622818', 78 + i * 9, 48, 4, 4);
    const rise = Math.min(8, t / 500);
    box('#ff8a40', 78, 79, 34, 2); box(Math.floor(now / 200) % 2 ? '#ffc060' : '#ff8a40', 78, 80, 34, 1);
    frameOut(t > 3500 ? '#c8803c' : '#ffd070', 84, 74 - rise, 22, 6 + Math.round(rise));
    frameOut('#f7f2ea', 14, 104, 100, 8);
    box('#8cc060', 14 + ZONE[0] * 100, 104, Math.round((ZONE[1] - ZONE[0]) * 100), 8);
    frameOut('#e0485a', 13 + chef.needle * 100, 101, 3, 14);
    if (t > 12000) serve(false); // 放著不管也會烤好
  } else {
    frameOut('#f7f2ea', 34, 100, 60, 8);
    const n = chef.great ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const x = n === 2 ? 40 + i * 28 : 53;
      frameOut('#f0b860', x, 88, 22, 11); box('#c8803c', x, 95, 22, 2); frameOut('#fff4f0', x + 3, 84, 16, 5); frameOut('#e0485a', x + 8, 80, 6, 5);
    }
    for (let i = 0; i < (chef.great ? 6 : 3); i++) if (Math.floor(now / 160 + i) % 2) {
      const x = [20, 104, 30, 96, 60, 74][i], y = [70, 74, 46, 48, 66, 36][i];
      box('#ffd050', x, y - 3, 1, 7); box('#ffd050', x - 3, y, 7, 1);
    }
  }
}

// ---------- 打工看板 ----------
const JOBS = [
  { id: 'rush', icon: 'rush', name: '急件趕稿', client: '趕死線的兔子編輯', how: '15 秒內照順序按方向', stars: 2, pay: '100-130G', run: () => jobRush() },
  { id: 'plate', icon: 'plate', name: '甜點宣傳照', client: '熊熊甜點店', how: '記住擺盤順序再照著點', stars: 1, pay: '130G+食材', run: () => jobPlate() },
  { id: 'color', icon: 'color', name: '配色靈感', client: '挑剔的貓老闆', how: '游標到色區就按，中 3 次', stars: 3, pay: '160G', run: () => jobColor() },
];
// 每天最多接幾件（接了就算，放棄或失敗也算），隔天重新計算
const JOBS_PER_DAY = 5;
const jobsLeft = () => (S.tutorial !== undefined ? JOBS_PER_DAY : 0) || JOBS_PER_DAY - (S.jobDay === new Date().toDateString() ? S.jobCount : 0);
function jobBoard() {
  const d = S.chars.maru, left = jobsLeft();
  const why = left <= 0 ? '今天的委託接完了，明天會有新的' : d.inspiration < 20 ? '丸丸沒靈感了，吃點心補一下' : '';
  panel('打工看板', [], `<span>今天剩 <b>${Math.max(0, left)}/${JOBS_PER_DAY}</b> 件</span><span>靈感 ${d.inspiration | 0}・每件 20</span>`);
  $('panelBody').className = 'jobs';
  for (const job of JOBS) {
    const b = document.createElement('button');
    b.className = 'job';
    b.innerHTML = `<img src="assets/ui_job_${job.icon}.png" alt=""><span class="jobHead"><b>${job.name}</b><i>${'★'.repeat(job.stars)}${'☆'.repeat(3 - job.stars)}</i></span>`
      + `<em>${job.pay}</em><small class="jobClient">${job.client}</small><small class="jobHow">${job.how}</small>`;
    lock(b, why);
    b.onclick = () => {
      if (why) return;
      S.jobCount = JOBS_PER_DAY - jobsLeft() + 1; S.jobDay = new Date().toDateString();
      closePanel(); $('panelBody').className = ''; sfx.tap(); wake();
      d.inspiration -= 20; sitDown(); save(); ui();
      job.run();
    };
    $('panelBody').append(b);
  }
  // 字比較大、三件放不下時，先收起委託人那一行
  const body = $('panelBody');
  if (body.scrollHeight > body.clientHeight + 1) body.classList.add('snug');
}
// 坐到書桌的電腦後面。工作位置跟著書桌走：書桌擺哪個房間，丸丸就去哪裡接案
FRAMES.desk = [0, 0, 0, 7];
const deskRoom = () => Object.keys(S.rooms).find(r => S.rooms[r].some(it => it.id === 'desk'));
const deskItem = () => S.rooms[deskRoom()].find(it => it.id === 'desk');
function sitDown() {
  actor.maru.x = deskItem().x + 24; actor.maru.target = null; actor.maru.flip = false;
  act('maru', 'desk', 30000);
}
const plainLifeDraw = drawLife;
drawLife = now => {
  // 同一張書桌改畫在角色前面（往前一點，臉才露得出來）
  if (actor.maru.act === 'desk' && room() === deskRoom()) {
    const x = Math.round(deskItem().x);
    drawFurniture({ ...deskItem(), x, y: FLOOR - 40 }, 0);
    if (Math.floor(now / 250) % 2) { ctx.fillStyle = '#fff4b8'; ctx.fillRect(x + 8, FLOOR - 22, 2, 2); ctx.fillRect(x + 39, FLOOR - 17, 2, 2); }
  }
  plainLifeDraw(now);
};
let boardTimer = null;
work = () => {
  if (S.active !== 'maru') return toast('接案是丸丸的專長，先切換成丸丸');
  const where = deskRoom();
  if (!where) return toast('先把工作桌擺出來，丸丸才能接案');
  const away = room() !== where;
  wake(); sfx.tap();
  if (away) go(where);
  clearTimeout(boardTimer);
  boardTimer = setTimeout(() => {
    if (mode !== 'home' || room() !== where || !$('panel').hidden) return;
    sitDown();
    boardTimer = setTimeout(() => { if (mode === 'home' && room() === where && $('panel').hidden) jobBoard(); }, 900); // 先看牠坐好
  }, away ? 1600 : 0);
};
// 看板沒接案就關掉：站起來
$('close').addEventListener('click', () => { if ($('panelTitle').textContent === '打工看板') actor.maru.until = 1; });
