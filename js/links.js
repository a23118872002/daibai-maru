// 官方連結（使用者 2027-01-02）：網址由使用者提供，拿到後填在這裡。空著就只顯示「還沒放上」，不要自己編。
const LINKS = [
  ['貼圖商店', ''], // 「大白丸丸」貼圖購買頁
  ['IG', ''],
  ['推特', ''],
  ['Threads', ''],
];
function openLink(name, url) {
  if (url) return window.open(url, '_blank', 'noopener');
  panel(name, [['知道了', () => {}]], '網址還沒放上，之後更新就能從這裡打開。');
}
