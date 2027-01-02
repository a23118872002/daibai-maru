// 整個介面用同一個「格」：遊戲畫面 1 格 = 整數個螢幕實際像素，--u 是它的網頁尺寸
function fitPixels() {
  const dpr = devicePixelRatio || 1;
  // 寬度 128 格；高度含上排、畫面框、完整木板
  // 瀏海、手勢列佔掉的高度要扣掉，不然長手機最上面的標題會被切掉
  const css = getComputedStyle(document.documentElement);
  const viewW = (window.visualViewport && visualViewport.width) || innerWidth;
  const viewH = (window.visualViewport && visualViewport.height) || innerHeight;
  const high = viewH - (parseFloat(css.getPropertyValue('--sat')) || 0) - (parseFloat(css.getPropertyValue('--sab')) || 0);
  // 窗框風版面：高 270 格（矮螢幕收掉窗框上緣，254 格），寬以畫面框 136 格加左右各 1 格計（窗台超出去沒關係）
  const room = Math.min(viewW, 430);
  // 手機（高解析）直接撐到接近滿版；一格差 1 個螢幕像素看不出來。電腦維持整數格，線才不會粗細不一
  const snap = v => dpr >= 2 ? v : Math.floor(v + .01);
  const fit = need => Math.max(1, snap(Math.min(room / 138, high / need) * dpr));
  const k = fit(254), compact = fit(270) < k, need = compact ? 254 : 270;
  const u = k / dpr, spare = high / u - need; // 版面之外多出來幾格
  const root = document.documentElement;
  root.style.setProperty('--u', u + 'px');
  // 像素字型一格要剛好是整數個螢幕像素（字高是 12 的倍數），筆畫才不會有粗有細
  root.style.setProperty('--f', 12 * Math.max(1, Math.round(k * 6.4 / 12)) / dpr + 'px');
  root.classList.toggle('compact', compact);
  // 手機比版面長的話，下面八個按鈕每個最多大 4 格
  const grow = compact ? 0 : Math.max(0, Math.min(4, Math.floor((high / u - need) / 2)));
  root.style.setProperty('--g', grow);
  const logo = 0; // 窗框風不放小 LOGO
  root.style.setProperty('--app', need + grow * 2 + logo);
}
// 打字時鍵盤會讓可視高度變小，這時不要重算，畫面比例才不會跑掉
const fitUnlessTyping = () => { if (!/^(TEXTAREA|INPUT)$/.test(document.activeElement?.tagName)) fitPixels(); };
addEventListener('resize', fitUnlessTyping);
if (window.visualViewport) visualViewport.addEventListener('resize', fitUnlessTyping);
fitPixels();

// 像素字型偶爾第一次抓失敗，瀏覽器不會自己重試，整個遊戲就變成系統字；失敗時再抓幾次
function loadPixelFont(left) {
  new FontFace('Cubic11', 'url(assets/fonts/Cubic_11.woff2)').load()
    .then(f => document.fonts.add(f))
    .catch(() => left && setTimeout(() => loadPixelFont(left - 1), 1500));
}
document.fonts.load('16px Cubic11', '丸').catch(() => loadPixelFont(5));

// 說話的人現在站在畫面哪裡（0～100，對應 128 格）
function speakerAt(id) {
  if (id === 'chickBubble') return parseFloat(document.getElementById(id).dataset.x) || 50;
  if (typeof speakerWho === 'function') {
    const who = speakerWho(id);
    if (who && typeof speakerScreen === 'function') return speakerScreen(who).x / 128 * 100;
  }
  return parseFloat(document.getElementById(id).dataset.x) || 50;
}
function speakerTop(id) {
  if (id === 'chickBubble') return parseFloat(document.getElementById(id).style.top) || 57;
  if (typeof speakerWho === 'function') {
    const who = speakerWho(id);
    if (who && typeof speakerScreen === 'function') return speakerScreen(who).y;
  }
  return parseFloat(document.getElementById(id).style.top) || 57;
}

// 對話框：能一行就一行，超出畫面才往內推；人在左尖角偏左，人在右尖角偏右，都靠近框中間
function placeBubbles() {
  const stage = document.getElementById('stage'), u = parseFloat(document.documentElement.style.getPropertyValue('--u')) || 1;
  for (const id of ['bubble', 'talk', 'chickBubble']) {
    const el = document.getElementById(id);
    if (!el || el.hidden) continue;
    const wide = stage.clientWidth, w = el.offsetWidth;
    const at = speakerAt(id), centre = at / 100 * wide;
    const onLeft = at < 50; // 角色在畫面左半還是右半
    el.classList.toggle('tail-left', onLeft);
    el.classList.toggle('tail-right', !onLeft);
    const want = Math.round(onLeft ? w * .38 : w * .62);
    let left = Math.round(centre - want);
    left = Math.max(2 * u, Math.min(wide - w - 2 * u, left));
    // 對齊整點螢幕格，字才不會暈開
    const box = stage.getBoundingClientRect(), ox = box.left + stage.clientLeft, oy = box.top + stage.clientTop;
    const pct = speakerTop(id), y = oy + pct / 100 * stage.clientHeight - el.offsetHeight;
    el.style.left = `${Math.round(ox + left) - ox}px`;
    el.style.top = `${pct}%`; // 維持百分比，下一格還要讀它
    el.style.marginTop = `${Math.max(Math.round(y), Math.round(oy + 2 * u)) - y}px`; // 站得高也不要超出畫面上緣
    el.style.marginLeft = '0';
    el.style.transform = 'translateY(-100%)';
  }
  requestAnimationFrame(placeBubbles);
}
requestAnimationFrame(placeBubbles);
