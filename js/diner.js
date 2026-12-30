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
    const fit = Math.min(k, k * 26 / w, k * 22 / h), whole = Math.floor(fit + .01);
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
    b.setAttribute('aria-label', `${f.name} ${f.price} G，飽足+${f.full}${mood ? `，心情+${mood}` : ''}${love ? `，${CHARS[S.active].name}最愛` : ''}`);
    lock(b, short(f.price));
    b.onclick = () => orderDish(key);
  }
}

function orderDish(key) {
  const f = FOODS[key], who = S.active;
  if (mode !== 'shop' || inside !== 'diner' || outing || S.gold < f.price) return;
  closePanel();
  S.gold -= f.price;
  const love = dinerLove(key, who), mood = dinerMood(key, who);
  add(who, 'full', f.full); add(who, 'mood', mood);
  care(key === 'boba' ? 'boba' : null); // 在餐廳喝珍奶也算進孵蛋
  sfx.coin(); save(); ui();
  const gain = `飽足 +${f.full}${mood ? `、心情 +${mood}` : ''}`;
  playOuting('dine', love ? 5600 : 4400, () => {
    if (f.say && selfSay.text === f.say) { selfSay.who = null; $('talk').hidden = true; }
    act(who, 'happy', love ? 2600 : 1500);
    toast(love ? `${CHARS[who].name}最愛${f.name}！心情 +${mood}` : gain);
  });
  Object.assign(outing, { key, who, love, served: false });
  lastGold = S.gold; // 內用不拿提袋
  selfSay.who = null; $('talk').hidden = true; selfSay.next = Date.now() + 9000;
}

// 上菜 → 一口一口吃完 → 開心跳一下
const SERVE = .5, BITE = .8, EATEN = SERVE + BITE * 3;
SHOW.dine = (t, now) => {
  const { key, who, love } = outing, f = FOODS[key];
  const bg = loaded('bg_in_diner.png');
  if (bg) ctx.drawImage(bg, 0, 0);
  drawClerk(now);
  drawFriend(42, 55, now, 'diner');
  const eating = t >= SERVE && t < EATEN;
  if (t >= SERVE && !outing.served) {
    outing.served = true; sfx.eat();
    if (love && f.say) Object.assign(selfSay, { who, text: f.say, script: true, until: Date.now() + 3200 });
  }
  const pack = taken().length;
  const tx = pack > 1 ? 46 : 50; // 帶兩隻小雞時桌子往左讓一點
  taken().forEach((c, i) => drawChick(c.kind, 100 - i * 19, 93 + i * 2, t >= EATEN ? 4 + Math.floor(now / 200 + i) % 2 : Math.floor(now / 700 + i) % 2));
  if (eating) drawStanding(who, 4, 62, now, 'eat');
  else if (t >= EATEN) drawStanding(who, 4, 62, now, 'happy', outing.start + EATEN * 1000);
  else drawStanding(who, 4, 62, now);
  spr('prop_table', tx, 96);
  const n = Math.max(0, Math.min(3, Math.floor((t - SERVE) / BITE)));
  const drop = t < SERVE ? Math.round(Math.abs(Math.sin(t / SERVE * Math.PI * 1.5)) * 10 * (1 - t / SERVE)) : 0;
  spr(`food_${key}`, tx + 5, 78 - drop, n, 4);
  if (f.hot && n < 3 && t >= SERVE) spr('vfx_steam', tx + 16, 72 + f.hot, Math.floor(now / 160), 4);
  if (t < .7) spr('vfx_spark', tx + 30, 86, Math.min(3, Math.floor(t * 6)), 4);
  if (love && t >= SERVE) for (let i = 0; i < 3; i++) {
    const k = ((t - SERVE) * .8 + i / 3) % 1;
    spr(i % 2 ? 'vfx_heart_s' : 'vfx_heart', [3, 50, 26][i] + Math.sin(k * 6 + i) * 2, (i === 2 ? 76 : 92) - k * 16 + (who === 'daibai' ? 8 : 0));
  }
  if (t >= EATEN && !love) spr('vfx_note', 54 + Math.sin(t * 5) * 2, 80 - (t - EATEN) * 10);
};

// ---------- 外送菜單：和餐廳同一套圖卡，價格含運費 ----------
const DELIVERY_FEE = DELIVERY.price - FOODS.bento.price;
function openDelivery(at = 0) {
  panel('外送叫餐', []);
  const body = $('panelBody');
  body.className = 'diner';
  const make = (parent, tag, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const tabs = make(body, 'div', 'dinerTabs');
  DINER_TABS.forEach(([label], i) => {
    const b = make(tabs, 'button', 'center' + (i === at ? ' on' : ''), label);
    b.setAttribute('aria-pressed', i === at);
    b.onclick = () => { sfx.tap(); openDelivery(i); };
  });
  make(tabs, 'button', 'center back', '返回').onclick = () => { sfx.tap(); closePanel(); };
  const list = make(body, 'div', 'dishes');
  for (const key of DINER_TABS[at][1]) {
    const f = FOODS[key], love = dinerLove(key), mood = dinerMood(key), cost = f.price + DELIVERY_FEE;
    const b = make(list, 'button', 'dish');
    b.dataset.dish = key; b.dataset.center = 'y';
    make(b, 'span', 'dishPic').append(dishArt(key));
    const text = make(b, 'span', 'dishText');
    const top = make(text, 'span', 'dishTop');
    make(top, 'b', '', f.name);
    if (love) make(top, 'span', 'center love', '最愛');
    const price = make(top, 'span', 'dishPrice');
    make(price, 'i', 'ico coin'); price.append(`${cost}`);
    const gain = make(text, 'span', 'dishGain');
    make(gain, 'span', '', `飽足+${f.full}`);
    if (mood) make(gain, 'span', love ? 'more' : '', `心情+${mood}`);
    b.setAttribute('aria-label', `${f.name} ${cost} G`);
    lock(b, short(cost));
    b.onclick = () => {
      if (S.delivery || S.gold < cost) return;
      closePanel();
      S.gold -= cost; S.order = key; S.delivery = Date.now() + DELIVERY.wait; rang = false;
      sfx.coin(); toast(`${f.name}下單成功！`); setMode('home'); save(); ui();
    };
  }
}
