// ---------- 所有台詞（要改、要加都在這個檔） ----------
// 大白：溫和、會煮飯；丸丸：活潑、到處打工。一句最多 9 個字，不指著另一隻說話。
const L = (daibai, maru) => ({ daibai: daibai.split('|'), maru: maru.split('|') });

// 指數低（2 很急、1 有一點）
const NEED_LINES = {
  full2: L('肚子扁扁的……|肚子餓了～|餓到軟軟的|肚肚在唱歌|好想吃熱的', '肚肚餓餓～|要開飯了！|餓到不想動|玉米玉米……|什麼都想吃'),
  full1: L('有一點點餓|想吃小點心|要開飯了嗎|嘴巴饞饞的|糰子在哪呢', '咕嚕咕嚕～|有沒有點心呀|想咬一口|晚點吃什麼呢|聞到香香了'),
  clean2: L('想洗香香～|身上黏嗒嗒|變成小髒髒了|想泡熱水澡|癢癢的～', '要洗澡啦|黏嗒嗒～|我臭臭的嗎|變髒髒雞了|想噗通泡澡'),
  clean1: L('洗個臉吧|想梳梳毛|沾到麵粉啦|毛毛亂亂的', '有點髒髒的|想沖沖水|手手沾到漆|毛毛翹起來了'),
  toilet2: L('憋不住啦！|廁所廁所！|快快快～|要來不及了', '忍不住啦！|借過借過～|廁所在哪呀|嗚～好急'),
  toilet1: L('想上廁所了|先去一下下|肚肚怪怪的|等等去廁所', '想上廁所……|等我一下下|有點坐不住|先去廁所喔'),
  sleep2: L('眼睛睜不開|好睏好睏……|想睡了|站著也能睡', '眼皮重重～|要睡著啦|想鑽被窩|呼……沒睡喔'),
  sleep1: L('打個呵欠～|有點睏睏的|想瞇一下下|枕頭在叫我', '哈啊～|想睡午覺|腦袋暈呼呼|想念軟軟的窩'),
  mood2: L('沒精神……|嗚嗚懶懶的|心裡悶悶的|想要抱抱', '悶悶的啦|不想動動|心情灰灰的|嗚嗚……'),
  mood1: L('有點無聊耶|想開心一下|找點事做吧|想聽首歌', '無聊無聊～|想出去走走|陪我玩嘛|想吃甜甜的'),
  tired2: L('累累了……|想躺一下下|手沒力了|今天先這樣', '腿好痠喔|今天收工啦|一點力都沒了|累到走不動了'),
  tired1: L('有一點累|歇一下下|慢慢來就好|喝口水', '活力剩一半了|喘一口氣|先坐五分鐘|想吃點心補補'),
};
// 指數很高時偶爾說
const GOOD_LINES = {
  full: L('吃飽飽啦～|肚肚暖暖的|剛剛好飽|吃不下囉', '飽飽的～|好滿足喔|肚肚圓圓的|還吃得下甜點'),
  mood: L('開開心心～|今天好舒服|想哼哼歌|今天好順利', '心情好好喔|超有精神！|想蹦一下|今天超棒'),
  clean: L('香噴噴～|毛毛蓬蓬的|清清爽爽', '滑溜溜的～|毛毛好好摸|蓬蓬的耶'),
  sleep: L('睡飽飽了|精神好好喔', '睡得超香！|現在很清醒喔'),
};
// 隨時都能說的碎念（和地點無關）
const IDLE_LINES = L('冰箱在叫我|今天想做布丁|哼哼～|襪子少一隻|糖罐又空了|雲像不像麻糬|想學新料理|晚餐加道菜吧|剛剛要做什麼|深呼吸一下|鑰匙放哪了|今天適合煮湯|待會泡杯茶',
  '啦啦啦～|我今天很能幹|撿到一顆扣子|想到好點子了|嘿嘿嘿|想吃玉米了|打工要加油|存錢買大布丁|我是模範員工|今天會中獎嗎|地上亮亮的耶');
