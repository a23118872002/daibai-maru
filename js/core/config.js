// 遊戲內容都寫在這裡：新增家具、食物、動作，多半只要改這個檔。

// 16 格精靈圖（規格書 7.4），數字是第幾格（從 0 開始）
const FRAMES = {
  idle: [0, 22], // 22 是呼吸（頭低 1 點）；眨眼在 game.js 的 drawActor
  happy: [35, 1], sick: [3, 4], angry: [5, 24], surprised: [6, 25], shy: [7, 23], // 這行要自己獨立，別併到上面的註解裡
  walk: [8, 9, 10, 9], work: [11, 12], eat: [36, 37], down: [38, 39, 40, 39], back: [41, 42, 43, 42], sleep: [31, 32], sleepBack: [44, 45], desk: [27, 28],
  bath: [1, 2], sit: [33, 34], hungry: [3, 4], phone: [0, 22], watch: [29, 29, 29, 29, 29, 30], sitside: [29, 29, 29, 29, 29, 30],
};
// 每格停留幾毫秒（沒列的是 700，剛好是呼吸的節奏）
const FRAME_MS = { sleep: 1400, walk: 200, happy: 250, eat: 250, work: 250, bath: 250, sick: 500, hungry: 500, desk: 400 };
// 新增動作：放一張橫排圖到 assets，再加一行。例如
// ACTIONS.bath = { file: 'maru_act_bath.png', count: 2, speed: 400 };
const ACTIONS = {};

const CHARS = {
  daibai: { name: '大白', sheet: 'daibai_16frames.png', fourth: ['energy', '精力'] },
  maru:   { name: '丸丸', sheet: 'maru_16frames.png',   fourth: ['inspiration', '活力'] },
};

// 小木屋：上下兩層、每層三間。col 0~2 由左到右，floor 2 是二樓
const ROOMS = {
  studio:  { name: '大白的房間', short: '大白房', col: 0, floor: 2, bg: 'bg_daibai_room.png' },
  hall:    { name: '二樓走廊',   short: '走廊',   col: 1, floor: 2, bg: 'bg_hall.png' },
  bakery:  { name: '丸丸的房間', short: '丸丸房', col: 2, floor: 2, bg: 'bg_maru_room.png' },
  bath:    { name: '軟綿浴室',   short: '浴室',   col: 0, floor: 1, bg: 'bg_bath.png' },
  living:  { name: '共用客廳',   short: '客廳',   col: 1, floor: 1, bg: 'bg_living.png' },
  kitchen: { name: '廚房',       short: '廚房',   col: 2, floor: 1, bg: 'bg_kitchen.png' },
  yard:    { name: '軟綿後院',   short: '後院',   col: 1, floor: 0, bg: 'bg_yard.png' },
};
// 每個房間能擺哪一類家具（使用者 2027-01-02）。家具預設照自己的 cat；跨房間的另外寫 at
const ROOM_CATS = { living: 'living', hall: 'living', yard: 'living', kitchen: 'kitchen', bath: 'bath', studio: 'bedroom', bakery: 'bedroom' };
const fitsRoom = (id, r) => (CATALOG[id].at || [CATALOG[id].cat]).includes(ROOM_CATS[r]);
// 各自的房間（睡覺回這裡）
const OWN_ROOM = { daibai: 'studio', maru: 'bakery' };

// 每間房的出口：left / right 是房門，up / down 是樓梯
const EXITS = {
  living:  { left: 'bath', right: 'kitchen', up: 'hall' },
  yard:    { left: 'kitchen' },
  bath:    { right: 'living' },
  kitchen: { left: 'living', right: 'yard' },
  hall:    { left: 'studio', right: 'bakery', down: 'living' },
  studio:  { right: 'hall' },
  bakery:  { left: 'hall' },
};
// 畫面上可點的門和樓梯範圍 [x1, y1, x2, y2]
const EXIT_AREAS = { left: [0, 28, 18, 84], right: [110, 28, 128, 84], up: [42, 8, 86, 62], down: [32, 66, 96, 106] };

