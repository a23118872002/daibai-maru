// ---------- 介面 ----------
let toastTimer;
function toast(text, id = '') {
  $('toast').dataset.notice = id;
  $('toast').innerHTML = `<span>${text}</span>`;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => ($('toast').innerHTML = ''), 2200);
}
const NAVS = [['navL', 'left', '◀'], ['navR', 'right', '▶'], ['navU', 'up', '▲'], ['navD', 'down', '▼']];
// 換房間按鈕：畫面上只放箭頭，房間名留給讀屏軟體
const navLabel = (el, arrow, text) => { el.textContent = ''; el.setAttribute('aria-label', text); el.title = text; };
const exitTo = side => EXITS[room()][side];
function walkThrough(side) {
  const to = exitTo(side);
  if (!to) return;
  go(to, side);
}
// 房子剖面圖：快速跳到任一房間（現在由 housemap.js 接手，這裡是舊版）


// 灰色按鈕：看起來不能按，點下去會說明原因
function lock(b, why) {
  if (why) b.dataset.why = why; else delete b.dataset.why;
  b.classList.toggle('off', !!why);
  b.setAttribute('aria-disabled', !!why);
}
let tipTimer;
document.addEventListener('click', e => {
  const b = e.target.closest('button[data-why]');
  if (!b) return;
  e.stopPropagation(); e.preventDefault();
  $('tip').textContent = b.dataset.why; $('tip').hidden = false; sfx.tap();
  // 平常放在遊戲畫面上半部，不擋角色和按鈕；選單開著時放在選單下緣；標題畫面放在畫面下方
  const r = $('stage').getBoundingClientRect(), inGame = r.height > 0 && ($('intro')?.hidden ?? true), low = inGame && !$('panel').hidden;
  $('tip').style.top = inGame && !low ? `calc(${r.top}px + 28 * var(--u))` : '';
  $('tip').style.bottom = !inGame ? '' : low ? `calc(${innerHeight - r.bottom}px + 30 * var(--u))` : 'auto';
  clearTimeout(tipTimer); tipTimer = setTimeout(() => ($('tip').hidden = true), 2600);
}, true);
const short = price => (S.gold < price ? `金幣不夠，還差 ${price - S.gold} G` : '');

