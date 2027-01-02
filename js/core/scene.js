// ---------- 畫面 ----------
const room = () => S.chars[S.active].room;
const isAway = k => !!S.chars[k].away; // 人在外面（切到另一隻時記下來的）
const inRoom = () => Object.keys(CHARS).filter(k => S.chars[k].room === room() && !isAway(k));
function season(m) { return m >= 3 && m <= 5 ? 'spring' : m >= 6 && m <= 8 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; }

let prev = performance.now();
// 先排下一格再畫：就算某一格畫到一半出錯，畫面也不會整個停住（使用者遇過當掉要重開）
function frame(now) {
  requestAnimationFrame(frame);
  drawFrame(now);
}
const drawFrame = gameAction(function (now) {
  const dt = Math.min(now - prev, 100); prev = now;
  const d = new Date(), isDay = !isNight(), r = room();
  fitGameCanvas();
  ctx.clearRect(0, 0, 128, 128);
  if (mode === 'out') {
    drawOutside(now); for (const p of outMess) drawMess(p.x, p.y);
    if (parcelHere()) { // 外送袋放在家門口，上面有個小驚嘆號
      standBag(); spr('prop_delivery_bag', BAG.x, BAG.y); headBubble(BAG.x + 8, BAG.y - 19 + Math.floor(now / 300) % 2, 'bang');
    }
    return;
  }
  if (mode === 'door') { drawPorch(now); return; }
  if (mode === 'cook') { drawCooking(now); return; }
  if (mode === 'dress') { drawDressRoom(); return; }
  if (mode === 'shop') { drawShop(now); return; }
  if (mode === 'store') { drawStore(now); return; }
  const draw = (name, ...args) => { const i = img(name); if (i.complete && i.naturalWidth) ctx.drawImage(name.startsWith('courier') ? lit(i) : i, ...args); };
  if (r === 'yard') { // 後院：畫法同室內，遠處人家的顏色呼應框外庭院
    drawLayer('sky'); // 和外出、公園同一片天空
    draw(isDay ? 'bg_yard.png' : 'bg_yard_night.png', 0, 0);
  } else {
    draw(`win_${season(d.getMonth() + 1)}_${isDay ? 'day' : 'night'}.png`, 0, -8); // 房間的窗往上移了 8 格，窗景跟著移
    if (!isDay) drawStars(now, 66); // 畫在背景之前，只會從窗戶透出來
    draw(roomBg(r), 0, 0);
  }
  const drawFront = () => { if (r === 'hall') draw('bg_hall_front.png', 0, 0); }; // 走廊欄杆：蓋在角色、家具和地上的東西前面
  // 落地家具照底邊高低分前後（布置時可按後層／中層／前層，或墊底）；掛牆的永遠在角色後面（使用者 2026-12-31）
  const under = it => CATALOG[it.id].wall || CATALOG[it.id].flat || (it.back && !it.front); // flat：地墊永遠在最底下
  const shown = it => !((it.id === 'desk' && actor.maru.act === 'desk') || tucked(r, it)); // 工作中的書桌改畫在丸丸前面
  const piece = it => {
    const type = CATALOG[it.id].type;
    drawFurniture(it, (type === 'toggle' || type === 'tv') && it.on ? 1 : type === 'music' && (music || window.speakerRoom) ? Math.floor(now / 280) % 2 : 0);
  };
  const standing = () => S.rooms[r].filter(it => !under(it) && !it.front && shown(it)); // 照高低排的那些
  const furnish = front => { for (const it of [...S.rooms[r]].sort((a, b) => !!CATALOG[b.id].flat - !!CATALOG[a.id].flat)) if ((front ? it.front && !under(it) : under(it)) && shown(it)) piece(it); };
  furnish(false);
  if (mode === 'decor') { // 布置時放一個剪影：家具拖過去，看它蓋在剪影前面還是後面
    decorAway = true;
    const list = standing().sort((a, b) => a.y - b.y);
    for (const it of list) if (it.y + 48 <= GHOST.feet) piece(it);
    drawGhosts();
    for (const it of list) if (it.y + 48 > GHOST.feet) piece(it);
    furnish(true); drawFront(); drawSleeper(); drawChosen();
    return;
  }
  if (music && r === 'living') { const k = now / 60 % 14; spr('vfx_note', 107 + Math.sin(now / 200) * 2, 40 - k); }
  drawBack(now); // 站在角色後面的東西
  const together = duoArt(); // 有畫雙人圖就整張換掉兩隻
  // 睡著的先畫，走進來的那隻才會在他前面
  if (decorAway) { decorAway = false; popAt = now; sfx.poke(); } // 布置完：星星一閃、跳回來（和換睡衣同一種星星，使用者 2027-01-02）
  const pop = (now - popAt) / 800; // 0～1 是登場中
  popLift = pop < 1 && pop > .28 ? Math.round(Math.sin((pop - .28) / .72 * Math.PI) * 10) : 0; // 影子留在地上
  for (const k of inRoom()) updateActor(k, now, dt);
  // 照腳底高低排：數字小的（裡面）先畫
  const layers = standing().map(it => ({ at: it.y + 48, draw: () => piece(it) }));
  if (!together && pop >= .25) for (const k of inRoom()) layers.push({ at: actorLine(k), draw: () => drawActor(k, now) }); // 星星最亮的時候才出現
  for (const l of layers.sort((a, b) => a.at - b.at)) l.draw();
  for (const k of inRoom()) { // 坐在餐桌後面：食物放在桌上
    const a = actor[k], u = a.use;
    if (u && u.kind === 'table' && a.act === 'eat' && a.food) drawMeal(a.food, a.x, now, false, u.surface);
  }
  popLift = 0;
  if (pop < 1) for (const k of inRoom()) sparkleBurst(Math.round(actor[k].x), FLOOR - Math.round(actor[k].depth || 0) - 24, pop);
  if (together) { const n = together.naturalWidth / 128; ctx.drawImage(together, Math.floor(now / 380) % n * 128, 0, 128, 64, 0, FLOOR - 58, 128, 64); }
  drawToy(now);
  furnish(true);
  drawLife(now);
  for (const p of roomMess(r)) drawMess(p.x, p.y);
  if (bubbles > now) {
    for (let i = 0; i < 8; i++) { // 少一點，才看得到臉
      const x = (i % 2 ? 39 : 5) + (i * 3) % 6 + Math.sin(now / 250 + i) * 1.5, y = 64 - ((now / 30 + i * 17) % 34); // 泡泡從缸的兩側冒，不擋臉
      spr('vfx_bubble', x - 5, y - 5, (i * 5) % 4, 4);
    }
  }
  if (vacuum) {
    vacuum.x = -32 + (Date.now() - vacuum.start) * 0.035;
    draw('furn_cleaner.png', Math.floor(now / 150) % 2 * 32, 0, 32, 32, Math.round(vacuum.x), 92, 32, 32);
    const bag = roomMess(r);
    for (let i = bag.length - 1; i >= 0; i--) if (bag[i].x < vacuum.x + 26) bag.splice(i, 1);
    for (const x of [30, 58, 86, 110]) if (x > vacuum.x + 26) spr('vfx_dust', x - 2, 116);
    if (vacuum.x > 130) {
      bag.length = 0; vacuum = null;
      for (const k of Object.keys(CHARS)) add(k, 'clean', 15);
      toast('地板乾乾淨淨！清潔 +15'); save(); ui();
    }
  }
  drawFront();
  // 晚上的室內濾鏡、關燈
  nightLight(r, isDay);
});