// 家具：x, y 是左上角。type：toggle 開關型／music 音樂型／use 功能物件／decor 純裝飾
const FURNITURE = {
  yard:    [],
  studio:  [{ img: 'plant', x: 4, y: 48, type: 'decor' }, { img: 'lamp', x: 30, y: 40, type: 'toggle' }, { img: 'bed', x: 62, y: 58, type: 'use', action: 'sleep' }],
  hall:    [{ img: 'plant', x: 88, y: 46, type: 'decor' }],
  bakery:  [{ img: 'lamp', x: 46, y: 40, type: 'toggle' }, { img: 'desk', x: 18, y: 58, type: 'use', action: 'work' }, { img: 'bed_pink', x: 74, y: 58, type: 'use', action: 'sleep' }],
  bath:    [{ img: 'shower', x: 26, y: 4, type: 'decor' }, { img: 'bathshelf', x: 71, y: 0, type: 'decor' }, { img: 'rail', x: 70, y: 24, type: 'decor' },
    { img: 'tub', x: 0, y: 44, type: 'use', action: 'bath' }, { img: 'toilet', x: 64, y: 46, type: 'use', action: 'toilet' },
    { img: 'bubblemat', x: 26, y: 76, type: 'decor', back: true }],
  living:  [{ img: 'table', x: 14, y: 62, type: 'use', action: 'feed' }, { img: 'speaker', x: 82, y: 36, type: 'music' }, { img: 'spoolsofa', x: 70, y: 60, type: 'use', action: 'sit' }],
  kitchen: [{ img: 'fridge', x: 20, y: 44, type: 'use', action: 'feed' }, { img: 'oven', x: 72, y: 52, type: 'use', action: 'bake' }],
};

// 分頁依首次出現的順序，頁內依 order 排列。
function menuTabs(items) {
  const groups = new Map();
  for (const [id, item] of Object.entries(items)) {
    if (!item.tab) continue;
    if (!groups.has(item.tab)) groups.set(item.tab, []);
    groups.get(item.tab).push(id);
  }
  for (const ids of groups.values()) ids.sort((a, b) => items[a].order - items[b].order);
  return [...groups];
}

const FOODS = {
  bento: { empty: '便當吃完了，可以去食材超市買，或用手機叫外送', tab: '主餐', order: 0, name: '一般便當', price: 30, full: 30, mood: 0 },
  boba:  { empty: '沒有珍奶了，到食材超市買', tab: '點心飲料', order: 3, name: '珍珠奶茶', drink: true, tip: 5, price: 60, full: 15, mood: 15 },
  snack: { empty: '沒有點心了，讓大白在廚房做', name: '手作點心', price: null, full: 40, mood: 8, inspiration: 30 },
  // 大白自己做的（食譜在 recipes.js），放食物櫃
  soup:  { name: '玉米濃湯', price: null, full: 32, mood: 8 },
  smilk: { name: '草莓牛奶', drink: true, price: null, full: 12, mood: 14 },
  cake:  { name: '草莓蛋糕', price: null, full: 36, mood: 20, inspiration: 20 },
  // 以下只在小窩餐廳內用。favorite 照角色設定：大白愛糰子、丸丸愛玉米罐頭，其他餐點不要亂加
  corn:    { tab: '主餐', order: 1, name: '玉米罐頭', price: 35, full: 24, mood: 5, favorite: 'maru', say: '是玉米罐頭！最喜歡了！' },
  curry:   { tab: '主餐', order: 2, name: '咖哩飯',   price: 45, full: 34, mood: 5, hot: 7 },
  ramen:   { tab: '主餐', order: 3, name: '叉燒拉麵', price: 60, full: 35, mood: 10, hot: 4 },
  pork:    { tab: '主餐', order: 4, name: '蔥蔥滿滿燒肉', price: 70, full: 40, mood: 12 },
  dango:   { tab: '點心飲料', order: 0, name: '三色糰子', price: 40, full: 20, mood: 8, favorite: 'daibai', say: '糰子軟軟的，好幸福～' },
  pancake: { tab: '點心飲料', order: 1, name: '蜂蜜鬆餅', price: 55, full: 22, mood: 12 },
  soda:    { tab: '點心飲料', order: 2, name: '蘇打汽水', drink: true, price: 35, full: 8,  mood: 10 },
  redbean:  { tab: '零食', order: 0, name: '丸鑼燒',   price: 35, full: 20, mood: 10 },
  popcorn:  { tab: '零食', order: 1, name: '爆米花',   price: 40, full: 14, mood: 14 },
  tangyuan: { tab: '零食', order: 2, name: '紅白湯圓', price: 45, full: 28, mood: 10, hot: 3 },
  grapes:   { tab: '零食', order: 3, name: '紫葡萄',   price: 40, full: 18, mood: 9 },
  bun:      { tab: '零食', order: 4, name: '圓滾滾紅豆包', price: 35, full: 28, mood: 8, hot: 3 },
};
// 小窩餐廳菜單（內用當場吃，不會放進食物櫃）。hot＝熱氣的高低
const DINER_TABS = menuTabs(FOODS);
const FAVORITE_BONUS = 10; // 吃到最愛的餐點，心情再多加
const DINE_BONUS = 5; // 在餐廳現場吃，心情再多加
const DELIVERY_MENU = ['bento', 'curry', 'dango', 'corn']; // 外送只送這幾樣（含兩隻各自最愛的）
const DELIVERY = { price: 45, wait: 15000 }; // 外送便當：價格、送達時間（暫定）

