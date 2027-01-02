// 官方連結（使用者 2027-01-02）：網址由使用者提供，拿到後填在這裡。空著就只顯示「還沒放上」，不要自己編。
const LINKS = [
  ['貼圖商店', 'https://store.line.me/stickershop/author/11028/zh-Hant', 'ico_link_sticker.png'],
  ['IG', 'https://www.instagram.com/daibai_maru', 'ico_link_ig.png'],
  ['推特', '', 'ico_link_bird.png'],
  ['Threads', 'https://www.threads.com/@daibai_maru', 'ico_link_at.png'],
];
function openLink(name, url) {
  if (url) return window.open(url, '_blank', 'noopener');
  panel(name, [['知道了', () => {}]], '網址還沒放上，之後更新就能從這裡打開。');
}
