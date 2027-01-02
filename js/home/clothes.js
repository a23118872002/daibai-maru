// ---------- 衣服（使用者 2027-01-02 同意進遊戲） ----------
// 衣服圖由 tools/make_outfit_sheets.py 產生：和平常的角色圖格子一一對應，檔名多 __衣服代號。
// 穿戴資料：S.cloth[角色] = 衣服代號。兩隻各穿各的；試玩階段兩件都直接在換裝飾裡，不用買。
const CLOTHES = { overalls: { name: '條紋吊帶褲' }, dress: { name: '小花連身裙' }, hoodie: { name: '珊瑚帽 T', hood: true } };
// 帽 T 類（有頭套的衣服，睡衣也算）：頭上不能再套帽子（使用者 2027-01-03）。睡覺一律換單獨畫的睡衣
const hooded = who => !!actor[who].pajama || !!CLOTHES[clothesOn(who)]?.hood;
const hoodNote = who => `穿著${actor[who].pajama ? '睡衣' : '帽 T'}，帽子套不到頭上`;
// 丟掉的衣服記在 S.clothGone（衣服還沒開賣，丟了就沒有了）
const myClothes = () => Object.keys(CLOTHES).filter(id => !S.clothGone?.includes(id));
function discardCloth(id) {
  panel(`丟掉${CLOTHES[id].name}？`, [['丟掉', () => {
    (S.clothGone || (S.clothGone = [])).push(id);
    for (const who of Object.keys(S.cloth || {})) if (S.cloth[who] === id) delete S.cloth[who]; // 穿著的一起脫下
    sfx.tap(); save(); ui(); renderDress();
  }], ['不丟', () => {}]]);
}
const clothesOn = who => (CLOTHES[S.cloth?.[who]] ? S.cloth[who] : null);
// 身上穿著衣服時，換成同一格的衣服版圖；睡衣、動作圖以外的圖，或還沒載好，就照原圖
function clothed(who, image) {
  const id = clothesOn(who), base = id && image?.src.match(/\/([^/?]+)\.png/)?.[1];
  if (!base || !/(_16frames|_hands|_anim|_moves)$|^duo(part|hand)_/.test(base)) return image;
  const worn = img(`${base}__${id}.png`);
  return worn.complete && worn.naturalWidth ? worn : image;
}
function wearClothes(id) {
  if (discarding) return discardCloth(id);
  const all = S.cloth || (S.cloth = {});
  if (all[S.active] === id) delete all[S.active]; else all[S.active] = id;
  sfx.tap(); save(); ui(); renderDress();
  if (hooded(S.active) && Object.keys(S.outfit[S.active]).some(k => ACCESSORIES[k]?.part === 'hat')) toast('帽子先收起來了'); // 脫掉帽 T 類會自己戴回去
}