// 可以吃東西的房間
const EAT_ROOMS = ['living', 'kitchen', 'studio', 'bakery', 'hall', 'yard'];

// 外出地點（規格書 4.7）
const PLACES = [
  { id: 'home', name: '我們的家' },
  { id: 'mall', name: '百貨公司' },
  { id: 'market', name: '食材超市' },
  { id: 'park', name: '陽光公園' },
  { id: 'diner', name: '小窩餐廳' },
  { id: 'nursery', name: '蛋蛋培育屋', locked: '後期才會開放' },
  { id: 'bakery', name: '麵包屋' }, // 加在最後面：存檔裡用編號記地點
];

// 每小時衰減（規格書 4.2）
const DECAY = { full: 4, mood: 3, clean: 2.5, inspiration: 2, energy: 3, sleep: 3, toilet: 5 };

// 配件（規格書 7.5）。cx, cy：圖案中心；size：清單縮圖取多大；side：側面預設位移
const PARTS = [['hat', '帽子'], ['glasses', '眼鏡'], ['wings', '翅膀'], ['hand', '手持'], ['other', '其他']];
const ACCESSORIES = {
  beret:    { name: '貝雷帽', part: 'hat',     price: 0,   cx: 35, cy: 24, size: 28, side: [-4, 0], art: ['side'], intro: '軟軟的紅色小帽。' },
  crown:    { name: '小皇冠', part: 'hat',     price: 300, cx: 32, cy: 22, size: 24, side: [-3, 0], art: ['side'], intro: '戴上就是今天的小壽星。' },
  glasses:  { name: '圓眼鏡', part: 'glasses', sideFit: true, price: 150, cx: 32, cy: 37, size: 24, side: [-9, 0], art: ['side'], intro: '看起來很認真的圓框。' },
  wings:    { name: '天使翅膀', part: 'wings', price: 350, cx: 32, cy: 41, size: 58, side: [-2, 0], behind: true, sideHalf: true, art: ['side'], intro: '背上一對軟軟的小翅膀。' },
  bread:    { name: '麵包',   part: 'hand',    price: 150, cx: 46, cy: 50, size: 22, side: [-28, 0], art: ['side'], intro: '抱著剛出爐的麵包。' },
  ribbon:   { name: '蝴蝶結', part: 'other',   price: 0,   cx: 32, cy: 52, size: 22, side: [-6, 0], art: ['side'], intro: '胸前的小蝴蝶結。' },
  backpack: { name: '小背包', part: 'other',   price: 250, cx: 48, cy: 44, size: 24, side: [0, 0], behind: true, art: ['side'], intro: '出門裝得下點心。' },
  strawhat:   { name: '草帽',     part: 'hat',     price: 220, cx: 32, cy: 24, size: 30, side: [-3, 0], art: ['side'], intro: '曬太陽時的好朋友。' },
  sunglasses: { name: '墨鏡',     part: 'glasses', sideFit: true, price: 180, cx: 32, cy: 37, size: 24, side: [-9, 0], art: ['side'], intro: '酷酷的，太陽再大也不怕。' },
  butterfly:  { name: '蝴蝶翅膀', part: 'wings',   price: 420, cx: 32, cy: 39, size: 58, side: [-2, 0], behind: true, sideHalf: true, art: ['side'], intro: '粉粉黃黃，像要飛起來。' },
  flower:     { name: '小花',     part: 'hand',    price: 80,  cx: 46, cy: 49, size: 22, side: [-28, 0], art: ['side'], intro: '手上拿一朵小花。' },
  nightcap:   { name: '睡帽',     part: 'hat',     price: 180, cx: 32, cy: 24, size: 30, art: ['side'], intro: '戴上就想打哈欠。' },
  detective:  { name: '偵探帽',   part: 'hat',     price: 260, cx: 32, cy: 24, size: 28, art: ['side'], intro: '找找看誰偷吃點心。' },
  cherry:     { name: '櫻桃髮夾', part: 'hat',     price: 120, cx: 41, cy: 27, size: 22, art: ['side'], intro: '兩顆紅紅的櫻桃。' },
  headphones: { name: '耳機',     part: 'other',   price: 320, cx: 32, cy: 33, size: 36, art: ['side'], intro: '聽音樂不吵到別人。' },
  magnifier:  { name: '放大鏡',   part: 'hand',    price: 140, cx: 48, cy: 49, size: 22, art: ['side'], intro: '小小的東西看得好清楚。' },
  scarf:      { name: '紅圍巾',   part: 'other',   price: 200, cx: 32, cy: 53, size: 26, side: [-4, 0], art: ['side'], intro: '天涼了圍一下。' },
  pomelo:     { name: '柚子帽',   part: 'hat',     price: 240, cx: 32, cy: 20, size: 30, art: ['side'], intro: '中秋節的柚子帽。' },
  witchhat:   { name: '魔女帽',   part: 'hat',     price: 320, cx: 32, cy: 16, size: 36, art: ['side'], intro: '戴上就會飛（大概）。' },
  buckethat:  { name: '漁夫帽',   part: 'hat',     price: 200, cx: 32, cy: 20, size: 36, art: ['side'], intro: '出門遮太陽。' },
  glasses3d:  { name: '紅藍眼鏡', part: 'glasses', sideFit: true, price: 160, cx: 32, cy: 36, size: 28, art: ['side'], intro: '看電影專用的紅藍鏡。' },
  tie:        { name: '小領帶',   part: 'other',   price: 150, cx: 32, cy: 50, size: 18, art: ['side'], intro: '今天看起來很正式。' },
  swimring:   { name: '游泳圈',   part: 'other',   price: 260, cx: 32, cy: 53, size: 44, art: ['side'], intro: '套在肚子上漂漂漂。' },
  froghood:   { name: '青蛙頭套', part: 'hat', price: 300, cx: 32, cy: 24, size: 48, art: ['side', 'back'], intro: '呱呱，下雨天也開心。' },
  pumpkinhood:{ name: '南瓜頭套', part: 'hat', price: 300, cx: 32, cy: 25, size: 48, art: ['side', 'back'], intro: '圓滾滾的，像一顆小南瓜。' },
  mushhood:   { name: '杏鮑菇頭套', part: 'hat', price: 300, cx: 32, cy: 24, size: 56, art: ['side', 'back'], intro: '戴上就是一朵胖香菇。' },
};
const SCALES = [0.5, 0.75, 1, 1.25, 1.5, 2]; // 換裝大小；畫面上每一格原像素一樣大
// 16 格裡每一格頭的高低差，配件跟著移動
const HEAD_DY = [0, 2, -6, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2];

