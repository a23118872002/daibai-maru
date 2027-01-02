// ---------- 百變小雞（規格書 4.4）：孵蛋窩 → 蛋 → 孵化 → 放養 → 圖鑑 ----------

const EGG = {
  incubator: 600, egg: 250, feed: 20,
  hatch: DEMO ? 20000 : 4 * 3600000,   // 孵化時間（試玩模式 20 秒）
  feather: DEMO ? 30000 : 3 * 3600000, // 掉金幣羽毛的間隔
  max: 4,                              // 後院最多養幾隻
};
// 由上到下比對，第一個符合的就是他的品種。need 看的是孵化期間的照顧
const CHICKS = {
  boba:  { name: '珍奶小雞',   wear: 'boba',  hint: '孵蛋時多喝珍奶',     need: e => e.boba >= 2 },
  art:   { name: '文青小雞',   wear: 'beret', hint: '孵蛋時丸丸勤打工',   need: e => e.job >= 3 },
  daifuku: { name: '草莓大福雞', wear: 'daifuku', hint: '孵蛋時大白常做點心', need: e => e.bake >= 3 },
  night: { name: '熬夜社畜雞', wear: 'night', hint: '半夜還在照顧他們',   need: e => e.night >= 2 },
  box:   { name: '厭世紙箱雞', wear: 'box',   hint: '孵蛋時都不去看他', need: e => e.peek === 0 },
  plain: { name: '原味軟綿雞', wear: null,    hint: '偶爾看看蛋，平平淡淡地孵',       need: () => true },
};
const NEST = { x: 22, y: 60 }; // 孵蛋窩在後院的位置

function farm() {
  S.farm = S.farm || { incubator: false, egg: null, chicks: [], dex: {}, feed: 0 };
  return S.farm;
}
const eggReady = () => farm().egg && Date.now() - farm().egg.start >= EGG.hatch;
const boarded = () => farm().boarded || (farm().boarded = []); // 寄養在培育屋的小雞
const lively = c => Date.now() - c.fed < 86400000; // 一天內餵過才有精神

// ----- 培育屋 -----
Object.defineProperty(PLACES.find(p => p.id === 'nursery'), 'locked', { get: () => (S.phone || DEMO ? '' : '買了智慧型手機後開放') });
SCENES.nursery = {
  hello: '歡迎來到蛋蛋培育屋～',
  menu: () => [['孵蛋窩', buyNest], ['神秘蛋', buyEgg], ['小雞飼料', buyFeed], ['寄養／接回', boarding]],
};
function buyNest() {
  const f = farm();
  panel('軟綿孵蛋窩', [[f.incubator ? '已購買' : `購買 ${EGG.incubator} G`, () => {
    S.gold -= EGG.incubator; f.incubator = true; sfx.coin(); toast('孵蛋窩送到後院了！');
  }, f.incubator ? '已經買過了' : short(EGG.incubator)]], `放在後院（從廚房往右走），用來孵蛋。金幣 ${S.gold} G`);
}
function buyEgg() {
  const f = farm();
  const why = !f.incubator ? '要先買孵蛋窩' : f.egg ? '窩裡已經有一顆蛋了' : f.chicks.length >= EGG.max ? `後院最多養 ${EGG.max} 隻，可以先送一隻去寄養` : short(EGG.egg);
  panel('神秘蛋', [[`購買 ${EGG.egg} G`, () => {
    S.gold -= EGG.egg; f.egg = { start: Date.now(), boba: 0, job: 0, night: 0, bake: 0, peek: 0 }; sfx.coin(); toast('蛋放進孵蛋窩了！到後院看看');
  }, why]], `孵出什麼，看這段時間怎麼照顧。金幣 ${S.gold} G`);
}
const buyFeed = gameAction(function () {
  const f = farm();
  panel('小雞飼料', [[`購買 1 份 ${EGG.feed} G`, () => { S.gold -= EGG.feed; f.feed++; sfx.coin(); buyFeed(); }, short(EGG.feed)]], `現有 ${f.feed} 份　金幣 ${S.gold} G`, 'feedShop');
});

// ----- 寄養：後院滿了可以先放在培育屋，圖鑑保留，隨時接回 -----
function boarding() {
  const f = farm(), away = boarded(), name = c => nameOf(c);
  panel('寄養／接回', [
    ...f.chicks.map((c, i) => [`送去寄養：${name(c)}`, () => { away.push(...f.chicks.splice(i, 1)); birds.length = 0; toast(`${name(c)}先住在培育屋`); boarding(); }, c.trip && '他還在探險，回來再說']),
    ...away.map((c, i) => [`接回家：${name(c)}`, () => {
      const [back] = away.splice(i, 1); back.fed = back.drop = Date.now(); back.out = false; f.chicks.push(back); toast(`${name(back)}回家了！`); boarding();
    }, f.chicks.length >= EGG.max && `後院最多養 ${EGG.max} 隻`]),
  ], f.chicks.length || away.length ? `後院 ${f.chicks.length} / ${EGG.max} 隻　寄養中 ${away.length} 隻（免費）` : '還沒有小雞可以寄養');
}

