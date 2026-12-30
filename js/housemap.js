// ---------- 「我們的小窩」地圖：復古掌機風的娃娃屋剖面＋底下的半圓草地 ----------
// 圖是 tools/draw_housemap.py 畫的 housemap.png。這裡用遊戲格，圖上 1 點＝2 格。
// 圖裡由上而下：底圖、小圖案、目前位置的亮色，最下面一排是大白、丸丸的小頭像（14×12）
const HOUSE_MAP = { w: 116, h: 86, rw: 32, rh: 24, cols: [8, 42, 76], rows: [40, 14], yard: 66, fw: 14, fh: 12, faces: ['daibai', 'maru'] };

function mapFace(who, m) {
  const M = HOUSE_MAP, n = M.faces.indexOf(who), c = document.createElement('canvas'), sheet = img('housemap.png');
  c.title = CHARS[who].name; c.setAttribute('role', 'img'); c.setAttribute('aria-label', CHARS[who].name); c.dataset.who = who;
  c.style.width = `${M.fw * m}px`; c.style.height = `${M.fh * m}px`;
  if (n < 0) { c.width = c.height = 48; c.style.width = c.style.height; paintFace(c, who, true); return c; } // 之後多了新角色，先用原本的大頭貼
  c.width = M.fw; c.height = M.fh;
  const paint = () => c.getContext('2d').drawImage(sheet, n * M.fw, M.h / 2 * 3, M.fw, M.fh, 0, 0, M.fw, M.fh);
  if (sheet.complete && sheet.naturalWidth) paint(); else sheet.addEventListener('load', paint, { once: true });
  return c;
}

houseMap = function () {
  panel('我們的小窩', []);
  const body = $('panelBody'), M = HOUSE_MAP;
  body.className = 'housemap';
  // 平常一格就是遊戲的一格；空間不夠時整張等比縮小，不用捲動
  const u = parseFloat(document.documentElement.style.getPropertyValue('--u')) || 2;
  const box = body.getBoundingClientRect(), fit = Math.min(u, box.width / M.w, box.height / M.h), m = fit * M.h > u * M.h - .5 ? u : fit;
  const len = n => `${n * m}px`, sheetSize = `${len(M.w)} ${len(M.h * 3 + M.fh * 2)}`, art = `url(${assetUrl('housemap.png')})`;
  const make = (parent, tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e; };
  const place = (e, x, y, w, h) => Object.assign(e.style, { left: len(x), top: len(y), width: len(w), height: len(h) });
  const layer = (parent, cls, n, x, y, w, h) => {
    const e = make(parent, 'i', cls); place(e, 0, 0, w, h);
    e.style.backgroundImage = art; e.style.backgroundSize = sheetSize;
    e.style.backgroundPosition = `${len(-x)} ${len(-(y + n * M.h))}`;
  };
  const map = make(body, 'div', 'hm');
  map.id = 'houseMap';
  const dpr = devicePixelRatio || 1, snap = v => `${Math.floor(Math.max(0, v) / 2 * dpr) / dpr}px`; // 對齊螢幕像素，邊緣才清楚
  Object.assign(map.style, { backgroundImage: art, width: len(M.w), height: len(M.h), backgroundSize: sheetSize, marginLeft: snap(box.width - M.w * m), marginTop: snap(box.height - M.h * m) });
  map.style.setProperty('--m', `${m}px`);
  // 少數螢幕字會特別大（超過 7.5 格），房間名收小一點，才不會蓋住房間
  const f = parseFloat(document.documentElement.style.getPropertyValue('--f')) || 12;
  map.style.setProperty('--hmf', `${f > 7.5 * m ? 6.5 * m : f}px`);
  for (const [key, r] of Object.entries(ROOMS).sort((a, b) => b[1].floor - a[1].floor || a[1].col - b[1].col)) {
    const yard = key === 'yard', here = key === room();
    const [x, y, w, h] = yard ? [0, M.yard, M.w, M.h - M.yard] : [M.cols[r.col], M.rows[r.floor - 1], M.rw, M.rh];
    const who = Object.keys(CHARS).filter(k => S.chars[k].room === key && !isAway(k)); // 誰在這間，就站在這間
    const b = make(map, 'button', `hm-room${yard ? ' hm-yard' : ''}${here ? ' here' : ''}${who.length ? ' busy' : ''}`);
    b.dataset.room = key;
    b.dataset.center = 'off'; // 房間裡上面是名字、下面站角色；名字自己置中
    if (here) b.setAttribute('aria-current', 'location');
    b.setAttribute('aria-label', [r.name, ...who.map(k => CHARS[k].name), ...(here ? ['現在在這裡'] : [])].join('，'));
    place(b, x, y, w, h);
    if (here) layer(b, 'hm-here', 2, x, y, w, h);
    if (!yard && !who.length) layer(b, 'hm-prop', 1, x, y, w, h);
    make(make(b, 'span', 'center hm-name'), 'span', 'hm-ink', r.short);
    const faces = make(b, 'span', 'hm-who');
    for (const k of who) {
      const c = mapFace(k, m);
      if (yard) c.className = k === 'daibai' ? 'l' : 'r'; // 後院名牌留在正中間，角色站兩旁
      faces.append(c);
    }
    b.onclick = () => { closePanel(); go(key); };
  }
};
addEventListener('resize', () => setTimeout(() => { if (!$('panel').hidden && $('panelBody').className === 'housemap') houseMap(); }, 80));
