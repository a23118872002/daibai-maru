// 大白做點心小遊戲（攪拌 → 進烤箱抓時機 → 出爐），和丸丸的打工看板

// ---------- 做點心 ----------
const STIRS = 8, ZONE = [.42, .68]; // 要攪幾下、指針停在這段算剛剛好
let chef = null; // { step: 'mix' | 'bake' | 'done', taps, start, needle, great, last }

const cookUI = document.createElement('div');
cookUI.id = 'cookUI'; cookUI.hidden = true;
cookUI.innerHTML = '<p id="cookHint"></p><button id="cookBtn"></button>';
$('stage').append(cookUI);

function cook(dish) { // 食材和精力在 cookDish() 裡扣好了
  S.cooking = dish; save();
  chef = { dish, step: 'mix', taps: 0, start: performance.now(), needle: 0, great: false, last: 0 };
  setMode('cook'); showCook('攪拌均勻！連點下面的按鈕', '攪拌');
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
    if (chef.taps < STIRS) return showCook(`攪拌均勻！${chef.taps} / ${STIRS}`, '攪拌');
    if (RECIPES[chef.dish].quick) return serve(false);
    chef.step = 'bake'; chef.start = now;
    showCook(RECIPES[chef.dish].oven ? '進烤箱！指針走到綠色時出爐' : '加熱中！指針走到綠色時起鍋', RECIPES[chef.dish].oven ? '出爐！' : '起鍋！');
  } else if (chef.step === 'bake' && now - chef.start > 500) serve(chef.needle >= ZONE[0] && chef.needle <= ZONE[1]);
}
function serve(great) {
  const c = chef;
  c.step = 'done'; c.great = great; c.start = performance.now();
  const name = FOODS[c.dish].name;
  S.items[c.dish] = (S.items[c.dish] || 0) + (great ? 2 : 1); delete S.cooking; sfx.coin(); save();
  if (great) tone(1568, .25, .2, 'square', .05);
  showCook(great ? `火候剛剛好！${name} ×2` : `${name}做好了！`, '');
  setTimeout(() => {
    if (chef !== c) return;
    chef = null; cookUI.hidden = true; setMode('home'); act('daibai', 'happy', 2000);
    toast(great ? `大成功！${name} ×2` : `拿到${name}`);
  }, 2200);
}
$('cookBtn').onclick = cookTap;
if (S.cooking) { const k = S.cooking === true ? 'snack' : S.cooking; delete S.cooking; S.items[k] = (S.items[k] || 0) + 1; save(); } // 做到一半關掉也算做好

