// ---------- 外出地點的室內：先走進場景，再從櫃台選單挑東西 ----------
let inside = 'mall';
const shopNow = () => inside;

const SCENES = {
  mall: {
    hello: '歡迎光臨百貨公司！',
    menu: () => [['服飾店', () => openStore('cloth')], ['家具店', () => openStore('furn')], ['房間布置', () => openStore('paper')], ['玩具店', () => openStore('toy')]],
  },
  market: {
    hello: '今天的食材很新鮮喔！',
    menu: () => [['買便當', () => market()], ['買食材', () => openGrocery()]],
  },
  bakery: {
    hello: '剛出爐的香味～',
    menu: () => [['買烘焙材料', () => openBakery()]],
  },
  diner: {
    hello: '歡迎光臨！想吃點什麼？',
    menu: () => [['看菜單', dinerMenu]],
  },
  park: {
    hello: '風好舒服～',
    menu: () => [], // 公園由 parkwalk.js 處理
  },
};

const enterPlace = gameAction(function (id) {
  inside = id;
  setMode('shop');
  const box = $('shop');
  box.innerHTML = '';
  for (const [label, fn] of [...SCENES[id].menu(), ['離開', () => setMode('out')]]) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => { sfx.tap(); fn(); };
    if (label === '離開') b.className = 'back'; // 離開、返回一律橘紅色
    box.append(b);
  }
  const friend = friendAt(id);
  if (HELLOS[id]) SCENES[id].hello = HELLOS[id][Math.random() * HELLOS[id].length | 0];
  toast(friend ? `${CHARS[friend].name}也在這裡！` : SCENES[id].hello);
  clerkTalkUntil = friend ? 0 : performance.now() + 2200;
  dotMenu();
});
// 另一隻剛好也在這裡（自己出門的，或被你留在外面的）。shop 是店名；站在店外就給 null 和地點編號
function friendAt(shop, at) {
  const k = other(), away = S.chars[k].away;
  return away && (shop ? away.shop === shop : !away.shop && away.place === at) ? k : null;
}
function drawFriend(ox, oy, now, shop = inside) {
  const friend = friendAt(shop);
  if (friend) { standShadow(friend, ox, oy); drawStanding(friend, ox, oy, now + 350); } // 眨眼和呼吸跟主角錯開
}

// 另一隻在公園、外出、店裡自己走動（使用者 2027-01-01：不要出現後一直站著）
const PAL = { key: '', who: null, x: 78, y: 55, dir: 1, target: 78, waitUntil: 0, last: 0, walking: false, hold: false };
function palFriend() {
  if (mode === 'store') return friendAt('mall');
  if (mode === 'shop') return friendAt(inside);
  if (mode === 'out') return friendAt(null, place);
  return null;
}
function palKey() {
  if (mode === 'shop' && inside === 'park') return 'park';
  if (mode === 'out') return 'out' + place;
  if (mode === 'store') return 'mall';
  if (mode === 'shop') return 'shop' + inside;
  return '';
}
function palBounds() {
  if (PAL.key === 'park') return [24, 360];
  if (PAL.key.startsWith('out')) return [24, 104];
  return [50, 100];
}
function palReset(key, x, y) {
  Object.assign(PAL, { key, x, y, dir: 1, target: x, waitUntil: performance.now() + 500, last: 0, walking: false, hold: false });
}
function palTick(now = performance.now()) {
  const who = palFriend(), key = palKey();
  if (!who || !key) { PAL.who = null; PAL.key = ''; return null; }
  const park = key === 'park', y = park ? 61 : mode === 'out' ? 58 : 55;
  if (PAL.key !== key || PAL.who !== who) palReset(key, park ? 110 : 78, y);
  PAL.who = who; PAL.y = y;
  const sit = typeof outing !== 'undefined' && outing && outing.kind === 'dine';
  if (sit) { PAL.walking = false; PAL.x = 94; return PAL; }
  const dt = PAL.last ? Math.min(.05, (now - PAL.last) / 1000) : 0;
  PAL.last = now;
  if (PAL.hold) { PAL.walking = false; return PAL; }
  const [lo, hi] = palBounds();
  if (PAL.walking) {
    const step = (park ? 32 : 26) * dt, gap = PAL.target - PAL.x;
    if (Math.abs(gap) <= step + .4) { PAL.x = PAL.target; PAL.walking = false; PAL.waitUntil = now + 1400 + Math.random() * 2600; }
    else { PAL.x += Math.sign(gap) * step; PAL.dir = Math.sign(gap) || PAL.dir; }
  } else if (now >= PAL.waitUntil) {
    let t = lo + Math.random() * (hi - lo);
    if (park && typeof PARKWALK !== 'undefined' && Math.abs(t - PARKWALK.x) < 28) t = Math.min(hi, Math.max(lo, PARKWALK.x + (t < PARKWALK.x ? -40 : 40)));
    PAL.target = t; PAL.walking = Math.abs(t - PAL.x) > 6; PAL.dir = t < PAL.x ? -1 : 1;
    if (!PAL.walking) PAL.waitUntil = now + 1200 + Math.random() * 1800;
  }
  PAL.x = Math.max(lo, Math.min(hi, PAL.x));
  return PAL;
}
function palNow() { return PAL.who ? PAL : null; }
function palFace(x) { PAL.dir = x < PAL.x ? -1 : 1; PAL.hold = true; PAL.walking = false; }
function palFree() { PAL.hold = false; PAL.waitUntil = performance.now() + 800; }
function drawPal(now) {
  const pal = palTick(now);
  if (!pal) return;
  const park = PAL.key === 'park', cam = park && typeof PARKWALK !== 'undefined' ? Math.round(PARKWALK.cam) : 0;
  const cx = park ? pal.x - cam : pal.x, ox = Math.round(cx - 32);
  if (cx < -20 || cx > 148) return;
  const who = pal.who, oy = pal.y;
  if (pal.walking) {
    const i = Math.floor(now / 160), bob = i % 2;
    standShadow(who, ox, oy - bob, oy);
    drawSprite(who, FRAMES.walk[i % FRAMES.walk.length], ox, oy - bob, pal.dir > 0);
  } else {
    standShadow(who, ox, oy);
    drawStanding(who, ox, oy, now + 350);
  }
}
// 菜單和吃飯動畫在 diner.js
function dinerMenu() { openDiner(); }

