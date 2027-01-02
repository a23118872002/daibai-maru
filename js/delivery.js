// ---------- 外送 ----------
let doorStart = 0, rang = false;
function orderFood() {
  if (S.delivery) return panel('外送叫餐', [], `外送員已經帶著${FOODS[S.order || 'bento'].name}${orderList().length > 1 ? `等 ${orderList().length} 樣` : ''}在路上了。`, 'delivery');
  openDelivery(); // 有圖的菜單在 diner.js
}
const orderList = () => (S.orderList?.length ? S.orderList : [S.order || 'bento']); // 這一趟點的全部
// 現在這一趟送的是哪一樣（畫面上拿的就是它的圖）
let doorDish = 'bento';
const myFoods = () => Object.keys(FOODS).filter(k => FOODS[k].empty || S.items[k] > 0); // 食物櫃裡看得到的
// 到了會按鈴三次，都沒人開門就放在門口
const RING_EVERY = DEMO ? 7000 : 30000, RINGS = 3;
const atDoor = () => !!S.delivery && Date.now() >= S.delivery; // 外送員還在門外等
const awayFromHome = () => ['out', 'shop', 'store'].includes(mode === 'phone' ? beforePhone : mode);
// 人剛好站在自己家門口（也算在門口滑手機）
const atHomeDoor = () => (mode === 'out' || (mode === 'phone' && beforePhone === 'out')) && !turning && PLACES[place].id === 'home';
// 在家：按鈴三次，開門跟外送員拿；沒開門就放在門口。站在家門口：當面交給你。其他地方：直接放門口（使用者 2027-01-01）
function checkDoor() {
  if (atDoor() && atHomeDoor()) { closePanel(); openDoor(true); }
  const away = awayFromHome(), inside_ = (mode === 'home' || mode === 'phone') && !away; // 在外面滑手機也不算在屋裡
  if (atDoor() && mode !== 'door' && mode !== 'cook') { // 手上在忙，做完再響
    const count = 1 + Math.floor((Date.now() - S.delivery) / RING_EVERY);
    if (away || count > RINGS) {
      S.delivery = null; rang = 0; S.parcel = (S.parcel || 0) + orderList().length; S.sms = true;
      (S.parcelFood = S.parcelFood || []).push(...orderList()); S.orderList = [];
      tone(880, .3); tone(659, .45, .2); tone(1319, .25, .5); save(); ui();
    } else if (count > rang) { rang = count; tone(880, .35); tone(659, .5, .3); ui(); }
  }
  $('smsGo').hidden = !inside_; // 人在外面只有「等等回家拿」
  const later = away ? '等等回家拿' : '等等再拿';
  if ($('smsLater').textContent !== later) $('smsLater').textContent = later;
  $('bell').hidden = !(atDoor() || S.parcel) || !inside_;
  $('sms').hidden = !(S.sms && S.parcel) || mode === 'door' || !($('intro')?.hidden ?? true);
  const label = atDoor() ? '🔔 叮咚！開門' : '📦 拿門口的外送';
  if ($('bell').dataset.label !== label) { $('bell').dataset.label = label; $('bell').textContent = label; } // 字變了才重寫，小圖示才不會一直重建
  showRide();
}
// 門口的外送袋：點了直接收下，開心跳一跳
const BAG = { x: 83, y: 93, w: 20, h: 22 };
let outJoy = 0;
function standBag() { ctx.fillStyle = 'rgba(90,60,40,.22)'; ctx.fillRect(BAG.x - 1, BAG.y + BAG.h - 1, BAG.w + 2, 2); }
const parcelHere = () => !!S.parcel && !turning && PLACES[place].id === 'home';
function takeParcel() {
  const got = Array.from({ length: S.parcel || 0 }, (_, i) => S.parcelFood?.[i] || 'bento');
  S.parcel = 0; S.parcelFood = []; S.sms = false;
  for (const k of got) S.items[k] = (S.items[k] || 0) + 1;
  outJoy = performance.now(); sfx.coin(); tone(784, .1, .15); tone(1047, .25, .25); save(); ui(); checkDoor();
  const names = [...new Set(got)].map(k => `${FOODS[k].name}×${got.filter(v => v === k).length}`);
  toast(`拿到${names.length > 2 ? `${got.length} 份外送` : names.join('、')}！放進食物櫃了`);
}
function showRide() {
  const ride = $('ride');
  if (!ride) return;
  const on = !!S.delivery;
  ride.hidden = !on;
  const playing = $('app').classList.contains('playing');
  $('app').classList.toggle('riding', on && !playing);
  if (!on) return;
  const left = Math.max(0, S.delivery - Date.now());
  const p = atDoor() ? 1 : Math.max(0, Math.min(1, 1 - left / DELIVERY.wait));
  const track = $('rideTrack').clientWidth, bike = $('rideBike').offsetWidth;
  $('rideBike').style.left = `${Math.round(p * Math.max(0, track - bike))}px`;
}
// 拿外送：外送員還在就開門收；已經放門口就自己走出去拿
function answerDoor() {
  closePanel();
  if (atDoor()) return openDoor();
  if (S.parcel && mode !== 'door') startPickup();
}
// 外送員還在門外：按鈴、開門、交便當。點畫面可以跳過
const DOOR_MS = 9100;
let doorTimer = null, doorCues = [], pickup = false, face = false; // pickup：外送員走了，自己開門拿；face：人在門口，當面收
function openDoor(outside = false) {
  face = outside;
  doorDish = S.order || 'bento'; doorStart = Date.now(); setMode('door'); $('bell').hidden = true;
  const cue = (at, fn) => doorCues.push(setTimeout(fn, at));
  cue(100, () => { tone(520, .12); tone(520, .12, .18); toast(face ? '啊，外送員來了！' : '叩叩～外送來了'); });
  if (!face) cue(2700, () => { tone(880, .3); tone(659, .45, .25); });
  cue(4400, () => toast(face ? '「剛好遇到，您的餐點～」' : '「您的餐點到囉～」'));
  cue(6000, () => { sfx.coin(); toast('「謝謝你！」'); });
  cue(7900, () => { tone(520, .1); toast('「下次見！」'); });
  doorTimer = setTimeout(endDelivery, DOOR_MS);
}
function endDelivery() {
  if (!doorTimer) return;
  clearTimeout(doorTimer); doorCues.forEach(clearTimeout); doorTimer = null; doorCues = [];
  let got = [doorDish];
  if (pickup) {
    pickup = false;
    got = Array.from({ length: S.parcel || 0 }, (_, i) => S.parcelFood?.[i] || 'bento');
    S.parcel = 0; S.parcelFood = [];
  } else { got = orderList(); S.orderList = []; S.delivery = null; rang = false; }
  for (const k of got) S.items[k] = (S.items[k] || 0) + 1;
  sfx.coin(); save();
  if (face) { // 在門口收的：人留在外面，不跳回家
    face = false; outJoy = performance.now(); setMode('out'); checkDoor();
    return toast(`拿到${got.length > 1 ? `${got.length} 份外送` : FOODS[got[0]].name}！放進食物櫃了`);
  }
  setMode('home'); go('living'); act(S.active, 'happy', 2000);
  checkDoor(); ui();
  if (!got.length) return;
  const key = got[got.length - 1], name = FOODS[key].name;
  panel(got.length > 1 ? '外送全部到齊！' : `拿到${name}了！`, [
    [`現在吃（給${CHARS[S.active].name}）`, () => feed(key)],
    ['收進冰箱，晚點再吃', () => toast(`冰箱裡現在有 ${S.items[key]} 份${name}`)],
  ], got.length > 1 ? `一共 ${got.length} 份，現在吃的話先吃${name}` : '要怎麼處理呢？');
}