// ----- 帶出門：一天只能選一次，最多 2 隻，跟在後面走 -----
const TAKE = 2;
const chickDay = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
const pickedToday = () => farm().pickDay === chickDay();
const taken = () => farm().chicks.filter(c => c.out && !c.trip).slice(0, TAKE);
function pickChicks(go) {
  const f = farm(), n = taken().length;
  panel('要帶誰出門？', [
    ...f.chicks.filter(c => !c.trip).map(c => [nameOf(c), () => { c.out = !c.out; pickChicks(go); },
      !c.out && n >= TAKE && `最多帶 ${TAKE} 隻`]),
    [n ? `帶 ${n} 隻出發 ▸` : '不帶，直接出發 ▸', () => { farm().pickDay = chickDay(); go(); }],
  ], `一天只能選一次，最多帶 ${TAKE} 隻。打勾的跟你出門。<br><small>${[...new Set(f.chicks.map(c => c.kind))].map(k => `${CHICKS[k].name}：${PERKS[k]}`).join('<br>')}</small>`);
  $('panelBody').className = 'pick';
  const picks = f.chicks.filter(c => !c.trip);
  [...$('panelBody').querySelectorAll('button')].slice(0, picks.length).forEach((b, i) => {
    if (!picks[i].out) return;
    const tick = document.createElement('img');
    tick.src = assetUrl('ico_check.png'); tick.alt = ''; tick.className = 'tick';
    b.prepend(tick);
  });
}
const goOut = BUTTONS.find(b => b[2] === 'out')[1];
goOut.around(plainOut => () => {
  if (!farm().chicks.length) return plainOut();
  if (pickedToday()) { toast('今天已經選過要帶誰了'); return plainOut(); }
  pickChicks(plainOut);
});
goOut.after(() => { save(); ui(); });
function drawFollowers(now, x, y, still, right) { // still：停下來時站著呼吸；right：往右走，小雞跟在左後方
  taken().forEach((c, i) => drawChick(c.kind, right ? x - i * 19 : x + i * 19, y, still ? Math.floor(now / 700 + i) % 2 : 2 + Math.floor(now / 180 + i) % 2, !!right));
}
const CHICK_FOOT = 29; // 32 格圖裡腳底那一排，外出時要踩在角色同一條地上

drawOutside.around(plainOutside => now => {
  plainOutside(now);
  const pack = taken();
  if (!pack.length) return;
  const { cx, oy, right, gap } = outChar;
  const y = oy + FOOT[S.active] - CHICK_FOOT; // 腳底對齊角色
  pack.forEach((c, i) => {
    const chickX = Math.round(cx + (right ? -(i + 1) : i + 1) * gap - 16);
    const still = !turning;
    drawChick(c.kind, chickX, y, still ? Math.floor(now / 700 + i) % 2 : 2 + Math.floor(now / 180 + i) % 2, right);
  });
});
drawShop.around(plainShop => now => { plainShop(now); drawFollowers(now, 34, 96, true); /* 右邊是選單 */ });

stroll.around(plainStroll => () => {
  const before = S.strolled;
  plainStroll();
  if (S.strolled !== before && taken().length) { add(S.active, 'mood', 5); toast('帶小雞散步好開心！心情再 +5'); ui(); }
});

// ----- 同伴好處：打勾帶出門的那兩隻，他的好處一直有效 -----
const PERKS = {
  plain: '散步心情再 +5', boba: '超市的便當和珍奶便宜 5 G', art: '散步時丸丸活力再 +10',
  night: '回家時偶爾撿到 5～10 G', daifuku: '做點心偶爾多一份', box: '叫外送免運費',
};
const friend = kind => taken().some(c => c.kind === kind);

stroll.around(perkStroll => () => {
  const before = S.strolled;
  perkStroll();
  if (S.strolled === before) return;
  if (friend('plain')) add(S.active, 'mood', 5);
  if (friend('art')) add('maru', 'inspiration', 10);
  ui();
});

market.around(plainMarket => () => {
  const was = [FOODS.bento.price, FOODS.boba.price];
  if (friend('boba')) { FOODS.bento.price -= 5; FOODS.boba.price -= 5; }
  plainMarket();
  [FOODS.bento.price, FOODS.boba.price] = was;
});
let wentOut = false;

setMode.after(m => {
  if (m === 'out') wentOut = true;
  if (m !== 'home' || !wentOut) return;
  wentOut = false;
  for (const c of taken()) loveDaily(c, 'walked', 3); // 帶出門回到家
  if (!friend('night') || Math.random() > .3 || Date.now() - (farm().found || 0) < 3600000) return;
  const gold = 5 + (Math.random() * 6 | 0);
  S.gold += gold; farm().found = Date.now(); sfx.coin(); toast(`社畜雞在路上撿到 ${gold} G！`); save(); ui();
});

// ----- 孵蛋時的照顧傾向 -----
function care(kind) {
  const e = farm().egg;
  if (!e) return;
  if (kind) e[kind] = (e[kind] || 0) + 1;
  if (new Date().getHours() < 5) e.night++;
}

feed.around(farmFeed => food => { const before = S.items[food]; farmFeed(food); if (S.items[food] < before) care(food === 'boba' ? 'boba' : null); });
poke.after(() => care());
bath.after(() => care());
jobEnd.after(pay => { if (pay) care('job'); });

