// 拍立得的相片和相機畫面（名場面用，清單和播放在 scenes.js）。畫在 256×256 的畫布上。
function sceneBox(g, x0, y0, x1, y1, colour) { // 像素階梯圓角（座標是 128 的格子，畫在 2 倍畫布上）
  g.fillStyle = colour;
  for (const [inset, top, tall] of [[2, 0, 1], [1, 1, 1], [0, 2, y1 - y0 - 3], [1, y1 - y0 - 1, 1], [2, y1 - y0, 1]])
    g.fillRect((x0 + inset) * 2, (y0 + top) * 2, (x1 - x0 + 1 - inset * 2) * 2, tall * 2);
}
function trimmed(image) { // 小頭像四周的空白裁掉
  const c = document.createElement('canvas'); c.width = image.width; c.height = image.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(image, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = 0, y1 = 0;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d').drawImage(c, -x0, -y0);
  return out;
}
function drawPolaroid(g, id, frame, at) {
  const s = SCENE_LIST[id], strip = img(s.strip), line = '#6a3e2e', grey = '#a88462';
  g.imageSmoothingEnabled = false;
  sceneBox(g, 2, 7, 125, 125, '#3c241c');
  sceneBox(g, 2, 6, 125, 124, line);
  sceneBox(g, 3, 7, 124, 123, '#fffaf0');
  g.fillStyle = line; g.fillRect(8, 18, 240, 188);
  if (strip.complete && strip.naturalWidth) g.drawImage(strip, frame * 128 + 5, 0, 118, 92, 10, 20, 236, 184);
  g.fillStyle = '#f0c482'; g.fillRect(100, 4, 56, 18);                       // 紙膠帶
  g.strokeStyle = '#fad8a0'; g.lineWidth = 2;
  for (let x = 52; x < 78; x += 6) { g.beginPath(); g.moveTo(x * 2, 6); g.lineTo(x * 2 + 4, 18); g.stroke(); }
  g.font = "12px 'Cubic11', 'Microsoft JhengHei', sans-serif"; g.textBaseline = 'top';
  const day = new Date(at), made = `原插圖繪製於 ${s.art}`, wide = Math.round(g.measureText(made).width);
  g.fillStyle = line;
  g.fillText(s.name, 16, 212);
  g.fillText(`${day.getFullYear()}/${day.getMonth() + 1}/${day.getDate()}`, 16, 229);
  g.fillStyle = grey; g.fillText(made, 240 - wide, 229);
  // 簽名：兩顆小頭＋微斜的帳號名，整行對齊日期中線
  const sign = document.createElement('canvas'); sign.width = 100; sign.height = 16;
  const sg = sign.getContext('2d'); sg.font = g.font; sg.textBaseline = 'top'; sg.fillStyle = line;
  sg.fillText('daibai_maru', 0, 1);
  const nameWide = Math.round(sg.measureText('daibai_maru').width);
  const heads = ['daibai', 'maru'].map(who => img(`head_${who}.png`)).filter(h => h.complete && h.naturalWidth).map(trimmed);
  const headWide = heads.reduce((n, h) => n + h.width - 1, 1);
  let x = 240 - Math.round(wide / 2) - Math.round((headWide + 3 + nameWide + 5) / 2);
  for (const h of heads) { g.drawImage(h, x, 224 - h.height); x += h.width - 1; }
  for (let y = 0; y < 16; y++) g.drawImage(sign, 0, y, 100, 1, x + 4 + Math.floor((15 - y) / 3), 211 + y, 100, 1);
}

// 和相片一樣大的拍立得，放在相片前面。在 128 格上畫（線一律 1 格），再放大兩倍貼上
let cameraArt = null;
function camera() {
  if (cameraArt) return cameraArt;
  const c = document.createElement('canvas'); c.width = 124; c.height = 102;
  const g = c.getContext('2d'), line = '#6a3e2e';
  const box = (x, y, w, h, colour) => { g.fillStyle = colour; g.fillRect(x, y, w, h); };
  const shape = (x, y, w, h, colour) => { box(x + 2, y, w - 4, h, colour); box(x + 1, y + 1, w - 2, h - 2, colour); box(x, y + 2, w, h - 4, colour); };
  // 照家具畫法：1 格深框，左上亮、右下深一階。色組＝[亮, 本色, 暗]
  const part = (x, y, w, h, [light, base, dark], deep = 2) => {
    shape(x, y, w, h, line); shape(x + 1, y + 1, w - 2, h - 2, base);
    box(x + 2, y + 1, w - 4, 1, light); box(x + 1, y + 2, 1, h - 4, light);
    box(x + 2, y + h - 1 - deep, w - 4, deep, dark); box(x + w - 1 - deep, y + 2, deep, h - 4, dark);
  };
  const disc = (cx, cy, r, [light, base, dark], sunk = false) => { // sunk＝凹進去的圈，明暗反過來
    const inside = (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r + r * .6;
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (!inside(x, y)) continue;
      const edge = !(inside(x - 1, y) && inside(x + 1, y) && inside(x, y - 1) && inside(x, y + 1));
      const topLeft = !inside(x - 2, y - 2), bottomRight = !inside(x + 3, y + 3);
      box(x, y, 1, 1, edge ? line : (sunk ? topLeft : bottomRight) ? dark : (sunk ? bottomRight : topLeft) ? light : base);
    }
  };
  const CREAM = ['#ffffff', '#fff6e4', '#ecd9b8'], TAN = ['#f8e8cc', '#f0dcbc', '#dcc096'], BLUE = ['#b8e0f8', '#6eaae6', '#4a7fc0'],
    PINK = ['#ffd4da', '#f8b4c0', '#e58f9f'], GOLD = ['#fff0b4', '#ffd45a', '#e8a93a'], RED = ['#f58694', '#e85a6e', '#c23b4e'], SILVER = ['#f4f4fa', '#d4d4e2', '#aeaec2'];
  part(0, 0, 124, 102, CREAM);
  part(1, 86, 122, 15, TAN);                                                       // 下半的底座
  part(9, 3, 106, 6, ['#6a4030', '#3c241c', '#2c1a14'], 1); box(12, 10, 100, 1, '#ecd9b8');   // 出片口和它的影子
  part(9, 14, 25, 19, SILVER); part(12, 17, 19, 13, BLUE); box(14, 19, 5, 3, '#ffffff'); box(14, 23, 2, 2, '#ffffff'); // 觀景窗
  part(91, 15, 24, 17, SILVER); part(94, 18, 18, 11, GOLD);                         // 閃光燈
  for (let x = 98; x < 110; x += 4) box(x, 20, 1, 6, '#e8a93a');
  // 我們自己的裝飾：兩顆小愛心和兩個小雞腳印（不用彩虹條，避免像別家的相機）
  const stamp = (x, y, rows, colour) => rows.forEach((row, dy) => [...row].forEach((c, dx) => { if (c === '#') box(x + dx, y + dy, 1, 1, colour); }));
  const HEART = ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'];
  const FOOT = ['#...#...#', '#...#...#', '.#..#..#.', '..#.#.#..', '...###...', '....#....', '....#....'];
  stamp(13, 40, HEART, '#e85a6e'); stamp(15, 41, ['##', '#'], '#ffd4da');
  stamp(19, 53, FOOT, '#e8a93a'); stamp(13, 65, FOOT, '#e8a93a');
  stamp(18, 76, HEART, '#f8b4c0'); stamp(20, 77, ['##', '#'], '#ffffff');
  disc(66, 55, 31, PINK); disc(66, 55, 20, CREAM, true); disc(66, 55, 13, BLUE); // 鏡頭只留三圈
  box(59, 47, 5, 4, '#ffffff'); box(58, 51, 3, 2, '#ffffff'); box(71, 61, 2, 2, '#b8e0f8'); // 鏡頭反光
  part(100, 70, 16, 13, SILVER); part(102, 71, 12, 9, RED); box(104, 73, 3, 2, '#ffd4da');   // 快門鈕
  for (const x of [102, 106, 110]) { box(x, 91, 2, 6, '#c9a87c'); box(x, 91, 1, 6, '#b8936a'); } // 出氣孔
  box(10, 92, 14, 5, line); box(11, 93, 12, 3, '#ffd45a'); box(11, 93, 12, 1, '#fff0b4');         // 小名牌
  return (cameraArt = c);
}
function drawCamera(g, y, shake) { g.drawImage(camera(), 4 + shake * 2, y, 248, 204); }
