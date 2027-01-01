// ---------- 食材和食譜：超市買食材，只有大白能做 ----------
const INGREDIENTS = {
  flour: { tab: '基本食材', order: 0, name: '麵粉', price: 8 },
  milk: { tab: '基本食材', order: 1, name: '牛奶', price: 10 },
  sugar: { tab: '基本食材', order: 2, name: '砂糖', price: 6 },
  rice: { tab: '基本食材', order: 3, name: '白米', price: 8 },
  strawberry: { tab: '蔬菜水果', order: 0, name: '草莓', price: 12 },
  corn: { tab: '蔬菜水果', order: 1, name: '玉米', price: 10 },
};
const GROCERY_TABS = menuTabs(INGREDIENTS);
// 做出來的東西放食物櫃。need＝材料（各一份），energy＝大白花的精力
const RECIPES = {
  snack:   { tab: '點心', order: 0, need: ['flour', 'sugar'], energy: 20, oven: true },
  pancake: { tab: '點心', order: 1, need: ['flour', 'milk', 'sugar'], energy: 20, oven: true },
  cake:    { tab: '點心', order: 2, need: ['flour', 'milk', 'sugar', 'strawberry'], energy: 25, oven: true },
  dango:   { tab: '熱食飲料', order: 0, need: ['rice', 'sugar'], energy: 15 },
  soup:    { tab: '熱食飲料', order: 1, need: ['corn', 'milk'], energy: 15 },
  smilk:   { tab: '熱食飲料', order: 2, need: ['strawberry', 'milk'], energy: 10, quick: true }, // 攪一攪就好，不用加熱
};
const RECIPE_TABS = menuTabs(RECIPES);
const has = id => S.items[id] || 0;

// 獎勵用：隨機送 n 份食材，回傳說明文字
function addGroceries(n) {
  const ids = Object.keys(INGREDIENTS), got = {};
  for (let i = 0; i < n; i++) { const id = ids[Math.random() * ids.length | 0]; S.items[id] = has(id) + 1; got[id] = (got[id] || 0) + 1; }
  return Object.entries(got).map(([id, k]) => `${INGREDIENTS[id].name}×${k}`).join('、');
}

function cardPanel(title, tabs, at, open, card) {
  panel(title, []);
  const body = $('panelBody');
  body.className = 'diner';
  const make = (parent, tag, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const bar = make(body, 'div', 'dinerTabs');
  tabs.forEach(([label], i) => {
    const b = make(bar, 'button', 'center' + (i === at ? ' on' : ''), label);
    b.setAttribute('aria-pressed', i === at);
    b.onclick = () => { sfx.tap(); open(i); };
  });
  make(bar, 'button', 'center back', '返回').onclick = () => { sfx.tap(); closePanel(); };
  const list = make(body, 'div', 'dishes');
  for (const key of tabs[at][1]) {
    const b = make(list, 'button', 'dish');
    b.dataset.dish = key; b.dataset.center = 'y';
    const pic = make(b, 'span', 'dishPic'), text = make(b, 'span', 'dishText');
    card(key, { b, pic, make, top: make(text, 'span', 'dishTop'), sub: make(text, 'span', 'dishGain') });
  }
}

const BAKERY_TABS = [['烘焙材料', ['flour', 'sugar', 'milk']]];
const openBakery = (at = 0) => openGrocery(at, '麵包屋', BAKERY_TABS, openBakery);
function openGrocery(at = 0, title = '食材超市', tabs = GROCERY_TABS, again = openGrocery) {
  cardPanel(title, tabs, at, again, (id, { b, pic, make, top, sub }) => {
    const f = INGREDIENTS[id];
    pic.append(dishArt(`raw_${id}`));
    make(top, 'b', '', f.name);
    const price = make(top, 'span', 'dishPrice');
    make(price, 'i', 'ico coin'); price.append(`${f.price}`);
    make(sub, 'span', '', `家裡有 ${has(id)}`);
    b.setAttribute('aria-label', `買${f.name} ${f.price} G，家裡有 ${has(id)}`);
    lock(b, short(f.price));
    b.onclick = () => {
      if (S.gold < f.price) return;
      S.gold -= f.price; S.items[id] = has(id) + 1; sfx.coin(); save(); ui(); again(at);
    };
  });
}

function openRecipes(at = 0) {
  if (S.active !== 'daibai') return toast('做料理是大白的專長，先切換成大白');
  if (room() !== 'kitchen') return toast('要到廚房才能做料理');
  cardPanel('大白的食譜', RECIPE_TABS, at, openRecipes, (id, { b, pic, make, top, sub }) => {
    const r = RECIPES[id], f = FOODS[id], lack = r.need.filter(k => !has(k));
    pic.append(dishArt(id));
    make(top, 'b', '', f.name);
    make(top, 'span', 'dishPrice', `有${has(id)}`);
    for (const k of r.need) make(sub, 'span', has(k) ? '' : 'lack', INGREDIENTS[k].name);
    const why = lack.length ? `還缺${lack.map(k => INGREDIENTS[k].name).join('、')}，到食材超市買` : S.chars.daibai.energy < r.energy ? '大白沒力氣了，先睡一下' : '';
    b.setAttribute('aria-label', `${f.name}，材料${r.need.map(k => INGREDIENTS[k].name).join('、')}`);
    lock(b, why);
    b.onclick = () => { if (!why) cookDish(id); };
  });
}

function cookDish(id) {
  const r = RECIPES[id], m = S.chars.daibai;
  if (S.active !== 'daibai' || room() !== 'kitchen' || r.need.some(k => !has(k)) || m.energy < r.energy) return;
  if (actor.daibai.act === 'work' && actor.daibai.until > performance.now()) return toast('正在做了，等一下');
  closePanel(); wake();
  for (const k of r.need) S.items[k]--;
  m.energy -= r.energy; Object.assign(actor.daibai, station('kitchen', 'oven'));
  cook(id); // 做點心小遊戲（cooking.js）
  care('bake');
  if (friend('daifuku') && Math.random() < .3) setTimeout(() => { S.items[id] = has(id) + 1; toast('大福雞幫忙，多做了一份！'); save(); }, 2700);
}
