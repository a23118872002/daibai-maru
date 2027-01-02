// ---------- 百貨公司的店面：分類、每日輪替、商品選購 ----------
const STORES = {
  cloth: { name: '服飾店', tabs: PARTS, perDay: 2 },
  furn: { name: '家具店', tabs: [['living', '客廳'], ['bath', '浴室'], ['bedroom', '臥室'], ['kitchen', '廚房'], ['electric', '電器']], perDay: 3 },
  paper: { name: '房間布置', tabs: [['living', '客廳'], ['bath', '浴室'], ['bedroom', '臥室'], ['kitchen', '廚房']], perDay: 99 },
  toy: { name: '玩具店', tabs: [['toy', '玩具']], perDay: 3 },
};
const PHONE_ITEM = { intro: '解鎖手機功能和培育屋。', name: '智慧型手機', price: 500, cat: 'electric' };
let store = 'cloth', tab = null;

// 這一類的全部商品
function goods(kind, key) {
  if (kind === 'cloth') return Object.entries(ACCESSORIES).filter(([id, a]) => a.part === key && !a.gift && !S.accBought?.includes(id)); // 買過的下架，之後在手機「網購」買
  if (kind === 'toy') return Object.entries(TOYS);
  if (kind === 'paper') return Object.entries(PAPERS).filter(([, p]) => p.cat === key);
  const list = Object.entries(CATALOG).filter(([, c]) => c.cat === key && (c.price || c.skinOf)); // 沒定價的不上架
  if (key === 'electric') list.push(['phone', PHONE_ITEM]);
  return list;
}
// 今天上架哪幾樣：依日期輪替，同一天看到的一樣
function shopDay(now = new Date()) {
  return Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
}
function today(kind, key, day = shopDay()) {
  const all = goods(kind, key), n = all.length;
  if (kind === 'paper') return all; // 背景不多，每天都擺出來
  const count = Math.min(STORES[kind].perDay, n);
  if (!count) return [];
  const list = Array.from({ length: count }, (_, i) => all[(day * count + i) % n]);
  // 手機是解鎖功能用的，沒買之前每天都擺著
  if (key === 'electric') {
    let slot = count - 1;
    for (const [id, item, owned] of [['phone', PHONE_ITEM, S.phone]]) {
      if (owned || list.some(([k]) => k === id)) continue;
      while (list[slot][0] === 'phone') slot--;
      list[slot--] = [id, item];
    }
  }
  // 一張床都沒有時，臥室一定上架一張
  const noBed = key === 'bedroom' && !BEDS.some(id => S.furniture[id] > 0 || Object.values(S.rooms).some(r => r.some(it => it.id === id)));
  if (noBed && !list.some(([id]) => BEDS.includes(id))) list[0] = ['bed_wood', CATALOG.bed_wood];
  return list;
}
const hasItem = (id, kind = store) => {
  if (id === 'phone') return S.phone;
  if (id === 'camera') return !!S.camera;
  if (kind === 'cloth') return S.owned.includes(id);
  if (kind === 'toy') return S.toys.includes(id);
  if (kind === 'paper') return S.paperOwned.includes(id);
  if (CATALOG[id]?.skinOf) return !!S.skins?.includes(id);
  return S.furniture[id] > 0 || Object.values(S.rooms).some(list => list.some(it => it.id === id));
};
const paperOn = id => PAPERS[id] && S.papers[PAPERS[id].room] === id;
const imageOf = id => store === 'cloth' ? `acc_${id}.png` : store === 'toy' ? `toy_${id}.png` : store === 'paper' ? PAPERS[id].file : `furn_${id}.png`;

// 商品簡介

// ----- 新進貨：今天上架、昨天沒有、沒買也還沒看過 -----
const seenToday = () => (S.shopSeen?.day === shopDay() ? S.shopSeen.items : []);
function freshIn(kind, key) {
  const before = new Set(today(kind, key, shopDay() - 1).map(([id]) => id));
  return today(kind, key).filter(([id]) => !before.has(id) && !hasItem(id, kind) && !seenToday().includes(`${kind}:${id}`)).map(([id]) => `${kind}:${id}`);
}
const freshShop = kind => STORES[kind].tabs.some(([key]) => freshIn(kind, key).length);
let looking = []; // 正在看的清單裡的新品，離開清單才算看過
function commitSeen() {
  if (!looking.length) return;
  if (S.shopSeen?.day !== shopDay()) S.shopSeen = { day: shopDay(), items: [] };
  S.shopSeen.items.push(...looking); looking = []; save();
}
function dotMenu() { // 百貨公司櫃台的入口標紅點
  if (mode !== 'shop' || inside !== 'mall') return;
  [...$('shop').children].slice(0, 4).forEach((b, i) => b.classList.toggle('dot', freshShop(['cloth', 'furn', 'paper', 'toy'][i])));
}

