// ---------- 外出地點的室內：先走進場景，再從櫃台選單挑東西 ----------
let inside = 'mall';

const SCENES = {
  mall: {
    hello: '歡迎光臨百貨公司！',
    menu: () => [['服飾店', () => openStore('cloth')], ['家具行', () => openStore('furn')], ['玩具店', () => openStore('toy')]],
  },
  market: {
    hello: '今天的食材很新鮮喔！',
    menu: () => [['買便當', () => market()], ['買食材', () => market()]],
  },
  park: {
    hello: '風好舒服～',
    menu: () => [['散步', () => stroll()], ['坐長椅', () => { act(S.active, 'shy', 3000); toast('坐著發呆，好悠閒'); }]],
  },
};

function enterPlace(id) {
  inside = id;
  setMode('shop');
  const box = $('shop');
  box.innerHTML = '';
  for (const [label, fn] of [...SCENES[id].menu(), ['‹ 離開', () => setMode('out')]]) {
    const b = document.createElement('button');
    b.textContent = label;
    b.onclick = () => { sfx.tap(); fn(); };
    box.append(b);
  }
  toast(SCENES[id].hello);
}
function drawShop(now) {
  const d = new Date(), isDay = d.getHours() >= 6 && d.getHours() < 18;
  const bg = img(inside === 'park' ? `bg_in_park_${isDay ? 'day' : 'night'}.png` : `bg_in_${inside}.png`);
  if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0);
  const happy = actor[S.active].act === 'shy' && actor[S.active].until > now;
  drawSprite(S.active, happy ? 7 : 0, 4, 62 - Math.floor(now / 500) % 2);
}
