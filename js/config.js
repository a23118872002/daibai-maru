// 遊戲內容都寫在這裡：新增家具、食物、動作，多半只要改這個檔。

// 16 格精靈圖（規格書 7.4），數字是第幾格（從 0 開始）
const FRAMES = {
  idle: [0, 22], // 22 是呼吸（頭低 1 點）；眨眼在 game.js 的 drawActor
  happy: [35, 1], sick: [3, 4], angry: [5, 24], surprised: [6, 25], shy: [7, 23], // 這行要自己獨立，別併到上面的註解裡
  walk: [8, 9, 10, 9], work: [11, 12], eat: [36, 37], down: [38, 39, 40, 39], back: [41, 42, 43, 42], sleep: [31, 32], desk: [27, 28],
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

const FOODS = {
  bento: { name: '一般便當', price: 30, full: 30, mood: 0 },
  boba:  { name: '珍珠奶茶', drink: true, tip: 5, price: 60, full: 15, mood: 15 },
  snack: { name: '手作點心', price: null, full: 40, mood: 8, inspiration: 30 },
  // 大白自己做的（食譜在 recipes.js），放食物櫃
  soup:  { name: '玉米濃湯', price: null, full: 32, mood: 8 },
  smilk: { name: '草莓牛奶', drink: true, price: null, full: 12, mood: 14 },
  cake:  { name: '草莓蛋糕', price: null, full: 36, mood: 20, inspiration: 20 },
  // 以下只在小窩餐廳內用。favorite 照角色設定：大白愛糰子、丸丸愛玉米罐頭，其他餐點不要亂加
  corn:    { name: '玉米罐頭', price: 35, full: 24, mood: 5, favorite: 'maru', say: '是玉米罐頭！最喜歡了！' },
  curry:   { name: '咖哩飯',   price: 45, full: 34, mood: 5, hot: 7 },
  ramen:   { name: '叉燒拉麵', price: 60, full: 35, mood: 10, hot: 4 },
  dango:   { name: '三色糰子', price: 40, full: 20, mood: 8, favorite: 'daibai', say: '糰子軟軟的，好幸福～' },
  pancake: { name: '蜂蜜鬆餅', price: 55, full: 22, mood: 12 },
  soda:    { name: '蘇打汽水', drink: true, price: 35, full: 8,  mood: 10 },
  redbean:  { name: '丸鑼燒',   price: 35, full: 20, mood: 10 },
  popcorn:  { name: '爆米花',   price: 40, full: 14, mood: 14 },
  tangyuan: { name: '紅白湯圓', price: 45, full: 28, mood: 10, hot: 3 },
  grapes:   { name: '紫葡萄',   price: 40, full: 18, mood: 9 },
  bun:      { name: '圓滾滾紅豆包', price: 35, full: 28, mood: 8, hot: 3 },
};
// 小窩餐廳菜單（內用當場吃，不會放進食物櫃）。hot＝熱氣的高低
const DINER_TABS = [['主餐', ['bento', 'corn', 'curry', 'ramen']], ['點心飲料', ['dango', 'pancake', 'soda', 'boba']], ['零食', ['redbean', 'popcorn', 'tangyuan', 'grapes', 'bun']]];
const FAVORITE_BONUS = 10; // 吃到最愛的餐點，心情再多加
const DINE_BONUS = 5; // 在餐廳現場吃，心情再多加
const DELIVERY_MENU = ['bento', 'curry', 'dango', 'corn']; // 外送只送這幾樣（含兩隻各自最愛的）
const STOCK_FOODS = ['bento', 'snack', 'boba']; // 可帶回家、放食物櫃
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
// 手機 App（規格書 5.2）
const APPS = [['📷', '小窩相簿'], ['📔', '交換日記'], ['🍱', '外送叫餐'], ['🐣', '小雞圖鑑'], ['🎵', '音樂播放器'], ['✅', '每日任務'], ['🛒', '網購']];

// 每小時衰減（規格書 4.2）
const DECAY = { full: 4, mood: 3, clean: 2.5, inspiration: 2, energy: 3, sleep: 3, toilet: 5 };

// 配件（規格書 7.5）。cx, cy：圖案中心；size：清單縮圖取多大；side：側面預設位移
const PARTS = [['hat', '帽子'], ['glasses', '眼鏡'], ['wings', '翅膀'], ['hand', '手持'], ['other', '其他']];
const ACCESSORIES = {
  beret:    { name: '貝雷帽', part: 'hat',     price: 0,   cx: 35, cy: 24, size: 28, side: [-4, 0], art: ['side'] },
  crown:    { name: '小皇冠', part: 'hat',     price: 300, cx: 32, cy: 22, size: 24, side: [-3, 0], art: ['side'] },
  glasses:  { name: '圓眼鏡', part: 'glasses', price: 150, cx: 32, cy: 37, size: 24, side: [-9, 0], art: ['side'] },
  wings:    { name: '天使翅膀', part: 'wings', price: 350, cx: 32, cy: 41, size: 58, side: [-2, 0], behind: true, sideHalf: true, art: ['side'] },
  bread:    { name: '麵包',   part: 'hand',    price: 150, cx: 46, cy: 50, size: 22, side: [-28, 0], art: ['side'] },
  ribbon:   { name: '蝴蝶結', part: 'other',   price: 0,   cx: 32, cy: 52, size: 22, side: [-6, 0], art: ['side'] },
  backpack: { name: '小背包', part: 'other',   price: 250, cx: 48, cy: 44, size: 24, side: [0, 0], behind: true, art: ['side'] },
  strawhat:   { name: '草帽',     part: 'hat',     price: 220, cx: 32, cy: 24, size: 30, side: [-3, 0], art: ['side'] },
  sunglasses: { name: '墨鏡',     part: 'glasses', price: 180, cx: 32, cy: 37, size: 24, side: [-9, 0], art: ['side'] },
  butterfly:  { name: '蝴蝶翅膀', part: 'wings',   price: 420, cx: 32, cy: 39, size: 58, side: [-2, 0], behind: true, sideHalf: true, art: ['side'] },
  flower:     { name: '小花',     part: 'hand',    price: 80,  cx: 46, cy: 49, size: 22, side: [-28, 0], art: ['side'] },
  nightcap:   { name: '睡帽',     part: 'hat',     price: 180, cx: 32, cy: 24, size: 30, art: ['side'] },
  detective:  { name: '偵探帽',   part: 'hat',     price: 260, cx: 32, cy: 24, size: 28, art: ['side'] },
  cherry:     { name: '櫻桃髮夾', part: 'hat',     price: 120, cx: 41, cy: 27, size: 22, art: ['side'] },
  headphones: { name: '耳機',     part: 'other',   price: 320, cx: 32, cy: 33, size: 36, art: ['side'] },
  magnifier:  { name: '放大鏡',   part: 'hand',    price: 140, cx: 48, cy: 49, size: 22, art: ['side'] },
  scarf:      { name: '紅圍巾',   part: 'other',   price: 200, cx: 32, cy: 53, size: 26, side: [-4, 0], art: ['side'] },
  pomelo:     { name: '柚子帽',   part: 'hat',     price: 240, cx: 32, cy: 20, size: 30, art: ['side'] },
  witchhat:   { name: '魔女帽',   part: 'hat',     price: 320, cx: 32, cy: 16, size: 36, art: ['side'] },
  buckethat:  { name: '漁夫帽',   part: 'hat',     price: 200, cx: 32, cy: 20, size: 36, art: ['side'] },
  glasses3d:  { name: '紅藍眼鏡', part: 'glasses', price: 160, cx: 32, cy: 36, size: 28, art: ['side'] },
  tie:        { name: '小領帶',   part: 'other',   price: 150, cx: 32, cy: 50, size: 18, art: ['side'] },
  swimring:   { name: '游泳圈',   part: 'other',   price: 260, cx: 32, cy: 53, size: 44, art: ['side'] },
};
const SCALES = [0.5, 0.75, 1, 1.5, 2]; // 1 倍、2 倍以外可能會糊，改大小時會提醒
// 16 格裡每一格頭的高低差，配件跟著移動
const HEAD_DY = [0, 2, -6, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2];

// 家具目錄。fixed：固定設備，可以搬位置但不能收起；price：百貨公司售價（暫定）
// wall: true＝掛在牆上（不畫地上的影子）；其他都當落地家具
const CATALOG = {
  bed:      { name: '大白的床', type: 'use', action: 'sleep', price: 200, cat: 'bedroom' },
  bed_pink: { name: '丸丸的床', type: 'use', action: 'sleep', price: 200, cat: 'bedroom', hug: true },
  desk:     { name: '工作桌', type: 'use', action: 'work' },
  oven:     { name: '烤箱', type: 'use', action: 'bake', fixed: true },
  fridge:   { name: '冰箱', type: 'use', action: 'feed', fixed: true },
  toilet:   { name: '馬桶', type: 'use', action: 'toilet', fixed: true },
  tub:      { name: '浴缸', type: 'use', action: 'bath', fixed: true, cover: true }, // cover：另有 furn_名字_front.png 遮罩，使用時擋在角色前面
  shower:   { name: '蓮蓬頭', wall: true, type: 'decor', cat: 'bath' },
  bathshelf: { name: '浴室層架', wall: true, type: 'decor', cat: 'bath' },
  rail:     { name: '扶手', wall: true, type: 'decor', cat: 'bath' },
  bubblemat: { name: '浴室地墊', type: 'decor', cat: 'bath', flat: true },
  table:    { name: '餐桌', type: 'use', action: 'feed', fixed: true },
  lamp:     { name: '立燈', type: 'toggle', price: 300, cat: 'electric' },
  speaker:  { name: '喇叭', type: 'music', price: 500, cat: 'electric' },
  plant:    { name: '盆栽', type: 'decor', price: 300, cat: 'living' },
  sofa:     { name: '沙發', type: 'use', action: 'sit', price: 450, cat: 'living' },
  rug:      { name: '地毯', type: 'decor', price: 300, cat: 'living', hug: true },
  shelf:    { name: '書櫃', type: 'decor', price: 400, cat: 'living' },
  teatable: { name: '茶几', type: 'decor', price: 350, cat: 'living' },
  spoolsofa: { name: '線軸沙發', type: 'use', action: 'sit', cat: 'living' },
  cushion: { name: '坐墊', type: 'use', action: 'sit', price: 200, cat: 'living' },
  towel: { name: '毛巾架', wall: true, type: 'decor', price: 200, cat: 'bath' },
  bathmat: { name: '踏腳墊', type: 'decor', price: 150, cat: 'bath' },
  basket: { name: '洗衣籃', type: 'decor', price: 220, cat: 'bath' },
  // 固定道具的新款（skinOf＝換的是哪一件的外觀）：買了才能在布置房間裡替換
  oven_mint: { name: '薄荷烤箱', price: 900, cat: 'kitchen', skinOf: 'oven' },
  fridge_peach: { name: '蜜桃冰箱', price: 1200, cat: 'kitchen', skinOf: 'fridge' },
  toilet_pink: { name: '櫻花馬桶', price: 700, cat: 'bath', skinOf: 'toilet' },
  table_cream: { name: '白腳圓桌', price: 600, cat: 'living', skinOf: 'table' },
  mirror: { name: '立鏡', type: 'decor', price: 320, cat: 'bath' },
  closet: { name: '換裝飾', type: 'decor', price: 500, cat: 'bedroom' },
  clock: { name: '掛鐘', wall: true, type: 'decor', price: 180, cat: 'bedroom' },
  nightstand: { name: '床頭櫃', type: 'decor', price: 300, cat: 'bedroom' },
  vase: { name: '花瓶', type: 'decor', price: 160, cat: 'bedroom' },
  stool: { name: '圓凳', type: 'use', action: 'sit', price: 180, cat: 'kitchen' },
  jarrack: { name: '調味架', wall: true, type: 'decor', price: 240, cat: 'kitchen' },
  bin: { name: '垃圾桶', type: 'decor', price: 120, cat: 'kitchen' },
  tv: { name: '電視', type: 'tv', price: 800, cat: 'electric' },
  fan: { name: '電風扇', type: 'decor', price: 300, cat: 'electric' },
  microwave: { name: '微波爐', type: 'decor', price: 450, cat: 'electric' },
  bed_wood:  { name: '原木床', type: 'use', action: 'sleep', price: 450, cat: 'bedroom' },
  bed_cloud: { name: '雲朵床', type: 'use', action: 'sleep', price: 700, cat: 'bedroom' },
  dorayaki: { name: '丸鑼燒軟墊', type: 'use', action: 'sit', price: 320, cat: 'living', hug: true },
  pudding: { name: '大布丁', type: 'decor', price: 360, cat: 'kitchen' },
  crate: { name: '小木箱', type: 'use', action: 'sit', price: 240, cat: 'living' },
  easel: { name: '畫架', type: 'decor', price: 380, cat: 'bedroom' },
  mug: { name: '星星大馬克杯', type: 'decor', price: 280, cat: 'kitchen' },
  corncan: { name: '玉米罐頭椅', type: 'use', action: 'sit', price: 300, cat: 'living' },
  kotatsu: { name: '橘子暖桌', type: 'decor', price: 680, cat: 'living' },
  pumpkin: { name: '南瓜燈', type: 'decor', price: 340, cat: 'bedroom' },
  starmobile: { name: '星月吊飾', wall: true, type: 'decor', price: 260, cat: 'bedroom' },
  barrel: { name: '小木桶', type: 'decor', price: 280, cat: 'kitchen' },
  candyjar: { name: '糖果罐', type: 'decor', price: 240, cat: 'kitchen' },
};
const TOYS = {
  ball:   { name: '皮球', price: 0 },
  plush:  { name: '小熊娃娃', price: 200 },
  blocks: { name: '積木', price: 150 },
  yoyo:   { name: '溜溜球', price: 120 },
  kite:   { name: '風箏', price: 250 },
  paperplane: { name: '紙飛機', price: 100 },
  wand:   { name: '星星魔法棒', price: 300 },
  mic:    { name: '麥克風', price: 280 },
  fishrod: { name: '小釣竿', price: 220 },
  ukulele: { name: '烏克麗麗', price: 350 },
  bubbles: { name: '泡泡棒', price: 130 },
};

// 這些家具可以睡覺。角色房間裡至少要有一張才能睡
const BEDS = ['bed', 'bed_pink', 'bed_wood', 'bed_cloud'];

// 房間背景。price 0 是原本的牆，一開始就有。臥室分成大白房、丸丸房兩套。
const PAPERS = {
  living_cream: { name: '奶油條紋', room: 'living', cat: 'living', file: 'bg_living.png', price: 0 },
  living_mint:  { name: '薄荷綠',   room: 'living', cat: 'living', file: 'bg_living_mint.png', price: 280 },
  living_peach: { name: '蜜桃粉',   room: 'living', cat: 'living', file: 'bg_living_peach.png', price: 280 },
  bath_aqua:    { name: '泡泡藍', room: 'bath',   cat: 'bath',   file: 'bg_bath.png', price: 0 },
  bath_mint:    { name: '薄荷綠', room: 'bath',   cat: 'bath',   file: 'bg_bath_mint.png', price: 320 },
  bath_peach:   { name: '蜜桃粉', room: 'bath',   cat: 'bath',   file: 'bg_bath_peach.png', price: 320 },
  studio_blue:  { name: '大白房・水藍條紋', room: 'studio', cat: 'bedroom', file: 'bg_daibai_room.png', price: 0 },
  studio_cream: { name: '大白房・奶油條紋', room: 'studio', cat: 'bedroom', file: 'bg_daibai_room_cream.png', price: 280 },
  studio_mint:  { name: '大白房・薄荷綠',   room: 'studio', cat: 'bedroom', file: 'bg_daibai_room_mint.png', price: 280 },
  bakery_pink:  { name: '丸丸房・米黃條紋', room: 'bakery', cat: 'bedroom', file: 'bg_maru_room.png', price: 0 },
  bakery_cream: { name: '丸丸房・奶油條紋', room: 'bakery', cat: 'bedroom', file: 'bg_maru_room_cream.png', price: 280 },
  bakery_mint:  { name: '丸丸房・薄荷綠',   room: 'bakery', cat: 'bedroom', file: 'bg_maru_room_mint.png', price: 280 },
  kitchen_mint: { name: '薄荷綠',   room: 'kitchen', cat: 'kitchen', file: 'bg_kitchen.png', price: 0 },
  kitchen_cream:{ name: '奶油磁磚', room: 'kitchen', cat: 'kitchen', file: 'bg_kitchen_cream.png', price: 280 },
  kitchen_peach:{ name: '蜜桃磁磚', room: 'kitchen', cat: 'kitchen', file: 'bg_kitchen_peach.png', price: 280 },
};
const PAPER_HOME = { living: 'living_cream', bath: 'bath_aqua', studio: 'studio_blue', bakery: 'bakery_pink', kitchen: 'kitchen_mint' };
