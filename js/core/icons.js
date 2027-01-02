// 畫面上出現的 Emoji 一律換成像素小圖示（圖在 assets/ico_*.png，由 tools/draw_icons.py 產生）
const ICON_OF = {
  '💬': 'chat', '🔔': 'bell', '🏠': 'home', '🚪': 'door', '📷': 'camera', '📔': 'diary', '🍱': 'bento', '🐣': 'chick', '🐤': 'chick',
  '🔒': 'lock', '🗑': 'trash', '📦': 'box', '👕': 'shirt', '🛋': 'sofa', '🧸': 'bear', '🍰': 'cake', '🍩': 'donut',
  '🍮': 'pudding', '🧁': 'cupcake', '🍓': 'berry', '🍪': 'cookie', '✨': 'spark', '❔': 'ask', '🎵': 'music', '✅': 'task', '🛒': 'cart',
};
const ICON_RX = new RegExp(`(${Object.keys(ICON_OF).join('|')})\uFE0F?`, 'u');
function swapIcons(node) {
  if (node.nodeType === 1) return [...node.childNodes].forEach(swapIcons);
  if (node.nodeType !== 3) return;
  const at = node.data.search(ICON_RX);
  if (at < 0) return;
  const [whole, emoji] = node.data.match(ICON_RX);
  const rest = node.splitText(at);
  rest.data = rest.data.slice(whole.length);
  const icon = document.createElement('i');
  icon.className = 'ico'; icon.setAttribute('role', 'img'); icon.setAttribute('aria-label', emoji);
  icon.style.backgroundImage = `url(${assetUrl(`ico_${ICON_OF[emoji]}.png`)})`;
  rest.before(icon);
  swapIcons(rest); // 同一句裡可能不只一個
}
swapIcons(document.body);
new MutationObserver(list => {
  for (const m of list) m.type === 'characterData' ? swapIcons(m.target) : m.addedNodes.forEach(swapIcons);
}).observe(document.body, { childList: true, characterData: true, subtree: true });
