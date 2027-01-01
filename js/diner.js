// ---------- 小窩餐廳：有圖的菜單、上菜和吃飯的動畫。餐點和價格在 config.js 的 FOODS、DINER_TABS ----------
let dinerTab = 0;
const dinerLove = (key, who = S.active) => FOODS[key].favorite === who;
const dinerMood = (key, who = S.active) => (FOODS[key].mood || 0) + (dinerLove(key, who) ? FAVORITE_BONUS : 0);

// 只取圖案那一塊，盡量用整數倍顯示，像素才不會粗細不一
function dishArt(key) {
  const c = document.createElement('canvas'), name = `food_${key}.png`, i = img(name);
  c.className = 'dishArt';
  const paint = () => {
    const [x, y, w, h] = boundsOf(name, i);
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(i, x, y, w, h, 0, 0, w, h);
    const dpr = devicePixelRatio || 1, k = (parseFloat(document.documentElement.style.getPropertyValue('--u')) || 2) * dpr;
    const fit = Math.min(k, k * 22 / w, k * 22 / h), whole = Math.floor(fit + .01);
    const s = whole >= 1 && whole / fit > .78 ? whole : fit;
    c.style.width = `${w * s / dpr}px`; c.style.height = `${h * s / dpr}px`;
    c.style.imageRendering = s === whole ? 'pixelated' : 'auto';
    if (s !== whole) { // 縮不整齊時先放大再縮，邊緣比較乾淨
      const big = Math.ceil(s); c.width = w * big; c.height = h * big;
      const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(i, x, y, w, h, 0, 0, w * big, h * big);
    }
  };
  if (i.complete && i.naturalWidth) paint(); else i.addEventListener('load', paint, { once: true });
  return c;
}

