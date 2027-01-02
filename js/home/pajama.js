// ---------- 換睡衣（使用者 2027-01-01）：床邊站好，轉身途中四角星一閃，閃的那一瞬間換好 ----------
// 只有晚上換。睡覺時配件收起來，起床後原本穿戴的配件照樣回來；沒有配件就只是脫掉睡衣。
const PAJAMA_FRAMES = [31, 32, 44, 45, 0]; // {角色}_pajama.png 的五格（最後是站姿），順序同 tools/build_chars.py
const SPIN = [[0, false], [10, false], [42, false], [10, true], [0, false]], SPIN_STEP = 190; // 正面、側、背、另一側、正面
const pajamaState = {}, drawnAt = {};
const WAKE_SWAP = 300; // 起床：睡衣站一下就換
const spinMs = (SPIN.length - 1) * SPIN_STEP; // 轉身的四格
const FLASH_MS = 700, PEAK = .25; // 星星多久、第幾成最亮（換衣服的那一下）

function bedside(who) { // 床旁邊（靠房間中間那一側）站的位置
  const bed = bedIn(S.chars[who].room);
  if (!bed) return { x: actor[who].x, feet: FLOOR - Math.round(actor[who].depth || 0) };
  const box = furnBox(bed), mid = box.x + (box.w || box.size) / 2, side = mid > 64 ? -1 : 1;
  return {
    x: Math.round(Math.max(22, Math.min(106, mid + side * ((box.w || box.size) / 2 + 4)))),
    feet: Math.round(Math.max(FLOOR - 40, Math.min(FLOOR, box.y + (box.h || box.size)))),
  };
}

function sparkle(cx, cy, r) { // 像素四角星
  const draw = (color, grow) => {
    ctx.fillStyle = color;
    for (let i = -r; i <= r; i++) {
      const w = Math.max(0, Math.round((r - Math.abs(i)) * (r - Math.abs(i)) / (r * 1.6))) + grow; // 中間胖、四個尖細
      ctx.fillRect(cx - w, cy + i, w * 2 + 1, 1);
    }
    if (grow) { ctx.fillRect(cx - r - 1, cy - 1, r * 2 + 3, 3); ctx.fillRect(cx - 1, cy - r - 1, 3, r * 2 + 3); }
    else ctx.fillRect(cx - r, cy, r * 2 + 1, 1);
  };
  draw('#e9a93c', 1); draw('#fff3a8', 0);
}

// t：0～1。先在身上亮一顆大的蓋住換衣服的那一下，小星星往外飛、變小
function sparkleBurst(x, y, t) {
  if (t < 0 || t >= 1) return;
  if (t < PEAK * 2) sparkle(x, y, Math.round(20 * Math.sin(Math.PI * t / (PEAK * 2))) + 2);
  for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7 - Math.PI / 2, far = 10 + t * 20 + i % 2 * 5;
    const size = Math.round((i % 2 ? 5 : 7) * Math.sin(Math.PI * Math.min(1, t * 1.15 + .1)));
    if (size >= 2) sparkle(Math.round(x + Math.cos(a) * far), Math.round(y + Math.sin(a) * far * .85), size);
  }
}

drawActor.around(drawBare => (who, now) => {
  const a = actor[who], seen = now - (drawnAt[who] ?? -1e9) < 500; // 剛剛還看著他才演
  const asleep = a.act === 'sleep' && (isSleeping(who) || !!a.asleep); // 雙人互動裡躺一下不算
  drawnAt[who] = now;
  let st = pajamaState[who];
  if (asleep && !st?.asleep) {
    st = pajamaState[who] = { asleep: true, night: isNight(), start: seen && isNight() ? now : -1e9 };
    if (st.start > 0) sfx.poke();
  } else if (!asleep && st?.asleep) {
    // 起床：留在床邊，不跳回躺下前的位置。如果已經改做別的事（餵食、出門…）就不打斷
    const free = ['sleep', 'idle', 'walk', 'hungry', 'sick'].includes(a.act) && !a.then && !a.use;
    st = pajamaState[who] = { asleep: false, night: st.night, start: seen && free && st.night ? now : -1e9 };
    if (seen && free) {
      const spot = bedside(who), ms = st.night ? WAKE_SWAP + spinMs : 900;
      Object.assign(a, { x: spot.x, depth: FLOOR - spot.feet, lane: FLOOR - spot.feet, target: null, path: null, flip: false });
      act(who, 'idle', ms); a.next = now + ms + 1500;
    }
  }
  const t = st ? now - st.start : 1e9, going = st?.asleep;
  // 睡下：平常衣服轉身（星星越轉越亮）→ 一閃，正面已換好睡衣 → 站一下躺下
  // 起床：睡衣站著 → 一閃就換回平常衣服 → 繼續轉完。睡衣只有正面，所以換的瞬間接在正面
  const swap = going ? spinMs : WAKE_SWAP, total = going ? spinMs + 600 : WAKE_SWAP + spinMs;
  a.changing = !!st && st.night && t < total;
  if (!a.changing) {
    a.pajama = !!(asleep && st?.night);
    return drawBare(who, now);
  }
  const spot = bedside(who), dressed = going ? t >= swap : t < swap;
  const step = going ? t : t - swap + SPIN_STEP; // 起床那邊正面已經站過了，從側面接著轉
  const [frame, flip] = dressed || step >= spinMs ? SPIN[0] : SPIN[Math.floor(step / SPIN_STEP)];
  a.pajama = dressed;
  ctx.save();
  standShadow(who, spot.x - 32, spot.feet - 58);
  drawSprite(who, frame, spot.x - 32, spot.feet - 58, flip);
  ctx.restore();
  sparkleBurst(spot.x, spot.feet - 24, (t - swap) / FLASH_MS + PEAK); // 最亮的那一刻正好是換衣服
});
// 圖片怎麼換在 dress.js 的 drawSprite（看 actor[who].pajama）。睡衣圖怎麼畫見《新增內容說明》。