// ---------- 進房間的開門聲（只要聲音、不要畫面，使用者 2027-01-01） ----------
function doorSound() { tone(196, .04, 0, 'triangle', .08); tone(523, .14, .07, 'sine', .055); tone(659, .22, .17, 'sine', .045); } // 輕輕喀噠、兩個柔和的上行音

// ---------- 晚上的光線 ----------
const FORCE_NIGHT = location.search.includes('night'); // ?demo&night 可以在白天預覽夜景
const FORCE_GOLD = (location.search.match(/[?&](dawn|dusk)\b/) || [])[1]; // ?demo&dawn、?demo&dusk 預覽
const isNight = () => { const h = new Date().getHours(); return !FORCE_GOLD && (FORCE_NIGHT || h < 5 || h >= 19); };
// 日出 5～7 點、黃昏 17～19 點（使用者 2027-01-01）：只改戶外和窗外的天空、景色，房間照舊
const goldPhase = () => { if (FORCE_GOLD) return FORCE_GOLD; const h = new Date().getHours(); return FORCE_NIGHT ? null : h >= 5 && h < 7 ? 'dawn' : h >= 17 && h < 19 ? 'dusk' : null; };
const GOLD_SKY = { // 天空五層（上到下），和白天、晚上一樣一層層過渡
  dawn: { bands: ['c0c6ee', 'cec9ed', 'ddcdea', 'ecd3e4', 'f8dade'], cloud: 'fff2ea', shade: 'ffdcd8', sun: 'ffd98a', sunX: 110, mul: [1, .95, .95], add: [6, 0, 6] },
  dusk: { bands: ['f3a477', 'f6ad76', 'f9b777', 'fbc17b', 'fdcc84'], cloud: 'ffe2bc', shade: 'ffd0a0', sun: 'fff0a8', sunX: 17, mul: [1, .86, .71], add: [10, 2, 0] },
};
// 各張圖裡屬於天空的顏色 → 第幾層
const SKY_BAND = {};
[['8ad0ea', '9cd6e9', '9edcee'], ['9adaee', 'a8dcea', 'afdaf8', 'a8d8f4'], ['ace2ee', 'b5e2ea', 'bae1f9'], ['c2ecee', 'c2e8ea', 'c7e7fa'], ['e0f4fa', 'c9e2dc', 'd5edfb', 'cae6f5', 'e4f6fc']]
  .forEach((list, n) => list.forEach(h => { SKY_BAND[parseInt(h, 16)] = n; }));