// 地點。any 隨時可說、day 只在白天、night 只在晚上
const PLACE_LINES = {
  living: { any: L('茶几擦擦吧|遙控器呢|抱枕拍鬆鬆|地板涼涼的', '沙發是我的|下班就想躺|要躺哪裡呢|零食藏哪了'), day: L('陽光跑進來了', '今天好亮喔'), night: L('燈光暖暖的', '晚上好舒服～') },
  kitchen: { any: L('今天煮什麼好|看看冰箱吧|調味料還夠|鍋子洗好了|想試新口味', '聞起來好香|有點心嗎|偷看冰箱～|烤箱好熱|試吃交給我'), day: L('來備料囉', '午餐吃什麼呢'), night: L('宵夜做什麼呢', '想吃宵夜') },
  bath: { any: L('毛巾摺好了|鏡子霧霧的|地板滑溜溜|熱水準備好囉', '泡泡放哪裡呀|水聲好好聽|鏡子裡是我耶|小鴨鴨在嗎') },
  studio: { any: L('還是房間舒服|被子曬過了|整理一下書|這裡最放鬆', '進來探險～|床底有寶藏嗎|借坐一下下|這房間好舒服'), night: L('準備鑽被窩', '好想偷睡一下') },
  hall: { any: L('要去哪一間呢|走走消化一下|地板亮晶晶', '走走好了|去哪一間好呢') },
  yard: { any: L('草地軟軟的|深呼吸～|花長得不錯', '踩草好舒服|找找小蟲|動一動～'), day: L('天氣真好呀|曬曬太陽|曬被子剛好', '太陽好暖|雲像雞蛋'), night: L('星星出來了|夜風涼涼的', '月亮圓滾滾|蟲蟲在唱歌') },
  porch: { any: L('今天去哪裡呢|出門囉～|門要鎖好喔', '走吧走吧！|出去玩囉|蹦蹦出門～') },
  mall: { any: L('東西好多喔|慢慢逛～|看看鍋子|錢包收好喔', '這個好可愛|再看看嘛|好想全部帶走|錢包要忍住') },
  market: { any: L('食材好新鮮|買點菜吧|比一下價錢|晚上煮湯好了', '聞起來好香|有沒有點心|玉米在哪裡|我來提籃子') },
  park: { any: L('風好舒服|走走正好|坐一下也好|樹下好涼', '好舒服喔|想追蝴蝶|池塘亮晶晶'), day: L('小鳥在叫～', '花開了耶'), night: L('路燈亮了', '有螢火蟲嗎') },
  diner: { any: L('好香喔～|想吃熱的|偷學一下味道|好多好吃的', '肚肚又叫了|想喝珍奶|選哪個好呢|聞到拉麵了') },
  nursery: { any: L('好多蛋喔|要輕輕的喔|暖暖剛剛好', '好可愛喔|會孵出誰呢|小小聲～') },
  bakery: { any: L('好香的麵包味|麵粉要帶一袋嗎|回家烤點心吧|聞著就暖暖的', '剛出爐的耶|想吃吐司|肚肚叫了|這個麵包好大') },
};
// 時段
const TIME_LINES = {
  morning: L('早安安～|新的一天囉|早餐吃什麼|先喝口水', '早……呼……|再睡一下下|眼睛黏黏的|早起好難喔'),
  noon: L('中午了呢|午餐時間～|吃飽再忙', '午餐！午餐！|肚肚準時叫|中午好想睡'),
  afternoon: L('下午茶時間～|來點點心吧|下午好悠閒', '想喝珍奶～|下午睏睏的|再衝一下！'),
  evening: L('傍晚了呢|晚餐想想看|今天過好快', '天黑了呢|晚餐吃什麼|可以收工了嗎'),
  night: L('晚上靜悄悄|洗完澡再睡|明天煮什麼呢', '晚上好清醒|再玩一下下|數今天的零錢'),
  late: L('很晚了喔|該睡了|明天再忙吧', '還不想睡嘛|偷偷熬一下|夜深深了耶'),
};
// 季節。in 在屋裡、out 在戶外
const SEASON_LINES = {
  spring: { in: L('春天好想睡|做櫻花糰子吧', '春天好睏喔|想吃草莓'), out: L('花好漂亮|春風軟綿綿', '花瓣飄下來了|好想野餐～') },
  summer: { in: L('好熱喔|想喝冰冰的|煮涼麵吧', '熱到融化啦|電風扇救命～|想吃冰棒'), out: L('太陽好大喔|走樹蔭下吧', '蟬好吵喔|要烤熟了啦') },
  autumn: { in: L('來烤地瓜吧|秋天胃口好', '想吃栗子|烤地瓜分我'), out: L('葉子黃黃的|涼涼剛剛好', '踩葉子喀沙喀沙|秋風好舒服') },
  winter: { in: L('想喝熱湯|手冰冰的|來煮火鍋吧', '不想出被窩|縮成一小球|想喝熱可可'), out: L('好冷喔|呼氣白白的', '毛毛都炸開了|冷到抖抖') },
};
// 天氣（之後做天氣才會用到，weatherNow() 回傳 'rain'、'snow'、'cloudy' 就會說）
const WEATHER_LINES = {
  rain: L('下雨了呢|要收衣服啦|雨聲好好聽', '滴滴答答～|下雨不出門|毛毛會濕濕'),
  snow: L('下雪了耶|煮點熱的吧', '是雪耶！|想堆小雪雞'),
  cloudy: L('天空灰灰的|好像要下雨', '雲好厚喔|灰灰的一天'),
};
const weatherNow = () => null;
// 正在做某件事時
const ACT_LINES = {
  eat: L('好好吃～|慢慢嚼嚼|味道剛剛好|再一口', '開動！|太好吃啦|燙燙燙！|最後一口'),
  bath: L('水溫剛剛好|泡澡好舒服|洗洗頭～', '好多泡泡！|洗洗頭！|頭頭搓搓～'),
  sit: L('坐下不想起來|整個放鬆了|沙發黏住我了', '軟綿綿～|再坐五分鐘|坐下就起不來'),
  watch: L('這集好好看|下一集呢', '哇～好精彩|再看一下下'),
  work: L('火候要注意|香味跑出來了', '交給我就對了|快做完啦|今天手感超好|老闆在看嗎'),
};
// 丸丸做小動作時說的（moves.js）
const MOVE_LINES = {
  nod: ['嗯嗯～', '好喔！', '就這麼辦', '沒問題！'],
  tilt: ['嗯？', '咦？', '那是什麼', '是這樣嗎'],
  crawl: ['匍匐前進～', '爬呀爬呀', '我是毛毛蟲', '不要發現我', '偷偷靠近…'],
  doze: ['呼……沒睡喔', '眼皮好重…', '一下下就好', '呼嚕……', '我醒著喔…'],
};
// 點角色時回的話
const TAP_LINES = L('叫我嗎？|嘿嘿|好癢喔|我在喔|摸摸頭', '幹嘛啦～|嘿嘿嘿|我在這裡！|再點一下嘛|被抓到了');
const MUSIC_LINES = L('這首好好聽|跟著哼一下|切菜好搭', '搖搖搖～|打工哼這首|大聲一點嘛');
const CHUBBY_LINES = L('肚肚圓了點|要少吃一點點', '我圓滾滾的|走路有點喘');
const CHICKS_HERE_LINES = L('小雞好有精神|該餵小雞了|腳邊要小心', '小雞跑好快|啾啾叫好可愛|別啄我毛毛');

