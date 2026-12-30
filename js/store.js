// ---------- 百貨公司的店面：分類、每日輪替、商品選購 ----------
const STORES = {
  cloth: { name: '服飾店', tabs: PARTS, perDay: 2 },
  furn: { name: '家具行', tabs: [['living', '客廳'], ['bath', '浴室'], ['bedroom', '臥室'], ['kitchen', '廚房'], ['electric', '電器']], perDay: 3 },
  toy: { name: '玩具店', tabs: [['toy', '玩具']], perDay: 3 },
};
const PHONE_ITEM = { name: '智慧型手機', price: 500, cat: 'electric' };
const CAMERA_ITEM = { name: '拍立得相機', price: 300, cat: 'electric' };
let store = 'cloth', tab = null;

// 這一類的全部商品
function goods(kind, key) {
  if (kind === 'cloth') return Object.entries(ACCESSORIES).filter(([, a]) => a.part === key && !a.gift); // gift 是小雞帶回來的，不販售
  if (kind === 'toy') return Object.entries(TOYS);
  const list = Object.entries(CATALOG).filter(([, c]) => c.cat === key);
  if (key === 'electric') list.push(['phone', PHONE_ITEM], ['camera', CAMERA_ITEM]);
  return list;
}
// 今天上架哪幾樣：依日期輪替，同一天看到的一樣
function shopDay(now = new Date()) {
  return Math.floor((now.getTime() - now.getTimezoneOffset() * 60000) / 86400000);
}
function today(kind, key, day = shopDay()) {
  const all = goods(kind, key), n = all.length, count = Math.min(STORES[kind].perDay, n);
  const list = Array.from({ length: count }, (_, i) => all[(day * count + i) % n]);
  // 手機和相機是解鎖功能用的，沒買之前每天都擺著
  if (key === 'electric') {
    let slot = count - 1;
    for (const [id, item, owned] of [['phone', PHONE_ITEM, S.phone], ['camera', CAMERA_ITEM, S.camera]]) {
      if (owned || list.some(([k]) => k === id)) continue;
      while (['phone', 'camera'].includes(list[slot][0])) slot--;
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
  return S.furniture[id] > 0 || Object.values(S.rooms).some(list => list.some(it => it.id === id));
};
const imageOf = id => `${store === 'cloth' ? 'acc' : store === 'toy' ? 'toy' : 'furn'}_${id}.png`;

// 商品簡介
const INTRO = {
  beret: '畫家最愛的紅色小帽。', crown: '戴上就是今天的小壽星。', strawhat: '曬太陽時的好朋友。', glasses: '看起來很認真的圓框。', sunglasses: '酷酷的，太陽再大也不怕。',
  wings: '背上一對軟軟的小翅膀。', butterfly: '粉粉黃黃，像要飛起來。', bread: '抱著剛出爐的麵包。', flower: '手上拿一朵小花。', ribbon: '胸前的小蝴蝶結。', backpack: '出門裝得下點心。', scarf: '天涼了圍一下。',
  ball: '滾來滾去、跳來跳去。', plush: '抱著就安心的小熊。', blocks: '疊高高，倒了再疊。', yoyo: '一放一收的溜溜球。', kite: '紅色的菱形風箏。',
  bed: '藍色床墊配白枕頭。', bed_pink: '圓圓軟軟的窩。', bed_wood: '木頭味的結實小床。', bed_cloud: '睡在雲朵上。', lamp: '晚上點一下會亮。', speaker: '點一下就放音樂（只在客廳聽得到）。',
  plant: '房間裡的一點綠。', sofa: '可以坐下來休息。', rug: '鋪上去房間更暖。', shelf: '擺滿書的木櫃。', teatable: '放杯茶剛剛好。', cushion: '軟軟的，可以坐。',
  towel: '兩條毛巾掛好好。', bathmat: '踩上去不怕滑。', basket: '髒衣服的家。', mirror: '照照今天的打扮。', closet: '點它可以換衣服。', clock: '掛在牆上看時間。',
  nightstand: '床邊放小東西。', vase: '插著三朵花。', stool: '紅色椅面的圓凳。', jarrack: '一排調味罐。', bin: '紙屑丟這裡。', tv: '打開就能看節目。', fan: '夏天吹涼風。', microwave: '廚房的小幫手。',
  phone: '解鎖手機功能和培育屋。', camera: '拍下兩隻的名場面。',
};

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
function dotMenu() { // 百貨公司櫃台的三個入口標紅點
  if (mode !== 'shop' || inside !== 'mall') return;
  [...$('shop').children].slice(0, 3).forEach((b, i) => b.classList.toggle('dot', freshShop(['cloth', 'furn', 'toy'][i])));
}

let cardAt = 0; // 目前看到第幾張卡片
function openStore(kind) {
  store = kind; tab = STORES[kind].tabs.length > 1 ? null : STORES[kind].tabs[0][0]; cardAt = 0;
  setMode('store');
  renderStore();
}
function buyItem(id, item) {
  if (hasItem(id)) return;
  if (S.gold < item.price) return toast('金幣不夠');
  S.gold -= item.price;
  if (id === 'phone') S.phone = true;
  else if (id === 'camera') S.camera = true;
  else if (store === 'cloth') S.owned.push(id);
  else if (store === 'toy') S.toys.push(id);
  else S.furniture[id] = (S.furniture[id] || 0) + 1;
  sfx.coin(); save(); ui(); renderStore();
  toast(id === 'phone' ? '買到手機了！' : `買到${item.name}！在「倉庫」裡使用`);
}
function turnCard(step, count) {
  if (count < 2) return;
  cardAt = (cardAt + step + count) % count; sfx.tap(); renderStore(step);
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
      const b = button(list, label, () => { tab = key; cardAt = 0; sfx.tap(); renderStore(); });
      if (freshIn(store, key).length) make(b, 'span', 'new-good', '新進貨');
    }
    button(list, '‹ 回櫃台', () => { sfx.tap(); enterPlace('mall'); }, 'back');
    return;
  }
  const list = today(store, tab), fresh = freshIn(store, tab);
  if (!step) looking = fresh; // 翻卡片時保留標記
  cardAt = Math.min(cardAt, list.length - 1);
  const [id, item] = list[cardAt], owned = hasItem(id);
  shown = { list, step, at: performance.now() };
  if (looking.includes(`${store}:${id}`)) make($('stage'), 'span', 'new-good', '新進貨').id = 'newTag';
  const info = make(box, 'div', 'info');
  make(info, 'b', '', item.name);
  make(info, 'b', owned ? 'owned' : 'price', owned ? '已購買' : item.price ? `${item.price} G` : '免費');
  make(info, 'p', '', INTRO[id] || '');
  make(box, 'span', 'count', `${tabs.find(([key]) => key === tab)[1]} ${cardAt + 1}/${list.length}`);
  const row = make(box, 'div', 'drow');
  button(row, tabs.length > 1 ? '‹ 分類' : '‹ 回櫃台', () => { commitSeen(); sfx.tap(); if (tabs.length > 1) { tab = null; renderStore(); } else enterPlace('mall'); }, 'back');
  lock(button(row, owned ? '已購買' : '購買', () => buyItem(id, item), 'buy'), owned ? '這個已經買過了' : short(item.price));
}