// 頭頂中間那幾排最高畫到哪，廚師帽才會戴在頭上（之後重畫大白也會跟著）
const hatTops = {};
function hatTop(f) {
  if (hatTops[f] !== undefined) return hatTops[f];
  const sheet = img(CHARS.daibai.sheet);
  if (!sheet.complete || !sheet.naturalWidth) return 22;
  const c = document.createElement('canvas'); c.width = 12; c.height = 64;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(sheet, f % 4 * 64 + 26, Math.floor(f / 4) * 64, 12, 64, 0, 0, 12, 64);
  const px = g.getImageData(0, 0, 12, 64).data;
  let i = 3; while (i < px.length && px[i] < 100) i += 4;
  return (hatTops[f] = i < px.length ? Math.floor(i / 48) : 22);
}
// 圖由 tools/draw_vfx.py 產生（cook_*.png），都照原尺寸畫
function drawCooking(now) {
  if (!chef) return;
  const bg = img(roomBg('kitchen'));
  ctx.fillStyle = '#cfe8d8'; ctx.fillRect(0, 0, 128, 128);
  if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0);
  const t = now - chef.start, beat = now - chef.last < 120; // 剛點完的瞬間有反應
  const face = chef.step === 'done' ? FRAMES.happy[Math.floor(now / 300) % 2] : beat ? FRAMES.idle[0] : idleFrame(now, 'daibai');
  const ox = chef.step === 'bake' ? 6 : 32, oy = 28 + (beat ? 2 : 0);
  drawSprite('daibai', face, ox, oy);
  spr('cook_hat', ox + 20, oy + hatTop(face) - 13);
  spr('cook_counter', 0, 84); // 料理檯

  if (chef.step === 'mix') {
    spr('cook_flour', 6, 78); spr('cook_milk', 96, 80);
    const a = chef.taps * 1.7 + (beat ? t / 40 : 0), lean = Math.cos(a);
    spr('cook_bowl', 40, 84, Math.floor(chef.taps / 2), 4);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, 128, 96); ctx.clip(); // 打蛋器下半截泡在麵糊裡
    spr('cook_whisk', 54 + lean * 9, 71 + Math.sin(a) * 1.5, lean < -.4 ? 0 : lean > .4 ? 2 : 1, 3);
    ctx.restore();
    if (beat) for (const [dx, dy, k] of [[-26, -4, 1], [25, -8, 0], [-18, -13, 0], [22, 0, 1]]) spr('vfx_exhaust', 60 + dx, 88 + dy, k, 2); // 麵粉噴起來
    for (let i = 0; i < STIRS; i++) spr('cook_pip', 25 + i * 10, 113, i < chef.taps ? 1 : 0, 2);
  } else if (chef.step === 'bake') {
    const k = (t / 1600) % 2; chef.needle = k < 1 ? k : 2 - k; // 指針來回跑
    spr('cook_oven', 69, 44, now / 300, 2);
    spr('cook_bake', 81, 62, Math.min(3, Math.floor(t / 1300)), 4);
    spr('cook_glass', 69, 44);
    if (t > 2500) spr('vfx_steam', 78, 36, now / 160, 4);
    spr('cook_gauge', 11, 101); // 綠色那段畫在圖上，改 ZONE 要一起改 draw_vfx.py 的 gauge
    spr('cook_needle', 11 + chef.needle * 100, 98);
    if (t > 12000) serve(false); // 放著不管也會烤好
  } else {
    spr('cook_tray', 28, 104);
    const n = chef.great ? 2 : 1;
    for (let i = 0; i < n; i++) spr(`food_${chef.dish}`, n === 2 ? 32 + i * 32 : 48, 80, 0, 4);
    for (let i = 0; i < (chef.great ? 6 : 3); i++) {
      const x = [20, 108, 28, 100, 40, 90][i], y = [72, 74, 44, 46, 28, 30][i];
      spr('vfx_spark', x - 6, y - 6, now / 130 + i * 1.5, 4);
    }
  }
}

