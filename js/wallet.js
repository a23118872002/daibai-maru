// ---------- 買東西時看得到錢包（使用者 2026-12-31） ----------
// 逛店和點外送時，上面那排狀態圖示暫時換成：現在有多少錢、這次買了幾樣、一共花多少。
// 只看金幣有沒有變少，所以每一家店、每一種買法都算得到。
let trip = null; // { last, spent, count }
const walletBar = document.createElement('p');
walletBar.id = 'wallet';
walletBar.onclick = e => e.stopPropagation();
const shopping = () => mode === 'shop' && shopNow() !== 'park' || mode === 'store' || (!$('panel').hidden && $('panelTitle').textContent === '外送叫餐') || (!$('panel').hidden && $('panelTitle').textContent === '小雞飼料');
function walletTick() {
  const on = shopping();
  $('stats').classList.toggle('wallet', on);
  if (!on) { trip = null; return; }
  if (!trip) trip = { last: S.gold, spent: 0, count: 0 };
  if (S.gold < trip.last) { trip.spent += trip.last - S.gold; trip.count++; }
  trip.last = S.gold;
  if (walletBar.parentNode !== $('stats')) $('stats').append(walletBar);
  const html = `<span>錢包 <b>${S.gold}</b> G</span><span>${trip.count ? `買了 ${trip.count} 樣，花掉 <b>${trip.spent}</b> G` : '還沒買東西，慢慢逛～'}</span>`;
  if (walletBar.innerHTML !== html) walletBar.innerHTML = html;
}
setInterval(walletTick, 120);
// 遊戲每次重畫狀態列都會把錢包條洗掉，洗完當場放回去，才不會一閃一閃
const uiBeforeWallet = ui;
ui = () => { uiBeforeWallet(); walletTick(); };
