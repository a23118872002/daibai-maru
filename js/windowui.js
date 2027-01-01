// 主畫面背景「窗框風」：首頁那座庭院和窗簾，加上包住遊戲畫面的木窗框、窗台、按鈕木櫃。
// 整張畫在版面後面，一點＝遊戲一格；版面元素本身不畫底，位置照元素量出來。
const backdrop = document.createElement('canvas');
backdrop.id = 'backdrop'; backdrop.setAttribute('aria-hidden', 'true');
document.body.prepend(backdrop);

// 圓角方塊，一列一列填，邊緣保持像素感
function pixelRound(g, x, y, w, h, r, color) {
  g.fillStyle = color;
  for (let j = 0; j < h; j++) {
    const d = Math.min(j, h - 1 - j), cut = d >= r ? 0 : Math.round(r - Math.sqrt(r * r - (r - d - .5) ** 2));
    g.fillRect(x + cut, y + j, w - cut * 2, 1);
  }
}

function paintBackdrop() {
  if (document.hidden || !$('intro').hidden) return;
  const u = parseFloat(document.documentElement.style.getPropertyValue('--u')) || 3;
  const stage = $('stage').getBoundingClientRect();
  // 格線對齊遊戲畫面
  const left = stage.left - Math.ceil(stage.left / u) * u, top = stage.top - Math.ceil(stage.top / u) * u;
  const w = Math.ceil((innerWidth - left) / u) + 1, h = Math.ceil((innerHeight - top) / u) + 1;
  if (backdrop.width !== w || backdrop.height !== h) { backdrop.width = w; backdrop.height = h; }
  Object.assign(backdrop.style, { left: left + 'px', top: top + 'px', width: w * u + 'px', height: h * u + 'px' });
  const g = backdrop.getContext('2d');
  g.imageSmoothingEnabled = false;
  const sx = Math.round((stage.left - left) / u), sy = Math.round((stage.top - top) / u);
  const night = isNight(), now = performance.now(), c = hex => night ? nightColor(hex) : goldTone(hex);
  const mid = sx + 64, ledge = sy + 129;

  // 背景：主畫面專用的無框庭院（tools/draw_home_bg.py），地平線大約在畫面中下段
  const bg = img(night ? 'homebg_night.png' : 'homebg_day.png');
  g.fillStyle = night ? '#24426c' : goldTone('#9cd6e9'); g.fillRect(0, 0, w, h); // 要和 homebg 最上面一排同色，不然上面多出一條色塊
  if (bg.complete && bg.naturalWidth) {
    const y0 = sy + 92 - 150, art = night ? bg : golden(bg); // 日出、黃昏整片庭院一起染色
    for (let x = ((mid - 256) % 512) - 512; x < w; x += 512) {
      g.drawImage(art, x, y0);
      for (let y = y0 + 300; y < h; y += 100) g.drawImage(art, 0, 200, 512, 100, x, y, 512, 100); // 草地往下接
    }
  }
  drawClouds(g, w, sy + 96, night, now);
  // 上緣一排小小的布幔（和首頁窗簾同色），沒有窗框
  for (let x = -6; x < w; x += 16) {
    pixelRound(g, x, -9, 17, 17, 8, c('#80acdc'));
    pixelRound(g, x + 1, -9, 15, 16, 7, c('#a4ccee'));
    g.fillStyle = c('#d4ecfa'); g.fillRect(x + 7, 1, 2, 3);
  }

  const box = (color, x, y, rw, rh) => { g.fillStyle = c(color); g.fillRect(x, y, rw, rh); };
  // 第一層：庭院那道石頭矮牆，橫向鋪滿、一路到底（石塊顏色照首頁）
  box('#e0dbcf', 0, ledge + 11, w, h);
  for (let y = ledge + 9, row = 0; y < h; y += 12, row++) {
    for (let x = -((row * 17) % 29), k = row * 3; x < w; k++) {
      const sw = 19 + (k * 7) % 11; // 石塊寬度固定循環，重畫時不會跳
      pixelRound(g, x, y, sw, 12, 4, c('#d2cbbd'));
      pixelRound(g, x + 1, y + 1, sw - 2, 10, 3, c('#eeebe1'));
      box('#f6f4ee', x + 4, y + 2, sw - 9, 1);
      if (k % 5 === 2) box('#e0dbcf', x + 6, y + 6, 4, 1);
      x += sw;
    }
  }
  // 石縫長出的小葉子，寬螢幕才看得到比較多
  for (let n = 0; n * 61 < w; n++) {
    const x = n * 61 + 9, y = ledge + 34 + (n * 23) % 61;
    for (const [dx, dy] of [[0, 0], [4, 1], [2, -3], [-3, 2]]) {
      pixelRound(g, x + dx, y + dy, 6, 5, 2, c('#a6c89a'));
      pixelRound(g, x + dx + 1, y + dy, 4, 4, 2, c('#bcdcaa'));
    }
  }
  box('#d2cbbd', 0, ledge + 11, w, 2); // 壓頂落下的淡影子
  for (let x = -((sx % 46) + 46) % 46 - 12; x < w; x += 46) { // 長條石板
    pixelRound(g, x, ledge, 46, 11, 3, c('#bdb4a4'));
    pixelRound(g, x + 1, ledge + 1, 44, 9, 2, c('#f2efe6'));
    box('#fbfaf6', x + 3, ledge + 2, 39, 1); box('#ddd7ca', x + 2, ledge + 8, 42, 1);
  }
  // 木板和畫面框晚上不變暗（使用者 2026-12-31）：用原本的顏色
  const wood = (color, x, y, rw, rh) => { g.fillStyle = color; g.fillRect(x, y, rw, rh); };
  // 第二層：放按鈕的固定木板，和畫面框一樣寬（按鈕、布置、換裝飾、商店共用）
  const tray = ['buttons', 'dress', 'decor', 'store'].map($).find(el => el && el.offsetHeight);
  if (tray) {
    const bottom = Math.round((tray.getBoundingClientRect().bottom - top) / u);
    const y = ledge + 7, th = bottom - y + 3;
    pixelRound(g, sx - 4, y + 2, 136, th, 8, ('#cfc8ba'));   // 在石牆上的影子
    pixelRound(g, sx - 4, y, 136, th, 8, ('#a8745a'));
    pixelRound(g, sx - 3, y + 1, 134, th - 2, 7, ('#eec590'));
    wood('#fbe0b4', sx + 2, y + 1, 124, 1);
    pixelRound(g, sx, y + 4, 128, th - 8, 5, ('#d6ac7a'));
    // 一條條木板：接縫、錯開的板頭、幾道淡淡的木紋；線避開按鈕和字
    const keys = [...document.querySelectorAll('#buttons > button')].map(b => b.getBoundingClientRect()).filter(q => q.width)
      .map(q => [(q.left - left) / u, (q.top - top) / u, (q.right - left) / u, (q.bottom - top) / u]);
    const line = (color, x, y, n) => { for (let i = 0; i < n; i++) if (!keys.some(k => x + i >= k[0] - 1 && x + i < k[2] + 1 && y >= k[1] && y < k[3] + 1)) wood(color, x + i, y, 1, 1); };
    for (let py = y + 5, k = 0; py < y + th - 5; py += 13, k++) {
      const low = y + th - 5, hh = Math.min(13, low - py);
      if (k % 2) wood('#d2a774', sx + 1, py, 126, hh);
      if (py + 12 < low) { line('#c0935f', sx + 1, py + 12, 126); if (py + 13 < low) line('#e4bd8c', sx + 1, py + 13, 126); }
      const joint = sx + 22 + (k * 47) % 84;
      for (let j = 0; j < hh - 2; j++) line('#c0935f', joint, py + 1 + j, 1);
      for (let n = 0; n < 4; n++) {
        const gx = sx + 6 + (k * 29 + n * 33) % 108, gy = py + 3 + (n * 5 + k * 3) % 7, len = 7 + (n * 7 + k * 5) % 9;
        if (gy + 1 >= low) continue;
        line('#c99c68', gx, gy, len); line('#c99c68', gx + len - 1, gy + 1, 4);
      }
    }
  }
  // 畫面的窗框：顏色和下面放按鈕的木板一樣
  pixelRound(g, sx - 4, sy - 4, 136, 136, 8, ('#a8745a'));
  pixelRound(g, sx - 3, sy - 3, 134, 134, 7, ('#eec590'));
  wood('#fbe0b4', sx + 2, sy - 3, 124, 1);
  pixelRound(g, sx - 1, sy - 1, 130, 130, 4, ('#a8745a'));

  // 左邊一盆小花：整朵都畫，位置在版面外側，窄手機只露一部分，螢幕寬就看得到整朵
  const at = (x0, y0) => (color, dx, dy, bw, bh) => { g.fillStyle = c(color); g.fillRect(x0 + dx, y0 + dy, bw, bh); };
  const pot = at(sx - 10, ledge);
  pot('#a8745a', -4, -5, 9, 2); pot('#a8745a', -3, -3, 7, 3); pot('#e09868', -2, -4, 5, 4);
  pot('#6ea850', 0, -10, 1, 5); pot('#6ea850', 1, -7, 2, 1);
  for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) pot('#f8a8b4', dx - 1, -12 + dy - 1, 3, 3);
  pot('#fff6d0', 0, -12, 1, 1);
  // 右邊一支小鉛筆，橫躺在窗台上
  const pen = at(sx + 108, ledge + 1);
  pen('#80503c', 0, 0, 24, 5); pen('#f8a8b4', 1, 1, 3, 3); pen('#d8d4dc', 4, 1, 2, 3);
  pen('#ffd86a', 6, 1, 17, 3); pen('#ffec9c', 6, 1, 17, 1);
  pen('#80503c', 24, 1, 2, 3); pen('#f6dcb4', 23, 1, 2, 3); pen('#f6dcb4', 25, 2, 1, 1); pen('#80503c', 26, 2, 2, 1);
}
addEventListener('resize', paintBackdrop);
setInterval(paintBackdrop, 100); // 雲會飄、版面會換
paintBackdrop();