// ----- 客廳裡：窩、蛋、小雞 -----
const birds = []; // 畫面上的位置，不存檔
// 身體每一格的臉相對「站著」移動多少（和 tools/draw_chicks.py 的 FRAMES 一樣）；2、3 是側走，用側面的臉
const CHICK_POSE = [[0, 0], [0, 1], [0, 0], [0, -1], [0, -3], [0, -6], [0, 6], [0, 7], [0, -3], [0, -6], [0, 0], [0, -1], [0, 0], [0, -1], [0, 0], [0, 0]];
const FACE = { normal: 0, happy: 1, blink: 2, sleep: 3, wow: 4, angry: 5, sad: 6, love: 7 };
function chickSide(fr) { return fr === 2 || fr === 3 || fr === 8 || fr === 9; }
function chickBaked(fr) { return fr >= 14; } // 往前趴：臉已畫在身體格
function chickBack(fr) { return fr >= 10 && fr <= 13; }
function drawChick(kind, x, y, frameNo, flip, face) {
  if (frameNo >= 16) return drawCrawl(kind, x, y, frameNo - 16, flip); // 趴著前進：整隻另外一張圖
  const faces = chickSide(frameNo) ? 'chick_faces_side.png' : 'chick_faces.png';
  const layers = [`chick_body_${kind}.png`];
  if (!chickBack(frameNo) && !chickBaked(frameNo)) layers.push(faces);
  if (CHICKS[kind].wear) layers.push(`chick_wear_${CHICKS[kind].wear}.png`);
  if (!face) face = frameNo >= 6 && frameNo <= 7 ? 'sleep' : (frameNo === 4 || frameNo === 5 || frameNo === 8 || frameNo === 9) ? 'happy' : (Date.now() + x * 97) % 3700 < 180 ? 'blink' : 'normal';
  const lift = frameNo === 5 || frameNo === 9 ? 6 : frameNo === 4 || frameNo === 8 ? 3 : 0; // 和大白丸丸一樣：影子留在地上，跳得越高越小
  const sw = Math.max(4, 10 - lift);
  ctx.fillStyle = `rgba(90,60,40,${Math.max(.1, .22 - lift * .02)})`;
  ctx.fillRect(x + 16 - (sw >> 1) + 1, y + 30, sw - 2, 1);
  ctx.fillRect(x + 16 - (sw >> 1), y + 31, sw, 2);
  ctx.save();
  if (flip) { ctx.translate(x + 16, 0); ctx.scale(-1, 1); ctx.translate(-x - 16, 0); }
  for (const name of layers) {
    const i = img(name);
    const isFace = name === faces, n = isFace ? FACE[face] : frameNo, pose = CHICK_POSE[frameNo] || [0, 0], [dx, dy] = isFace ? pose : [0, 0];
    if (i.complete && i.naturalWidth) ctx.drawImage(lit(i), n % 4 * 32, Math.floor(n / 4) * 32, 32, 32, x + dx, y + dy, 32, 32);
  }
  ctx.restore();
}
function drawCrawl(kind, x, y, n, flip) {
  const i = img(`chick_crawl_${kind}.png`);
  ctx.fillStyle = 'rgba(90,60,40,.22)';
  ctx.fillRect(x + 8, y + 30, 16, 1);
  ctx.save();
  if (flip) { ctx.translate(x + 16, 0); ctx.scale(-1, 1); ctx.translate(-x - 16, 0); }
  if (i.complete && i.naturalWidth) ctx.drawImage(lit(i), n % 4 * 32, Math.floor(n / 4) * 32, 32, 32, x, y, 32, 32);
  ctx.restore();
}
function drawFarm(now, front) { // 先畫角色後面那一層，再畫前面那一層
  const here = room(), f = farm();
  if (here !== 'living' && here !== 'yard') return;
  const draw = (name, ...args) => { const i = img(name); if (i.complete && i.naturalWidth) ctx.drawImage(i, ...args); };
  if (!front && f.incubator && here === 'yard') {
    draw('incubator.png', NEST.x, NEST.y);
    if (f.egg) { // 窩的前緣蓋在蛋前面，蛋才是坐在窩裡
      const beat = Math.floor(now / 250) % 16;
      spr('egg', NEST.x, NEST.y, eggReady() ? 2 : beat === 1 || beat === 3 ? 1 : 0, 3);
      spr('prop_nest_front', NEST.x, NEST.y);
    }
  }
  if (front) { drawBall(now); if (here === 'yard') { drawSweep(now); drawPoof(); } }
  else { dropPoops(); if (here === 'yard') for (const p of poops()) drawPoop(p.x, p.y); }
  if (!front && here === 'yard') pickChickAct(now);
  f.chicks.forEach((c, i) => {
    const b = birds[i] || (birds[i] = { x: 10 + i * 22, target: null, next: 0, jump: 0 });
    if ((i % 2 === 1) !== front) return; // 單數號站前面、雙數號站後面
    b.shown = here === 'yard'; // 小雞只待在後院
    b.shown = b.shown && !away(c);
    if (!b.shown) return;
    if (chickInAct(i)) return;
    if (now > b.next) { b.next = now + 2500 + Math.random() * 4000; b.target = Math.random() < .5 ? 2 + Math.random() * 80 : null; b.stillFrom = 0; }
    let frameNo = Math.floor(now / 500) % 2;
    if (b.jump > now) { frameNo = 4 + Math.floor(now / 150) % 2; b.stillFrom = 0; }
    else if ((S.asleep && isNight()) || !lively(c)) { frameNo = 6 + Math.floor(now / 700) % 2; b.target = null; }
    else if (b.target !== null) {
      const d = b.target - b.x;
      b.x += Math.sign(d) * Math.min(Math.abs(d), .25);
      b.flip = d > 0; frameNo = 2 + Math.floor(now / 180) % 2;
      if (Math.abs(d) < 1) { b.target = null; b.stillFrom = now; }
    } else if (!b.stillFrom) b.stillFrom = now;
    b.y = front ? 94 + (i >> 1) * 4 : 70 + (i >> 1) * 7;
    const night = S.asleep && isNight();
    const face = night ? 'sleep' : !lively(c) ? 'sad' : b.loved > now ? 'love' : b.jump - now > 1300 ? 'wow'
      : b.jump > now || c.trip ? 'happy' : poops().length >= 3 ? 'angry' : null; // null：照動作自己決定（偶爾眨眼）
    drawChick(c.kind, Math.round(b.x), b.y, frameNo, b.flip, face);
    if (c.trip) { // 帶了東西回來
      spr('prop_gift_box', b.x + 10, b.y - 6 - Math.floor(now / 300) % 2);
    }
    // 金幣羽毛掉在後院地上，不跟著小雞走（使用者 2027-01-02）
    if (!c.plume && Date.now() - c.drop >= EGG.feather && lively(c)) { c.plume = { x: Math.round(Math.max(6, Math.min(108, b.x + 10))), y: b.y + 20 }; save(); }
  });
  if (front && here === 'yard') drawChickAct(now);
  if (!front && here === 'yard') for (const c of f.chicks) if (c.plume) draw('feather.png', c.plume.x, c.plume.y - Math.floor(now / 500) % 2);
}
// 點地上的羽毛就撿起來
function pickPlume(x, y) {
  const c = room() === 'yard' && farm().chicks.find(c => c.plume && x > c.plume.x - 4 && x < c.plume.x + 14 && y > c.plume.y - 4 && y < c.plume.y + 14);
  if (!c) return false;
  const gold = 15 + (Math.random() * 11 | 0);
  S.gold += gold; delete c.plume; c.drop = Date.now(); sfx.coin(); toast(`撿到金幣羽毛！+${gold} G`); save(); ui();
  return true;
}

