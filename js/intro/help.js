// ---------- 功能介紹：第一次打開時跳一次文字說明（只有圖示的對照頁已拿掉，使用者 2027-01-02） ----------
// 文字集中在 HELP，之後做「設定 → 功能說明」頁時直接拿來用
const HELP = {
  decor: { title: '布置房間', points: [
    ['移動', '按住家具拖著走'],
    ['前後', '點家具，再選哪一層'],
    ['地毯', '選「墊底」就一直在腳下'],
    ['掛牆', '一直在角色後面'],
    ['剪影', '拖它來比角色大小'],
  ], rows: [] },
  album: { title: '小窩相簿', points: [
    ['星星', '家具、玩具或配件上有星星，代表有機會拍下這一刻'],
    ['空白', '照片上寫著怎麼拍到它'],
    ['出現', '畫面右上角冒出相機就點它'],
    ['回味', '點照片可以再看一次'],
  ], rows: [] },
  dress: { title: '換裝飾', points: [
    ['戴上', '點一件飾品'],
    ['移動', '按住身上的飾品拖著走'],
    ['大小', '按 − 或 ＋'],
    ['轉向', '按 ‹ 或 ›，每面分開記'],
    ['隱藏', '只藏現在看的這一面'],
  ], rows: [] },
};
// 有 points 的分兩頁：先看怎麼做，再看按鈕
function helpPanel(key, page = 0, then = () => {}) {
  const h = HELP[key], pages = h.points && h.rows.length ? 2 : 1;
  panel(h.title, [page < pages - 1 ? ['下一頁', () => helpPanel(key, page + 1)] : ['知道了', then]], h.text);
  const body = $('panelBody'); body.className = 'help';
  if (h.points && page === 0) {
    const list = document.createElement('dl'); list.className = 'helpPoints';
    for (const [head, text] of h.points) {
      const dt = document.createElement('dt'); dt.className = 'center'; dt.textContent = head;
      const dd = document.createElement('dd'); dd.textContent = text;
      list.append(dt, dd);
    }
    body.insertBefore(list, body.querySelector('button'));
    return;
  }
  if (!h.rows.length) return;
  const list = document.createElement('div'); list.className = 'helpRows';
  for (const [icon, label] of h.rows) {
    const row = document.createElement('div'); row.className = 'helpRow';
    const i = document.createElement('i'); i.style.backgroundImage = `url(${assetUrl(`${icon}.png`)})`;
    const text = document.createElement('span'); text.textContent = label;
    row.append(i, text); list.append(row);
  }
  body.insertBefore(list, body.querySelector('button'));
}
// 試玩模式不自動跳（網址加 ?demo&help 才跳）
const helpAuto = !DEMO || location.search.includes('help');
function showHelpOnce(key) {
  if (!helpAuto || !HELP[key] || inTutorial() || !$('panel').hidden) return;
  const seen = S.seenHelp || (S.seenHelp = S.dressTip ? { dress: true } : {});
  const mark = key === 'decor' ? 'decor2' : key; // 布置方式改過，看過舊說明的人再跳一次
  if (seen[mark]) return;
  seen[mark] = true; save(); helpPanel(key);
}

setMode.after(next => {
  setTimeout(() => mode === next && showHelpOnce(next === 'home' ? '' : next), 0);
});
setInterval(() => {
  if (mode === 'home' && !S.fresh && ($('intro')?.hidden ?? true) && !wiping && !jobOpen && $('bank').hidden) showHelpOnce('home');
}, 900);