let cardAt = 0; // 目前看到第幾張卡片
let shelf = null; // 正在看的這一架：買了東西也不換貨，不然手機、相機一買到就像跳到別件
function openStore(kind) {
  store = kind; tab = STORES[kind].tabs.length > 1 ? null : STORES[kind].tabs[0][0]; cardAt = 0; cardSpin = null; shelf = null;
  setMode('store');
  renderStore();
}
function buyItem(id, item) {
  if (store === 'paper') {
    const had = hasItem(id);
    if (!had) {
      if (S.gold < item.price) return toast('金幣不夠');
      S.gold -= item.price; S.paperOwned.push(id); sfx.coin();
    } else if (paperOn(id)) return;
    else sfx.tap();
    S.papers[item.room] = id; save(); ui(); renderStore();
    toast(had ? `貼上${item.name}！` : `買到${item.name}，已經貼上了！`);
    return;
  }
  if (hasItem(id)) return;
  if (S.gold < item.price) return toast('金幣不夠');
  S.gold -= item.price;
  if (id === 'phone') { S.phone = true; S.phoneNew = true; } // 買到當下就播安裝動畫（下面的 setInterval）
  else if (store === 'cloth') addAcc(id);
  else if (store === 'toy') S.toys.push(id);
  else if (item.skinOf) (S.skins || (S.skins = [])).push(id);
  else S.furniture[id] = (S.furniture[id] || 0) + 1;
  sfx.coin(); save(); ui(); renderStore();
  toast(id === 'phone' ? '買到手機了！' : item.skinOf ? `買到${item.name}！按「布置」點舊的那件就能換` : `買到${item.name}！` + (store === 'cloth' ? '按「換裝」穿戴' : store === 'toy' ? '在「互動」的玩具箱裡' : id === 'camera' ? '' : '按「布置」擺放'));
}
function turnCard(step, count) {
  if (count < 2 || cardSpin) return;
  const from = cardAt;
  cardAt = (cardAt + step + count) % count; cardSpin = { dir: step, start: performance.now(), from };
  sfx.tap(); renderStore(step);
}
function buyLabel(id, item, owned) {
  if (store === 'paper') return paperOn(id) ? '已購買' : owned ? '貼上' : '購買';
  return owned ? '已售完' : '購買';
}
function renderStore(step = 0) {
  const box = $('store');
  box.innerHTML = ''; box.classList.add('catalog');
  $('newTag')?.remove();
  const make = (parent, tag, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const button = (parent, text, fn, cls) => { const b = make(parent, 'button', cls, text); b.onclick = fn; return b; };
  const { tabs } = STORES[store];
  if (!tab) { // 先選分類
    shown = null;
    const list = make(box, 'div', 'shelves');
    for (const [key, label] of tabs) {
      const b = button(list, label, () => { tab = key; cardAt = 0; cardSpin = null; sfx.tap(); renderStore(); });
      if (freshIn(store, key).length) make(b, 'span', 'new-good', '新進貨');
    }
    button(list, '回櫃台', () => { sfx.tap(); enterPlace('mall'); }, 'back');
    return;
  }
  const key = `${store}:${tab}:${shopDay()}`;
  if (shelf?.key !== key) shelf = { key, list: today(store, tab) };
  const list = shelf.list, fresh = freshIn(store, tab);
  if (!list.length) { // 這一類都買過了
    shown = null;
    const empty = make(box, 'div', 'info'); make(empty, 'b', '', '都買齊了'); make(empty, 'p', '', '想再買一件，打開手機的「網購」。');
    const row = make(box, 'div', 'drow');
    button(row, '分類', () => { sfx.tap(); shelf = null; tab = null; renderStore(); }, 'back');
    return;
  }
  if (!step) looking = fresh; // 翻卡片時保留標記
  cardAt = Math.min(cardAt, list.length - 1);
  const [id, item] = list[cardAt], owned = hasItem(id);
  shown = { list, step, at: performance.now() };
  if (looking.includes(`${store}:${id}`)) make($('stage'), 'span', 'new-good', '新進貨').id = 'newTag';
  const info = make(box, 'div', 'info center');
  const line = make(info, 'div', 'center');
  const title = make(line, 'b', '', item.name);
  const starred = Object.values(SCENE_LIST).some(s => s.item === id); // 買了能觸發名場面
  if (starred) title.prepend(Object.assign(document.createElement('i'), { className: 'sceneStar' }));
  make(line, 'b', owned && store !== 'paper' ? 'owned' : paperOn(id) ? 'owned' : 'price', store === 'paper' && owned ? '已購買' : owned ? '已售完' : item.price ? `${item.price} G` : '免費');
  if (item.intro) fillIntro(info, item.intro); // 太長就跑馬燈，不換行、不蓋圖
  make(box, 'span', 'count', `${tabs.find(([key]) => key === tab)[1]} ${cardAt + 1}/${list.length}`);
  if (list.length > 1) {
    button(box, '‹', () => turnCard(-1, list.length), 'turn prev').setAttribute('aria-label', '上一個');
    button(box, '›', () => turnCard(1, list.length), 'turn next').setAttribute('aria-label', '下一個');
  }
  const row = make(box, 'div', 'drow');
  button(row, tabs.length > 1 ? '分類' : '回櫃台', () => { commitSeen(); sfx.tap(); shelf = null; if (tabs.length > 1) { tab = null; cardSpin = null; renderStore(); } else enterPlace('mall'); }, 'back');
  const buy = button(row, buyLabel(id, item, owned), () => buyItem(id, item), 'buy');
  lock(buy, store === 'paper' ? (paperOn(id) ? '這面牆已經貼上了' : owned ? '' : short(item.price)) : owned ? '這個已經買過了' : short(item.price));
}
function fillIntro(info, text) {
  const p = document.createElement('p'); p.className = 'intro';
  const track = document.createElement('span'), a = document.createElement('span');
  track.className = 'track'; a.textContent = text; track.append(a); p.append(track); info.append(p);
  const go = () => {
    if (!p.clientWidth) return requestAnimationFrame(go);
    if (a.offsetWidth <= p.clientWidth + 1) return;
    track.append(a.cloneNode(true));
    p.classList.add('marquee');
    const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 24;
    const shift = a.offsetWidth + gap;
    track.style.setProperty('--shift', shift + 'px');
    track.style.animationDuration = Math.max(6, shift / 70) + 's';
  };
  requestAnimationFrame(go);
}

// ----- 上面正方形畫面裡只放中間一張商品；左右按鈕換頁，轉法跟外出換地點一樣 -----
let shown = null, cardSpin = null;
const CARD_PLANET = { x: 64, y: 118, r: 50 }, CARD_SLIDE = 140, CARD_TURN_MS = 520;
// 圖案實際佔的範圍（扣掉四周透明），商品才能擺在卡片正中間
const goodsBounds = {};
function boundsOf(name, i) {
  if (goodsBounds[name]) return goodsBounds[name];
  // 食物圖橫排四格（越吃越少）、立燈這類家具橫排兩格（開／關），都只看第一格
  const h = i.naturalHeight, w = name.startsWith('furn_') ? furnFrameSize({ id: name.slice(5, -4) }, i).fw : name.startsWith('food_') && i.naturalWidth === h * 4 ? h : i.naturalWidth;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0);
  const px = g.getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 100) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  return (goodsBounds[name] = x1 < 0 ? [0, 0, w, h] : [x0, y0, x1 - x0 + 1, y1 - y0 + 1]);
}
// 房間背景在卡片上露出哪一塊（原尺寸，不縮小才不會糊）
const PAPER_VIEW = { living: [84, 48], bath: [0, 28], studio: [0, 46], bakery: [84, 50], kitchen: [47, 51] };
function drawGoods([id, item], cx, cy = 44) {
  const name = imageOf(id), i = img(name);
  if (!i.complete || !i.naturalWidth) return;
  if (store === 'paper') {
    const [sx, sy] = PAPER_VIEW[item.room] || [40, 20];
    ctx.fillStyle = '#6a3e2e'; ctx.fillRect(cx - 23, cy - 23, 46, 46);
    return ctx.drawImage(i, sx, sy, 44, 44, cx - 22, cy - 22, 44, 44);
  }
  const [x, y, w, h] = boundsOf(name, i), big = Math.max(w, h);
  if (store === 'cloth' && item.part === 'wings' && w > 50) { // 一對翅膀靠攏一點，才放得進卡片
    const half = Math.floor(w / 2), top = Math.round(cy - h / 2);
    ctx.drawImage(i, x, y, half, h, cx - 23, top, half, h);
    return ctx.drawImage(i, x + w - half, y, half, h, cx + 23 - half, top, half, h);
  }
  const k = Math.min(1, 52 / big); // 一律原尺寸，線條才會一樣粗（使用者 2026-12-31）
  const dw = Math.round(w * k), dh = Math.round(h * k);
  ctx.drawImage(i, x, y, w, h, Math.round(cx - dw / 2), Math.round(cy - dh / 2), dw, dh);
}
function tile(x, y, w, h, fill) {
  ctx.fillStyle = '#6a3e2e'; ctx.fillRect(x + 2, y, w - 4, h); ctx.fillRect(x, y + 2, w, h - 4); ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = fill; ctx.fillRect(x + 2, y + 1, w - 4, h - 2); ctx.fillRect(x + 1, y + 2, w - 2, h - 4);
}
function drawMallPaper() {
  const bg = img('bg_mall_paper.png');
  if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0);
  else { ctx.fillStyle = '#fad8e6'; ctx.fillRect(0, 0, 128, 128); }
}
let cardPlanetArt = null; // 一格一格畫的圓，邊緣才不會糊
function drawCardPlanet() {
  if (!cardPlanetArt) {
    cardPlanetArt = document.createElement('canvas'); cardPlanetArt.width = cardPlanetArt.height = 128;
    const g = cardPlanetArt.getContext('2d'), { x, y, r } = CARD_PLANET;
    for (let row = Math.max(0, y - r); row < 128; row++) {
      const half = rr => Math.round(Math.sqrt(Math.max(0, rr * rr - (row + .5 - y) ** 2)));
      for (const [rr, dy, col] of [[r, 0, '#e4a8bc'], [r - 1, 0, '#f8d8e2'], [r - 1, 2, '#f0c4d2']]) {
        g.fillStyle = col; g.fillRect(x - half(rr), row + dy, half(rr) * 2, 1);
      }
    }
  }
  ctx.drawImage(cardPlanetArt, 0, 0);
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * Math.PI * 2, rr = CARD_PLANET.r - 5 - (i * 7) % 14;
    ctx.fillStyle = i % 3 ? '#e8b0c0' : '#fff0f4';
    ctx.fillRect(Math.round(CARD_PLANET.x + Math.sin(a) * rr), Math.round(CARD_PLANET.y - Math.cos(a) * rr), 2, 2);
  }
}
function drawCardFace(entry, dx) {
  ctx.save(); ctx.translate(Math.round(dx), 0);
  tile(CARD_PLANET.x - 28, CARD_PLANET.y - CARD_PLANET.r - 46, 56, 56, '#fff8ea');
  drawGoods(entry, CARD_PLANET.x, CARD_PLANET.y - CARD_PLANET.r - 18);
  ctx.restore();
}
const drawStore = gameAction(function (now) {
  ctx.imageSmoothingEnabled = false;
  drawMallPaper();
  const bag = img('shop_mall.png'); // 百貨的選購畫面像在皮包裡面
  if (bag.complete && bag.naturalWidth) ctx.drawImage(bag, 0, 0);
  if (!shown) return;
  const { list } = shown, n = list.length;
  drawCardPlanet();
  if (cardSpin) {
    const t = Math.min(1, (now - cardSpin.start) / CARD_TURN_MS);
    const ease = t * t * (3 - 2 * t);
    const dir = cardSpin.dir; // 按右邊：舊的往右滑出，新的從左邊進來
    drawCardFace(list[cardSpin.from], dir * CARD_SLIDE * ease);
    drawCardFace(list[cardAt], dir * CARD_SLIDE * (ease - 1));
    if (t === 1) cardSpin = null;
    return;
  }
  drawCardFace(list[cardAt], 0);
});
let swipeFrom = null;
$('screen').addEventListener('pointerdown', e => (swipeFrom = e.clientX));
$('screen').addEventListener('pointerup', e => {
  if (mode !== 'store' || !shown || swipeFrom === null) return;
  const moved = e.clientX - swipeFrom;
  swipeFrom = null;
  if (Math.abs(moved) > 24) turnCard(moved > 0 ? 1 : -1, shown.list.length);
});