const drawBack = now => drawFarm(now, false);
drawLife.around(farmDraw => now => { drawFarm(now, true); farmDraw(now); });

function tapNest() {
  const f = farm(), e = f.egg;
  if (!e) return panel('軟綿孵蛋窩', [], '窩裡空空的，到蛋蛋培育屋買一顆神秘蛋吧。');
  if (eggReady()) return hatch();
  e.peek = (e.peek || 0) + 1; save();
  const left = Math.ceil((EGG.hatch - (Date.now() - e.start)) / 1000);
  const time = left > 3600 ? `${Math.floor(left / 3600)} 小時 ${Math.ceil(left % 3600 / 60)} 分` : left > 60 ? `${Math.ceil(left / 60)} 分鐘` : `${left} 秒`;
  panel('孵蛋中', [], `還要 ${time}<br><br>喝珍奶 ${e.boba} 次　打工 ${e.job} 次　做點心 ${e.bake || 0} 次　半夜照顧 ${e.night} 次`);
}
function hatch() {
  const f = farm(), kind = Object.keys(CHICKS).find(k => CHICKS[k].need(f.egg)), first = !f.dex[kind];
  f.chicks.push({ kind, born: Date.now(), fed: Date.now(), drop: Date.now(), poopAt: Date.now() + POOP.after });
  f.dex[kind] = f.dex[kind] || Date.now(); f.egg = null;
  sfx.coin(); diary('daibai', `蛋孵出來了，是一隻${CHICKS[kind].name}！`); save(); ui();
  panel('孵出來了！', [['歡迎你！', () => {}]], `<b>${CHICKS[kind].name}</b>${first ? '（圖鑑新增）' : ''}<br>記得每天餵他。`);
}
function tapChick(i) {
  const c = farm().chicks[i], b = birds[i];
  if (chickInAct(i)) endChickAct(performance.now());
  if (c.trip) return welcomeBack(c, b);
  const busy = farm().chicks.some(x => x.trip);
  panel(nameOf(c), [
    [`餵飼料（剩 ${farm().feed}）`, () => {
      farm().feed--; c.fed = Date.now(); c.poopAt = c.poopAt || Date.now() + POOP.after; b.jump = performance.now() + 2000; sfx.eat(); toast('啾啾！吃飽了');
      if (Date.now() - (c.loveFed || 0) > 7200000) { c.loveFed = Date.now(); love(c, 3); }
      if (typeof taskDid === 'function') taskDid('chick');
    }, farm().feed < 1 && '沒有飼料了，到蛋蛋培育屋買'],
    ['跟他說話', () => talkTo(i), !lively(c) && '先餵他再聊'],
    ['摸摸', () => {
      b.jump = performance.now() + 1500; b.loved = performance.now() + 3000; sfx.poke();
      if (Date.now() - (c.petted || 0) > 1800000) { c.petted = Date.now(); add(S.active, 'mood', 5); add(S.active, 'inspiration', 5); toast('好軟～心情 +5'); love(c, 2); }
    }],
    [`丟球一起玩（今天剩 ${playsLeft(c)} 次）`, () => { playBall(i); love(c, 2); }, !playsLeft(c) ? '今天玩夠了，明天再來' : !lively(c) && '餓到沒力氣玩，先餵一下'],
    [`派去小探險（${DEMO ? '15 秒' : '4 小時'}）`, () => {
      c.trip = Date.now() + TRIP; c.out = false; toast(`${nameOf(c)}出發探險了！`);
    }, busy ? '一次只能派一隻出去' : !lively(c) && '餓著肚子走不動，先餵一下'],
    ['幫他取名字', () => rename(c)],
  ], `${CHICKS[c.kind].name}　${lively(c) ? '很有精神' : '餓到沒力氣了，一直打瞌睡'}<br>親密度 ${hearts(c)}`);
}