// ----- 上面正方形畫面裡的商品格：中間一格、兩旁露出前後一樣，左右滑或點兩旁翻頁 -----
let shown = null;
function drawGoods([id, item], cx) {
  const i = img(imageOf(id));
  if (!i.complete || !i.naturalWidth) return;
  if (store === 'cloth') {
    const z = item.size, d = z <= 24 ? z * 2 : z; // 小飾品放兩倍，其他原尺寸
    ctx.drawImage(i, item.cx - z / 2, item.cy - z / 2, z, z, Math.round(cx - d / 2), 44 - d / 2, d, d);
  } else if (store === 'toy') ctx.drawImage(i, 0, 0, 32, 32, cx - 16, 28, 32, 32);
  else ctx.drawImage(i, 0, 0, 48, 48, cx - 24, 20, 48, 48);
}
function tile(x, y, w, h, fill) {
  ctx.fillStyle = '#622818'; ctx.fillRect(x + 2, y, w - 4, h); ctx.fillRect(x, y + 2, w, h - 4); ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = fill; ctx.fillRect(x + 2, y + 1, w - 4, h - 2); ctx.fillRect(x + 1, y + 2, w - 2, h - 4);
}
function drawStore(now) {
  ctx.imageSmoothingEnabled = false;
  const bg = img('bg_in_mall.png');
  if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0); else { ctx.fillStyle = '#f3ddc0'; ctx.fillRect(0, 0, 128, 128); }
  ctx.fillStyle = 'rgba(98,40,24,.18)'; ctx.fillRect(0, 0, 128, 128);
  if (!shown) return;
  const { list, step, at } = shown, n = list.length;
  const slide = Math.round(step * 40 * Math.max(0, 1 - (now - at) / 220));
  if (n > 1) for (const side of [-1, 1]) { // 前後兩樣：小格子
    const cx = 64 + side * 54 + slide;
    tile(cx - 17, 27, 34, 34, '#e8d7bd');
    ctx.save(); ctx.beginPath(); ctx.rect(cx - 16, 28, 32, 32); ctx.clip();
    ctx.globalAlpha = .6; drawGoods(list[(cardAt + side + n) % n], cx); ctx.restore();
  }
  tile(36 + slide, 16, 56, 56, '#fff8ea');
  drawGoods(list[cardAt], 64 + slide);
}
let swipeFrom = null;
$('screen').addEventListener('pointerdown', e => (swipeFrom = e.clientX));
$('screen').addEventListener('pointerup', e => {
  if (mode !== 'store' || !shown || swipeFrom === null) return;
  const moved = e.clientX - swipeFrom, r = $('screen').getBoundingClientRect(), x = (e.clientX - r.left) / r.width;
  swipeFrom = null;
  if (Math.abs(moved) > 24) turnCard(moved < 0 ? 1 : -1, shown.list.length);
  else if (x < .28 || x > .72) turnCard(x < .5 ? -1 : 1, shown.list.length);
});

// 離開清單就算看過了
const storeMode = setMode;
setMode = m => { if (m !== 'store') { commitSeen(); $('newTag')?.remove(); } storeMode(m); };