const ui = gameAction(function () {
  if (mode === 'dress') picked = S.outfit[S.active][picked] ? picked : null;
  const c = S.chars[S.active], info = CHARS[S.active];
  $('roomName').textContent = mode === 'store' ? STORES[store].name : mode === 'shop' ? PLACES.find(p => p.id === inside).name : mode === 'out' ? '外出' : mode === 'phone' ? '手機' : mode === 'door' ? '家門口' : mode === 'cook' ? '廚房' : mode === 'dress' ? '換裝飾' : ROOMS[room()].name;
  $('roomName').classList.toggle('long', $('roomName').textContent.length > 5);
  $('dress').hidden = mode !== 'dress'; $('decor').hidden = mode !== 'decor'; $('store').hidden = mode !== 'store'; $('dressOver').hidden = mode !== 'dress'; $('stats').hidden = $('buttons').hidden = false; // 換裝、布置、百貨都在正方形畫面裡，下面八格固定不動
  $('out').hidden = mode !== 'out'; if (mode !== 'out') closeGoList();
  $('shop').hidden = mode !== 'shop'; $('phone').hidden = mode !== 'phone';
  $('place').textContent = (PLACES[place].locked ? '🔒 ' : '') + PLACES[place].name;
  
  // 外出或滑手機時，家裡的按鈕先鎖住
  for (const b of $('buttons').children) {
    if (b.tagName !== 'BUTTON') continue;
    const name = b.textContent, action = b.dataset.action;
    const at = mode === 'dress' ? dressFrom : mode; // 換裝中照換裝前在哪裡算
    const homeOnly = ['feed', 'clean', 'interact', 'decor'].includes(action);
    const park = mode === 'shop' && inside === 'park';
    // 換裝、布置、手機、商店這幾層要先離開，才能按下面的按鈕（使用者 2027-01-01：不要一層疊一層）
    const layer = mode === 'dress' ? '先按「完成」離開換裝' : mode === 'decor' ? '先按「完成」結束布置' : mode === 'phone' ? '先按「返回」離開手機' : mode === 'store' ? '先離開商店畫面' : '';
    lock(b, layer ? layer : action === 'phone' && !S.phone ? '還沒有手機喔。存到 500 G，到百貨公司「家具店 → 電器」購買'
      : mode === 'door' ? '正在拿外送，等一下再按'
      : mode === 'cook' ? '正在做點心，做完再按'
      : action === 'out' && ['out', 'shop', 'store'].includes(at) ? '已經在外面了，先回家再出門'
      : homeOnly && at !== 'home' && !(park && action === 'interact') ? `要回到家裡才能「${name}」` : '');
    // 買到手機後圖示要維持亮的；店裡還是不能按（data-why 還在），不要裝完又變回灰色
    if (action === 'phone' && S.phone) b.classList.remove('off');
  }
  $('gold').textContent = shortGold(S.gold);
  $('who').innerHTML = `${info.name}<i class="swap"></i>`;
  // 另一隻任何一項太低時亮紅點
  const o = S.chars[other()], low = STAT_KEYS(other()).some(k => o[k] < 35);
  $('who').classList.toggle('alert', low);
  $('who').title = low ? `${CHARS[other()].name}需要照顧` : '';
  $('stats').innerHTML = STAT_KEYS(S.active).map(k => {
    const n = Math.ceil((c[k] || 0) / 20);
    const [icon, , label] = STAT_ICON[k], color = statColor(c[k] || 0);
    return `<div data-stat="${k}" title="${label}"><i class="sicon" style="background-image:url(${assetUrl(icon + '.png?v=6')})"></i><div class="bar${n <= 1 ? ' low' : ''}" style="--c:${color}">${[0, 1, 2, 3, 4].map(i => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div></div>`;
  }).join('');
  // 狀態列最前面放目前角色的小圓頭像
  const mini = document.createElement('canvas');
  mini.id = 'mini'; mini.width = mini.height = 48;
  const status = document.createElement('button');
  status.className = 'active-status';
  status.type = 'button';
  status.title = `目前操控：${info.name}，查看兩隻的狀態`;
  status.onclick = () => { sfx.tap(); showStatus(); };
  lock(status, mode === 'cook' ? '正在做點心，做完再查看' : mode === 'door' ? '正在拿外送，等一下再查看' : '');
  status.append(mini);
  $('stats').prepend(status);
  paintFace(mini, S.active, true);
  for (const [id, side, arrow] of NAVS) {
    const to = exitTo(side), el = $(id);
    el.hidden = mode !== 'home' || !to;
    lock($('who'), mode === 'decor' ? '布置中不能換角色，先按「完成」' : mode === 'door' ? '正在拿外送，等一下再換' : mode === 'cook' ? '正在做點心，做完再換' : '');
    if (to) navLabel(el, arrow, to === 'yard' ? '去後院' : room() === 'yard' ? '回屋裡' : side === 'up' ? '上二樓' : side === 'down' ? '下樓' : ROOMS[to].short);
  }
  $('map').hidden = true; // 小窩地圖改從上面的房間名打開，畫面裡不再放按鈕
  $('roomName').classList.toggle('map', mode === 'home');
});
// 目前操作的角色換房間，另一隻留在原地
let leaving = false; // 正在走上／走下樓梯
function go(key, side) {
  if (leaving) return;
  const from = S.chars[S.active].room, who = S.active;
  const stairs = (from === 'living' && key === 'hall') || (from === 'hall' && key === 'living');
  if (!stairs || mode !== 'home') return arrive(key, side);
  leaving = true; sfx.tap();
  climb(who, [actor[who].x, FLOOR], key === 'hall' ? [64, STAIR.end] : [64, 144], key === 'hall');
  setTimeout(() => {
    leaving = false;
    if (S.active === who && mode === 'home') return arrive(key, side);
    S.chars[who].room = key; actor[who].climb = null; save(); // 途中切換了畫面
  }, climbMs(key === 'hall'));
}
// 從小窩地圖跳過來時，照房子的構造進場：二樓走廊走樓梯上來，只有一扇門的房間從那扇門進
function entrySide(from, key) {
  const upstairs = k => ROOMS[k].floor === 2;
  if (key === 'hall' && !upstairs(from)) return 'up';
  if (key === 'living' && upstairs(from)) return 'down';
  return { studio: 'left', bath: 'left', bakery: 'right', kitchen: 'right', yard: 'right' }[key]
    || (ROOMS[key].col >= ROOMS[from].col ? 'right' : 'left');
}
const arrive = gameAction(function (key, side) {
  outMess.length = 0;
  const from = S.chars[S.active].room;
  // 從隔壁房間來就照門的方向，跳著走（房子圖、選單）就看左右位置
  side = side || Object.keys(EXITS[from]).find(k => EXITS[from][k] === key) || entrySide(from, key);
  mode = 'home'; S.asleep = false; vacuum = null; bubbles = 0;
  delete S.chars[S.active].away;
  S.chars[S.active].room = key; if (from !== key) comeIn(S.active, side);
  const stairs = [from, key].sort().join() === 'hall,living';
  if (from !== key && !stairs) doorSound(); else sfx.tap(); save(); ui();
});