// ----- 名字、親密度、小探險 -----
// 每種小雞只有他帶得回來的東西
const LOOT = { plain: 'eggshell', boba: 'pearlband', art: 'palette', night: 'eyemask', daifuku: 'berryclip', box: 'boxhouse' };
Object.assign(ACCESSORIES, {
  eggshell:  { name: '蛋殼帽',     part: 'hat',     price: 0, gift: true, cx: 33, cy: 27, size: 24, side: [-4, 0], art: ['side'] },
  pearlband: { name: '珍珠髮箍',   part: 'hat',     price: 0, gift: true, cx: 33, cy: 25, size: 26, side: [-4, 0], art: ['side'] },
  palette:   { name: '調色盤',     part: 'hand',    price: 0, gift: true, cx: 47, cy: 49, size: 20, side: [-28, 0], art: ['side'] },
  eyemask:   { name: '睡眠眼罩',   part: 'glasses', price: 0, gift: true, cx: 32, cy: 37, size: 24, side: [-9, 0], art: ['side'] },
  berryclip: { name: '草莓髮夾',   part: 'hat',     price: 0, gift: true, cx: 42, cy: 25, size: 14, side: [-4, 0], art: ['side'] },
});
CATALOG.boxhouse = { name: '紙箱屋', type: 'decor', price: 0 }; // 沒有 cat，店裡不賣
const lootName = k => (ACCESSORIES[LOOT[k]] || CATALOG[LOOT[k]]).name;
const loot = () => farm().loot || (farm().loot = {}); // 拿到過的品種
const LOOT_CHANCE = .3;
function takeLoot(kind) {
  const id = LOOT[kind];
  loot()[kind] = true;
  if (ACCESSORIES[id]) { addAcc(id); return `${lootName(kind)}（到「換裝飾」穿戴）`; }
  S.furniture[id] = (S.furniture[id] || 0) + 1; return `${lootName(kind)}（到布置房間擺放）`;
}
const nameOf = c => c.name || CHICKS[c.kind].name;
function rename(c) {
  panel('幫他取名字', [['就叫這個', () => {
    const v = $('chickName').value.replace(/[<>&]/g, '').trim().slice(0, 6);
    c.name = v; toast(v ? `以後就叫「${v}」！` : '改回原本的名字');
  }]], `<input id="chickName" maxlength="6" placeholder="最多 6 個字" value="${c.name || ''}" style="font:inherit;text-align:center;padding:6px;width:100%">`);
}
// 累積到門檻就升一級，每級送一次小禮物
const LEVELS = [
  { need: 10, gift: '手作點心 ×1', take: () => S.items.snack++ },
  { need: 25, gift: '食材 ×4', take: () => addGroceries(4) },
  { need: 50, gift: '珍珠奶茶 ×2', take: () => (S.items.boba = (S.items.boba || 0) + 2) },
  { need: 100, gift: '100 G', take: () => (S.gold += 100) },
];
const hearts = c => { const lv = c.level || 0; return '♥'.repeat(lv) + '♡'.repeat(LEVELS.length - lv) + (lv < LEVELS.length ? `（${c.love || 0} / ${LEVELS[lv].need}）` : '（最好的朋友）'); };
function love(c, points) {
  c.love = (c.love || 0) + points;
  const next = LEVELS[c.level || 0];
  if (!next || c.love < next.need) return;
  c.level = (c.level || 0) + 1; next.take(); sfx.coin();
  setTimeout(() => toast(`和${nameOf(c)}更親近了！收到 ${next.gift}`), 900);
  save(); ui();
}
const TRIP = DEMO ? 15000 : 4 * 3600000;
const away = c => !!c.trip && Date.now() < c.trip;
// 一天只算一次的親密度
function loveDaily(c, key, points) {
  const today = new Date().toDateString();
  if (c[key] === today) return;
  c[key] = today; love(c, points); save();
}
function welcomeBack(c, b) {
  const finds = [
    () => { const g = 20 + (Math.random() * 21 | 0); S.gold += g; return `${g} G`; },
    () => addGroceries(3),
    () => { farm().feed += 2; return '小雞飼料 ×2'; },
    () => { S.items.snack++; return '手作點心 ×1'; },
  ];
  const got = !loot()[c.kind] && Math.random() < LOOT_CHANCE ? takeLoot(c.kind) : finds[Math.random() * finds.length | 0]();
  delete c.trip; b.jump = performance.now() + 2000; sfx.coin(); love(c, 2); toast(`${nameOf(c)}回來了！帶回 ${got}`); save(); ui();
}