// 店員：背景 → 店員 → 櫃台 分三層畫。之後換店員只要換 clerk_店.png（兩格 48×48：平常、呼吸；圖由 tools/draw_clerks.py 產生）
// x 是店員中心、top 是櫃台頂，要和 tools/draw_buildings.py 的 SPOT 一致；art 留空就不畫店員
const CLERKS = {
  mall: { art: 'clerk_sparrow.png', x: 37, top: 64, npc: true, work: 12 }, // 麻雀包禮物，圖由 tools/draw_npc_sparrow_wrap.py --game 產生
  market: { art: 'clerk_parrot.png', x: 64, top: 64, npc: true, work: 36 }, // 鳳頭鸚鵡整理水果，圖由 tools/make_npc_parrot_idle.py --game 產生
  diner: { art: 'clerk_penguin.png', x: 64, top: 64, npc: true, work: 4 }, // 企鵝廚師端碗攪拌，圖由 tools/draw_npc_penguin_cook.py --game 產生
  bakery: { art: 'clerk_owl.png', x: 64, top: 64, npc: true, work: 36 }, // 貓頭鷹擺麵包，圖由 tools/make_npc_owl_idle.py --game 產生
  nursery: { art: 'clerk_teacher.png', x: 37, top: 64, npc: true, work: 36 }, // 小雞老師拍蛋，圖由 tools/make_npc_teacher_idle.py --game 產生
};
let clerkTalkUntil = 0; // 進店招呼時嘴巴會動
// NPC 店員：呼吸、尾巴、眨眼，說話時張嘴。整格左上角 y=17，櫃台壓矮了，圍裙露出一點點就好
function drawNpcClerk(who, c) {
  const t = performance.now(), tail = [0, 0, 1, 2, 2, 1][Math.floor(t / 200) % 6], breathe = Math.floor(t / 800) % 2;
  const talking = t < clerkTalkUntil, open = talking && Math.floor(t / 150) % 3 === 0, blink = t % 4800 > 4600;
  // 平常一直做事（work 格，接著是同樣的閉眼版），招呼時停手、張嘴（最後兩列）
  const n = c.work, face = talking ? n * 2 + (open ? 1 : 0) : (blink ? n : 0) + Math.floor(t / 200) % n;
  ctx.drawImage(who, (breathe * 3 + tail) * 64, face * 64, 64, 64, c.x - 32, 17, 64, 64);
}
function drawClerk(now) {
  const c = CLERKS[inside];
  if (!c) return;
  const who = c.art && img(c.art);
  if (who && who.complete && who.naturalWidth && c.npc) drawNpcClerk(who, c);
  else if (who && who.complete && who.naturalWidth) {
    const f = who.naturalWidth > 48 ? Math.floor((now + 350) / 800) % 2 : 0; // 慢慢呼吸，和主角錯開
    ctx.drawImage(who, f * 48, 0, 48, 48, c.x - 24, c.top - 44, 48, 48);
  }
  const desk = img(`counter_${inside}.png`);
  if (desk.complete && desk.naturalWidth) ctx.drawImage(desk, 0, 0);
}

const drawShop = gameAction(function (now) {
  if (inside === 'park') { drawLayer('sky'); drawLayer('bg_in_park'); }
  else {
    const bg = img(`bg_in_${inside}.png`);
    if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0);
  }
  drawClerk(now);
  drawPal(now); // 另一隻自己走動
  const reaction = actor[S.active];
  const reacting = reaction.until > now && ['happy', 'shy'].includes(reaction.act);
  standShadow(S.active, 4, 62);
  drawStanding(S.active, 4, 62, now, reacting ? reaction.act : null, reaction.since); // 和家裡同一套待機、開心動畫
});

// 地點按登記順序加入星球。沿用櫃台的地點在此提供招呼語和選單。
function registerPlace(place, scene) {
  if (PLACES.some(p => p.id === place.id)) throw new Error('地點重複：' + place.id);
  PLACES.push(place);
  SCENES[place.id] = scene;
}
