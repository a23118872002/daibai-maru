// ---------- 對話框跟著「實際畫出來的頭」走（使用者 2027-01-01） ----------
// 不再另外用公式猜位置：角色每次被畫出來就記下位置，走路、換層、爬樓梯、坐、公園、外出都一樣。
const headAt = {};
const HEAD_LINE = 15; // 對話框尖角落在角色圖由上往下第幾排
const spriteBeforeHead = drawSprite;
drawSprite = (who, frame, ox, oy, flip = false, custom = null) => {
  const m = ctx.getTransform(), a = actor[who];
  let line = HEAD_LINE;
  if (a.act === 'sleep') line = 8;
  if (typeof move !== 'undefined' && move && move.who === who && move.name === 'crawl') line += 15; // 趴著頭比較低
  headAt[who] = { x: m.e + ox + 32 + (custom?.hx || 0), y: m.f + oy + line, t: performance.now() };
  return spriteBeforeHead(who, frame, ox, oy, flip, custom);
};
const speakerByRule = speakerScreen;
speakerScreen = who => {
  const h = who && headAt[who];
  return h && performance.now() - h.t < 300 ? { x: h.x, y: h.y / 128 * 100 } : speakerByRule(who);
};

// 畫面上一次只出一個：有文字框時，頭上的圖案泡泡先不畫
const TEXT_BOXES = ['talk', 'bubble', 'chickBubble'];
const textUp = () => TEXT_BOXES.some(id => !$(id).hidden);
const headBubbleAlone = headBubble, artBubbleAlone = artBubble;
headBubble = (x, y, what) => { if (what === 'bang' || !textUp()) headBubbleAlone(x, y, what); };
artBubble = (x, y, name) => { if (!textUp()) artBubbleAlone(x, y, name); };
(function oneBox() { // 兩個文字框同時要出現時，只顯示排前面的那個
  let shown = false;
  for (const id of TEXT_BOXES) {
    const el = $(id);
    el.style.visibility = !el.hidden && shown ? 'hidden' : '';
    shown ||= !el.hidden;
  }
  requestAnimationFrame(oneBox);
})();
