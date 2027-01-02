// 官方連結（使用者 2027-01-02）：網址由使用者提供，拿到後填在這裡。空著就只顯示「還沒放上」，不要自己編。
const LINKS = [
  ['IG', 'https://www.instagram.com/daibai_maru', 'ico_link_ig.png'],
  ['Threads', 'https://www.threads.com/@daibai_maru', 'ico_link_at.png'],
  ['貼圖商店', 'https://store.line.me/stickershop/author/11028/zh-Hant', 'ico_link_sticker.png'],
];
function openLink(name, url) {
  if (url) return window.open(url, '_blank', 'noopener');
  panel(name, [['知道了', () => {}]], '網址還沒放上，之後更新就能從這裡打開。');
}
function linkButton(name, url, pic) {
  const b = document.createElement('button');
  b.className = 'linkIco center';
  b.setAttribute('aria-label', name);
  const i = document.createElement('i');
  i.className = 'pic';
  i.style.backgroundImage = `url(${assetUrl(pic)})`;
  b.append(i);
  b.onclick = () => { closePanel(); sfx.tap(); openLink(name, url); };
  return b;
}
