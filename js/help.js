// ---------- 功能介紹：每個功能第一次打開時，說明畫面上只有圖示的按鈕（只出現一次） ----------
// 文字集中在 HELP，之後做「設定 → 功能說明」頁時直接拿來用
const HELP = {
  home: { title: '小窩的圖示', rows: [
    ['ico_st_full', '飽足'], ['ico_st_mood', '心情'], ['ico_st_clean', '清潔'], ['ico_st_sleep', '睡眠'], ['ico_st_toilet', '廁所'],
    ['ico_st_spark', '活力／精力'], ['ico_home', '房子地圖'], ['ui_door', '出門'],
  ] },
  decor: { title: '布置房間', points: [
    ['移動', '按住家具拖著走'],
    ['前後', '點家具，再選哪一層'],
    ['地毯', '選「墊底」就一直在腳下'],
    ['掛牆', '一直在角色後面'],
    ['剪影', '拖它來比角色大小'],
  ], rows: [
    ['ico_d_store', '打開倉庫'], ['ico_d_box', '收進倉庫'],
    ['ico_d_plus', '放大'], ['ico_d_minus', '縮小'],
    ['ico_d_flip', '左右翻面'], ['ico_d_flipv', '上下翻面'],
    ['ico_d_up', '往上一層'], ['ico_d_down', '往下一層'],
    ['ico_d_swap', '換款式'],
  ] },
  out: { title: '外出', rows: [['ico_left_sm', '上一個地點'], ['ico_right_sm', '下一個地點'], ['ico_home_sm', '回家'], ['ico_door_sm', '走進去']] },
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
const helpMode = setMode;
setMode = next => {
  helpMode(next);
  setTimeout(() => mode === next && showHelpOnce(next === 'home' ? '' : next), 0);
};
setInterval(() => {
  if (mode === 'home' && !S.fresh && ($('intro')?.hidden ?? true) && !wiping && !jobOpen && $('bank').hidden) showHelpOnce('home');
}, 900);
