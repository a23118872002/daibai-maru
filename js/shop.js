// ---------- 外出地點的室內：先走進場景，再從櫃台選單挑東西 ----------
let inside = 'mall';

const SCENES = {
  mall: {
    hello: '歡迎光臨百貨公司！',
    menu: () => [['服飾店', () => openStore('cloth')], ['家具店', () => openStore('furn')], ['房間布置', () => openStore('paper')], ['玩具店', () => openStore('toy')]],
  },
  market: {
    hello: '今天的食材很新鮮喔！',
    menu: () => [['買便當', () => market()], ['買食材', () => market()]],
  },
  diner: {
    hello: '歡迎光臨！想吃點什麼？',
    menu: () => [['看菜單', dinerMenu]],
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
  dotMenu();
}
function dinerMenu() {
  panel('小窩餐廳', ['bento', 'boba'].map(key => {
    const food = FOODS[key];
    return [`${food.name} ${food.price} G`, () => {
      if (mode !== 'shop' || inside !== 'diner' || S.gold < food.price) return;
      S.gold -= food.price;
      add(S.active, 'full', food.full);
      if (food.mood) add(S.active, 'mood', food.mood);
      act(S.active, 'happy', 1800);
      sfx.eat();
      toast(`${CHARS[S.active].name}享用了${food.name}！`);
    }, short(food.price)];
  }), '在店內用餐，餐點會直接吃掉。');
}

function drawShop(now) {
  const d = new Date(), isDay = d.getHours() >= 6 && d.getHours() < 18;
  const bg = img(inside === 'park' ? `bg_in_park_${isDay ? 'day' : 'night'}.png` : `bg_in_${inside}.png`);
  if (bg.complete && bg.naturalWidth) ctx.drawImage(bg, 0, 0);
  const reaction = actor[S.active];
  const frame = reaction.until > now && reaction.act === 'happy' ? FRAMES.happy[0]
    : reaction.until > now && reaction.act === 'shy' ? 7 : 0;
  drawSprite(S.active, frame, 4, 62 - Math.floor(now / 500) % 2);
}
