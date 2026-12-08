/* 本地搭配。所有建议均引用调用方传入的单品。 */
(function (root) {
  'use strict';

  const categories = ['上装', '下装', '外套', '连衣裙', '鞋履', '配饰'];
  const categoryPatterns = {
    上装: /上装|上衣|衬衫|衬衣|毛衣|卫衣|针织衫|T恤|t-shirt|top/i,
    下装: /下装|裤|半身裙|短裙|牛仔|trousers|jeans/i,
    外套: /外套|夹克|大衣|风衣|羽绒|西装上衣|jacket|coat/i,
    连衣裙: /连衣裙|连身裙|礼服裙|洋装|dress/i,
    鞋履: /鞋|靴|凉拖|sneakers|shoes/i,
    配饰: /配饰|围巾|腰带|帽子|包包|提包|首饰|耳环|领带|accessor/i,
  };

  // 场合与穿衣风格分别识别。「运动鞋」本身不会把会面改为运动。
  const scenes = [
    {
      name: '商务会面',
      key: 'work',
      detect:
        /见.{0,4}客户|见客|客户.{0,4}(会面|开会|拜访|会议)|拜访.{0,3}(合作|客户)|商务|甲方|乙方|面试|汇报|谈判|签约|商务宴请|client|interview|business meeting/i,
      tags: /通勤|极简|优雅|商务|正式|西装|西裤|衬衫|直筒|乐福|牛津|便鞋|皮鞋|风衣|大衣|loafer/i,
      avoid: /拖鞋|睡衣|沙滩裤|泳装|瑜伽|球衣|人字拖|破洞|跑步短裤/,
    },
    {
      name: '运动健身',
      detect:
        /运动(?!鞋|风|装|裤|衫|服|外套|背心)|跑步|健身|骑行|打球|球场|训练|瑜伽|workout|jogging|gym/i,
      tags: /运动|透气|弹力|速干|跑鞋|球鞋|训练|卫衣|T恤|休闲裤|sneaker/i,
      avoid: /西装|西裤|皮鞋|乐福|高跟|凉鞋|拖鞋|靴|衬衫|牛仔|裙|羊毛|长大衣/,
    },
    {
      name: '户外出游',
      key: 'travel',
      detect:
        /旅行|旅游|出游|去玩|出去玩|游玩|出门玩|郊游|徒步|爬山|登山|公园|散步|海边|露营|户外|度假|city\s?walk|travel|hiking|trip/i,
      tags: /休闲|运动|宽松|透气|棉|牛仔|防水|轻便|运动鞋|平底|帆布|防滑|双肩|sneaker/i,
      avoid: /睡衣|泳装/,
    },
    {
      name: '日常通勤',
      key: 'work',
      detect:
        /通勤|上班|办公|工作(?!装|裤|服|室|人员|感)|办公室|开会|office|commut|going to work/i,
      tags: /通勤|极简|合身|衬衫|西裤|直筒|开衫|乐福|小白鞋|便鞋|西装|针织|风衣|loafer/i,
      avoid: /睡衣|泳装|沙滩裤|人字拖/,
    },
    {
      name: '家庭日常',
      key: 'home',
      detect:
        /居家|宅家|在家|家庭|一家人|家里(?:吃饭|休息|做饭|过周末)|在家里|和家人|陪家人|家人来访|home|family/i,
      tags: /居家|针织|柔软|宽松|松紧腰|平底|便鞋|穆勒|拖鞋|休闲/i,
    },
    {
      name: '休闲出街',
      key: 'leisure',
      detect:
        /逛街|逛店|逛展|看展|美术馆|博物馆|唱片店|咖啡[馆店]|出街|逛市集|休闲(?:场景|场合|穿搭|活动|出游|装扮|造型|一下|放松|日)|周末(?:休闲|放松)|休闲$|hanging out|leisure/i,
      tags: /休闲|街头|复古|牛仔|皮夹克|德比|球鞋|运动鞋|宽松|平底/i,
    },
    {
      name: '聚会活动',
      detect:
        /活动|宴会|晚宴|聚会|婚礼|派对|酒会|庆典|典礼|音乐会|演出|看展|约会|聚餐|party|wedding|event|dinner|date night/i,
      tags: /优雅|复古|正式|丝|西装|衬衫|连衣裙|针织|乐福|皮鞋|短靴|首饰|大衣|便鞋/i,
      avoid: /睡衣|泳装|人字拖|健身短裤/,
    },
    {
      name: '日常休闲',
      detect: /日常|日常休闲|周末宅家|宅家|居家|casual day/i,
      tags: /休闲|极简|棉|牛仔|针织|T恤|平底|便鞋/i,
    },
  ];
  const everyday = scenes[scenes.length - 1];

  // 同义词用于识别用户自然语言与衣物上已登记的标签。
  const concepts = {
    黑色: ['黑', 'black'],
    白色: ['白', 'white'],
    灰色: ['灰', 'grey', 'gray'],
    银色: ['银', 'silver'],
    米色: [
      '米色',
      '米白',
      '燕麦',
      '杏色',
      '卡其',
      '沙色',
      'beige',
      'khaki',
      'sand',
    ],
    蓝色: ['蓝', '靛', 'blue', 'navy'],
    棕色: ['棕', '咖啡', '咖色', '褐', '驼', '焦糖', 'brown'],
    绿色: ['绿', 'green', '橄榄'],
    红色: ['红', 'red'],
    粉色: ['粉', 'pink'],
    紫色: ['紫', 'purple'],
    黄色: ['黄', 'yellow'],
    橙色: ['橙', 'orange'],
    极简: ['极简', '简约', '简洁', '干净利落', 'minimal'],
    休闲: ['休闲', '随性', '随意', 'casual'],
    通勤: ['通勤', '商务', '办公室', 'office'],
    运动: ['运动风', '运动感', '运动款', '运动', 'sport'],
    复古: ['复古', 'vintage'],
    优雅: ['优雅', '精致', 'elegant'],
    街头: ['街头', 'street'],
    宽松: ['宽松', '松弛', 'oversize', '宽版', '宽大'],
    修身: ['修身', '贴身', '紧身', 'slim'],
    合身: ['合身', '合体', '常规版型', 'regular fit'],
    裙装: ['裙', 'dress', 'skirt'],
    裤装: [
      '裤子',
      '裤装',
      '长裤',
      '西裤',
      '短裤',
      '裤',
      'pants',
      'trousers',
      'jeans',
    ],
    牛仔: ['牛仔', '丹宁', 'denim', 'jeans'],
    短裤: ['短裤', 'shorts'],
    长裤: ['长裤', '西裤', '牛仔长裤', 'trousers'],
    短袖: ['短袖'],
    长袖: ['长袖'],
    衬衫: ['衬衫', '衬衣', 'shirt'],
    T恤: ['t恤', 't-shirt', 'tee'],
    高跟: ['高跟', '细跟', '猫跟', 'heels'],
    平底: ['平底', 'flat shoes'],
    运动鞋: ['运动鞋', '跑鞋', '球鞋', 'sneakers'],
    皮鞋: ['皮鞋', '德比鞋', 'oxfords'],
    皮衣: ['皮衣', '皮夹克', '皮革夹克', '皮外套'],
    凉鞋: ['凉鞋', '露趾鞋', 'sandals'],
    靴子: ['靴', 'boots'],
    外套: ['外套', '大衣', '夹克', '风衣', '羽绒', 'jacket', 'coat'],
    羊毛: ['羊毛', 'wool'],
    真皮: ['真皮', 'leather'],
    印花: ['印花', '花哨', '花纹', '碎花', 'print'],
    无袖: ['无袖', '吊带', '背心'],
    连帽: ['连帽', '帽衫'],
  };
  const colors = [
    '黑色',
    '白色',
    '灰色',
    '银色',
    '米色',
    '蓝色',
    '棕色',
    '绿色',
    '红色',
    '粉色',
    '紫色',
    '黄色',
    '橙色',
  ];
  const styles = ['极简', '休闲', '通勤', '运动', '复古', '优雅', '街头'];
  const fits = ['宽松', '修身', '合身'];
  const colorFamily = new Set(['黑色', '白色', '灰色', '银色', '米色', '棕色']);
  const walkingShoes =
    /平底|运动鞋|跑鞋|步行鞋|便鞋|球鞋|乐福|帆布鞋|健步|低跟|sneaker/i;
  const formal =
    /西装|西裤|衬衫|皮鞋|乐福|牛津|便鞋|大衣|正式|通勤|商务|优雅|风衣/;
  const warm = /保暖|羽绒|抓绒|羊毛|加绒|厚款|毛衣|大衣|冬/;
  const airy = /薄款|透气|亚麻|短袖|速干|轻薄|夏/;
  const rainproof = /防水|防泼|防雨|快干|速干|防滑|雨靴|冲锋衣/;
  const patternEscape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const asText = (v) =>
    (Array.isArray(v) ? v.join('、') : String(v ?? '')).toLowerCase();
  const hasAlias = (value, alias) => {
    if (/^[a-z][a-z -]+$/i.test(alias))
      return new RegExp('\\b' + patternEscape(alias) + 's?\\b', 'i').test(
        value,
      );
    return value.includes(alias.toLowerCase());
  };
  const matchConcept = (value, key) =>
    (concepts[key] || [key]).some((alias) => hasAlias(value, alias));
  function conceptKeys(value, keys = Object.keys(concepts)) {
    return keys.filter((k) => matchConcept(value, k));
  }
  function desc(item) {
    return [
      item.name,
      item.color,
      item.category,
      item.styles,
      item.season,
      item.fit,
      item.notes,
    ]
      .map(asText)
      .join(' ');
  }
  // 只把否定标记后面、下一个转折之前的内容视作禁忌。
  function splitRequest(text) {
    let avoid = [];
    const request = asText(text).replace(
      /(?:不(?:想|用|必|要)?|别)(?:再)?(?:更换|替换|换掉|换|动)/g,
      '保留',
    );
    const positive = request.replace(
      /(?:不太喜欢|不喜欢|不想(?:要|穿|选|用|戴|搭)?|暂时不穿|别(?:再)?(?:给我)?(?:选|挑|穿|用|搭|戴)?|不要|不能穿|不适合穿|不考虑|不穿|不选|不戴|不用|避开|避免|排除|拒绝|不爱|no\s+|without\s+|avoid\s+)(.+?)(?=[，。！？；,;.!?\n]|但|不过|改(?:成|穿|为)|换(?:成|一|件|双|条|个)|而是|想(?:穿|要|走)|只(?:穿|要)|最好|偏好|喜欢|希望|需要|$)/gi,
      (_, part) => {
        avoid.push(part.trim());
        return ' ';
      },
    );
    return { avoid, positive };
  }
  function sceneOf(text) {
    const current = asText(text)
      .replace(
        /(?:不去|取消)(?:了)?[^，,。；;]*?(?=[，,。；;]|改成|改为|改去|而是|$)/g,
        ' ',
      )
      .split(/改成(?:去)?|改为(?:去)?|改去/)
      .pop();
    const positive = splitRequest(current).positive.trim();
    return scenes.find((s) => s.name === positive || s.detect.test(positive));
  }
  function recentContext(history, input, semanticText) {
    const previous = Array.isArray(history) ? history : [];
    const previousAssistant = [...previous]
      .reverse()
      .find((m) => m && (m.role === 'assistant' || m.role === 'stylist'));
    const semanticScene =
      scenes.find((s) => semanticText.includes(s.name)) ||
      sceneOf(semanticText);
    const edit =
      previous.length > 0 &&
      /换|替换|固定|保留|舒服点|宽松点|不要|不穿|只穿/.test(input);
    const direct =
      sceneOf(input) ||
      (!edit && semanticScene !== everyday ? semanticScene : null);
    let pastScene;
    const userTurns = [];
    // 只继承同一场合内用户自己给出的条件，助手回复中的单品名称不能变成偏好。
    for (let i = previous.length - 1; i >= 0; i--) {
      const h = previous[i];
      if (!h || h.role !== 'user') continue;
      const message = asText(h.text ?? h.content);
      if (i === previous.length - 1 && message === input) continue;
      const named = sceneOf(message);
      if (direct && named && named.name !== direct.name) {
        userTurns.length = 0;
        break;
      }
      userTurns.unshift(message);
      if (named) {
        pastScene = named;
        break;
      }
    }
    if (
      direct &&
      previousAssistant?.intent &&
      previousAssistant.intent !== direct.name &&
      !pastScene
    )
      userTurns.length = 0;
    const previousIntent = scenes.find(
      (s) => s.name === previousAssistant?.intent,
    );
    const previousLookScene =
      previousAssistant?.sceneKey &&
      scenes.find((s) => s.key === previousAssistant.sceneKey);
    const scene =
      direct ||
      pastScene ||
      previousLookScene ||
      previousIntent ||
      semanticScene ||
      everyday;
    return {
      scene,
      turns: [...userTurns, input],
      previousIds: (previousAssistant?.ids || []).map(String),
    };
  }
  function sceneKey({
    text = '',
    intent = '',
    history = [],
    semanticText = '',
  } = {}) {
    return (
      recentContext(history, asText(text), asText(semanticText || intent)).scene
        .key || ''
    );
  }
  function temperature(text) {
    const m = text.match(
      /(?:零下\s*(\d{1,2})|(-?\d{1,2}))\s*(?:℃|摄氏度|度|°c|degrees?)/i,
    );
    if (m) return m[1] ? -Number(m[1]) : Number(m[2]);
    const cn = text.match(
      /(零下)?([零一二两三四五六七八九十]{1,3})\s*(?:摄氏)?度/,
    );
    if (!cn) return null;
    const digits = '零一二三四五六七八九';
    const written = cn[2].replace('两', '二');
    const parts = written.split('十');
    const value =
      parts.length === 2
        ? (parts[0] ? digits.indexOf(parts[0]) : 1) * 10 +
          (parts[1] ? digits.indexOf(parts[1]) : 0)
        : digits.indexOf(written);
    return value >= 0 ? (cn[1] ? -value : value) : null;
  }
  function brandPreference(turns) {
    // 来源限制持续到用户主动更改；新的场合本身不会撤销这个选择。
    const ownOnly =
      /(?:只|仅)(?:想|要|限)?(?:穿|用|选|搭|看|考虑)?(?:我(?:的)?)?(?:自己|自有|已有|现有|衣橱(?:里)?|衣柜(?:里)?)|只从(?:我)?(?:自己的|现有的)?衣[橱柜]/;
    const decline =
      /(?:不想|不要|不需要|不用|不穿|不看|不考虑|不接受|不试|别|排除|避开|拒绝)(?:再|要|用|看|穿|选|试|试试|买|搭|考虑|加入|给我|推荐|任何|这些|这次的|来自|一下|了)*(?:品牌|销售|顾问)|(?:品牌|销售|顾问)[^，。！？]{0,6}(?:先不要|先不用|先不看|算了)/;
    const request =
      /销售(?:给我|的)?推荐|顾问(?:给我|的)?推荐|品牌(?:新款|推荐|新品)|(?:试试|想试|想看|看看|可以用|可以试|优先用|想用|也可选)(?:一下)?(?:品牌|销售|顾问)/;
    let preference = 'auto';
    for (const turn of turns) {
      for (const clause of asText(turn).split(
        /[，,。；;！!？?]|不过|但是|但|改为|改成/,
      )) {
        if (ownOnly.test(clause) || decline.test(clause))
          preference = 'exclude';
        else if (request.test(clause)) preference = 'prefer';
      }
    }
    return preference;
  }
  function canWearAsTop(item) {
    if (item.category === '上装') return true;
    if (item.category !== '外套') return false;
    if (item.canWearAlone === true) return true;
    const notes = asText(item.notes);
    return (
      /可(?:以)?(?:独立|直接|闭合|扣合)?单穿|适合单穿/.test(notes) &&
      !/(?:不宜|不适合|不可(?:以)?|不建议|不能)单穿/.test(notes)
    );
  }
  function conditions(turns, semanticText, profile) {
    const avoid = new Set();
    const rawAvoid = new Set();
    let wants = new Set();
    function forbid(phrase) {
      const keys = conceptKeys(phrase);
      // 运动鞋、短裤等具体款式不应扩大成禁止整个风格或品类。
      if (
        keys.includes('运动鞋') &&
        !phrase.replace(/运动鞋/g, '').includes('运动')
      )
        keys.splice(keys.indexOf('运动'), keys.includes('运动') ? 1 : 0);
      if (
        (keys.includes('短裤') || keys.includes('长裤')) &&
        !/裤装|裤子/.test(phrase)
      ) {
        const index = keys.indexOf('裤装');
        if (index >= 0) keys.splice(index, 1);
      }
      keys.forEach((k) => {
        avoid.add(k);
        wants.delete(k);
      });
      phrase
        .split(/[、和与及/\s，,；;]+/)
        .map((s) => s.trim())
        .filter((s) => s.length >= 2 && !conceptKeys(s).length)
        .forEach((s) => rawAvoid.add(s));
    }
    asText(profile.avoid)
      .split(/[、，,；;]+/)
      .filter(Boolean)
      .forEach(forbid);
    const profileNotes = splitRequest(profile.notes || '');
    profileNotes.avoid.forEach(forbid);
    const hints = conceptKeys(splitRequest(semanticText).positive);
    let weather = '';
    let season = '';
    let rain = false;
    let walk = false;
    let polished = false;
    let relaxed = false;
    const fitWanted = conceptKeys(asText(profile.fit), fits);
    // 用户当轮相反要求覆盖之前的条件，明确偏好的新颜色覆盖上一轮颜色。
    for (const prompt of [
      profileNotes.positive,
      splitRequest(semanticText).positive,
      ...turns,
    ]) {
      const { positive, avoid: neg } = splitRequest(prompt);
      const isUserTurn = turns.includes(prompt);
      if (isUserTurn) {
        neg.forEach(forbid);
        const keys = conceptKeys(positive);
        const explicitWant =
          /想穿|想要|就要|偏好|喜欢|换成|改穿|选用|只穿|只要|要穿|prefer|want/i.test(
            positive,
          );
        for (const family of [colors, fits])
          if (keys.some((k) => family.includes(k)))
            family.forEach((k) => wants.delete(k));
        for (const key of keys) {
          if (explicitWant) avoid.delete(key);
          if (!avoid.has(key)) wants.add(key);
        }
      }
      const temp = temperature(positive);
      if (temp !== null)
        weather = temp <= 12 ? '冷' : temp >= 26 ? '热' : '温和';
      else if (
        /降温|气温低|很冷|天冷|天气冷|怕冷|寒冷|保暖|cold/i.test(positive)
      )
        weather = '冷';
      else if (/高温|很热|怕热|天热|天气热|炎热|凉快|hot day/i.test(positive))
        weather = '热';
      else if (/温和|暖和|不冷不热/.test(positive)) weather = '温和';
      const monthSeason = positive.match(/([春夏秋冬])(?:天|季|日|装)/);
      if (monthSeason) season = monthSeason[1];
      if (/下雨|有雨|雨天|防雨|防水|小雨|大雨|雨雪|rain/i.test(positive))
        rain = true;
      if (/没雨|无雨|晴天|不会下雨|不用防雨/.test(prompt)) rain = false;
      if (
        /步行|走路|多走|走很久|走很多|走(?:不少|许多|挺多|一段|很长的?)路|走[零一二三四五六七八九十百千万两多0-9]+步|久站|徒步|逛街|爬山|走一天|walk/i.test(
          positive,
        )
      )
        walk = true;
      if (/不用走路|不走路/.test(prompt)) walk = false;
      if (/正式|庄重|体面|隆重|利落|formal/i.test(positive)) {
        polished = true;
        relaxed = false;
      }
      if (
        /休闲一点|轻松|随意|松弛|休闲些|别太正式|不要太正式|不用太正式/.test(
          prompt,
        )
      ) {
        relaxed = true;
        polished = false;
      }
    }
    return {
      avoid,
      rawAvoid,
      wants,
      hints,
      weather,
      season,
      rain,
      walk,
      polished,
      relaxed,
      fitWanted,
      height: Number(profile.height),
      weight: Number(profile.weight),
      prefStyles: conceptKeys(asText(profile.styles), styles),
      prefColors: conceptKeys(asText(profile.colors), colors),
    };
  }
  // 只有衣物登记了明确的适穿范围时，才参与尺寸筛选。
  function measureMatches(notes, label, measure) {
    if (!(measure > 0)) return null;
    const units = label === '身高' ? '(?:厘米|cm)?' : '(?:公斤|千克|kg)?';
    const range = new RegExp(
      label +
        '[：:约为\\s]*(\\d+(?:\\.\\d+)?)\\s*' +
        units +
        '\\s*[-~～—–至到]\\s*(\\d+(?:\\.\\d+)?)\\s*' +
        units,
      'i',
    ).exec(notes);
    if (
      !range ||
      (label === '体重' &&
        /^(?:斤|磅|lbs?)/i.test(notes.slice(range.index + range[0].length)))
    )
      return null;
    return measure >= Number(range[1]) && measure <= Number(range[2]);
  }
  function evaluate(item, c, scene, userInput) {
    const d = desc(item),
      kind = item.category;
    const color = asText(item.color || item.name);
    const shade = conceptKeys(color, colors);
    const substance = (key) => (colors.includes(key) ? color : d);
    const blocked = [...c.avoid].filter((k) => matchConcept(substance(k), k));
    for (const p of c.rawAvoid) if (d.includes(p)) blocked.push(p);
    if (scene.avoid?.test(d)) blocked.push('这次场合');
    if (
      (c.walk || scene.name === '运动健身') &&
      kind === '鞋履' &&
      /高跟|细跟|人字拖|细带凉鞋/.test(d)
    )
      blocked.push('长时间走动');
    if (
      c.rain &&
      kind === '鞋履' &&
      /绒面|麂皮|露趾|人字拖/.test(d) &&
      !rainproof.test(d)
    )
      blocked.push('雨天');
    if (c.weather === '热' && /羽绒|厚款|加绒|抓绒|棉袄/.test(d))
      blocked.push('炎热天气');
    if (c.weather === '冷' && /短裤|凉鞋|露趾|人字拖/.test(d))
      blocked.push('低温');
    if (
      scene.name === '运动健身' &&
      kind === '鞋履' &&
      !/运动鞋|跑鞋|球鞋|训练鞋|健步鞋|sneaker|running shoes/i.test(d)
    )
      blocked.push('运动用鞋');
    if (
      scene.name === '运动健身' &&
      kind === '下装' &&
      !/运动|训练|瑜伽|速干|弹力|健身|跑步|骑行|球裤|短裤|透气/.test(d)
    )
      blocked.push('运动时的活动量');
    let score =
      item.source === 'brand' ? (c.brandPreference === 'prefer' ? 12 : -3) : 0;
    const why = [];
    for (const [label, measure] of [
      ['身高', c.height],
      ['体重', c.weight],
    ]) {
      const matches = measureMatches(asText(item.notes), label, measure);
      if (matches === false) blocked.push('衣物登记的' + label + '范围');
      if (matches === true) {
        score += 5;
        why.push(label + '范围');
      }
    }
    if (item.sceneKey && item.sceneKey === scene.key) score += 6;
    if (scene.tags?.test(d)) {
      score += 7;
      why.push('场合');
    }
    const wanted = [...c.wants].filter((k) => matchConcept(substance(k), k));
    score += wanted.reduce((sum, k) => sum + (colors.includes(k) ? 10 : 5), 0);
    if (wanted.length) why.push(...wanted);
    score += c.hints.filter(
      (k) => !c.avoid.has(k) && matchConcept(substance(k), k),
    ).length;
    const preferredColor = c.prefColors.find((k) => shade.includes(k));
    if (preferredColor) {
      score += 3;
      why.push(preferredColor);
    }
    const preferredStyle = c.prefStyles.find((k) => matchConcept(d, k));
    if (preferredStyle) {
      score += 3;
      why.push(preferredStyle);
    }
    const preferredFit = c.fitWanted.find((k) => matchConcept(d, k));
    if (preferredFit) {
      score += 3;
      why.push(preferredFit);
    }
    if (c.polished && formal.test(d)) score += 6;
    if (c.relaxed && /休闲|宽松|针织|牛仔|T恤/i.test(d)) score += 5;
    if (c.walk && kind === '鞋履' && walkingShoes.test(d)) {
      score += 8;
      why.push('步行');
    }
    if (c.rain && rainproof.test(d)) {
      score += 7;
      why.push('雨天');
    }
    if (c.weather === '冷' && warm.test(d)) {
      score += 6;
      why.push('保暖');
    }
    if (c.weather === '热' && airy.test(d)) {
      score += 6;
      why.push('透气');
    }
    if (c.season && asText(item.season).includes(c.season)) score += 2;
    if (item.name && userInput.includes(asText(item.name))) score += 14;
    return { item, score, why, blocked, shade };
  }
  function mentionedCategories(text) {
    const found = [];
    for (const kind of categories) {
      const regex = new RegExp(categoryPatterns[kind].source, 'gi');
      let match;
      while ((match = regex.exec(text))) {
        found.push({ kind, at: match.index, end: match.index + match[0].length });
      }
    }
    return found.sort((a, b) => a.at - b.at || b.end - a.end);
  }
  function replacementPlan(text) {
    let focus = '',
      change = false,
      keepAll = false;
    const keep = new Set();
    const hold =
      /(?:不(?:想|用|必|要)?|别)(?:再)?(?:更换|替换|换|动|改)|暂不换|保持|保留|固定|锁定|不变|照旧|不动|keep\b/gi;
    const replace =
      /换|替成|改成|改穿|再来|另一|别的|重搭|another|different|switch|change/i;
    // 分别读懂「保留上衣」与「只换鞋」，避免把先提到的衣物误作替换目标。
    for (const clause of text.split(
      /[，。！？；,;.!?\n]|但是|不过|然后|(?=只(?:想|需要)?换)/,
    )) {
      const marked = clause.replace(hold, '§');
      const action = replace.exec(marked);
      if (!action) {
        if (marked.includes('§')) {
          const held = mentionedCategories(marked);
          held.forEach((m) => keep.add(m.kind));
          if (
            !held.length &&
            (/一套|整套|全部|所有|都/.test(marked) ||
              /^\s*§[啦了吧啊]?\s*$/.test(marked))
          )
            keepAll = true;
        }
        continue;
      }
      change = true;
      if (/换(?:一|整)?套|换个搭配|全部重搭|整套重搭/.test(marked)) continue;
      const left = marked.slice(0, action.index),
        right = marked.slice(action.index + action[0].length);
      const prior = mentionedCategories(left);
      const before = prior[prior.length - 1],
        after = mentionedCategories(right)[0];
      const suffix = before ? left.slice(before.end) : '';
      const nounBefore =
        before &&
        /^(?:子|履|装|先|想|需要|帮我|给我|可以|能不能|能否|要|也|再|还是|就|都|\s)*$/.test(
          suffix,
        );
      const target =
        nounBefore && !(left.includes('§') && after)
          ? before.kind
          : after?.kind || before?.kind || (/双/.test(right) ? '鞋履' : '');
      if (target) {
        focus = target;
        keep.delete(target);
        if (marked.includes('§'))
          mentionedCategories(marked)
            .filter((m) => m.kind !== target)
            .forEach((m) => keep.add(m.kind));
      }
    }
    if (keep.has(focus)) {
      focus = '';
      change = false;
    }
    return { focus, change, keep, keepAll };
  }
  function blend(candidate, chosen) {
    if (!candidate.shade.length) return 0;
    const palette = new Set();
    chosen.forEach((entry) => entry.shade.forEach((shade) => palette.add(shade)));
    if ([...candidate.shade].some((s) => palette.has(s))) return 1;
    if (candidate.shade.every((s) => colorFamily.has(s))) return 0.7;
    return [...palette].filter((s) => !colorFamily.has(s)).length >= 2 ? -2 : 0;
  }
  function selectOutfit(entries, c, scene, locks, previousIds, input, variant) {
    const plan = replacementPlan(input);
    // 单穿的裹身西装或闭襟夹克在这个造型里承担上装的位置。
    const soloTop = (entry) =>
      entry.item.category === '外套' && canWearAsTop(entry.item);
    const canStandIn = (entry, kind) =>
      entry.item.category === kind ||
      (kind === '上装' && c.weather !== '冷' && soloTop(entry));
    const previousTopIsJacket =
      entries.some(
        (e) => previousIds.includes(String(e.item.id)) && soloTop(e),
      ) &&
      !entries.some(
        (e) =>
          previousIds.includes(String(e.item.id)) &&
          ['上装', '连衣裙'].includes(e.item.category),
      );
    const focus =
      plan.focus === '外套' && previousTopIsJacket ? '上装' : plan.focus;
    const change = plan.change || variant > 0;
    const keepKind = (kind) =>
      plan.keep.has(kind) || plan.keepAll || Boolean(focus && kind !== focus);
    const wasSelected = (entry) => previousIds.includes(String(entry.item.id));
    const keepingPrevious = (kind) =>
      keepKind(kind) &&
      entries.some(
        (e) => canStandIn(e, kind) && wasSelected(e) && !e.blocked.length,
      );
    const locked = entries.filter((e) => locks.has(String(e.item.id)));
    const selected = [...locked];
    const byKind = (k) => selected.find((e) => canStandIn(e, k));
    const options = (kind) => {
      let group = entries.filter(
        (e) =>
          canStandIn(e, kind) && !e.blocked.length && !selected.includes(e),
      );
      if (keepingPrevious(kind)) group = group.filter(wasSelected);
      else if (change && focus === kind && group.some((e) => !wasSelected(e)))
        group = group.filter((e) => !wasSelected(e));
      return group
        .map((e, i) => ({
          e,
          i,
          s:
            e.score +
            blend(e, selected) -
            (change && !keepKind(kind) && wasSelected(e) ? 22 : 0),
        }))
        .sort((a, b) => b.s - a.s || a.i - b.i);
    };
    function pick(kind) {
      if (byKind(kind)) return;
      const candidates = options(kind);
      if (!candidates.length) return;
      // 当调用方不传历史但请求多个方案时，也可以在接近的候选中轮换。
      let index = 0;
      if (
        variant > 0 &&
        previousIds.length === 0 &&
        (!focus || focus === kind)
      ) {
        const near = candidates.filter((x) => x.s >= candidates[0].s - 3);
        index = variant % near.length;
      }
      selected.push(candidates[index].e);
    }
    const separates = byKind('上装') || byKind('下装');
    const dress = options('连衣裙')[0],
      top = options('上装')[0],
      bottom = options('下装')[0];
    const dressRequested =
      c.wants.has('裙装') && !bottom?.e.item.name?.includes('裙');
    const keepSeparates = keepingPrevious('上装') || keepingPrevious('下装');
    const switchingToSeparates =
      (focus === '上装' && top) || (focus === '下装' && bottom);
    const preferDress =
      dress &&
      !switchingToSeparates &&
      (focus === '连衣裙' ||
        (!keepSeparates &&
          (keepingPrevious('连衣裙') ||
            !top ||
            !bottom ||
            dressRequested ||
            dress.s > (top.s + bottom.s) / 2 + 2)));
    if (!byKind('连衣裙') && !separates && preferDress) pick('连衣裙');
    if (!byKind('连衣裙')) {
      pick('上装');
      pick('下装');
    }
    const needsLayer = c.weather === '冷';
    const hasFormalLayer = options('外套').some(({ e }) =>
      /西装|西服|开衫/.test(desc(e.item)),
    );
    const replacingSoloJacket = previousTopIsJacket && focus === '上装';
    if (
      (!replacingSoloJacket && keepingPrevious('外套')) ||
      focus === '外套' ||
      needsLayer ||
      c.wants.has('外套') ||
      (c.weather !== '热' &&
        ((!replacingSoloJacket &&
          hasFormalLayer &&
          (c.polished || scene.name === '商务会面')) ||
          c.rain))
    )
      pick('外套');
    pick('鞋履');
    if (
      keepingPrevious('配饰') ||
      focus === '配饰' ||
      /配饰|围巾|首饰|耳环|项链|腰带|搭.{0,3}包|背.{0,3}包/.test(input)
    )
      pick('配饰');
    const gaps = [];
    if (!byKind('连衣裙'))
      for (const k of ['上装', '下装']) if (!byKind(k)) gaps.push(k);
    if (!byKind('鞋履')) gaps.push('鞋履');
    if (
      needsLayer &&
      !c.avoid.has('外套') &&
      !byKind('外套') &&
      !selected.some((e) => warm.test(desc(e.item)))
    )
      gaps.push('外套');
    return { selected, gaps, locked, focus, change };
  }
  function brandAlternatives(entries, result, scene, constraints) {
    const { selected, locked, focus } = result;
    const matches = entries.filter((entry) => {
      const item = entry.item;
      if (
        item.source !== 'brand' ||
        selected.includes(entry) ||
        entry.blocked.length
      )
        return false;
      if (
        focus &&
        item.category !== focus &&
        !(focus === '上装' && canWearAsTop(item))
      )
        return false;
      if (locked.some((fixed) => fixed.item.category === item.category))
        return false;
      return (
        (item.sceneKey && item.sceneKey === scene.key) ||
        entry.why.some(
          (reason) =>
            ['场合', '步行', '雨天', '保暖', '透气'].includes(reason) ||
            constraints.wants.has(reason) ||
            constraints.prefColors.includes(reason) ||
            constraints.prefStyles.includes(reason),
        )
      );
    });
    return matches
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((entry) => entry.item.id);
  }

  function fitRemark(profile, input) {
    if (
      !/身高|体重|身材|尺码|合身吗|合不合身|裤长|衣长|大小合适|版型建议/.test(
        input,
      )
    )
      return '';
    const h = Number(profile.height),
      w = Number(profile.weight);
    const measures = [h > 0 ? h + ' cm' : '', w > 0 ? w + ' kg' : '']
      .filter(Boolean)
      .join('、');
    return (
      (measures ? '已参考你记录的 ' + measures + '。' : '') +
      '判断合身程度时，可以拿常穿的一件对照肩宽、衣长或裤内长。'
    );
  }
  function explain(result, c, scene, profile, input, variant, previousIds) {
    const { selected, gaps, locked, focus, change } = result;
    if (!selected.length)
      return (
        '这次按' +
        scene.name +
        '来搭。衣橱里还没有能拼出这套的合适单品。可以先添加一件常穿的上装、下装或连衣裙，再配鞋履。'
      );
    const pretty = (e) => e.item.name || e.item.category;
    const sorted = [...selected].sort(
      (a, b) =>
        categories.indexOf(a.item.category) -
        categories.indexOf(b.item.category),
    );
    const lines = [];
    const brandItems = selected.filter(
      (entry) => entry.item.source === 'brand',
    );
    lines.push(
      (gaps.length
        ? brandItems.length
          ? '先为这次场合选出'
          : '先从现有衣服里选出'
        : '这次' + scene.name + '可以穿') +
        sorted.map(pretty).join('、') +
        '。',
    );
    if (brandItems.length) {
      const credits = brandItems.map(({ item }) => {
        const contact = [item.brandName, item.repName]
          .filter(Boolean)
          .join(' · ');
        return (
          '「' +
          (item.name || item.category) +
          '」' +
          (contact ? '（' + contact + ' 推荐）' : '')
        );
      });
      lines.push('本次试搭的品牌新品有' + credits.join('、') + '。');
    }
    if (locked.length) {
      const conflicts = locked.filter((e) => e.blocked.length);
      if (conflicts.length)
        lines.push(
          conflicts
            .map(
              (e) =>
                '锁定的' +
                pretty(e) +
                '与「' +
                e.blocked.join('、') +
                '」条件冲突',
            )
            .join('。') + '。已为你保留，可解锁后重搭。',
        );
      else if (locked.length === 1)
        lines.push(
          '保留了你指定的' + pretty(locked[0]) + '，其余单品围绕它来搭。',
        );
      else lines.push('已保留你锁定的' + locked.length + '件单品。');
      const repeated = categories.find(
        (k) => locked.filter((e) => e.item.category === k).length > 1,
      );
      if (repeated)
        lines.push('你同时锁定了多件' + repeated + '，可以挑一件实际穿着。');
      if (
        locked.some((e) => e.item.category === '连衣裙') &&
        locked.some((e) => ['上装', '下装'].includes(e.item.category))
      )
        lines.push(
          '锁定清单同时包含连衣裙和分体衣服，可解锁其中一件，再单独看组合。',
        );
    }
    const facts = [];
    const shoe = selected.find((e) => e.item.category === '鞋履');
    if (c.walk && shoe && shoe.why.includes('步行'))
      facts.push(pretty(shoe) + '适合安排走动较多的一天');
    if (c.rain) {
      const proof = selected.find((e) => e.why.includes('雨天'));
      facts.push(
        proof
          ? pretty(proof) + '登记了防雨或快干特征'
          : '衣物资料里缺少防雨说明，下雨时可带一把伞',
      );
    }
    if (c.weather === '冷' || c.weather === '热') {
      const warmDay = c.weather === '热',
        match = selected.find((e) => e.why.includes(warmDay ? '透气' : '保暖'));
      if (match)
        facts.push(
          pretty(match) + (warmDay ? '适合你说的偏热天气' : '能增加一层保暖'),
        );
    }
    const matchedSize = selected.find((e) =>
      e.why.some((w) => w.endsWith('范围')),
    );
    if (matchedSize && facts.length < 2)
      facts.push(
        '你填写的数据落在' +
          pretty(matchedSize) +
          '记录的适穿' +
          matchedSize.why.filter((w) => w.endsWith('范围')).join('和') +
          '内',
      );
    const fav = selected.find((e) =>
      e.why.some(
        (k) =>
          c.wants.has(k) ||
          c.prefColors.includes(k) ||
          c.prefStyles.includes(k) ||
          c.fitWanted.includes(k),
      ),
    );
    if (fav && facts.length < 2) {
      const tag = fav.why.find(
        (k) =>
          c.wants.has(k) ||
          c.prefColors.includes(k) ||
          c.prefStyles.includes(k) ||
          c.fitWanted.includes(k),
      );
      facts.push(
        pretty(fav) + '呼应你偏好的' + tag + (fits.includes(tag) ? '版型' : ''),
      );
    }
    if (!facts.length) {
      const suitable = selected.find(
        (e) => e.why.includes('场合') && !e.blocked.length,
      );
      if (suitable) {
        const move = {
          商务会面: '适合做会面时的主单品',
          日常通勤: '适合办公室的日常穿着',
          运动健身: '可作为这次运动穿搭的基础',
          聚会活动: '可以作为活动造型的重点',
          户外出游: '适合轻松的出游安排',
          日常休闲: '方便日常组合',
          家庭日常: '适合家中自在活动',
          休闲出街: '适合轻松出街的安排',
        };
        facts.push(pretty(suitable) + move[scene.name]);
      }
    }
    if (facts.length) lines.push(facts.slice(0, 2).join('，') + '。');
    const unmet = [...c.wants].filter(
      (key) =>
        !styles.includes(key) &&
        !selected.some((e) =>
          matchConcept(
            colors.includes(key)
              ? asText(e.item.color || e.item.name)
              : desc(e.item),
            key,
          ),
        ),
    );
    if (unmet.length)
      lines.push(
        '这套里暂时没有符合「' + unmet.slice(0, 2).join('、') + '」的单品。',
      );
    if (gaps.length)
      lines.push('还缺适合本次安排的' + gaps.join('、') + '，目前是部分搭配。');
    if (change && focus && previousIds.length) {
      const target = selected.find((e) => e.item.category === focus);
      if (target && previousIds.includes(String(target.item.id)))
        lines.push(
          locked.includes(target)
            ? '这件' + focus + '已锁定，解锁后可以替换。'
            : '现有衣物中没有其他满足条件的' +
                focus +
                '，保留了' +
                pretty(target) +
                '。',
        );
    } else if (
      change &&
      previousIds.length &&
      selected.every((e) => previousIds.includes(String(e.item.id))) &&
      selected.length === previousIds.length
    )
      lines.push('在当前条件下，可用的单品和上一套相同。');
    const fit = fitRemark(profile, input);
    if (fit) lines.push(fit);
    return lines.join('\n');
  }

  function recommend(options = {}) {
    const {
      items = [],
      profile = {},
      history = [],
      scope = 'own',
      semanticText = '',
      lockedIds = [],
      tryOnId,
      includeBrand = false,
    } = options;
    const input = asText(options.text).trim();
    const variant = Math.max(0, Math.floor(Number(options.variant) || 0));
    const context = recentContext(history, input, asText(semanticText));
    const { scene, turns, previousIds } = context;
    const constraints = conditions(turns, asText(semanticText), profile || {});
    const previousRequests = (Array.isArray(history) ? history : [])
      .filter((message) => message?.role === 'user')
      .map((message) => message.text ?? message.content);
    constraints.brandPreference = brandPreference([...previousRequests, input]);
    const locked = new Set(
      (Array.isArray(lockedIds) ? lockedIds : []).map(String),
    );
    if (tryOnId != null) locked.add(String(tryOnId));
    const allowed = new Set(
      scope === 'demo'
        ? ['demo']
        : scope === 'market'
          ? ['own', 'market']
          : scope === 'new'
            ? ['own', 'new']
            : ['own'],
    );
    const seen = new Set();
    const stock = (Array.isArray(items) ? items : []).filter((item) => {
      if (
        !item ||
        item.id == null ||
        !categories.includes(item.category) ||
        seen.has(String(item.id))
      )
        return false;
      const source = item.source || 'own';
      if (source === 'brand') {
        // The caller supplies only the active person's accepted, individually recommended pieces.
        if (
          scope !== 'own' ||
          !includeBrand ||
          constraints.brandPreference === 'exclude'
        )
          return false;
      } else if (!allowed.has(source)) {
        if (tryOnId == null || String(item.id) !== String(tryOnId))
          return false;
        if (scope === 'own' && constraints.brandPreference === 'exclude')
          return false;
      }
      seen.add(String(item.id));
      return true;
    });
    const entries = stock.map((e) => evaluate(e, constraints, scene, input));
    const result = selectOutfit(
      entries,
      constraints,
      scene,
      locked,
      previousIds,
      input,
      variant,
    );
    const { selected, gaps } = result;
    const reply = stock.length
      ? explain(
          result,
          constraints,
          scene,
          profile || {},
          input,
          variant,
          previousIds,
        )
      : '你的衣橱还没有单品。先拍一件最常穿的上装，补上下装和鞋履，或先录一条连衣裙。我会用你放进来的衣服给你搭配。';
    return {
      intent: scene.name,
      sceneKey: scene.key || '',
      brandPreference: constraints.brandPreference,
      brandAlternatives: brandAlternatives(entries, result, scene, constraints),
      reply,
      ids: selected.map((e) => e.item.id),
      gaps,
    };
  }

  const api = { recommend, sceneKey, canWearAsTop };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.Stylist = api;
})(typeof window !== 'undefined' ? window : null);