// ----- 外送動畫 -----
// 門開著：左右張望 → 發現便當 → 蹦過去 → 伸手拿起 → 舉高歡呼 → 聞一聞，就回到屋裡
// 時間軸從 PICKUP_FROM 秒開始算（開門出來和走回去的動畫拿掉了，使用者 2027-01-01）
const PICKUP_FROM = 1.5, PICKUP_MS = 6900;
function startPickup() {
  pickup = true; doorDish = S.parcelFood?.[S.parcelFood.length - 1] || 'bento'; doorStart = Date.now() - PICKUP_FROM * 1000; setMode('door'); $('bell').hidden = $('sms').hidden = true;
  const cue = (at, fn) => doorCues.push(setTimeout(fn, at));
  cue(800, () => { tone(880, .08); tone(1319, .18, .08); toast('啊！送來了！'); });
  for (const at of [2450, 2950]) cue(at, () => tone(330, .08));
  cue(3500, () => tone(220, .12));
  cue(4350, () => { tone(523, .1); tone(784, .1, .1); tone(1047, .25, .2); toast('拿到啦～'); });
  cue(6000, () => toast('好香……'));
  doorTimer = setTimeout(endDelivery, PICKUP_MS);
}
// 門口的圖：晚上換成 _night 那張
function porchArt(name) {
  const night = isNight() && img(`${name}_night.png`);
  return night && night.complete && night.naturalWidth ? night : img(`${name}.png`);
}
function drawBentoBox(x, y) { // 便當用盒子的圖，其他餐點畫自己的圖；底邊對齊同一個位置
  const name = `food_${doorDish}.png`, i = img(name);
  if (doorDish === 'bento' || !(i.complete && i.naturalWidth)) return spr('prop_bento_box', x - 1, y - 3);
  const [bx, by, w, h] = boundsOf(name, i);
  blitGrid(ctx, pixelsOf(litArt(i)), Math.round(x + 8 - w / 2), y + 12 - h, 1, { sx: bx, sy: by, w, h });
}
function drawPorchBg() { const i = porchArt('bg_porch'); if (i.complete && i.naturalWidth) ctx.drawImage(i, 0, 0); }
// 門板往左邊收：0 全關、1 全開
function drawDoorLeaf(open) {
  const art = porchArt('porch_door');
  if (!(art.complete && art.naturalWidth)) return;
  const w = Math.round(art.naturalWidth * (1 - open * .85));
  ctx.drawImage(art, 11, 39, w, art.naturalHeight);
}
const drawClosedDoor = () => drawDoorLeaf(0);
// 只露出拱門洞裡的部分（門口地面以下照樣看得到腳），裁切線貼著紅色門框
function clipDoor() {
  ctx.beginPath();
  for (let y = 39; y < 55; y++) { const h = Math.round(Math.sqrt(256 - (54.5 - y) ** 2)); ctx.rect(27 - h, y, h * 2, 1); }
  ctx.rect(11, 55, 32, 73); ctx.clip();
}
function drawBang(x, y) { // 驚嘆號
  ctx.fillStyle = '#6a3e2e'; ctx.fillRect(x - 1, y - 1, 5, 11); ctx.fillRect(x - 1, y + 10, 5, 5);
  ctx.fillStyle = '#ffd86a'; ctx.fillRect(x, y, 3, 9); ctx.fillRect(x, y + 11, 3, 3);
}
function drawDust(x, y, k) { // 落地揚起的灰
  if (k <= 0 || k >= 1) return;
  spr('vfx_dust', Math.round(x - 12 - k * 7), Math.round(y - 3 - k * 3));
  spr('vfx_dust', Math.round(x + 6 + k * 7), Math.round(y - 3 - k * 3));
}
function drawPickup(now) {
  const t = (Date.now() - doorStart) / 1000, who = S.active;
  const part = (from, to) => Math.max(0, Math.min(1, (t - from) / (to - from)));
  const arc = k => Math.sin(Math.PI * k);
  const DOOR_X = -4, FRONT = 20, BOX = [62, 96], feet = 110;
  drawPorchBg();
  drawDoorLeaf(1);
  let x = DOOR_X, lift = 0, frame = null, flip = false;
  if (t < 2.3) { // 左右張望
    if (t < 1.85) { frame = FRAMES.walk[0]; flip = true; } else if (t < 2.15) frame = FRAMES.walk[0];
    lift = Math.round(2 * arc(part(1.5, 1.7)) + 2 * arc(part(1.85, 2.05)));
  } else if (t < 3.8) { frame = FRAMES.walk[0]; flip = true; lift = Math.round(2 * arc(part(2.3, 2.55))); } // 發現了：側身看著便當
  else if (t < 4.95) { // 兩下大蹦過去
    const k = part(3.8, 4.8), h = (k * 2) % 1;
    x = Math.round(DOOR_X + (FRONT - DOOR_X) * k);
    lift = k < 1 ? Math.round(11 * arc(h)) : 0;
    frame = FRAMES.walk[lift > 3 ? 1 : 0]; flip = true;
  } else if (t < 5.8) { // 站到便當旁，伸手去拿
    x = FRONT; frame = FRAMES.walk[t > 5.15 ? 1 : 0]; flip = true;
  } else if (t < 7.4) { // 舉高歡呼，跳兩下
    x = FRONT;
    const k = part(6.1, 7.3), h = (k * 2) % 1;
    lift = k > 0 && k < 1 ? Math.round(12 * arc(h)) : 0;
    frame = 2;
  } else { x = FRONT; frame = FRAMES.eat[Math.floor(t * 4) % 2]; } // 抱在懷裡聞一聞
  const mid = x + 32;
  standShadow(who, x, 50 - lift, 50);
  drawSprite(who, frame ?? idleFrame(now, who), x, 50 - lift, flip);
  // 便當
  if (t < 5.45) {
    const wiggle = t > 5.2 || (t > 2.3 && t < 2.8) ? (Math.floor(t * 20) % 2 ? 1 : -1) : 0;
    drawBentoBox(BOX[0] + wiggle, BOX[1]);
  } else if (t < 5.8) { const k = part(5.45, 5.8); drawBentoBox(Math.round(BOX[0] - 12 * k), Math.round(BOX[1] - 6 * k)); }
  else if (t < 7.4) { // 舉到頭上
    const k = 1 - (1 - part(5.8, 6.05)) ** 2;
    drawBentoBox(Math.round(50 - 7 * k), Math.round(90 - 49 * k) - lift);
  } else { const k = part(7.4, 7.65); drawBentoBox(44, Math.round(41 + 52 * k)); }
  // 特效
  if (t > 2.3 && t < 3.3) drawBang(mid + 18, 46 - Math.round(3 * arc(part(2.3, 2.6))));
  if (t > 2.3 && t < 3.1) spr('vfx_spark', 74, 80, (t - 2.3) * 8, 4);
  for (const at of [4.3, 4.8, 6.7, 7.3]) drawDust(mid, feet, (t - at) / .3);
  if (t > 5.8 && t < 7.4) {
    const r = Math.round(10 * part(5.8, 6.3));
    spr('vfx_spark', mid - 26 - r, 42 - r, t * 8, 4); spr('vfx_spark', mid + 10 + r, 38 - r, t * 8 + 2, 4);
    spr('vfx_heart', mid + 22, Math.round(66 - part(6.1, 7.4) * 18)); spr('vfx_note', mid - 30, Math.round(70 - part(6.3, 7.4) * 16));
  }
  if (t > 7.55 && t < 8.4) { spr('vfx_steam', mid - 6, Math.round(78 - part(7.55, 8.4) * 8), now / 160, 4); spr('vfx_heart', mid + 20, Math.round(70 - part(7.8, 8.4) * 12)); }
}