function farmTap(x, y) {
  if (room() !== 'living' && room() !== 'yard') return false;
  if (room() === 'yard' && sweep(x, y)) return true;
  if (pickPlume(x, y)) return true;
  const f = farm(), at = birds.findIndex((b, i) => i < f.chicks.length && b.shown && x > b.x + 4 && x < b.x + 30 && y > b.y + 6 && y < b.y + 32);
  if (at >= 0) { tapChick(at); return true; }
  if (f.incubator && room() === 'yard' && x > NEST.x && x < NEST.x + 32 && y > NEST.y && y < NEST.y + 32) { tapNest(); return true; }
  return false;
}
screenTap.around(plainTap => e => {
  const r = $('screen').getBoundingClientRect();
  if (mode === 'home' && farmTap((e.clientX - r.left) / r.width * 128, (e.clientY - r.top) / r.height * 128)) return;
  plainTap(e);
});

// 後院還空著的時候，提示怎麼養小雞

arrive.around(farmArrive => (key, side) => {
  farmArrive(key, side);
  if (key === 'yard' && !farm().incubator) toast('還沒有小雞。買了手機後，到蛋蛋培育屋買孵蛋窩和蛋');
});
if (DEMO) Object.assign(farm(), { poops: [] });
if (DEMO) Object.assign(farm(), { incubator: true, chicks: ['boba', 'plain'].map(kind => ({ kind, born: Date.now(), fed: Date.now(), drop: Date.now(), poopAt: Date.now() + 5000 })), dex: { boba: 1, plain: 1 } }); // 試玩模式先放兩隻

// ----- 客廳下方是大門口：有外送就開門拿，沒有就出門 -----
const delivered = () => atDoor() || !!S.parcel;
const plainDown = $('navD').onclick;
ui.after(() => {
  $('navD').classList.remove('door', 'dot');
  if (mode !== 'home' || room() !== 'living') return;
  $('navD').hidden = false;
  $('navD').classList.add('door');
  navLabel($('navD'), '', atDoor() ? '開門拿外送' : S.parcel ? '拿門口外送' : '出門'); // 右下角的小門
  $('navD').classList.toggle('dot', delivered());
});
$('navD').onclick = e => {
  if (mode !== 'home' || room() !== 'living') return plainDown.call($('navD'), e);
  sfx.tap();
  if (delivered()) answerDoor(); else goOut();
};

// ----- 大便：餵過一陣子後出現，點一下掃掉。放著不清也不會生病 -----
const POOP = { after: DEMO ? 8000 : 2 * 3600000, max: 3 };
const poops = () => farm().poops || (farm().poops = []);
function dropPoops() {
  if (sweeping) return;
  for (const c of farm().chicks) {
    if (!c.poopAt || Date.now() < c.poopAt || poops().length >= POOP.max) continue;
    poops().push({ x: 6 + Math.random() * 70 | 0, y: (Math.random() < .5 ? 100 : 112) + Math.random() * 6 | 0 }); c.poopAt = 0; save();
  }
}
function drawPoop(x, y) { drawMess(x, y); }
function sweep(x, y) {
  const at = poops().findIndex(p => x > p.x - 3 && x < p.x + 13 && y > p.y - 3 && y < p.y + 12);
  if (at < 0) return false;
  const p = poops()[at];
  poof.push({ x: p.x + 5, y: p.y + 4, t: Date.now() });
  poops().splice(at, 1); S.gold += 2; add(S.active, 'clean', 2); sfx.coin(); toast('掃乾淨了！清潔 +2、+2 G'); save(); ui();
  return true;
}

