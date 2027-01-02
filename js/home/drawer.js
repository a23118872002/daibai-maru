// 下方抽屜：換裝是粉餅盒、布置是倉庫。從上面滑下來蓋住八顆按鈕，離開時滑回去（使用者 2027-01-03）
const drawer = (() => {
  const wrap = document.createElement('div'); wrap.id = 'drawer'; wrap.hidden = true;
  const box = document.createElement('div'); wrap.append(box);
  $('app').append(wrap);
  let closing = 0;
  const fit = () => {
    const b = $('buttons');
    Object.assign(wrap.style, { left: `${b.offsetLeft}px`, top: `${b.offsetTop}px`, width: `${b.offsetWidth}px`, height: `${b.offsetHeight}px` });
  };
  addEventListener('resize', () => { if (!wrap.hidden) requestAnimationFrame(fit); });
  return {
    // 回傳清空的抽屜內容；開著的時候重畫不會再滑一次，捲到哪裡也留著
    show(kind) {
      const top = box.querySelector('.drawerGrid'), same = top && box.dataset.page === kind, keep = same ? top.scrollTop : 0, slid = same ? top.scrollLeft : 0;
      const fresh = wrap.hidden || !wrap.classList.contains('open');
      clearTimeout(closing); wrap.hidden = false; fit();
      box.className = `drawerBox ${kind.split(':')[0]}`; box.dataset.page = kind; box.innerHTML = '';
      if (fresh) { void wrap.offsetWidth; wrap.classList.add('open'); sfx[kind.startsWith('crate') ? 'crateOpen' : 'compactOpen'](); }
      requestAnimationFrame(() => { const g = box.querySelector('.drawerGrid'); if (g) { g.scrollTop = keep; g.scrollLeft = slid; } });
      return box;
    },
    hide() {
      if (wrap.hidden || !wrap.classList.contains('open')) return;
      sfx[box.dataset.page.startsWith('crate') ? 'crateClose' : 'compactClose']();
      wrap.classList.remove('open'); clearTimeout(closing);
      closing = setTimeout(() => (wrap.hidden = true), 360);
    },
  };
})();
// 開合的聲音（使用者 2027-01-03）：粉餅盒是蓋子「咔噠」；倉庫是木抽屜沙沙滑出、輕輕叩一聲
const slideWood = gain => { for (let i = 0; i < 8; i++) hiss(i * .026, .03, gain * (1 - i / 14), 2600, 900); };
const knock = (freq, at) => { tone(freq, .045, at, 'triangle', .09); tone(freq * .66, .06, at + .012, 'triangle', .06); };
Object.assign(sfx, {
  compactOpen: () => { hiss(0, .016, .35, 5200, 2000); hiss(.07, .02, .3, 4000, 1500); tone(1568, .09, .09, 'triangle', .05); },
  compactClose: () => { tone(880, .05, 0, 'triangle', .04); hiss(.06, .03, .45, 3600, 900); },
  crateOpen: () => { slideWood(.16); knock(523, .24); },
  crateClose: () => { slideWood(.14); knock(392, .22); knock(330, .29); },
});
ui.after(() => { if (mode !== 'dress' && mode !== 'decor') drawer.hide(); });

const drawerMake = (parent, tag, cls = '', text = '') => {
  const e = document.createElement(tag); e.className = cls; e.textContent = text; parent.append(e); return e;
};
const drawerButton = (parent, text, fn, cls = '') => {
  const b = drawerMake(parent, 'button', cls, text); b.onclick = fn; return b;
};
// 最下面一排：左邊是丟掉、收起來這類，右下角是取消／完成（換裝和布置一樣，使用者 2027-01-03）
function drawerFoot(box, cancel, done) {
  const foot = drawerMake(box, 'div', 'drawerFoot');
  const left = drawerMake(foot, 'div', 'drawerLeft');
  drawerButton(foot, '取消', cancel, 'back');
  drawerButton(foot, '完成', done, 'ok dDone');
  return left;
}
function drawerIcon(parent, file) {
  const icon = document.createElement('canvas'), i = img(file);
  const paint = () => fitIcon(icon, i);
  i.complete && i.naturalWidth ? paint() : i.addEventListener('load', paint, { once: true });
  parent.append(icon);
}