// 家具目錄。fixed：固定設備，可以搬位置但不能收起；price：百貨公司售價（暫定）
// wall: true＝掛在牆上（不畫地上的影子）；其他都當落地家具
const CATALOG = {
  bed:      { name: '大白的床', type: 'use', action: 'sleep', cell: 64, price: 200, cat: 'bedroom', intro: '藍色床墊配白枕頭。' },
  bed_pink: { name: '丸丸的床', type: 'use', action: 'sleep', price: 200, cat: 'bedroom', hug: true, intro: '圓圓軟軟的窩。' },
  desk:     { name: '工作桌', type: 'use', action: 'work', cat: 'bedroom' },
  oven:     { name: '烤箱', type: 'use', action: 'bake', cat: 'kitchen', fixed: true },
  fridge:   { name: '冰箱', type: 'use', action: 'feed', cat: 'kitchen', fixed: true },
  toilet:   { name: '馬桶', type: 'use', action: 'toilet', cat: 'bath', fixed: true },
  tub:      { name: '浴缸', type: 'use', action: 'bath', cat: 'bath', fixed: true, cover: true }, // cover：另有 furn_名字_front.png 遮罩，使用時擋在角色前面
  shower:   { name: '蓮蓬頭', wall: true, type: 'decor', cat: 'bath' },
  bathshelf: { name: '浴室層架', wall: true, type: 'decor', cat: 'bath' },
  rail:     { name: '扶手', wall: true, type: 'decor', cat: 'bath' },
  bubblemat: { name: '浴室地墊', type: 'decor', cat: 'bath', flat: true },
  table:    { name: '餐桌', type: 'use', action: 'feed', cat: 'living', fixed: true },
  lamp:     { at: ['living', 'bedroom'], name: '立燈', type: 'toggle', price: 300, cat: 'electric', intro: '晚上點一下會亮。' },
  speaker:  { at: ['living'], name: '喇叭', type: 'music', price: 500, cat: 'electric', intro: '點一下就放音樂（只在客廳聽得到）。' },
  plant:    { at: ['living', 'bedroom'], name: '盆栽', type: 'decor', price: 300, cat: 'living', intro: '房間裡的一點綠。' },
  sofa:     { name: '沙發', type: 'use', action: 'sit', price: 450, cat: 'living', intro: '可以坐下來休息。' },
  bigsofa:  { name: '藍色大沙發', type: 'use', action: 'sit', cell: 84, price: 800, cat: 'living', intro: '坐左邊，黃抱枕會露出來。' },
  rug:      { name: '地毯', type: 'decor', price: 300, cat: 'living', hug: true, intro: '鋪上去房間更暖。' },
  shelf:    { name: '書櫃', type: 'decor', price: 400, cat: 'living', intro: '擺滿書的木櫃。' },
  teatable: { name: '茶几', type: 'decor', price: 350, cat: 'living', intro: '放杯茶剛剛好。' },
  spoolsofa: { name: '線軸沙發', type: 'use', action: 'sit', cat: 'living' },
  cushion: { name: '坐墊', type: 'use', action: 'sit', price: 200, cat: 'living', intro: '軟軟的，可以坐。' },
  towel: { name: '毛巾架', wall: true, type: 'decor', price: 200, cat: 'bath', intro: '兩條毛巾掛好好。' },
  bathmat: { name: '踏腳墊', type: 'decor', price: 150, cat: 'bath', intro: '踩上去不怕滑。' },
  basket: { name: '洗衣籃', type: 'decor', price: 220, cat: 'bath', intro: '髒衣服的家。' },
  // 固定道具的新款（skinOf＝換的是哪一件的外觀）：買了才能在布置房間裡替換
  oven_mint: { name: '薄荷烤箱', price: 900, cat: 'kitchen', skinOf: 'oven', intro: '清爽的薄荷色，可以換掉舊烤箱。' },
  fridge_peach: { name: '蜜桃冰箱', price: 1200, cat: 'kitchen', skinOf: 'fridge', intro: '蜜桃色的，可以換掉舊冰箱。' },
  toilet_pink: { name: '櫻花馬桶', price: 700, cat: 'bath', skinOf: 'toilet', intro: '粉粉的，可以換掉舊馬桶。' },
  table_cream: { name: '白腳圓桌', price: 600, cat: 'living', skinOf: 'table', intro: '白色桌腳，可以換掉舊圓桌。' },
  mirror: { name: '立鏡', type: 'decor', price: 320, cat: 'bath', intro: '照照今天的打扮。' },
  closet: { name: '換裝飾', type: 'decor', price: 500, cat: 'bedroom', intro: '點它可以換衣服。' },
  clock: { name: '掛鐘', wall: true, type: 'decor', price: 180, cat: 'bedroom', intro: '掛在牆上看時間。' },
  nightstand: { name: '床頭櫃', type: 'decor', price: 300, cat: 'bedroom', intro: '床邊放小東西。' },
  vase: { name: '花瓶', type: 'decor', price: 160, cat: 'bedroom', intro: '插著三朵花。' },
  stool: { name: '圓凳', type: 'use', action: 'sit', price: 180, cat: 'kitchen', intro: '紅色椅面的圓凳。' },
  jarrack: { name: '調味架', wall: true, type: 'decor', price: 240, cat: 'kitchen', intro: '一排調味罐。' },
  bin: { name: '垃圾桶', type: 'decor', price: 120, cat: 'kitchen', intro: '紙屑丟這裡。' },
  tv: { at: ['living', 'bedroom'], name: '電視', type: 'tv', price: 800, cat: 'electric', intro: '打開就能看節目。' },
  fan: { at: ['living', 'bedroom'], name: '電風扇', type: 'decor', price: 300, cat: 'electric', intro: '夏天吹涼風。' },
  microwave: { at: ['kitchen'], name: '微波爐', type: 'decor', price: 450, cat: 'electric', intro: '廚房的小幫手。' },
  bed_wood:  { name: '原木床', type: 'use', action: 'sleep', price: 450, cat: 'bedroom', intro: '木頭味的結實小床。' },
  bed_cloud: { name: '雲朵床', type: 'use', action: 'sleep', price: 700, cat: 'bedroom', intro: '睡在雲朵上。' },
  dorayaki: { name: '丸鑼燒軟墊', type: 'use', action: 'sit', price: 320, cat: 'living', hug: true, intro: '夾著紅豆的軟墊。' },
  pudding: { name: '大布丁', type: 'decor', price: 360, cat: 'kitchen', intro: '晃來晃去的大布丁。' },
  crate: { name: '小木箱', type: 'use', action: 'sit', price: 240, cat: 'living', intro: '剛剛好能窩進去。' },
  easel: { name: '畫架', type: 'decor', price: 380, cat: 'bedroom', intro: '畫到一半的小雞。' },
  mug: { name: '星星大馬克杯', type: 'decor', price: 280, cat: 'kitchen', intro: '比誰都大的杯子。' },
  corncan: { name: '玉米罐頭椅', type: 'use', action: 'sit', price: 300, cat: 'living', intro: '比凳子還大的玉米罐頭。' },
  kotatsu: { name: '橘子暖桌', type: 'decor', price: 680, cat: 'living', intro: '被子暖暖的，上面放橘子。' },
  pumpkin: { name: '南瓜燈', type: 'decor', price: 340, cat: 'bedroom', intro: '笑咪咪的南瓜。' },
  starmobile: { name: '星月吊飾', wall: true, type: 'decor', price: 260, cat: 'bedroom', intro: '月亮和星星掛牆上。' },
  barrel: { name: '小木桶', type: 'decor', price: 280, cat: 'kitchen', intro: '圓滾滾的木桶。' },
  candyjar: { name: '糖果罐', type: 'decor', price: 240, cat: 'kitchen', intro: '裝滿彩色糖果。' },
};
const TOYS = {
  ball:   { name: '皮球', price: 0, intro: '滾來滾去、跳來跳去。', word: '咚！', tone: [260, 390] },
  plush:  { name: '小熊娃娃', price: 200, intro: '抱著就安心的小熊。', word: '抱抱', tone: [520, 660] },
  blocks: { name: '積木', price: 150, intro: '疊高高，倒了再疊。', word: '嘩啦', tone: [200, 160] },
  yoyo:   { name: '溜溜球', price: 120, intro: '一放一收的溜溜球。', word: '咻', tone: [440, 330] },
  kite:   { name: '風箏', price: 250, intro: '紅色的菱形風箏。', word: '飛高高', tone: [520, 780] },
  paperplane: { name: '紙飛機', price: 100, intro: '射出去，會繞一圈回來。', word: '咻～', tone: [600, 900] },
  wand:   { name: '星星魔法棒', price: 300, intro: '揮一揮，冒出星星。', word: '亮晶晶', tone: [880, 1320] },
  mic:    { name: '麥克風', price: 280, intro: '開一場小小演唱會。', word: '啦啦啦', tone: [523, 659] },
  fishrod: { name: '小釣竿', price: 220, intro: '點一下，看看釣到什麼。', word: '釣到了！', tone: [392, 784] },
  ukulele: { name: '烏克麗麗', price: 350, intro: '彈一首小曲子。', word: '噹噹噹', tone: [392, 494] },
  bubbles: { name: '泡泡棒', price: 130, intro: '吹出好多泡泡。', word: '啵啵', tone: [988, 1175] },
};