// 離開清單就算看過了

setMode.around(storeMode => m => { if (m !== 'store') { commitSeen(); $('newTag')?.remove(); cardSpin = null; } storeMode(m); });

// ---------- 手機「網購」：買過的配件可以再買，每種最多 2 件（使用者 2027-01-01） ----------
const webPrice = a => a.price || 60; // 開局就有的兩件原本沒定價
function openWeb() {
  const list = Object.entries(ACCESSORIES).filter(([id, a]) => !a.gift && S.accBought?.includes(id) && accCount(id) < 2);
  panel('網購', []);
  const body = $('panelBody'); body.className = 'diner web';
  const make = (parent, tag, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const dishes = make(body, 'div', 'dishes');
  if (!list.length) make(dishes, 'p', 'center', S.accBought?.length ? '買過的配件都有 2 件了。' : '在服飾店買過的配件，會出現在這裡。');
  for (const [id, a] of list) {
    const b = make(dishes, 'button', 'dish'); b.dataset.center = 'y';
    const pic = make(b, 'span', 'dishPic'), c = document.createElement('canvas'), i = img(`acc_${id}.png`);
    const paint = () => fitIcon(c, i);
    i.complete && i.naturalWidth ? paint() : i.addEventListener('load', paint, { once: true });
    pic.append(c);
    const text = make(b, 'span', 'dishText'), top = make(text, 'span', 'dishTop');
    make(top, 'b', '', a.name);
    const price = make(top, 'span', 'dishPrice'); make(price, 'i', 'ico coin'); price.append(`${webPrice(a)}`);
    make(make(text, 'span', 'dishGain'), 'span', '', accCount(id) ? '已有 1 件，可再買 1 件' : '背包沒有，可買 2 件');
    lock(b, short(webPrice(a)));
    b.onclick = () => {
      if (S.gold < webPrice(a) || accCount(id) >= 2) return;
      S.gold -= webPrice(a); addAcc(id); sfx.coin(); save(); ui(); openWeb(); toast(`買到${a.name}，放進背包了`);
    };
  }
  make(body, 'button', 'center back foot', '返回').onclick = () => { sfx.tap(); closePanel(); };
}

// ---------- 第一次買到手機：按鈕圖示順時針裝好，「噔噔」（使用者 2027-01-01） ----------
// 照「現在這顆按鈕鎖住時」的樣子複製一層，位置大小才會和背景一格不差
function greyCopy(b) {
  const had = b.classList.contains('off'); b.classList.add('off');
  const box = getComputedStyle(b, '::after'), ico = getComputedStyle(b, '::before');
  const x = parseFloat(box.left) + parseFloat(box.marginLeft), y = parseFloat(box.top);
  const wrap = document.createElement('i'), frame = document.createElement('i'), art = document.createElement('i');
  wrap.className = 'install';
  Object.assign(wrap.style, { left: `${x}px`, top: `${y}px`, width: box.width, height: box.height });
  Object.assign(frame.style, { left: 0, top: 0, width: box.width, height: box.height, boxSizing: box.boxSizing, borderStyle: box.borderStyle, borderWidth: box.borderWidth, borderColor: 'transparent', borderImage: box.borderImage, background: box.background });
  Object.assign(art.style, { left: `${(b.clientWidth - parseFloat(ico.width)) / 2 - x}px`, top: `${-y}px`, width: ico.width, height: ico.height, backgroundImage: ico.backgroundImage, backgroundSize: ico.backgroundSize, backgroundPosition: ico.backgroundPosition, backgroundRepeat: 'no-repeat', filter: ico.filter });
  if (!had) b.classList.remove('off');
  wrap.append(frame, art);
  return wrap;
}
const INSTALL_MS = 1800;
let installing = false;
setInterval(() => {
  if (installing || !S.phoneNew || !['home', 'store'].includes(mode) || !$('panel').hidden || !($('intro')?.hidden ?? true)) return;
  const b = [...$('buttons').children].find(e => e.dataset.action === 'phone');
  if (!b) return;
  installing = true;
  const grey = greyCopy(b), t0 = performance.now(); b.append(grey);
  const step = now => {
    b.classList.remove('off'); // 在店裡按鈕是鎖著的，裝的時候要露出彩色的樣子
    const deg = Math.floor(Math.min(1, Math.max(0, now - t0 - 300) / INSTALL_MS) * 24) * 15; // 一格一格轉
    grey.style.webkitMaskImage = grey.style.maskImage = `conic-gradient(transparent 0 ${deg}deg, #000 ${deg}deg 360deg)`;
    if (deg < 360) return requestAnimationFrame(step);
    grey.remove(); installing = false; S.phoneNew = false; save();
    tone(988, .16); tone(1319, .35, .18); toast('手機裝好了！'); ui();
    b.classList.remove('off'); // 裝完維持彩色，不要被商店鎖按鈕又蓋回灰的
  };
  requestAnimationFrame(step);
}, 400);