let sweeping = null, poof = [];
function sweepLanes() { // 上面一排先從左掃到右，下面一排再從右掃回來
  const list = poops(), ys = list.map(p => p.y);
  const lo = Math.min(...ys), hi = Math.max(...ys), mid = (lo + hi) / 2;
  const two = hi - lo >= 6 && list.some(p => p.y < mid) && list.some(p => p.y >= mid);
  const botY = y => Math.max(86, Math.min(102, Math.round(y - 14)));
  if (!two) return [{ dir: 1, y: botY((lo + hi) / 2), from: -32, to: 132, cut: null }];
  const up = list.filter(p => p.y < mid), dn = list.filter(p => p.y >= mid);
  return [
    { dir: 1, y: botY(Math.min(...up.map(p => p.y))), from: -32, to: 132, cut: mid, high: true },
    { dir: -1, y: botY(Math.min(...dn.map(p => p.y))), from: 132, to: -32, cut: mid, high: false },
  ];
}
function sweepAll() {
  if (sweeping) return;
  const n = poops().length;
  if (!n) return;
  sweeping = { start: Date.now(), n, pass: 0, lanes: sweepLanes() };
  wake();
}
function drawPoof() {
  const now = Date.now();
  poof = poof.filter(p => now - p.t < 420);
  for (const p of poof) {
    const k = (now - p.t) / 420;
    spr('vfx_poof', p.x - 9, p.y - 11 - k * 3, k * 3, 3);
  }
}
function finishSweep() {
  const n = sweeping.n;
  sweeping = null; poops().length = 0;
  S.gold += 2 * n; add(S.active, 'clean', 2 * n); sfx.coin();
  toast(`掃乾淨了！清潔 +${2 * n}、+${2 * n} G`); save(); ui();
}
function drawSweep(now) {
  if (!sweeping) return;
  const lane = sweeping.lanes[sweeping.pass];
  const x = lane.from + lane.dir * (Date.now() - sweeping.start) * 0.04;
  const i = img('furn_cleaner.png');
  if (i.complete && i.naturalWidth) {
    ctx.save();
    if (lane.dir < 0) { ctx.translate(Math.round(x) + 32, 0); ctx.scale(-1, 1); ctx.drawImage(i, Math.floor(now / 150) % 2 * 32, 0, 32, 32, 0, lane.y, 32, 32); }
    else ctx.drawImage(i, Math.floor(now / 150) % 2 * 32, 0, 32, 32, Math.round(x), lane.y, 32, 32);
    ctx.restore();
  }
  const list = poops(), mouth = lane.dir > 0 ? x + 18 : x + 8;
  for (let k = list.length - 1; k >= 0; k--) {
    const p = list[k];
    const onLane = lane.cut == null || (lane.high ? p.y < lane.cut : p.y >= lane.cut);
    const hit = lane.dir > 0 ? p.x < mouth : p.x > mouth;
    if (onLane && hit) { poof.push({ x: p.x + 5, y: p.y + 4, t: Date.now() }); list.splice(k, 1); }
  }
  const done = lane.dir > 0 ? x > lane.to : x < lane.to;
  if (done) {
    sweeping.pass++; sweeping.start = Date.now();
    if (sweeping.pass >= sweeping.lanes.length) finishSweep();
  }
}
const plainTalk = BUTTONS.find(b => b[2] === 'interact')[1].current();
function yardMenu() {
  const chicks = farm().chicks.map((c, i) => [c, i]).filter(([c]) => !away(c));
  panel('後院', [
    [`掃大便（${poops().length} 坨）`, sweepAll, sweeping ? '正在掃' : !poops().length && '地上很乾淨'],
    ...chicks.map(([c, i]) => [`和${nameOf(c)}玩 ${'♥'.repeat(c.level || 0)}`, () => tapChick(i)]),
    ['和大白丸丸互動', plainTalk],
  ], chicks.length ? '' : farm().chicks.length ? '小雞出門探險了' : '還沒有小雞，到蛋蛋培育屋買孵蛋窩和蛋');
}
BUTTONS.find(b => b[2] === 'interact')[1].around(next => () => room() === 'yard' ? yardMenu() : next());

BUTTONS.find(b => b[2] === 'clean')[1].around(plainClean => () => {
  if (room() !== 'yard') return plainClean();
  panel('清潔', [
    [`掃大便（${poops().length} 坨）`, sweepAll, sweeping ? '正在掃' : !poops().length && '地上很乾淨'],
    ['去浴室（洗澡、廁所）', () => go('bath')],
  ]);
});

// ----- 丟球：每隻一天 3 次 -----
const PLAYS = 3;
const playsLeft = c => PLAYS - (c.playDay === new Date().toDateString() ? c.plays : 0);
let ball = null;
function playBall(i) {
  const c = farm().chicks[i], b = birds[i], from = actor[S.active].x;
  c.plays = PLAYS - playsLeft(c) + 1; c.playDay = new Date().toDateString();
  const to = Math.max(6, Math.min(90, from + (from > 64 ? -44 : 44)));
  ball = { start: performance.now(), from, to: to + 14 };
  b.next = performance.now() + 2500; b.target = to;
  setTimeout(() => { b.jump = performance.now() + 1500; say(i, '啾！接到了！'); }, 1400);
  add(S.active, 'mood', 4); sfx.poke(); toast('一起玩球！心情 +4');
}
function drawBall(now) {
  if (!ball) return;
  const t = (now - ball.start) / 900;
  if (t > 2.4) { ball = null; return; }
  const k = Math.min(1, t), x = Math.round(ball.from + (ball.to - ball.from) * k), y = Math.round(110 - Math.sin(Math.PI * k) * 46);
  spr('prop_ball', x - 5, y - 5, k * 8, 3);
}