// ---------- 打工看板 ----------
// 打工一共十種，每天抽五種放上看板（使用者 2027-01-01）；小遊戲在 jobs.js
const J = (id, icon, name, client, how, stars, pay, run) => ({ id, icon, name, client, how, stars, pay, run });
const JOBS = [
  J('rush', 'ui_job_rush', '超市理貨', '忙翻天的小雞店長', '15 秒內照順序按方向', 2, '130-160G', () => jobRush()),
  J('plate', 'ui_job_plate', '甜點店擺盤', '甜點店的小雞店長', '記住擺盤順序再照著點', 1, '100G+食材', () => jobPlate()),
  J('color', 'ui_job_color', '幫忙刷油漆', '挑剔的小雞房東', '對準色區按，中 3 次', 3, '220G', () => jobColor()),
  J('post', 'ico_box', '郵局分信', '郵局的小雞阿姨', '照信上的箭頭分類', 2, '130-160G', () => jobRush('郵局分信！', 10, 18)),
  J('water', 'ico_drop_sm', '幫忙澆花', '愛花的小雞奶奶', '水量剛好就停，中 3 次', 1, '100G', () => jobColor('幫忙澆花', 30, 0.6, 100)),
  J('find', 'ico_berry', '果園摘果子', '果園的小雞大叔', '找出指定的那一個', 1, '100G', () => jobFind()),
  J('count', 'ico_chick', '幫忙顧小雞', '培育屋的小雞老師', '數數看跑過幾隻', 2, '150G', () => jobCount()),
  J('dough', 'ico_cupcake', '麵包店揉麵', '麵包店的小雞師傅', '時間內揉滿 25 下', 1, '90G+食材', () => jobDough()),
  J('pair', 'ico_bear', '玩具店整理', '玩具店的小雞店員', '翻牌找出三對', 2, '150G', () => jobPair()),
  J('wash', 'ico_spark', '餐廳洗盤子', '餐廳的小雞主廚', '只點髒的盤子', 3, '220G', () => jobWash()),
];
const JOB_STORY = { rush: '新貨到了，店長忙不過來', plate: '下午茶時間快到了', color: '房東想換個新顏色', post: '信堆得比阿姨還高', water: '奶奶的花有點渴了', find: '大叔的籃子還空著', count: '小雞們又到處亂跑了', dough: '明天的麵包等著發酵', pair: '玩具全混在一起了', wash: '午餐的盤子堆成小山' };
const JOB_COST = [0, 15, 20, 30]; // 一、二、三顆星花的活力
// 今天的五種：一天抽一次，至少留一件一顆星的（新手教學要用）
function todaysJobs() {
  const day = new Date().toDateString();
  if (S.board?.day !== day || S.board.ids.some(id => !JOBS.some(j => j.id === id))) {
    const mixed = [...JOBS].sort(() => Math.random() - .5), easy = mixed.find(j => j.stars === 1);
    S.board = { day, ids: [easy, ...mixed.filter(j => j !== easy).slice(0, 4)].sort(() => Math.random() - .5).map(j => j.id) };
    save();
  }
  return S.board.ids.map(id => JOBS.find(j => j.id === id));
}
// 每天最多接幾件（接了就算，放棄或失敗也算），隔天重新計算
const JOBS_PER_DAY = 3; // 使用者 2027-01-01
const jobsLeft = () => (S.tutorial !== undefined ? JOBS_PER_DAY : 0) || JOBS_PER_DAY - (S.jobDay === new Date().toDateString() ? S.jobCount : 0);
function jobBoard() {
  const d = S.chars.maru, left = jobsLeft();
  const why = left <= 0 ? '今天的打工做完了，明天會有新的' : '';
  panel('打工看板', [], `<span>剩 <b>${Math.max(0, left)}</b> 次</span><span>活力 ${d.inspiration | 0}</span>`);
  $('panelBody').className = 'jobs';
  for (const job of todaysJobs()) {
    const b = document.createElement('button');
    b.className = 'job';
    const cost = JOB_COST[job.stars], no = why || (d.inspiration < cost ? '丸丸活力不夠，吃點心補一下' : '');
    b.innerHTML = `<span class="jobHead"><img src="${assetUrl(`${job.icon}.png`)}" alt=""><b>${job.name}</b><em>${job.pay}</em></span>`
      + `<small class="jobStory">${JOB_STORY[job.id]}</small><small class="jobHow">${job.how}</small>`
      + `<span class="jobFoot"><i>${'★'.repeat(job.stars)}${'☆'.repeat(3 - job.stars)}</i><span>活力 -${cost}</span><span class="take">接單</span></span>`;
    lock(b, no);
    b.onclick = e => {
      if (no || !e.target.closest('.take')) return;
      S.jobCount = JOBS_PER_DAY - jobsLeft() + 1; S.jobDay = new Date().toDateString();
      closePanel(); $('panelBody').className = ''; sfx.tap(); wake();
      d.inspiration -= cost; sitDown(); save(); ui();
      job.run();
    };
    $('panelBody').append(b);
  }
}
// 坐到書桌的電腦後面。工作位置跟著書桌走：書桌擺哪個房間，丸丸就去哪裡打工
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
  if (S.active !== 'maru') return toast('打工是丸丸的工作，先切換成丸丸');
  const where = deskRoom();
  if (!where) return toast('先把工作桌擺出來，丸丸才能打工');
  const away = room() !== where;
  wake(); sfx.tap();
  if (away) go(where);
  clearTimeout(boardTimer);
  boardTimer = setTimeout(() => {
    if (mode !== 'home' || room() !== where || !$('panel').hidden) return;
    sitDown();
    boardTimer = setTimeout(() => { if (mode === 'home' && room() === where && $('panel').hidden) jobBoard(); }, 900); // 先看他坐好
  }, away ? 1600 : 0);
};
// 看板沒挑工作就關掉：站起來
$('close').addEventListener('click', () => { if ($('panelTitle').textContent === '打工看板') actor.maru.until = 1; });