// 點家具時說的話：先走類型（沙發＝seat），沒對上再用動作／種類猜。
// 某件家具要特別台詞，寫進 FURN_SPECIAL，不要改整類。
const FURN_TAG = {
  bed: 'bed', bed_pink: 'bed', bed_wood: 'bed', bed_cloud: 'bed',
  sofa: 'seat', bigsofa: 'seat', spoolsofa: 'seat', cushion: 'seat', stool: 'seat',
  dorayaki: 'seat', crate: 'seat', corncan: 'seat',
  table: 'table', teatable: 'table', kotatsu: 'table', desk: 'desk', easel: 'desk',
  fridge: 'fridge', oven: 'cooker', microwave: 'cooker', jarrack: 'cooker',
  toilet: 'toilet', tub: 'tub', shower: 'tub',
  bathshelf: 'bathware', rail: 'bathware', towel: 'bathware', bathmat: 'bathware', basket: 'bathware', bubblemat: 'bathware',
  mirror: 'mirror', closet: 'closet', nightstand: 'closet',
  lamp: 'light', pumpkin: 'light', speaker: 'music', tv: 'tv', fan: 'fan',
  plant: 'plant', vase: 'plant', shelf: 'book', rug: 'rug', clock: 'clock', bin: 'bin',
};
const FURN_SPECIAL = {
  // 例：bigsofa: L('黃抱枕露出來了', '這邊坐剛剛好'),
};
const FURN_LINES = {
  bed: L('晚安安～|被窩暖暖的|睡一下下', '撲上去～|軟軟的窩最棒|晚安啦～'),
  seat: L('好舒服|不想起來', '軟綿綿～|再坐五分鐘'),
  table: L('開飯囉～|桌子擦乾淨了', '吃飯囉！|擺得漂亮點'),
  desk: L('零錢放這裡|幫忙收一收', '開工囉！|今天做哪一份'),
  fridge: L('看看有什麼|要補貨囉', '涼涼的～|有沒有布丁'),
  cooker: L('火開小小的|烤得剛剛好', '好香的味道|叮！好了嗎'),
  toilet: L('借用一下下|記得沖水', '不可以偷看|舒服多了～'),
  tub: L('洗洗頭～|毛毛搓泡泡|頭要洗香香', '洗洗頭！|頭頭搓搓～|泡泡戴帽子'),
  bathware: L('摺得整整齊齊|腳踩一踩', '毛巾香香的|擦擦腳'),
  mirror: L('今天氣色好|毛毛梳順了', '我好可愛喔|擺個姿勢！'),
  closet: L('要穿哪個呢|收得很整齊', '換新造型！|帽子放哪了'),
  light: L('亮亮的了|這樣剛剛好', '啪！開燈|亮得暖暖的'),
  music: L('放點音樂吧|小小聲就好', '來跳舞！|換首歌聽嘛'),
  tv: L('看料理節目|別看太近喔', '卡通時間！|再看一集嘛'),
  fan: L('風好涼|吹乾毛毛', '啊～～～|毛毛吹亂了'),
  plant: L('喝點水吧|長新葉子了', '葉子晃晃～|不可以咬'),
  book: L('找本食譜|書放回去', '翻翻漫畫|借一本看看'),
  rug: L('踩起來軟軟的', '在上面滾滾'),
  clock: L('時間過好快|滴答滴答', '幾點了呀|打工要遲到了'),
  bin: L('該倒垃圾了', '丟得超準！'),
  other: L('放這裡好好看|看著很順眼', '摸一下下～|這樣剛剛好'),
};
function furnLineTag(id) {
  const f = CATALOG[id] || {};
  if (f.tag) return f.tag;
  if (FURN_TAG[id]) return FURN_TAG[id];
  if (f.action === 'sit') return 'seat';
  if (f.action === 'sleep') return 'bed';
  if (f.action === 'bath') return 'tub';
  if (f.action === 'toilet') return 'toilet';
  if (f.action === 'work') return 'desk';
  if (f.action === 'bake') return 'cooker';
  if (f.action === 'feed') return id === 'fridge' || String(id).startsWith('fridge') ? 'fridge' : 'table';
  if (f.type === 'music') return 'music';
  if (f.type === 'tv') return 'tv';
  if (f.type === 'toggle') return 'light';
  if (f.cat === 'bath') return 'bathware';
  return 'other';
}

