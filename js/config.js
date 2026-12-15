/* 《滋滋烤肠摊》全部静态配置。数值都集中在这里，方便调整。 */
(function () {
  'use strict';
  window.SZ = window.SZ || {};

  const CONFIG = {
    version: 1,
    title: '滋滋烤肠摊',
    startingCash: 100,
    baseCustomerCap: 4,
    maxStockPerMeal: 40,
    zoneOrder: ['high', 'medium', 'low'],
    baseSlots: { high: 2, medium: 2, low: 1 },
    zones: {
      high: { name: '大火', rate: 12, hint: '快烤', desc: '熟得最快，也最容易过火' },
      medium: { name: '中火', rate: 8, hint: '稳烤', desc: '速度适中，适合看着烤' },
      low: { name: '小火', rate: 5, hint: '保温', desc: '出锅前移到这里，能多争取几秒' }
    },
    doneness: { rawMax: 70, cookedMax: 90, perfectMax: 110, burntAt: 125 },
    qualityInfo: {
      raw: { label: '生', short: '生', deduction: 0, servable: true },
      cooked: { label: '熟了', short: '熟', deduction: 10, servable: true },
      perfect: { label: '金黄', short: '金黄', deduction: 0, servable: true },
      over: { label: '偏焦', short: '偏焦', deduction: 35, servable: true }
    },
    rawServe: {
      // 生肠上桌：不同顾客愿意“将就”的概率不同；博主/评委一定退回。
      acceptChance: { neighbor: 0.45, student: 0.35, office: 0.5, foodie: 0.25, vip: 0, default: 0.4 },
      accepted: { priceRate: 0.4, satisfactionLoss: 45, reputationLoss: 3 },
      rejected: { satisfactionLoss: 20, patienceLoss: 4, reputationLoss: 1 }
    },
    tip: {
      high: { min: 95, rate: 0.2 },
      mid: { min: 75, rate: 0.08 }
    },
    repGain: { perOrder: 2, perfectExtra: 1, vipExtra: 3 },
    closeGrace: 12,
    vipAt: 0.55,
    tutorialTuning: {
      firstArrival: 2.6,
      intervalScale: 1.25,
      patienceScale: 1.25
    },

    levels: [
      { level: 1, xp: 0, name: '新摊开张' },
      { level: 2, xp: 30, name: '街坊常客' },
      { level: 3, xp: 140, name: '小有名气' },
      { level: 4, xp: 320, name: '夜市招牌' },
      { level: 5, xp: 520, name: '传说摊位' }
    ],

    meals: [
      {
        id: 'origin', name: '原味脆肠', short: '原味', cost: 2, price: 5,
        unlockLevel: 1, tag: '稳定基础款', topping: 'sauce',
        desc: '外皮焦香，简简单单的一根好肠。'
      },
      {
        id: 'spicy', name: '香辣脆肠', short: '香辣', cost: 3, price: 6,
        unlockLevel: 2, tag: '香辣过瘾', topping: 'chili',
        desc: '撒上一层辣椒面，越吃越想吃。'
      },
      {
        id: 'cheese', name: '芝士脆肠', short: '芝士', cost: 3, price: 8,
        unlockLevel: 3, tag: '浓郁拉丝', topping: 'cheese',
        desc: '烤化了的芝士裹住脆肠，年轻人很买账。'
      },
      {
        id: 'pepper', name: '黑椒肉肠', short: '黑椒', cost: 4, price: 9,
        unlockLevel: 4, tag: '高单价', topping: 'pepper',
        desc: '黑椒粒越嚼越香，上班族的心头好。'
      },
      {
        id: 'cheeseBomb', name: '爆浆芝士肠', short: '爆浆', cost: 5, price: 11,
        unlockLevel: 5, tag: '后期招牌', topping: 'bomb',
        desc: '一口咬下去，芝士心会流出来。'
      }
    ],

    customerTypes: {
      neighbor: {
        id: 'neighbor', name: '街坊', patience: 45,
        orderCounts: [{ count: 1, weight: 0.6 }, { count: 2, weight: 0.4 }],
        affinity: { origin: 1.2 },
        intro: '不着急，就爱这一口经典味道。'
      },
      student: {
        id: 'student', name: '学生', patience: 28,
        orderCounts: [{ count: 1, weight: 0.8 }, { count: 2, weight: 0.2 }],
        affinity: { spicy: 1.5, cheese: 1.4 },
        intro: '下课铃一响就来了，耐心可不多。'
      },
      office: {
        id: 'office', name: '上班族', patience: 36,
        orderCounts: [{ count: 1, weight: 0.3 }, { count: 2, weight: 0.7 }],
        affinity: { origin: 1.2, pepper: 1.5 },
        intro: '下班路上来两根，扎实管饱。'
      },
      foodie: {
        id: 'foodie', name: '吃货', patience: 40,
        orderCounts: [{ count: 2, weight: 1 }],
        affinity: { origin: 1.0, spicy: 1.2, cheese: 1.2, pepper: 1.2, cheeseBomb: 1.2 },
        intro: '夜宵时间，专门来尝鲜的。'
      },
      vip: {
        id: 'vip', name: '探店博主', patience: 50,
        orderCounts: [{ count: 2, weight: 1 }],
        affinity: {},
        vip: true,
        intro: '镜头已经架好了，火候要漂亮。'
      }
    },

    locations: [
      {
        id: 'community', name: '小区门口', subtitle: '烟火气，从第一根开始',
        blurb: '街坊们下班路过，最爱一根经典原味。节奏慢，正适合熟悉火候。',
        days: 5, duration: 75, fee: 10,
        trafficCurve: [6, 9, 7, 7, 9],
        typeWeights: { neighbor: 0.7, office: 0.3 },
        flavorWeights: { origin: 60, spicy: 25, cheese: 10, pepper: 5, cheeseBomb: 0 },
        eventPool: ['rain', 'cold', 'communityNight'],
        firstEvents: ['rain', 'cold', 'communityNight'],
        orderCaps: [1, 2, 2, 2, 2],
        arrival: [6.0, 7.8],
        vipName: '探店博主',
        dayFocus: [
          '把一根肠烤到金黄，完成第一单。',
          '试试用小火保温：金黄后移过去，能多放几秒。',
          '盯着火候条，别让烤肠走进偏焦区。',
          '客人变多了，先看订单，再决定先烤哪一根。',
          '压轴客人来了，尽量让两根都金黄。'
        ]
      },
      {
        id: 'school', name: '学校后街', subtitle: '下课铃一响，手速就要跟上',
        blurb: '学生们来得快、走得也快，订单密集。别让他们等太久。',
        days: 5, duration: 90, fee: 25,
        trafficCurve: [9, 9, 11, 16, 12],
        typeWeights: { student: 0.6, neighbor: 0.25, office: 0.15 },
        flavorWeights: { origin: 35, spicy: 35, cheese: 25, pepper: 5, cheeseBomb: 0 },
        eventPool: ['rain', 'schoolRush', 'priceRise', 'blogger'],
        firstEvents: ['schoolRush', 'priceRise', 'rain'],
        arrival: [4.9, 6.5],
        vipName: '探店博主',
        dayFocus: [
          '学生耐心短，先给最着急的客人做。',
          '放学潮来了：同口味的多根可以一起烤。',
          '食材涨价，今天备货别太贪心。',
          '雨天也有雨天的卖法：先看客流，再备货。',
          '压轴客人来探店，金黄出餐最重要。'
        ]
      },
      {
        id: 'riverside', name: '江畔夜市', subtitle: '灯一亮，夜生活才刚开始',
        blurb: '夜宵高峰来了，大单变多，口味也更挑。备货要更大胆。',
        days: 5, duration: 105, fee: 40,
        trafficCurve: [11, 16, 12, 11, 14],
        typeWeights: { foodie: 0.4, office: 0.35, neighbor: 0.25 },
        flavorWeights: { origin: 25, spicy: 30, cheese: 20, pepper: 20, cheeseBomb: 5 },
        eventPool: ['cold', 'rain', 'payday', 'nightMarket', 'blogger'],
        firstEvents: ['rain', 'payday', 'nightMarket'],
        arrival: [5.2, 6.9],
        vipName: '探店博主',
        dayFocus: [
          '夜宵大单变多，先把烤炉排满再出餐。',
          '先看今日预告，再决定备多少根，稳一点。',
          '发薪日的上班族多，大单会更集中。',
          '夜市促销，提前备足最受欢迎的香辣。',
          '压轴客人来了，稳住，别慌。'
        ]
      },
      {
        id: 'festival', name: '金秋美食节', subtitle: '整条街最香的那个摊，就是你',
        blurb: '终局大考。客流量、口味和期待都来到最高点，别忘了备足货。',
        days: 5, duration: 120, fee: 60,
        trafficCurve: [13, 12, 15, 13, 16],
        typeWeights: { neighbor: 0.25, student: 0.2, office: 0.25, foodie: 0.3 },
        flavorWeights: { origin: 20, spicy: 25, cheese: 25, pepper: 20, cheeseBomb: 10 },
        eventPool: ['cold', 'payday', 'nightMarket', 'priceRise', 'blogger'],
        firstEvents: ['cold', 'priceRise', 'nightMarket'],
        arrival: [4.8, 6.4],
        vipName: '美食节评委',
        dayFocus: [
          '美食节开场，先按推荐备货，稳稳来。',
          '降温天，香辣口味会更受欢迎。',
          '食材涨价，记得留一点现金周转。',
          '夜市促销，客流高峰来了。',
          '最后一天，把最好的火候拿出来。'
        ]
      }
    ],

    events: {
      sunny: {
        id: 'sunny', name: '晴天', icon: 'sunny',
        text: '没有额外影响，稳稳出摊。', traffic: 1, typeMods: {}, flavorMods: {}, costMod: 1, vip: false
      },
      rain: {
        id: 'rain', name: '小雨', icon: 'rain',
        text: '客流减少 25%。有防雨棚可抵消。', traffic: 0.75, negatedBy: 'awning',
        typeMods: {}, flavorMods: {}, costMod: 1, vip: false
      },
      cold: {
        id: 'cold', name: '降温', icon: 'cold',
        text: '客流增加 15%，大家更想吃点香辣的。', traffic: 1.15,
        typeMods: {}, flavorMods: { spicy: 1.4 }, costMod: 1, vip: false
      },
      communityNight: {
        id: 'communityNight', name: '社区纳凉晚会', icon: 'communityNight',
        text: '楼下热闹起来了，客流增加 25%。', traffic: 1.25,
        typeMods: {}, flavorMods: {}, costMod: 1, vip: false
      },
      schoolRush: {
        id: 'schoolRush', name: '放学潮', icon: 'schoolRush',
        text: '学生变多了，客流增加 15%，耐心的弦要绷紧。', traffic: 1.15,
        typeMods: { student: 1.5 }, flavorMods: {}, costMod: 1, vip: false
      },
      payday: {
        id: 'payday', name: '发薪日', icon: 'payday',
        text: '上班族钱包鼓了，客流增加 15%，大单更多。', traffic: 1.15,
        typeMods: { office: 1.4 }, flavorMods: {}, costMod: 1, vip: false
      },
      nightMarket: {
        id: 'nightMarket', name: '夜市促销', icon: 'nightMarket',
        text: '夜市搞活动，客流增加 25%。', traffic: 1.25,
        typeMods: {}, flavorMods: {}, costMod: 1, vip: false
      },
      priceRise: {
        id: 'priceRise', name: '食材涨价', icon: 'priceRise',
        text: '今天的生肠进价上涨 25%。', traffic: 1,
        typeMods: {}, flavorMods: {}, costMod: 1.25, vip: false
      },
      blogger: {
        id: 'blogger', name: '探店博主', icon: 'blogger',
        text: '今天会来一位探店的博主。完美出餐，小费翻倍！', traffic: 1,
        typeMods: {}, flavorMods: {}, costMod: 1, vip: true
      },
      vip: {
        id: 'vip', name: '压轴客人', icon: 'star', special: true,
        text: '压轴客人来了！把最好的火候拿出来。', traffic: 1,
        typeMods: {}, flavorMods: {}, costMod: 1, vip: true
      }
    },

    upgrades: [
      {
        id: 'grill1', name: '加长烤炉 I', glyph: '炉', cost: 80, level: 2,
        desc: '小火烤位 +1，烤位总数 5 → 6。',
        detail: '多一个保温位置，忙起来时能多喘一口气。'
      },
      {
        id: 'bench', name: '等位长凳', glyph: '凳', cost: 100, level: 2,
        desc: '同时接待顾客 +1，4 → 5 位。',
        detail: '门口多摆一条长凳，客人不用挤在摊前。'
      },
      {
        id: 'awning', name: '防雨棚', glyph: '棚', cost: 90, level: 2,
        desc: '忽略“小雨”带来的客流下降。',
        detail: '下雨也能照常出摊，备货不用再缩手缩脚。'
      },
      {
        id: 'fridge', name: '冷藏箱', glyph: '箱', cost: 100, level: 2,
        desc: '未售出生肠回收率 50% → 100%。',
        detail: '卖不完也不心疼，进货可以更大胆一点。'
      },
      {
        id: 'grill2', name: '加长烤炉 II', glyph: '炉', cost: 160, level: 3,
        desc: '大火烤位 +1，烤位总数 6 → 7。',
        detail: '猛火位置更充足，出餐速度再上一档。'
      },
      {
        id: 'thermo', name: '恒温烤盘', glyph: '温', cost: 220, level: 3,
        desc: '小火位上的烤肠进入金黄区后不再变熟。',
        detail: '把烤到金黄的肠放进小火位，就能放心暂存。'
      },
      {
        id: 'neon', name: '霓虹招牌', glyph: '灯', cost: 150, level: 3,
        desc: '小费 ×1.5。',
        detail: '招牌一亮，整条街都知道你家烤肠香。'
      },
      {
        id: 'patience', name: '排队引导牌', glyph: '牌', cost: 180, level: 4,
        desc: '顾客耐心 +15%。',
        detail: '把队伍引导好，客人等得也更安心。'
      }
    ],

    endings: [
      { grade: 'S', min: 18, title: '美食街传奇', line: '你的摊位成了整条街的坐标。有人专程赶来，只为这一口刚好的金黄。' },
      { grade: 'A', min: 15, title: '夜市招牌', line: '提起夜市，大家总会先想到你的烤肠摊。炭火一升，香气就是最好的招牌。' },
      { grade: 'B', min: 12, title: '小有名气', line: '街坊们已经记住了你的名字。再练练火候，下一个招牌就是你。' },
      { grade: 'C', min: 0, title: '还在滋滋作响', line: '摊子还亮着，炭火也没灭。明天早点出摊，把火候再磨一磨。' }
    ],

    defaultSettings: {
      soundOn: true,
      musicOn: true,
      sfxVolume: 0.7,
      musicVolume: 0.4,
      reduceMotion: false
    },

    quips: {
      vip: ['镜头对准了烤炉，也对准了你的好手艺。', '博主走的时候，回头又看了一眼你的炭火。'],
      walkout: ['有客人没等到，叹着气走了。下次手再快一点。', '香味留住了人，耐心却没留住。'],
      burnt: ['烤糊的烟蹿起来，隔壁摊都替你心疼。', '火太旺了，有一根肠悄悄变成了炭。'],
      rawRejected: ['生肠被客人退了回来，场面一度有点尴尬。', '“这还没熟呢。”客人把生肠放回台面，耐心也少了一截。'],
      rawAccepted: ['有人把生肠收下了，但付钱时脸色不太好看。', '生肠勉强卖出去了，只是这单赚得少、口碑也受了点伤。'],
      perfect: ['今天的手感像被炭火开了光，金黄得刚刚好。', '每根肠都烤得油亮，客人接过去时眼睛都亮了。'],
      normal: ['炭火不熄，生意慢慢旺起来。', '忙归忙，摊子还稳稳地摆着。']
    }
  };

  window.SZ.CONFIG = CONFIG;
})();
