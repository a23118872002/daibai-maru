// ---------- 百貨公司的店面：分類、每日輪替、商品選購 ----------
const STORES = {
  cloth: { name: '服飾店', tabs: PARTS, perDay: 2 },
  furn: { name: '家具行', tabs: [['living', '客廳'], ['bath', '浴室'], ['bedroom', '臥室'], ['kitchen', '廚房'], ['electric', '電器']], perDay: 3 },
  toy: { name: '玩具店', tabs: [['toy', '玩具']], perDay: 3 },
};
const PHONE_ITEM = { name: '智慧型手機', price: 500, cat: 'electric' };
const CAMERA_ITEM = { name: '拍立得相機', price: 300, cat: 'electric' };
let store = 'cloth', tab = 'hat', look = null;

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
const hasItem = id => {
  if (id === 'phone') return S.phone;
  if (id === 'camera') return !!S.camera;
  if (store === 'cloth') return S.owned.includes(id);
  if (store === 'toy') return S.toys.includes(id);
  return S.furniture[id] > 0 || Object.values(S.rooms).some(list => list.some(it => it.id === id));
};
const imageOf = id => `${store === 'cloth' ? 'acc' : store === 'toy' ? 'toy' : 'furn'}_${id}.png`;

function openStore(kind) {
  store = kind; tab = STORES[kind].tabs[0][0]; look = null;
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
  toast(id === 'phone' ? '買到手機了！' : `買到${item.name}！在「收納」裡使用`);
}
function renderStore() {
  const day = shopDay();
  const list = today(store, tab, day);
  const catalog = store !== 'toy';
  const previous = catalog ? new Set(today(store, tab, day - 1).map(([id]) => id)) : null;
  const seen = S.shopSeen?.day === day ? S.shopSeen.items : [];
  if (!catalog && !list.some(([id]) => id === look)) look = list[0]?.[0];
  const box = $('store');
  box.innerHTML = '';
  box.classList.toggle('catalog', catalog);
  const row = cls => { const d = document.createElement('div'); d.className = cls; box.append(d); return d; };
  const button = (parent, text, fn, on) => {
    const b = document.createElement('button');
    b.textContent = text; b.onclick = fn; if (on) b.className = 'on';
    parent.append(b); return b;
  };
  if (STORES[store].tabs.length > 1) {
    const tabs = row('drow');
    for (const [key, name] of STORES[store].tabs) button(tabs, name, () => { tab = key; look = null; sfx.tap(); renderStore(); }, key === tab);
  }
  if (catalog) {
    const heading = document.createElement('h2');
    heading.textContent = STORES[store].tabs.find(([key]) => key === tab)[1];
    box.append(heading);
  } else {
    const tip = document.createElement('p'); tip.textContent = '今日上架（每天換一批）'; box.append(tip);
  }
  const grid = row('dgrid');
  for (const [id, item] of list) {
    const owned = hasItem(id);
    const key = `${store}:${id}`;
    const fresh = catalog && !owned && !previous.has(id) && !seen.includes(key);
    const b = button(grid, '', () => {
      if (!catalog) { look = id; sfx.tap(); renderStore(); return; }
      sfx.tap();
      if (fresh) {
        if (S.shopSeen?.day !== day) S.shopSeen = { day, items: [] };
        S.shopSeen.items.push(key);
        save();
        renderStore();
      }
      panel(item.name, owned ? [] : [[item.price ? `購買 ${item.price} G` : '領取',
        () => buyItem(id, item), short(item.price)]], owned ? '已購買' : '');
    }, !catalog && id === look);
    if (fresh) {
      const badge = document.createElement('span');
      badge.className = 'new-good';
      badge.textContent = '新品';
      b.append(badge);
    }
    const c = document.createElement('canvas'); c.width = c.height = 48;
    const i = img(imageOf(id));
    const kind = store;
    const paint = () => {
      const g = c.getContext('2d');
      g.imageSmoothingEnabled = false;
      if (kind === 'cloth') { const s = item.size; g.drawImage(i, item.cx - s / 2, item.cy - s / 2, s, s, 0, 0, 48, 48); }
      else if (kind === 'toy') g.drawImage(i, 0, 0, 32, 32, 0, 0, 48, 48);
      else g.drawImage(i, 0, 0, 48, 48, 0, 0, 48, 48);
    };
    i.complete && i.naturalWidth ? paint() : i.addEventListener('load', paint, { once: true });
    const name = document.createElement('small'); name.textContent = item.name;
    const price = document.createElement('small'); price.className = owned ? 'owned' : 'price';
    price.textContent = owned ? '已購買' : item.price ? `${item.price} G` : '免費';
    b.append(c, name, price);
  }
  const last = row('drow');
  const selected = !catalog && list.find(([k]) => k === look);
  if (selected) {
    const [id, item] = selected;
    const buyButton = button(last, hasItem(id) ? '已購買' : `購買 ${item.price} G`, () => buyItem(id, item));
    lock(buyButton, hasItem(id) ? '這個已經買過了' : short(item.price));
  }
  button(last, '‹ 回櫃台', () => { sfx.tap(); enterPlace('mall'); });
}

// 玩具店保留原有的商品展示。
function drawStore(now) {
  if (store !== 'toy') return;
  const draw = (name, ...args) => { const i = img(name); if (i.complete && i.naturalWidth) ctx.drawImage(i, ...args); };
  draw('win_spring_day.png', 0, 0);
  draw('bg_hall.png', 0, 0);
  drawSprite(S.active, 0, -2, FLOOR - 58);
  if (look) draw(`toy_${look}.png`, 74, Math.round(84 - Math.abs(Math.sin(now / 200)) * 16), 40, 40);
}