// 跟小雞說話
const TALK = L('今天也乖乖的嗎|要不要吃點心呀|你好軟喔……|有沒有睡飽|有沒有跌倒呀|慢慢吃不急|啾啾～你好|羽毛蓬蓬的',
  '過來讓我抱一下|等一下陪你玩|你好圓喔！|長大一起打工嗎|跟我一起跑|啾啾！啾啾！|別踩我腳腳|偷偷給你零食');
const CHICK_LINES = {
  hungry: ['肚子餓…', '啾…沒力氣', '飯飯呢', '餓餓啾'],
  smelly: ['臭臭的…', '掃一掃啾', '不敢踩下去', '捏鼻子啾'],
  normal: ['啾！', '陪我玩～', '啾啾♪', '最喜歡你了啾', '看我跑！', '摸摸我啾', '有蟲蟲嗎', '今天好開心', '睏睏啾', '抱抱啾'],
};
// 進店時的招呼
const HELLOS = {
  mall: ['歡迎光臨百貨公司！', '今天有新貨喔！', '慢慢逛不用急～'],
  market: ['今天的食材很新鮮喔！', '剛到的菜，看看嘛！', '要買便當嗎？'],
  diner: ['歡迎光臨！想吃點什麼？', '裡面請坐～', '今天拉麵湯很濃喔！'],
  bakery: ['剛出爐的喔～', '今天麵粉很新鮮！', '聞聞看，香不香？'],
  nursery: ['歡迎來到蛋蛋培育屋～', '蛋寶寶都很乖喔～', '說話要小聲一點喔～'],
  park: ['風好舒服～', '公園到了～', '出來透透氣～'],
};