function openDiner(at = dinerTab) {
  dinerTab = at;
  panel('小窩餐廳', []);
  const body = $('panelBody');
  body.className = 'diner';
  const make = (parent, tag, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const tabs = make(body, 'div', 'dinerTabs');
  DINER_TABS.forEach(([label], i) => {
    const b = make(tabs, 'button', 'center' + (i === at ? ' on' : ''), label);
    b.setAttribute('aria-pressed', i === at);
    b.onclick = () => { sfx.tap(); openDiner(i); };
  });
  make(tabs, 'button', 'center back', '返回').onclick = () => { sfx.tap(); closePanel(); };
  const list = make(body, 'div', 'dishes');
  for (const key of DINER_TABS[at][1]) {
    const f = FOODS[key], love = dinerLove(key), mood = dinerMood(key);
    const b = make(list, 'button', 'dish');
    b.dataset.dish = key; b.dataset.center = 'y'; // 圖在左、字靠左排，只要求上下置中
    make(b, 'span', 'dishPic').append(dishArt(key));
    const text = make(b, 'span', 'dishText');
    const top = make(text, 'span', 'dishTop');
    make(top, 'b', '', f.name);
    if (love) make(top, 'span', 'center love', '最愛');
    const price = make(top, 'span', 'dishPrice');
    make(price, 'i', 'ico coin'); price.append(`${f.price}`);
    const gain = make(text, 'span', 'dishGain');
    make(gain, 'span', '', `飽足+${f.full}`);
    if (mood) make(gain, 'span', love ? 'more' : '', `心情+${mood}`);
    if (S.items[key] > 0) make(gain, 'span', '', `有${S.items[key]}`);
    b.setAttribute('aria-label', `${f.name} ${f.price} G，飽足+${f.full}${mood ? `，心情+${mood}` : ''}${love ? `，${CHARS[S.active].name}最愛` : ''}`);
    lock(b, short(f.price));
    b.onclick = () => chooseWay(key);
  }
}

// 點完先選內用或外帶
function chooseWay(key) {
  const f = FOODS[key];
  if (S.gold < f.price) return;
  panel(f.name, []);
  const body = $('panelBody');
  body.className = 'dineWay';
  const add1 = (label, cls, fn) => { const b = document.createElement('button'); b.className = cls; b.textContent = label; b.onclick = () => { sfx.tap(); fn(); }; body.append(b); };
  body.append(dishArt(key));
  const mate = friendAt('diner'), two = mate && S.gold >= f.price * 2;
  add1(two ? `兩個人內用（兩份 ${f.price * 2} G）` : `內用（坐下吃，心情多 ${DINE_BONUS}）`, 'center ok', () => orderDish(key));
  add1('外帶（放進食物櫃）', 'center', () => takeOut(key));
  add1('返回', 'center back', () => openDiner());
}
function takeOut(key) {
  const f = FOODS[key];
  if (mode !== 'shop' || inside !== 'diner' || outing || S.gold < f.price) return;
  closePanel();
  S.gold -= f.price; S.items[key] = (S.items[key] || 0) + 1; // 回家在「餵食」裡拿出來吃
  sfx.coin(); save(); ui(); toast(`${f.name}打包好了！`);
}

function orderDish(key) {
  const f = FOODS[key], who = S.active;
  if (mode !== 'shop' || inside !== 'diner' || outing || S.gold < f.price) return;
  closePanel();
  const friendHere = friendAt('diner'), mate = friendHere && S.gold >= f.price * 2 ? friendHere : null; // 錢夠就兩個人一起吃，各一份
  S.gold -= f.price * (mate ? 2 : 1);
  if (mate) { add(mate, 'full', f.full); add(mate, 'mood', dinerMood(key, mate) + DINE_BONUS); }
  const love = dinerLove(key, who), mood = dinerMood(key, who) + DINE_BONUS;
  add(who, 'full', f.full); add(who, 'mood', mood);
  care(key === 'boba' ? 'boba' : null); // 在餐廳喝珍奶也算進孵蛋
  sfx.coin(); save(); ui();
  const gain = `飽足 +${f.full}${mood ? `、心情 +${mood}` : ''}`;
  playOuting('dine', love ? 6500 : 5300, () => {
    if (f.say && selfSay.text === f.say) { selfSay.who = null; $('talk').hidden = true; }
    act(who, 'happy', love ? 2600 : 1500);
    toast(love ? `${CHARS[who].name}最愛${f.name}！心情 +${mood}` : gain);
  });
  Object.assign(outing, { key, who, love, mate, served: false });
  lastGold = S.gold; // 內用不拿提袋
  selfSay.who = null; $('talk').hidden = true; selfSay.next = Date.now() + 9000;
}

// 走到椅子 → 坐下 → 上菜 → 一口一口吃完
const SIT = .9, SERVE = SIT + .5, BITE = .8, EATEN = SERVE + BITE * 3;
SHOW.dine = (t, now) => {
  const { key, who, love } = outing, f = FOODS[key];
  const bg = img('bg_in_diner.png');
  if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0);
  drawClerk(now);
  const mate = friendAt('diner'); // 另一隻也在：坐對面那張椅子（劇情要兩隻一起吃飯也用這個位子）
  const eating = t >= SERVE && t < EATEN;
  if (t >= SERVE && !outing.served) {
    outing.served = true; sfx.eat();
    if (love && f.say) Object.assign(selfSay, { who, text: f.say, script: true, until: Date.now() + 3200 });
  }
  taken().forEach((c, i) => drawChick(c.kind, 110 - i * 17, 108 + i * 2, t >= EATEN ? 4 + Math.floor(now / 200 + i) % 2 : Math.floor(now / 700 + i) % 2));
  spr('prop_chair', 10, 72); spr('prop_chair', 70, 72);
  if (mate) { // 有點兩份才一起吃，不然只是坐著陪
    if (outing.mate && eating) drawStanding(mate, 62, 48, now + 130, 'eat');
    else drawStanding(mate, 62, 48, now + 350);
  }
  if (t < SIT) { // 走過來，最後一步跳上椅子
    const k = t / SIT, hop = k > .7 ? Math.sin((k - .7) / .3 * Math.PI) * 9 : 0;
    standShadow(who, Math.round(-34 + 36 * k), Math.round(62 - 14 * Math.max(0, (k - .7) / .3) - hop), 62);
    drawSprite(who, FRAMES.walk[Math.floor(now / 120) % FRAMES.walk.length], Math.round(-34 + 36 * k), Math.round(62 - 14 * Math.max(0, (k - .7) / .3) - hop), true);
  } else if (eating) drawStanding(who, 2, 48, now, 'eat'); // 腳被桌子擋住，看起來就是坐著
  else if (t >= EATEN) drawStanding(who, 2, 48, now, 'happy', outing.start + EATEN * 1000);
  else drawStanding(who, 2, 48, now);
  spr('prop_dine_table', 20, 96);
  if (t >= SIT) {
    const n = Math.max(0, Math.min(3, Math.floor((t - SERVE) / BITE)));
    const drop = t < SERVE ? Math.round((SERVE - t) / (SERVE - SIT) * 14) : 0;
    spr(`food_${key}`, 42, 82 - drop, n, 4);
    if (f.hot && n < 3 && t >= SERVE) spr('vfx_steam', 53, 76 + f.hot, Math.floor(now / 160), 4);
    if (outing.mate) { // 第二份放在另一位面前
      spr(`food_${key}`, 66, 82 - drop, n, 4);
      if (f.hot && n < 3 && t >= SERVE) spr('vfx_steam', 77, 76 + f.hot, Math.floor(now / 160) + 2, 4);
    }
    if (t < SERVE + .4) spr('vfx_spark', 70, 90, Math.min(3, Math.floor((t - SIT) * 4)), 4);
  }
  if (love && t >= SERVE) for (let i = 0; i < 3; i++) {
    const k = ((t - SERVE) * .8 + i / 3) % 1;
    spr(i % 2 ? 'vfx_heart_s' : 'vfx_heart', [5, 58, 32][i] + Math.sin(k * 6 + i) * 2, (i === 2 ? 50 : 66) - k * 16 );
  }
  if (t >= EATEN && !love) spr('vfx_note', 58 + Math.sin(t * 5) * 2, 66 - (t - EATEN) * 10);
};

