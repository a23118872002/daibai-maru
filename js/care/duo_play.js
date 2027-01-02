// 雙人互動的分層動畫（使用者 2027-01-02 確認）。圖和時間表：tools/make_duo_actions.py（duo_data.js）。
// 有自己畫的 duo_名稱.png、圓滾滾、還穿著睡衣時，照原本的畫法。
const DUO_GIFTS = ['prop_snack', 'gift_pudding', 'gift_dango', 'gift_pancake', 'gift_bun']; // 分享點心每次隨機挑一樣

// 兩隻走到的位置＝動畫第一格的位置，開始時才不會跳一下
for (const [id, gap] of Object.entries({ chat: 22, highfive: 23, hug: 24, play: 28, snack: 22, night: 21, dance: 22 })) DUOS[id].gap = gap;

function duoParts(now = performance.now()) {
  if (!duo || now > duo.until || !DUO_PARTS[duo.id] || held || duoArt() || inRoom().length < 2) return null;
  if (isChubby() || actor.daibai.pajama || actor.maru.pajama) return null;
  const strips = { daibai: img('duopart_daibai.png'), maru: img('duopart_maru.png') };
  if (Object.values(strips).some(s => !s.complete || !s.naturalWidth)) return null;
  const step = Math.max(0, Math.min(DUO_PARTS[duo.id].length - 1, Math.floor((now - duo.start) / DUO_MS)));
  return { ops: DUO_PARTS[duo.id][step], strips };
}

function drawDuoParts({ ops, strips }) {
  const feet = FLOOR - Math.round(actor.maru.depth || 0), off = feet - 58 - DUO_TOP, top = DUO_TOP + off;
  duo.gift = duo.gift || DUO_GIFTS[Math.floor(Math.random() * DUO_GIFTS.length)];
  for (const [kind, ...v] of ops) { // 影子先畫，跳起來影子留在地上
    if (kind !== 'c') continue;
    const [who, cell, x, dy] = v;
    drawShadow(who, x + 32, top + FOOT[who], top + dy + bottomOf(strips[who], cell * 64, 0));
  }
  for (const [kind, ...v] of ops) {
    if (kind === 'c') {
      const [who, cell, x, dy, view, flip, nod, hx, eye] = v;
      drawSprite(who, 0, x, top + dy, !!flip, { image: strips[who], sx: cell * 64, nod, hx, view, eye });
    } else if (kind === 'h') { // 蓋在點心上面的手
      const [who, cell, x, dy] = v;
      ctx.drawImage(lit(clothed(who, strips[who])), cell * 64, 0, 64, 64, x, top + dy, 64, 64);
    } else if (kind === 'i') {
      const [name, x, y, frame, n] = v;
      spr(name, x, y + off, frame, n);
    } else {
      const [x, y, tall] = v; // 點心從上面一口一口變少
      ctx.drawImage(lit(img(`${duo.gift}.png`)), 0, 15 - tall, 14, tall, x, y + off + 15 - tall, 14, tall);
    }
  }
}

// 兩隻一起畫（輪到丸丸那層時），才能照清單的前後順序
drawActor.around(drawPlain => (who, now) => {
  const scene = duoParts(now);
  if (!scene) return drawPlain(who, now);
  if (who === 'maru') drawDuoParts(scene);
});