// ---------- 2027-01-02 加量：單人碎念（照房間、時段、季節、日期分開寫） ----------
const addLines = (pool, daibai, maru) => { pool.daibai.push(...daibai.split('|')); pool.maru.push(...maru.split('|')); };
addLines(IDLE_LINES, '抹布晾一下|便當盒洗好了|想學做麵包|窗戶擦亮一點|今天慢慢來|記一下菜單|湯匙排排站|頭上毛翹了',
  '今天領薪水嗎|口袋空空的|我的存錢筒呢|想買新帽子|翻個跟斗！|尾巴搖一搖|我力氣很大喔|撿到漂亮葉子');
addLines(PLACE_LINES.living.any, '窗簾拉一拉|茶泡好了|坐下摺毛巾', '地墊滾一滾|抱枕蓋堡壘|客廳我巡邏');
addLines(PLACE_LINES.kitchen.any, '米要先洗好|圍裙在這裡|嚐一下味道|刀子收好喔|香料排整齊', '我來洗番茄|碗我不會摔|聞聞鍋蓋|幫忙攪一攪|糖可以多放嗎');
addLines(PLACE_LINES.bath.any, '水不要太燙|肥皂變小了|腳踏墊濕了', '浴缸當游泳池|吹泡泡時間|毛巾當披風');
addLines(PLACE_LINES.studio.any, '枕頭拍一拍|食譜看到哪|窗邊曬一曬', '偷翻食譜書|床好像很軟|我不亂動喔');
PLACE_LINES.maruroom = { any: L('這裡好熱鬧|東西好多呀|幫忙收一下', '我的小天地|窩窩最舒服|寶物藏在這|明天穿哪件|存錢筒搖搖'), night: L('燈關小一點', '窩裡滾一滾') };
addLines(PLACE_LINES.hall.any, '欄杆擦一擦|上樓慢慢走', '走廊好長喔|小跑步！');
addLines(PLACE_LINES.yard.any, '香草長高了|澆一點水吧|撿撿落葉', '挖到小石頭|跟著蝴蝶跑|草裡有什麼');
addLines(PLACE_LINES.mall.any, '鍋鏟好亮喔|帳要算一算', '櫥窗亮晶晶|試戴看看嘛');
addLines(PLACE_LINES.market.any, '番茄紅通通|今天蛋不買', '香蕉好大根|我推車車！');
addLines(PLACE_LINES.park.any, '帶水壺了嗎|影子長長的', '我要溜滑梯|葉子船出航');
addLines(PLACE_LINES.diner.any, '湯頭好清甜|學一下擺盤', '菜單看不完|大碗的好了');
addLines(PLACE_LINES.bakery.any, '揉麵很療癒|買條吐司吧', '麵包排排站|想全部聞一遍');
addLines(TIME_LINES.morning, '煮個熱粥吧|窗戶開一下', '我起床啦！|伸個大懶腰');
addLines(TIME_LINES.noon, '午飯簡單吃|飯後洗洗碗', '便當打開啦|吃飽想躺躺');
addLines(TIME_LINES.afternoon, '下午曬曬被|點心烤一盤', '下午好想玩|偷吃一小口');
addLines(TIME_LINES.evening, '晚餐快好了|收衣服囉', '肚子在等飯|今天很努力');
addLines(TIME_LINES.night, '碗都洗好了|寫一下菜單', '尾巴累累的|今天好充實');
addLines(TIME_LINES.late, '燈要關了喔|明早煮稀飯', '眼睛快閉上|再滾一圈就睡');
addLines(SEASON_LINES.spring.in, '春天換薄被', '想摘草莓');
addLines(SEASON_LINES.spring.out, '蝴蝶出來了', '花香香的');
addLines(SEASON_LINES.summer.in, '做個冰涼點心', '地板冰冰的');
addLines(SEASON_LINES.summer.out, '帽子戴好喔', '影子借我躲');
addLines(SEASON_LINES.autumn.in, '燉一鍋南瓜', '南瓜好大顆');
addLines(SEASON_LINES.autumn.out, '撿片紅葉吧', '落葉堆跳跳');
addLines(SEASON_LINES.winter.in, '暖桌收不起來', '我不想離開暖桌');
addLines(SEASON_LINES.winter.out, '圍巾圍好喔', '鼻子冰冰的');
// 日期：星期和幾個固定國曆節日（農曆節日每年不同，還沒做）
const DATE_LINES = {
  monday: L('新的一週囉|菜單重新排', '星期一好睏|打工週開始'),
  friday: L('週五煮好一點|明天不趕時間', '明天放假嗎|週五好開心'),
  weekend: L('假日慢慢煮|來做個甜點', '放假放假！|今天要玩翻'),
  monthStart: L('新的月份了|月曆翻一頁', '這月要存錢|新月份加油'),
  newYear: L('新年快樂～|今年也請多指教', '新年快樂！|今年要長肉肉'),
  fool: L('不要騙我喔', '我會飛了！騙你的'),
  child: L('兒童節快樂', '今天可以耍賴'),
  christmas: L('聖誕快樂～|烤薑餅吧', '襪子掛起來！|想要大禮物'),
  yearEnd: L('今年辛苦了|大掃除囉', '跨年不睡覺！|倒數倒數～'),
};
function dateKeys(d = new Date()) {
  const m = d.getMonth() + 1, day = d.getDate(), w = d.getDay(), keys = [];
  if (w === 1) keys.push('monday');
  if (w === 5) keys.push('friday');
  if (w === 0 || w === 6) keys.push('weekend');
  if (day <= 3 && !(m === 1)) keys.push('monthStart');
  if (m === 1 && day <= 3) keys.push('newYear');
  if (m === 4 && day === 1) keys.push('fool');
  if (m === 4 && day === 4) keys.push('child');
  if (m === 12 && (day === 24 || day === 25)) keys.push('christmas');
  if (m === 12 && day === 31) keys.push('yearEnd');
  return keys;
}