// ---- 換裝：上面一排大分類，左邊小分類，右邊是自己有的東西 ----
const WARDROBE = [['cloth', '衣服'], ['head', '頭上'], ['face', '臉上'], ['back', '背後'], ['hand', '手上'], ['other', '其他']];
const wardrobeOf = (id, a) => a.part === 'hat' ? 'head' : a.part === 'glasses' ? 'face'
  : a.part === 'wings' || id === 'backpack' ? 'back' : a.part === 'hand' ? 'hand' : 'other';
// 小分類：只有一種就不顯示左邊那欄
const WARDROBE_SUBS = {
  cloth: [['one', '單件', id => !CLOTHES[id].set], ['set', '套裝', id => !!CLOTHES[id].set]],
  head: [['hat', '帽子', id => !/hood$/.test(id)], ['hood', '頭套', id => /hood$/.test(id)]],
};
let dressGroup = 'head';
const dressSubPick = { cloth: 'one', head: 'hat' };

function renderWardrobe() {
  const box = drawer.show(`compact:${dressGroup}:${dressSubPick[dressGroup] || ''}`);
  const cats = drawerMake(box, 'div', 'drawerCats');
  for (const [key, name] of WARDROBE) drawerButton(cats, name, () => { dressGroup = key; sfx.tap(); renderDress(); }, key === dressGroup ? 'on' : '');
  const body = drawerMake(box, 'div', 'drawerBody');
  const cloth = dressGroup === 'cloth';
  const subs = WARDROBE_SUBS[dressGroup]?.filter(([, , has]) => !cloth || myClothes().some(has));
  let pass = () => true;
  if (subs && subs.length > 1) { // 小分類是兩張緞帶吊牌：只寫字，選到的變粉紅
    const col = drawerMake(body, 'div', 'drawerSubs');
    for (const [key, name] of subs) {
      drawerButton(col, name, () => { dressSubPick[dressGroup] = key; sfx.tap(); renderDress(); }, dressSubPick[dressGroup] === key ? 'on' : '');
    }
    pass = subs.find(([key]) => key === dressSubPick[dressGroup])[2];
  }
  const grid = drawerMake(body, 'div', 'drawerGrid');
  const left = drawerFoot(box, cancelDress, () => { sfx.tap(); leaveDress(); });
  if (cloth) { // 衣服：點一下穿上，再點一下脫掉
    const clothes = myClothes().filter(pass);
    for (const id of clothes) {
      const b = drawerButton(grid, '', () => wearClothes(id), clothesOn(S.active) === id ? 'on picked' : '');
      b.setAttribute('aria-label', CLOTHES[id].name); drawerIcon(b, `cloth_${id}.png`);
    }
    if (!clothes.length) drawerMake(grid, 'span', 'drawerEmpty', '這裡還沒有東西');
    return void discardButton(left, clothes.length, '衣服');
  }
  const mine = Object.entries(ACCESSORIES).filter(([id, a]) => wardrobeOf(id, a) === dressGroup && pass(id) && S.owned.includes(id));
  if (!mine.length) drawerMake(grid, 'span', 'drawerEmpty', '這裡還沒有東西');
  for (const [id, a] of mine) {
    const b = drawerButton(grid, '', () => tapItem(id), (S.outfit[S.active][id] ? 'on ' : '') + (picked === id ? 'picked' : ''));
    b.setAttribute('aria-label', a.name); drawerIcon(b, `acc_${id}.png`);
  }
  discardButton(left, mine.length, '配件');
}
// 「丟掉」固定在左下角，每一頁有東西就有；按下去變「不丟了」（使用者 2027-01-03）
function discardButton(left, count, what) {
  if (!count) return;
  drawerButton(left, discarding ? '不丟了' : '丟掉', () => { discarding = !discarding; sfx.tap(); if (discarding) toast(`點一下要丟掉的${what}`); renderDress(); }, discarding ? 'tidy on' : 'tidy');
}

