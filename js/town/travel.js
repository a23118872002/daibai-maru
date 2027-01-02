// ---------- 外出 ----------
// 腳下是一顆小星球：換地點時整個地面轉動，建築跟著轉出去、下一棟轉進來
const PLANET = { x: 64, y: 194, r: 104 }, SWING = 1.2, TURN_MS = 700;
let turning = null, planetAngle = 0;
let outFacing = -1;
let outChar = { ox: 32, oy: 58, cx: 64, right: false, gap: 26 }; // 外出時角色＋小雞整組置中用

// 星球後面的風景：遠山、樹、雲都沿著圓弧排，跟著星球轉
const SKY_ART = {};
function skyArt(key, w, h, paint) {
  if (SKY_ART[key]) return SKY_ART[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const dot = (color, x, y, bw = 1, bh = 1) => { g.fillStyle = color; g.fillRect(x, y, bw, bh); };
  const blob = (color, cx, cy, rx, ry, floor = h) => {
    for (let y = 0; y < Math.min(h, floor); y++) for (let x = 0; x < w; x++) if (((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1) dot(color, x, y);
  };
  paint(dot, blob);
  return (SKY_ART[key] = c);
}
function treeArt(kind, isDay) {
  const [dark, mid, light, trunk] = isDay ? ['#5fa868', '#7cc474', '#a4dc8c', '#a8785a'] : ['#2f4a48', '#3b5a52', '#4a6c5e', '#4e4048'];
  if (kind === 1) return skyArt(`pine${isDay}`, 16, 38, dot => { // 尖尖的樹
    dot(trunk, 7, 30, 3, 8);
    for (const [top, len, wide] of [[17, 15, 8], [9, 14, 6.5], [0, 14, 5]]) for (let i = 0; i < len; i++) {
      const half = Math.max(1, Math.round((i + 1) / len * wide));
      dot(dark, 8 - half, top + i, half * 2, 1); dot(mid, 8 - half, top + i, Math.max(1, half + 1), 1);
    }
  });
  if (kind === 2) return skyArt(`bush${isDay}`, 20, 10, (dot, blob) => {
    blob(dark, 6, 9, 6, 6); blob(dark, 13, 9, 7, 8); blob(mid, 6, 9, 5, 5); blob(mid, 12, 9, 6, 7); blob(light, 11, 5, 2.5, 1.5);
  });
  return skyArt(`tree${isDay}`, 20, 34, (dot, blob) => { // 圓圓的樹
    dot(trunk, 8, 16, 4, 18);
    blob(dark, 10, 10, 10, 10); blob(mid, 9, 9, 8.5, 8.5); blob(light, 7, 6, 3.5, 2.5);
  });
}
// 每一站兩旁固定的草叢：[離這一站的角度, 種類, 1＝站在地面]
const TREES = [[-.52, 2, 1], [.46, 2, 1]];
function drawBushes(spin, isDay) {
  const stop = Math.round(-spin / SWING);
  for (let s = stop - 1; s <= stop + 1; s++) for (const [off, kind, near] of TREES) {
    const a = s * SWING + off + spin;
    if (!near || Math.abs(a) > 1) continue;
    ctx.save(); ctx.translate(PLANET.x, PLANET.y); ctx.rotate(a);
    ctx.drawImage(isDay ? golden(treeArt(kind, isDay)) : treeArt(kind, isDay), -10, -PLANET.r - 7);
    ctx.restore();
  }
}
// 蓋住房子底邊的草皮和兩角的草叢（畫在已經轉好角度的畫布上，跟著房子走）
const drawBase = gameAction(function (isDay) {
  const top = x => Math.round(-Math.sqrt((PLANET.r - 10) ** 2 - x * x)); // 比房子的平底彎一點點
  ctx.fillStyle = isDay ? goldTone('#96d682') : '#4b6b50';
  for (let x = -24; x < 24; x++) { const y = top(x); if (y < -PLANET.r + 13) ctx.fillRect(x, y, 1, -PLANET.r + 13 - y); }
  ctx.fillStyle = isDay ? goldTone('#74bc66') : '#3a5642';
  for (const x of [-46, -39, -31, -18, 15, 29, 38, 44]) {
    const y = Math.min(top(x), -PLANET.r + 13);
    ctx.fillRect(x, y - 2, 1, 3); ctx.fillRect(x + 2, y - 3, 1, 4); ctx.fillRect(x + 4, y - 1, 1, 2);
  }
});
// 建築圖：晚上用 bld_地點_night.png，沒有這張（或還沒載好）就用白天的 bld_地點.png
const bldArt = gameAction(function (id) {
  const night = isNight() && img(`bld_${id}_night.png`);
  return night && night.complete && night.naturalWidth ? night : img(`bld_${id}.png`);
});
// 戶外分層：天空（整個遊戲共用，換天氣只換 sky_*.png）→ 遠景 → 近景。圖由 tools/export_scenes.py 產生
function drawLayer(name, x = 0) {
  const i = img(`${name}_${isNight() ? 'night' : 'day'}.png`);
  if (i.complete && i.naturalWidth) ctx.drawImage(i, x, 0);
}
const drawOutside = gameAction(function (now) {
  const isDay = !isNight();
  let t = 1;
  if (turning) {
    t = Math.min(1, (Date.now() - turning.start) / TURN_MS);
    if (t === 1) { planetAngle -= turning.dir * SWING; turning = null; }
  }
  const ease = t * t * (3 - 2 * t);
  const spin = planetAngle - (turning ? turning.dir * SWING * ease : 0);
  drawLayer('sky');
  drawLayer('out_far');
  drawLayer('out_plants');
  ctx.save(); ctx.translate(PLANET.x, PLANET.y); ctx.rotate(spin);
  ctx.fillStyle = isDay ? goldTone('#96d682') : '#4b6b50';
  ctx.beginPath(); ctx.arc(0, 0, PLANET.r, 0, 7); ctx.fill();
  // 草叢和小花跟著地面轉，看得出在轉
  for (let i = 0; i < 36; i++) {
    const a = i / 36 * Math.PI * 2, rr = PLANET.r - 6 - (i * 7) % 18;
    ctx.fillStyle = i % 3 ? (isDay ? goldTone('#74bc66') : '#3a5642') : (isDay ? goldTone('#fff4b8') : '#8a8a78');
    ctx.fillRect(Math.round(Math.sin(a) * rr), Math.round(-Math.cos(a) * rr), 3, 2);
  }
  ctx.restore();
  drawBushes(spin, isDay);
  const drawPlace = (index, angle) => {
    const p = PLACES[index];
    const b = bldArt(p.id);
    ctx.save(); ctx.translate(PLANET.x, PLANET.y); ctx.rotate(angle);
    if (b.complete && b.naturalWidth) ctx.drawImage(b, -44, -PLANET.r - 74); // 房子底部埋進地面一點，才像長在星球上
    if (p.locked) ctx.drawImage(img('ico_lock.png'), -16, -PLANET.r - 46, 32, 32);
    drawBase(isDay);
    ctx.restore();
  };
  if (turning) {
    drawPlace(turning.from, -turning.dir * SWING * ease);
    drawPlace(place, turning.dir * SWING * (1 - ease));
  } else drawPlace(place, 0);
  // 換地點時才走路（面向前進方向）；停下來就正面待機、微微呼吸
  if (turning) outFacing = turning.dir;
  const list = turning ? FRAMES.walk : FRAMES.idle;
  const i = Math.floor(now / (turning ? 120 : 700)) % list.length;
  const n = typeof taken === 'function' ? taken().length : 0, right = outFacing > 0, gap = 26;
  const span = n * gap, cx = 64 + (right ? span : -span) / 2, oy = turning ? 58 - i % 2 : 58;
  outChar = { ox: Math.round(cx - 32), oy, cx, right, gap };
  if (!turning && typeof drawPal === 'function') drawPal(now); // 另一隻在外面自己走動
  standShadow(S.active, outChar.ox, oy, 58);
  const joy = now - outJoy < 1600 && !turning; // 拿到外送：開心跳
  if (joy) drawSprite(S.active, FRAMES.happy[Math.floor(now / 160) % FRAMES.happy.length], outChar.ox, oy - Math.round(Math.abs(Math.sin((now - outJoy) / 130)) * 9));
  else drawSprite(S.active, turning ? list[i] : idleFrame(now, S.active), outChar.ox, oy, turning && right); // 側面圖只畫朝左
});
// 換裝在外面也能用：換完回到原本的地方
let dressFrom = 'home';
function leaveDress() {
  setMode(dressFrom);
  if (dressFrom === 'store') renderStore();
}
const setMode = gameAction(function (m) {
  if (m !== mode) outMess.length = 0;
  mode = m; S.asleep = false; vacuum = null; bubbles = 0;
  if (m === 'home') delete S.chars[S.active].away;
  $('toast').innerHTML = '';
  if (m === 'phone') openPhone();
  ui();
});
function closeGoList() { const el = $('goList'); if (el) el.hidden = true; }
function openGoList() {
  closeGoList();
  panel('要去哪裡', PLACES.map((p, i) => [
    i === place ? `▸ ${p.name}` : p.name,
    () => jumpTo(i),
    p.locked || '',
  ]));
}
function jumpTo(i) {
  closeGoList(); closePanel();
  if (turning || i === place) return;
  outMess.length = 0;
  const n = PLACES.length;
  let d = (i - place + n) % n;
  if (d > n / 2) d -= n;
  turning = { from: place, dir: Math.sign(d) || 1, start: Date.now() };
  place = i;
  $('toast').innerHTML = ''; sfx.tap(); ui();
}
const turn = gameAction(function (dir) {
  if (turning) return;
  outMess.length = 0;
  closeGoList();
  turning = { from: place, dir, start: Date.now() };
  place = (place + dir + PLACES.length) % PLACES.length;
  $('toast').innerHTML = ''; sfx.tap(); ui();
});
function enter() {
  if (turning) return;
  const p = PLACES[place];
  sfx.tap();
  if (p.locked) return toast(p.locked);
  if (p.id === 'home') { go('living'); return; }
  enterPlace(p.id);
}
const stroll = gameAction(function () {
  if (Date.now() - (S.strolled || 0) < 3600000) return toast('剛散步過，晚點再來');
  S.strolled = Date.now(); wishDone(S.active, 'park');
  add(S.active, 'mood', 20); add(S.active, 'inspiration', 20);
  sfx.coin(); toast(`散步真舒服！心情 +20${S.active === 'maru' ? '、活力 +20' : ''}`); save(); ui();
});
$('oL').onclick = () => turn(-1);
$('oR').onclick = () => turn(1);
$('oMenu').onclick = e => { e.stopPropagation(); sfx.tap(); if ($('panel').hidden) openGoList(); else closePanel(); };
$('oGo').onclick = enter;
$('oHome').onclick = () => { sfx.tap(); closeGoList(); setMode('home'); };
