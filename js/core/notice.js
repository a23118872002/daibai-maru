// 全平台共用通知。各場景不要再自做一套牌子。
// notice('toast', 文字) 短提示；notice('panel', 標題, 按鈕列, 說明) 選單；notice('card', 標題, 內文, 有金幣) 手機入帳那種牌子。
const noticeHold = [];
function registerNoticeHold(fn) { noticeHold.push(fn); }
function bankBusy() {
  return mode === 'door' || mode === 'cook' || !$('panel').hidden || !($('intro')?.hidden ?? true) || noticeHold.some(fn => fn());
}
function noticeOpen() {
  return !!$('toast')?.textContent || !$('sms').hidden || !$('bank').hidden;
}
let bankUntil = 0;
function showNote(title, text, coin) {
  $('bankTitle').textContent = title; $('bankGold').textContent = text; $('bankCoin').hidden = !coin;
  bankUntil = Date.now() + 6000;
}
function notice(kind, a, b, c) {
  if (kind === 'toast') return toast(a, b || '');
  if (kind === 'panel') return panel(a, b, c);
  if (kind === 'card') return showNote(a, b, c);
  return toast(kind);
}
$('bank').onclick = () => { sfx.tap(); bankUntil = 0; $('bank').hidden = true; };