// ----- 對話泡泡：小雞自己叫，也可以跟他說話 -----
const oneLine = list => list[Math.random() * list.length | 0];
let chickSay = null, charSay = null, nextPeep = Date.now() + 4000;
function say(i, text) { chickSay = { i, text, until: Date.now() + 2200 }; }
const talkTo = gameAction(function (i) {
  loveDaily(farm().chicks[i], 'talked', 1);
  const who = S.active, wait = $('toast').textContent ? 2300 : 0; // 有提示訊息就等它收掉再說
  chickSay = null; saying.until = selfSay.until = 0; saying.who = selfSay.who = null; $('bubble').hidden = true;
  setTimeout(() => (charSay = { who, text: oneLine(TALK[who]), until: Date.now() + 2000 }), wait);
  setTimeout(() => say(i, '啾啾～♪'), wait + 2200); // 等自己說完，小雞才回
});
function bubbleAt(id, show, x, y, text) {
  const el = $(id);
  el.hidden = !show;
  if (show) { el.textContent = text; el.dataset.x = String(x / 128 * 100); el.style.top = `${y / 128 * 100}%`; }
}
function peep() {
  const now = Date.now(), here = mode === 'home' && !S.asleep && room() === 'yard';
  const shown = farm().chicks.map((c, i) => i).filter(i => birds[i] && birds[i].shown);
  if (chickSay?.auto && acting()) chickSay = null;
  if (here && shown.length && now > nextPeep && !acting() && !talkBusy(now)) {
    const i = oneLine(shown), mood = !lively(farm().chicks[i]) ? 'hungry' : room() === 'yard' && poops().length ? 'smelly' : 'normal';
    say(i, oneLine(CHICK_LINES[mood])); chickSay.auto = true; nextPeep = now + 6000 + Math.random() * 6000;
  }
  const b = chickSay && now < chickSay.until && birds[chickSay.i];
  bubbleAt('chickBubble', here && !hushed() && b && b.shown, b && b.x + 16, b && b.y + 8, b && chickSay.text);
  const talking = here && !hushed() && charSay && now < charSay.until && charSay.who === S.active;
  if (talking) bubbleAt('talk', true, actor[S.active].x, 57, charSay.text);
  else if (charSay && now >= charSay.until) { charSay = null; if (!selfSay.who) $('talk').hidden = true; } // 說完要收掉
  else if (charSay && !selfSay.who) $('talk').hidden = true;
}
addEventListener('DOMContentLoaded', () => setInterval(peep, 100));

// ----- 手機：圖鑑 -----
function openDex() {
  const f = farm(), kinds = Object.keys(CHICKS);
  panel(`小雞圖鑑　${kinds.filter(k => f.dex[k]).length} / ${kinds.length}`, []);
  const body = $('panelBody'), make = (parent, tag, cls = '') => { const e = document.createElement(tag); e.className = cls; parent.append(e); return e; };
  const grid = make(body, 'div', 'dex'), info = make(body, 'div', 'dexInfo');
  const yard = `後院放養：${f.chicks.map(c => `${nameOf(c)} ${'♥'.repeat(c.level || 0)}${c.trip ? (Date.now() < c.trip ? '（探險中）' : '（回來了！）') : ''}`).join('、') || '還沒有'}<br>寄養中：${boarded().map(c => nameOf(c)).join('、') || '沒有'}`;
  info.innerHTML = `點一格看介紹。<br>${yard}`;
  for (const k of kinds) {
    const cell = make(grid, 'button'), c = make(cell, 'canvas'), known = f.dex[k];
    c.width = c.height = 24; // 只取小雞那一塊，照原像素顯示
    if (known) {
      const layers = [`chick_body_${k}.png`, 'chick_faces.png'];
      if (CHICKS[k].wear) layers.push(`chick_wear_${CHICKS[k].wear}.png`);
      const paint = () => {
        const g = c.getContext('2d'); g.clearRect(0, 0, 24, 24);
        for (const n of layers) { const i = img(n), [dx, dy] = n === 'chick_faces.png' ? CHICK_POSE[0] : [0, 0]; if (i.complete && i.naturalWidth) g.drawImage(i, 0, 0, 32, 32, dx - 4, dy - 7, 32, 32); }
      };
      paint(); layers.forEach(n => img(n).addEventListener('load', paint, { once: true }));
    } else { const i = img('prop_unknown.png'), paint = () => c.getContext('2d').drawImage(i, 0, 0); if (i.complete && i.naturalWidth) paint(); else i.addEventListener('load', paint, { once: true }); }
    cell.onclick = () => {
      sfx.tap();
      info.innerHTML = known ? `<b>${CHICKS[k].name}</b><br>${PERKS[k]}<br>專屬寶物：${loot()[k] ? `<img class="tick" src="${assetUrl('ico_check.png')}" alt=""> ${lootName(k)}` : '？？？（派他去小探險）'}` : `<b>？？？</b><br>提示：${CHICKS[k].hint}`;
    };
  }
}

ui(); // 一開場就套用上面的按鈕設定（客廳右下角的門）

// ----- 一段時間沒碰螢幕，方向箭頭就淡出；碰一下再出現 -----
const IDLE_HIDE = 4000;
let idleTimer = null;
function wakeNav() {
  clearTimeout(idleTimer); $('app').classList.remove('idle');
  idleTimer = setTimeout(() => $('app').classList.add('idle'), IDLE_HIDE);
}
for (const type of ['pointerdown', 'pointermove', 'keydown']) addEventListener(type, wakeNav, { passive: true });
wakeNav();