// ---------- 外送菜單：和餐廳同一套圖卡，價格含運費 ----------
const DELIVERY_FEE = DELIVERY.price - FOODS.bento.price;
function openDelivery() {
  panel('外送叫餐', [], null, 'delivery');
  const body = $('panelBody');
  body.className = 'diner';
  const make = (parent, tag, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const tabs = make(body, 'div', 'dinerTabs');
  const fee = friend('box') ? 0 : DELIVERY_FEE; // 帶著紙箱雞免運費
  // 先點好幾樣，一次送來，運費只收一次（使用者 2026-12-31）
  const cart = [], total = () => cart.reduce((n, k) => n + FOODS[k].price, 0) + (cart.length ? fee : 0);
  const note = make(tabs, 'span', 'center dinerNote', fee ? `運費 ${fee} G，只收一次` : '紙箱雞幫忙，免運費');
  const send = make(tabs, 'button', 'center ok send');
  const clear = make(tabs, 'button', 'center clear', '清空');
  make(tabs, 'button', 'center back', '返回').onclick = () => { sfx.tap(); closePanel(); };
  const list = make(body, 'div', 'dishes'), dishes = {};
  const refresh = () => {
    note.hidden = !!cart.length; send.hidden = clear.hidden = !cart.length;
    send.textContent = `送出 ${cart.length} 樣 ${total()}G`;
    for (const [key, { b, qty }] of Object.entries(dishes)) {
      const n = cart.filter(k => k === key).length;
      qty.hidden = !n; qty.textContent = `×${n}`;
      lock(b, short((cart.length ? total() : fee) + FOODS[key].price));
    }
  };
  for (const key of DELIVERY_MENU) {
    const f = FOODS[key], love = dinerLove(key), mood = dinerMood(key);
    const b = make(list, 'button', 'dish');
    b.dataset.dish = key; b.dataset.center = 'y';
    make(b, 'span', 'dishPic').append(dishArt(key));
    const text = make(b, 'span', 'dishText');
    const top = make(text, 'span', 'dishTop');
    make(top, 'b', '', f.name);
    if (love) make(top, 'span', 'center love', '最愛');
    const qty = make(top, 'span', 'center love qty');
    const price = make(top, 'span', 'dishPrice');
    make(price, 'i', 'ico coin'); price.append(`${f.price}`);
    const gain = make(text, 'span', 'dishGain');
    make(gain, 'span', '', `飽足+${f.full}`);
    if (mood) make(gain, 'span', love ? 'more' : '', `心情+${mood}`);
    b.setAttribute('aria-label', `${f.name} ${f.price} G`);
    dishes[key] = { b, qty };
    b.onclick = () => { if (b.classList.contains('off') || S.delivery) return; sfx.tap(); cart.push(key); refresh(); };
  }
  clear.onclick = () => { sfx.tap(); cart.length = 0; refresh(); };
  send.onclick = () => {
    const cost = total();
    if (S.delivery || !cart.length || S.gold < cost) return;
    closePanel();
    S.gold -= cost; S.orderList = [...cart]; S.order = cart[0]; S.delivery = Date.now() + DELIVERY.wait; rang = false;
    sfx.coin(); toast(`下單成功！花 ${cost} G，剩 ${S.gold} G`); if (mode === 'phone') setMode(beforePhone); save(); ui(); // 回到原本的地方，在外面訂也不跳回家
  };
  refresh();
}
