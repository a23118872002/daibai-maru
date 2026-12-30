// 外出活動的動畫：散步、坐長椅、買到東西。點畫面可以跳過
let outing = null; // { kind, start, ms, done }

function playOuting(kind, ms, done) {
  outing = { kind, start: performance.now(), ms, done };
  $('toast').innerHTML = '';
  $('shop').classList.add('playing'); // 演的時候先收起櫃台選單
}
function endOuting() {
  if (!outing) return;
  const { done } = outing; outing = null;
  $('shop').classList.remove('playing');
  if (done) done();
}
const loaded = name => { const i = img(name); return i.complete && i.naturalWidth ? i : null; };
const dot = (color, x, y, w, h) => { ctx.fillStyle = color; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
const note = (x, y) => { dot('#6a4a8a', x, y, 3, 2); dot('#6a4a8a', x + 2, y - 5, 1, 6); };
const heart = (x, y) => { dot('#e85a6e', x, y, 2, 2); dot('#e85a6e', x + 3, y, 2, 2); dot('#e85a6e', x, y + 1, 5, 2); dot('#e85a6e', x + 1, y + 3, 3, 1); dot('#e85a6e', x + 2, y + 4, 1, 1); };
const parkArt = () => loaded(`bg_in_park_${new Date().getHours() >= 6 && new Date().getHours() < 18 ? 'day' : 'night'}.png`);

const SHOW = {
  // 公園散步：角色側身走，風景往後退，蝴蝶跟著飛
  stroll(t, now) {
    const bg = parkArt(), shift = Math.floor(t * 46) % 256;
    if (bg) for (let i = 0; i < 3; i++) { // 一張正、一張鏡射接著排，接縫才看不出來
      const x = i * 128 + shift - 256;
      ctx.save();
      if (i % 2) { ctx.translate(x + 128, 0); ctx.scale(-1, 1); ctx.drawImage(bg, 0, 0); }
      else ctx.drawImage(bg, x, 0);
      ctx.restore();
    }
    dot('#e8d2a8', 0, 108, 128, 12); // 步道
    for (let x = (shift % 16) - 16; x < 128; x += 16) dot('#d4b888', x, 113, 6, 2);
    const list = FRAMES.walk, step = Math.floor(now / 160);
    drawSprite(S.active, list[step % list.length], 24, 54 - step % 2);
    drawFollowers(now, 88, 84);
    const bx = 20 + Math.sin(t * 2.2) * 14, by = 38 + Math.sin(t * 5) * 7, open = Math.floor(now / 120) % 2 ? 4 : 2;
    dot('#f6b03a', bx - open, by, open, 4); dot('#f6b03a', bx + 2, by, open, 4); dot('#622818', bx, by, 2, 5);
    if (t > 2.4) note(70 + Math.sin(t * 4) * 3, 52 - ((t - 2.4) * 8) % 18);
  },
  // 坐長椅：走過去、坐下、看落葉和小鳥
  bench(t, now) {
    const bg = parkArt();
    if (bg) ctx.drawImage(bg, 0, 0);
    const walk = Math.min(1, t / 1.2), x = Math.round(4 + 28 * walk);
    const sitting = walk === 1;
    const frame = sitting ? (t > 3 ? FRAMES.happy[Math.floor(now / 380) % 2] : FRAMES.sit[0]) : FRAMES.walk[Math.floor(now / 160) % 4];
    drawSprite(S.active, frame, x, sitting ? 30 + (Math.floor(now / 600) % 2) : 54, !sitting); // 走過去時面向右邊
    drawFollowers(now, x - 22, 92, sitting, true); // 跟在後面走，坐下後停在左邊
    for (let i = 0; i < 4; i++) { // 落葉
      const y = (t * (14 + i * 3) + i * 29) % 100;
      dot(i % 2 ? '#e8a040' : '#8cc060', 14 + i * 31 + Math.sin(t * 2 + i) * 6, y, 4, 3);
    }
    if (t > 1.8) { // 小鳥飛來停在椅子旁
      const k = Math.min(1, (t - 1.8) / .9), bx = 128 - 34 * k, by = 40 + 32 * k + (k === 1 && Math.floor(now / 300) % 3 === 0 ? -2 : 0);
      dot('#622818', bx - 1, by - 1, 10, 9); dot('#96c8f0', bx, by, 8, 7); dot('#fcbc34', bx - 3, by + 2, 3, 2); dot('#622818', bx + 2, by + 2, 1, 1);
      if (k < 1) dot('#96c8f0', bx + 3, by - (Math.floor(now / 100) % 2 ? 4 : -5), 4, 3);
    }
    if (t > 3) { note(78, 46 - ((t - 3) * 7) % 16); heart(30, 36 - ((t - 3) * 6) % 14); }
  },
};

// 買到東西：袋子跳出來、金幣飛走（疊在店裡的畫面上）
function drawBought(t) {
  const up = Math.min(1, t / .35), y = Math.round(62 - 26 * up + (t > .35 ? Math.sin(t * 9) * 2 : 0));
  dot('#622818', 24, y - 7, 2, 7); dot('#622818', 36, y - 7, 2, 7); dot('#622818', 24, y - 8, 14, 2);
  dot('#622818', 18, y - 1, 26, 24); dot('#e0b080', 19, y, 24, 22); dot('#c89060', 19, y + 16, 24, 6);
  heart(28, y + 6);
  if (t < .8) { const cx = 46 + t * 60, cy = 56 - Math.sin(t / .8 * Math.PI) * 24; dot('#622818', cx - 1, cy - 1, 9, 9); dot('#ffd050', cx, cy, 7, 7); dot('#fff4b8', cx + 2, cy + 1, 2, 4); }
  for (let i = 0; i < 4; i++) if (t > .3 && Math.floor(t * 8 + i) % 2) {
    const px = [10, 50, 14, 48][i], py = [30, 28, 58, 54][i];
    dot('#ffd050', px, py - 2, 1, 5); dot('#ffd050', px - 2, py, 5, 1);
  }
}

let lastGold = S.gold, boughtAt = 0;
function withOuting(plain) {
  return now => {
    if (S.gold < lastGold && !outing) boughtAt = now; // 錢變少＝買到東西了
    lastGold = S.gold;
    if (outing) {
      const t = (now - outing.start) / 1000;
      if (t * 1000 >= outing.ms) endOuting(); else return SHOW[outing.kind](t, now);
    }
    plain(now);
    if (boughtAt && now - boughtAt < 1500) drawBought((now - boughtAt) / 1000);
  };
}
drawShop = withOuting(drawShop);
drawStore = withOuting(drawStore);

// 散步：好處照舊，先演完再把結果寫出來
const quietStroll = stroll;
stroll = () => {
  const before = S.strolled;
  quietStroll();
  if (S.strolled === before) return;
  const result = $('toast').textContent;
  playOuting('stroll', 5500, () => toast(result));
};
SCENES.park.menu = () => [['散步', () => stroll()], ['坐長椅', () => playOuting('bench', 6000, () => { act(S.active, 'shy', 1500); toast('坐著發呆，好悠閒'); })]];

// 在超市、培育屋買東西時，選單晚一點再跳回來，才看得到提袋動畫
const shownAfterBuy = open => () => {
  if (mode !== 'shop' || S.gold >= lastGold) return open();
  setTimeout(() => { if (mode === 'shop' && $('panel').hidden) open(); }, 1400);
};
market = shownAfterBuy(market);
buyFeed = shownAfterBuy(buyFeed);

// 演到一半離開這個畫面就直接收掉；點畫面跳過
const stayMode = setMode;
setMode = m => { outing = null; boughtAt = 0; lastGold = S.gold; $('shop').classList.remove('playing'); stayMode(m); };
$('screen').addEventListener('pointerdown', () => { if (outing && performance.now() - outing.start > 400) endOuting(); });