// ---- 布置：這個房間的倉庫，房間一直看得到。兩層架子、一頁六件，超過才出現翻頁 ----
const SHELF_PAGE = 6;
let shelfPage = 0, shelfDrawn = '';

// 只取畫到的範圍，格子裡才放得大（寬高交給 CSS 等比放）
function shelfPicture(canvas, id) {
  const i = img(`furn_${id}.png`);
  const paint = () => {
    const C = cellOf(id), sheet = i.naturalHeight === C && i.naturalWidth % C === 0;
    const fw = sheet ? C : i.naturalWidth, fh = sheet ? C : i.naturalHeight;
    const tmp = document.createElement('canvas'); tmp.width = fw; tmp.height = fh;
    const t = tmp.getContext('2d', { willReadFrequently: true }); t.drawImage(i, 0, 0, fw, fh, 0, 0, fw, fh);
    const px = t.getImageData(0, 0, fw, fh).data;
    let x0 = fw, x1 = -1, y0 = fh, y1 = -1;
    for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) if (px[(y * fw + x) * 4 + 3] > 40) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    if (x1 < 0) return;
    canvas.width = x1 - x0 + 1; canvas.height = y1 - y0 + 1;
    canvas.getContext('2d').drawImage(tmp, x0, y0, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
  };
  i.complete && i.naturalWidth ? paint() : i.addEventListener('load', paint, { once: true });
}

function renderShelf() {
  const stored = Object.entries(S.furniture).filter(([id, n]) => n > 0 && fitsRoom(id, room())); // 只列這個房間能擺的
  const pages = Math.max(1, Math.ceil(stored.length / SHELF_PAGE));
  shelfPage = Math.min(shelfPage, pages - 1);
  const away = !!chosen && !CATALOG[chosen.id].fixed;
  // 內容沒變就不重畫：每點一下家具都重畫，架子會晃（使用者 2027-01-03）
  const now = JSON.stringify([room(), stored, shelfPage, away]);
  if (now === shelfDrawn && !$('drawer').hidden && $('drawer').classList.contains('open') && document.querySelector('#drawer .shelfGrid')) return;
  shelfDrawn = now;
  const box = drawer.show('crate');
  const grid = drawerMake(box, 'div', 'drawerGrid shelfGrid');
  // 哪個房間的倉庫：小標籤騎在抽屜上緣，不占家具的位置（使用者 2027-01-03）
  drawerMake(box, 'b', 'shelfTag', `${ROOMS[room()].short}倉庫`);
  if (!stored.length) drawerMake(grid, 'span', 'drawerEmpty', '沒有這個房間的家具');
  for (const [id, n] of stored.slice(shelfPage * SHELF_PAGE, (shelfPage + 1) * SHELF_PAGE)) {
    const b = drawerButton(grid, '', () => storedCard(id, b.querySelector('canvas')));
    shelfPicture(drawerMake(b, 'canvas'), id);
    drawerMake(b, 'small', '', CATALOG[id].name + (n > 1 ? ` ×${n}` : '')); // 只有一件就不寫數量
  }
  const left = drawerFoot(box, cancelDecor, doneDecor);
  if (pages > 1) {
    const turn = step => { shelfPage = (shelfPage + step + pages) % pages; sfx.tap(); renderDecor(); };
    drawerButton(left, '‹', () => turn(-1), 'turn').setAttribute('aria-label', '上一頁');
    drawerMake(left, 'span', 'pageNo', `${shelfPage + 1}/${pages}`);
    drawerButton(left, '›', () => turn(1), 'turn').setAttribute('aria-label', '下一頁');
  }
  if (away) drawerButton(left, '收起來', () => withChosen(it => {
    S.rooms[room()].splice(S.rooms[room()].indexOf(it), 1);
    S.furniture[it.id] = (S.furniture[it.id] || 0) + 1; chosen = null;
  }), 'drawerAway');
}