function panel(title, items, note, id = '') {
  $('panel').dataset.panel = id;
  $('panel').classList.remove('tap-close', 'compact');
  $('panelTitle').textContent = title;
  const body = $('panelBody'); body.innerHTML = ''; body.className = '';
  if (note) { const p = document.createElement('p'); p.innerHTML = note; body.append(p); }
  for (const [label, fn, off, pic, extra] of items) {
    const b = document.createElement('button');
    const icoOnly = extra && extra.split(/\s+/).includes('linkIco');
    b.textContent = icoOnly ? '' : label; lock(b, off === true ? '目前還不能使用' : off);
    if (icoOnly) b.setAttribute('aria-label', label);
    if (pic) { const i = document.createElement('i'); i.className = 'pic'; i.style.backgroundImage = `url(${assetUrl(pic)})`; b.prepend(i); b.classList.add('center', 'withPic'); }
    if (extra) extra.split(/\s+/).forEach(c => b.classList.add(c));
    b.onclick = () => { closePanel(); sfx.tap(); fn(); save(); ui(); };
    body.append(b);
  }
  body.classList.toggle('two', items.length > 3 || items.some(i => i[3])); // 選項多就排兩欄，才不會被切掉
  // 只有一顆確認鈕的視窗用綠色（style.css 檔尾）；重置、丟掉這類不標
  if (items.length === 1 && /^(開始做點心|購買|便當 \d|讀取|歡迎你|就叫這個|知道了)/.test(items[0][0])) body.lastElementChild.classList.add('ok');
  $('panel').hidden = false;
  fitPanel();
}
// 彈出的視窗只蓋在正方形遊戲畫面上，不佔滿整支手機（標題畫面除外）
function fitPanel() {
  const r = $('stage').getBoundingClientRect(), p = $('panel').style, inside = r.height > 0 && ($('intro')?.hidden ?? true);
  Object.assign(p, inside ? { top: `${r.top}px`, left: `${r.left}px`, width: `${r.width}px`, height: `${r.height}px`, right: 'auto', bottom: 'auto' } : { top: '', left: '', width: '', height: '', right: '', bottom: '' });
  $('panel').classList.toggle('inStage', inside);
  $('panel').classList.toggle('app', inside && mode === 'phone'); // 手機裡打開的畫面一律滿版，不再多一層框（style.css 檔尾）
  $('panel').dataset.shop = mode === 'shop' && typeof shopNow === 'function' ? shopNow() : ''; // 店裡開的視窗換成那家店的底
}
addEventListener('resize', () => setTimeout(() => !$('panel').hidden && !/^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName) && fitPanel(), 50));
let panelTimer = null;
const closePanel = () => { $('panel').hidden = true; $('panel').dataset.shop = ''; $('panel').classList.remove('tap-close', 'compact', 'app'); clearInterval(panelTimer); };
$('close').onclick = e => { e.stopPropagation(); closePanel(); };
$('panel').onclick = e => {
  if (e.target === $('panel') || $('panel').classList.contains('tap-close')) closePanel();
};