// 外送員（瓢蟲）：爬到 → 按門鈴 → 開門 → 打招呼 → 拋便當 → 拍手 → 爬走
function drawPorch(now) {
  if (pickup) return drawPickup(now);
  const t = (Date.now() - doorStart) / 1000, step = Math.floor(now / 160) % 2, who = S.active;
  const part = (from, to) => Math.max(0, Math.min(1, (t - from) / (to - from)));
  const arc = k => Math.sin(Math.PI * k), lerp = (a, b, k) => Math.round(a + (b - a) * k);
  const draw = (name, ...args) => { const i = img(name); if (i.complete && i.naturalWidth) ctx.drawImage(name.startsWith('courier') ? lit(i) : i, ...args); };
  drawPorchBg();
  drawDoorLeaf(face ? 0 : part(3, 3.4)); // 當面收：人已經在外面，門不用開
  // 角色
  if (face || t >= 3.2) {
    let x = -4, lift = 0, frame = null, anim = null, since = 0, flip = true; // 外送員在右邊
    if (t < 3.2) frame = null; // 當面收：先站著等
    else if (t < 4.6) { frame = FRAMES.walk[0]; lift = Math.round(2 * arc(part(3.4, 3.65))); }
    else if (t < 5.3) { lift = Math.round(4 * arc((part(4.6, 5.2) * 2) % 1)); frame = FRAMES.walk[lift > 1 ? 1 : 0]; } // 跟外送員打招呼
    else if (t < 6) frame = FRAMES.walk[1]; // 往前接便當
    else if (t < 7.8) { anim = 'happy'; since = doorStart + 5500; lift = Math.round(5 * arc(part(6.1, 6.5))); }
    else { lift = Math.round(3 * arc((t * 2) % 1)); frame = FRAMES.walk[lift > 1 ? 1 : 0]; }
    ctx.save();
    if (!face && t < 3.7) { x = Math.round(-4 - 22 * (1 - part(3.2, 3.7))); clipDoor(); } // 從門框後面走出來
    standShadow(who, x, 50 - lift, 50);
    if (anim) drawStanding(who, x, 50 - lift, now, anim, since);
    else drawSprite(who, frame ?? idleFrame(now, who), x, 50 - lift, flip);
    ctx.restore();
    if (t > 3.3 && t < 4.2) drawBang(48, 46);
  }
  // 外送員瓢蟲：爬進來 → 抬頭按鈴 → 退到旁邊 → 把便當拋給角色 → 掉頭爬走
  const leaving = t >= 7.7, crawling = t < 2.4 || (t > 3 && t < 3.8) || leaving;
  let cx = 62, cy = 66;
  if (t < 2.4) cx = lerp(132, 46, 1 - (1 - part(0, 2.4)) ** 2);
  else if (t < 3) { cx = 46; if (!face) cy -= Math.round(5 * arc(part(2.6, 2.95))); } // 蹦一下按門鈴
  else if (!leaving) { cx = lerp(46, 62, part(3, 3.8)); cy -= Math.round(4 * (arc(part(4.6, 5.2)) + arc(part(6.6, 6.9)))); }
  else cx = lerp(62, 134, part(7.7, 9.1) ** 2);
  const bug = img('courier_bug.png'), cell = (t >= 5.3 ? 2 : 0) + (crawling ? Math.floor(now / 160) % 2 : 0);
  if (bug.complete && bug.naturalWidth) {
    ctx.fillStyle = 'rgba(90,60,40,.22)'; ctx.fillRect(cx + 16, cy + 45, 40, 2); // 腳下影子
    ctx.save();
    if (leaving) { ctx.translate(cx * 2 + 64, 0); ctx.scale(-1, 1); }
    ctx.drawImage(bug, cell * 64, 0, 64, 48, cx, cy, 64, 48);
    ctx.restore();
    if (crawling) drawDust(cx + (leaving ? 8 : 56), 110, (t * 3) % 1);
  }
  // 按鈴的音波
  if (!face && t > 2.7 && t < 3.5) {
    ctx.fillStyle = '#ffd86a';
    for (const r of [5 + Math.floor((t - 2.7) * 14) % 6, 11 + Math.floor((t - 2.7) * 14) % 6]) {
      ctx.fillRect(52 + r, 52 - 3, 2, 6); ctx.fillRect(52 + r - 2, 52 - 6, 2, 3); ctx.fillRect(52 + r - 2, 52 + 3, 2, 3);
    }
    spr('vfx_note', 66, Math.round(44 - part(2.7, 3.5) * 10));
  }
  // 便當：背在殼上 → 高高拋過去 → 放在角色腳邊
  if (t >= 5.3 && t < 6) { const k = part(5.3, 5.9); drawBentoBox(lerp(96, 24, k), lerp(76, 92, k) - Math.round(30 * arc(k))); }
  else if (t >= 6) drawBentoBox(44, 98);
  if (t > 5.9 && t < 6.6) { spr('vfx_spark', 10, 72, (t - 5.9) * 8, 4); spr('vfx_spark', 46, 66, (t - 5.9) * 8 + 2, 4); }
  if (t > 6.2 && t < 7.8) { spr('vfx_heart', 48, Math.round(66 - part(6.2, 7.8) * 20)); spr('vfx_note', 8, Math.round(70 - part(6.6, 7.8) * 16)); }
}
$('bell').onclick = () => { sfx.tap(); answerDoor(); };
// 外送訊息本身不能點；人在外面只有「等等回家拿」，不會一下子跳回家
const closeSms = () => { S.sms = false; $('sms').hidden = true; save(); };
$('smsLater').onclick = () => { sfx.tap(); closeSms(); };
$('smsGo').onclick = () => { sfx.tap(); closeSms(); if (S.parcel && (mode === 'home' || mode === 'phone') && !awayFromHome()) answerDoor(); };
setInterval(checkDoor, 200);