const hexRgb = h => [1, 3, 5].map(i => parseInt(('#' + h).slice(i, i + 2), 16));
const goldRgb = (rgb, look, k) => rgb.map((v, i) => Math.min(255, Math.round(v * (1 - (1 - look.mul[i]) * k) + look.add[i] * k)));
function goldTone(hex, k = 1) { // 程式畫的色塊（草地、矮牆、布幔）跟著染色
  const phase = goldPhase();
  if (!phase) return hex;
  const look = GOLD_SKY[phase], n = parseInt(hex.slice(1), 16), band = SKY_BAND[n];
  return '#' + (band != null ? look.bands[band] : goldRgb(hexRgb(hex.slice(1)), look, k).map(v => v.toString(16).padStart(2, '0')).join(''));
}
const golds = { dawn: new WeakMap(), dusk: new WeakMap() };
function golden(i, kind = 'bg') { // 傳回染成日出／黃昏的版本；kind：sky 天空、bg 景色、thing 角色和物件（染淡一點）
  const phase = goldPhase();
  if (!phase || !i.width || i.complete === false) return i;
  let c = golds[phase].get(i);
  if (c) return c;
  const look = GOLD_SKY[phase], cloud = hexRgb(look.cloud), shade = hexRgb(look.shade), bands = look.bands.map(hexRgb), sun = hexRgb(look.sun);
  c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
  const g = c.getContext('2d'); g.drawImage(i, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height), d = data.data, k = kind === 'thing' ? .45 : 1;
  for (let p = 0; p < d.length; p += 4) {
    if (!d[p + 3]) continue;
    const n = (d[p] << 16) | (d[p + 1] << 8) | d[p + 2], x = p / 4 % c.width, y = Math.floor(p / 4 / c.width);
    let out = kind !== 'thing' && SKY_BAND[n] != null ? bands[SKY_BAND[n]] : null;
    if (kind === 'park' && n === 0x90c8ee) out = bands[0]; // 池塘水邊的陰影色
    if (kind === 'sky') {
      if (n === 0xffffff) out = cloud; else if (n === 0xe2f0fc) out = shade;
      else if (out && (x - look.sunX) ** 2 + (y - 36) ** 2 <= 68) out = sun;
    }
    out = out || goldRgb([d[p], d[p + 1], d[p + 2]], look, k);
    d[p] = out[0]; d[p + 1] = out[1]; d[p + 2] = out[2];
  }
  g.putImageData(data, 0, 0);
  golds[phase].set(i, c);
  return c;
}
// 晚上在戶外（星球、門口、公園、後院）時，角色和所有擺在外面的東西跟著壓暗一點；室內不變
const outdoors = () => mode === 'out' || mode === 'door' || (mode === 'shop' && inside === 'park') || ((mode === 'home' || mode === 'decor') && room() === 'yard');
const outdoorNight = () => isNight() && outdoors();
const dimmed = new WeakMap();
function lit(i) { // 傳回這張圖現在該用的版本
  if (goldPhase() && outdoors()) return golden(i, 'thing');
  if (!outdoorNight() || !i.width) return i;
  let c = dimmed.get(i);
  if (!c) {
    c = document.createElement('canvas'); c.width = i.width; c.height = i.height;
    const g = c.getContext('2d'); g.drawImage(i, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(24,30,84,.28)'; g.fillRect(0, 0, c.width, c.height);
    dimmed.set(i, c);
  }
  return c;
}
// 凡是貼到遊戲畫面上的角色和物件圖都在這裡統一壓暗（背景自己有夜晚圖、星星愛心這類發光的不壓）
const OUTDOOR_THINGS = /\/(furn_|toy_|food_|prop_(?!path)|chick_|courier|acc_|clerk_|daibai_|maru_|bed_|incubator|egg|feather|hand_)/;
const rawDraw = ctx.drawImage.bind(ctx);
// 日出、黃昏要染色的戶外景色和窗外（白天版的圖；晚上有自己的圖）
const GOLD_ART = /\/(sky_day|out_far_day|out_plants_day|walk_(far|near|front)_day|park_(long|front)_day|bg_in_park_day|bg_yard|bg_porch|porch_door|bld_[a-z]+|win_[a-z]+_day)\.png/;
ctx.drawImage = (src, ...rest) => {
  if (src instanceof HTMLImageElement) {
    if (OUTDOOR_THINGS.test(src.src)) src = lit(src);
    else if (GOLD_ART.test(src.src) && src.complete) src = golden(src, src.src.includes('/sky_day') ? 'sky' : /park_long|bg_in_park/.test(src.src) ? 'park' : 'bg');
  }
  return rawDraw(src, ...rest);
};
const STARS = [[8, 30], [19, 12], [31, 44], [40, 22], [47, 52], [55, 9], [61, 36], [70, 18], [76, 48], [84, 29], [92, 11], [99, 41], [108, 24], [116, 50], [123, 15], [14, 56], [66, 58], [103, 60]];
function drawStars(now, depth) {
  STARS.forEach(([x, y], i) => {
    if (y > depth) return;
    const k = Math.floor(now / 420 + i * 1.7) % 4; // 一閃一閃
    ctx.fillStyle = k ? '#fff6c8' : '#9aa8e0'; ctx.fillRect(x, y, 1, 1);
    if (k === 2) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
  });
}
// 單一顏色的黃光：一排一排畫方塊，邊緣是清楚的像素，不用漸層
function glow(cx, cy, rx, ry, color = 'rgba(255,214,120,.2)') {
  ctx.fillStyle = color;
  for (let y = Math.max(0, Math.floor(cy - ry)); y < Math.min(128, cy + ry); y += 2) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y + 1 - cy) / ry) ** 2)) / 2) * 2;
    ctx.fillRect(Math.round(cx) - half, y, half * 2, 2);
  }
}
function nightLamp() { // 只有光、沒有燈的物件（使用者 2027-01-01：免得和買來的燈混在一起）
  glow(64, 0, 40, 24, 'rgba(255,170,76,.2)'); glow(64, 0, 24, 15, 'rgba(255,190,92,.26)'); glow(64, 0, 11, 7, 'rgba(255,214,128,.34)');
}
// 只有大白和丸丸自己的房間晚上會變暗，其他地方照樣亮著
// 房間晚上照樣亮著，只有有人睡覺的房間才關燈（使用者 2026-12-31）
function nightLight(r, isDay) {
  // 自己照作息去睡的那隻（act 是 sleep）也要關燈，不只是按「睡覺」的時候
  // 雙人互動（靠著打盹用睡覺臉）不要當成真的關燈，晚上會整間變成粉紫濾鏡
  const pairing = duo && performance.now() < duo.until;
  const asleepHere = (!pairing && inRoom().some(k => actor[k].act === 'sleep')) || Object.keys(CHARS).some(k => isSleeping(k) && OWN_ROOM[k] === r);
  if (isDay || !asleepHere) return; // 白天睡覺也不變暗
  ctx.fillStyle = 'rgba(62,34,58,.54)'; ctx.fillRect(0, 0, 128, 128); // 暗下來偏暖紫，不要冷藍
  if (!S.asleep || !Object.values(OWN_ROOM).includes(r)) return;
  nightLamp(); // 天花板的小黃光（使用者 2027-01-01，不要光束）
  for (const it of S.rooms[r].filter(it => it.id === 'lamp' && it.on && !tucked(r, it))) { const b = furnBox(it), cx = b.x + (b.w || b.size) / 2, cy = b.y + (b.h || b.size) * .35; glow(cx, cy, 24, 21, 'rgba(255,178,84,.2)'); glow(cx, cy, 14, 12, 'rgba(255,198,104,.24)'); }
}
