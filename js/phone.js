// ---------- 手機 ----------
// 手機最上面的狀態列：時間、日期、訊號和電池
function phoneClock() {
  const d = new Date(), pad = n => String(n).padStart(2, '0');
  $('pDate').textContent = `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  $('pDate').classList.toggle('night', isNight());
  $('pGold').textContent = S.gold; // 左邊的太陽月亮之後換成天氣圖示
}
setInterval(() => { if (!$('phone').hidden) phoneClock(); }, 5000);
function openPhone() {
  const d = new Date();
  phoneClock();
}
function registerApp(id, icon, name, open) {
  const cell = document.createElement('div'), b = document.createElement('button');
  b.dataset.app = id;
  b.textContent = icon;
  b.setAttribute('aria-label', name);
  b.onclick = () => { sfx.tap(); open(); };
  cell.append(b, name);
  $('apps').append(cell);
}
registerApp('album', '📷', '小窩相簿', () => {
  openAlbum();
});
registerApp('diary', '📔', '交換日記', () => openDiary());
registerApp('delivery', '🍱', '外送叫餐', () => orderFood());
registerApp('chicks', '🐣', '小雞圖鑑', () => openDex());
registerApp('music', '🎵', '音樂播放器', () => openPlayer());
registerApp('tasks', '✅', '每日任務', () => openTasks());
registerApp('web', '🛒', '網購', () => openWeb());
let beforePhone = 'home';
$('pBack').onclick = () => { sfx.tap(); setMode(beforePhone); };