// 這些家具可以睡覺。角色房間裡至少要有一張才能睡
const BEDS = ['bed', 'bed_pink', 'bed_wood', 'bed_cloud'];

// 房間背景。price 0 是原本的牆，一開始就有。臥室分成大白房、丸丸房兩套。
const PAPERS = {
  living_cream: { name: '奶油條紋', room: 'living', cat: 'living', file: 'bg_living.png', price: 0, intro: '客廳原本的奶油色直條牆。' },
  living_mint:  { name: '薄荷綠',   room: 'living', cat: 'living', file: 'bg_living_mint.png', price: 280, intro: '客廳換成軟軟的薄荷綠。' },
  living_peach: { name: '蜜桃粉',   room: 'living', cat: 'living', file: 'bg_living_peach.png', price: 280, intro: '客廳換成暖暖的蜜桃粉。' },
  bath_aqua:    { name: '泡泡藍', room: 'bath',   cat: 'bath',   file: 'bg_bath.png', price: 0, intro: '浴室原本的泡泡藍牆面。' },
  bath_mint:    { name: '薄荷綠', room: 'bath',   cat: 'bath',   file: 'bg_bath_mint.png', price: 320, intro: '浴室換成薄荷色牆面。' },
  bath_peach:   { name: '蜜桃粉', room: 'bath',   cat: 'bath',   file: 'bg_bath_peach.png', price: 320, intro: '浴室換成蜜桃色牆面。' },
  studio_blue:  { name: '大白房・水藍條紋', room: 'studio', cat: 'bedroom', file: 'bg_daibai_room.png', price: 0, intro: '大白房原本的水藍直條牆。' },
  studio_cream: { name: '大白房・奶油條紋', room: 'studio', cat: 'bedroom', file: 'bg_daibai_room_cream.png', price: 280, intro: '大白房換成奶油色直條牆。' },
  studio_mint:  { name: '大白房・薄荷綠',   room: 'studio', cat: 'bedroom', file: 'bg_daibai_room_mint.png', price: 280, intro: '大白房換成薄荷綠。' },
  bakery_pink:  { name: '丸丸房・米黃條紋', room: 'bakery', cat: 'bedroom', file: 'bg_maru_room.png', price: 0, intro: '丸丸房原本的粉紅直條牆。' },
  bakery_cream: { name: '丸丸房・奶油條紋', room: 'bakery', cat: 'bedroom', file: 'bg_maru_room_cream.png', price: 280, intro: '丸丸房換成奶油色直條牆。' },
  bakery_mint:  { name: '丸丸房・薄荷綠',   room: 'bakery', cat: 'bedroom', file: 'bg_maru_room_mint.png', price: 280, intro: '丸丸房換成薄荷綠。' },
  kitchen_mint: { name: '薄荷綠',   room: 'kitchen', cat: 'kitchen', file: 'bg_kitchen.png', price: 0, intro: '廚房原本的薄荷綠。' },
  kitchen_cream:{ name: '奶油磁磚', room: 'kitchen', cat: 'kitchen', file: 'bg_kitchen_cream.png', price: 280, intro: '廚房換成奶油色磁磚。' },
  kitchen_peach:{ name: '蜜桃磁磚', room: 'kitchen', cat: 'kitchen', file: 'bg_kitchen_peach.png', price: 280, intro: '廚房換成蜜桃色磁磚。' },
};
const PAPER_HOME = { living: 'living_cream', bath: 'bath_aqua', studio: 'studio_blue', bakery: 'bakery_pink', kitchen: 'kitchen_mint' };
