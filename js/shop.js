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
    menu: () => [['散步', () => stroll()], ['坐長椅', () => toast('坐著發呆，好悠閒')]],
  },
};

function enterPlace(id) {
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
  dotMenu();
}
// 另一隻剛好也在這裡（自己出門的，或被你留在外面的）。shop 是店名；站在店外就給 null 和地點編號
function friendAt(shop, at) {
  const k = other(), away = S.chars[k].away;
  return away && (shop ? away.shop === shop : !away.shop && away.place === at) ? k : null;
}
function drawFriend(ox, oy, now, shop = inside) {
  const friend = friendAt(shop);
  if (friend) { standShadow(friend, ox, oy); drawStanding(friend, ox, oy, now + 350); } // 眨眼和呼吸跟主角錯開
}
// 菜單和吃飯動畫在 diner.js
function dinerMenu() { openDiner(); }

// 店員：背景 → 店員 → 櫃台 分三層畫。之後換店員只要換 clerk_店.png（兩格 48×48：平常、呼吸；圖由 tools/draw_clerks.py 產生）
// x 是店員中心、top 是櫃台頂，要和 tools/draw_buildings.py 的 SPOT 一致；art 留空就不畫店員
const CLERKS = {
  mall: { art: 'clerk_mall.png', x: 37, top: 64 },
  market: { art: 'clerk_market.png', x: 64, top: 64 },
  diner: { art: 'clerk_diner.png', x: 64, top: 64 },
  bakery: { art: 'clerk_bakery.png', x: 64, top: 64 },
  nursery: { art: 'clerk_nursery.png', x: 37, top: 64 },
};
function drawClerk(now) {
  const c = CLERKS[inside];
  if (!c) return;
  const who = c.art && img(c.art);
  if (who && who.complete && who.naturalWidth) {
    const f = who.naturalWidth > 48 ? Math.floor((now + 350) / 800) % 2 : 0; // 慢慢呼吸，和主角錯開
    ctx.drawImage(who, f * 48, 0, 48, 48, c.x - 24, c.top - 44, 48, 48);
  }
  const desk = img(`counter_${inside}.png`);
  if (desk.complete && desk.naturalWidth) ctx.drawImage(desk, 0, 0);
}

function drawShop(now) {
  if (inside === 'park') { drawLayer('sky'); drawLayer('bg_in_park'); }
  else {
    const bg = img(`bg_in_${inside}.png`);
    if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0);
  }
  drawClerk(now);
  drawFriend(42, 55, now); // 站在主角右後方
  const reaction = actor[S.active];
  const reacting = reaction.until > now && ['happy', 'shy'].includes(reaction.act);
  standShadow(S.active, 4, 62);
  drawStanding(S.active, 4, 62, now, reacting ? reaction.act : null, reaction.since); // 和家裡同一套待機、開心動畫
}
