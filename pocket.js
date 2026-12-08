'use strict';
(() => {
  const $ = (id) => document.getElementById(id);
  const sceneOptions = {
    work: ['工作', '明天上班，帮我搭一套。', '西装工作造型示例', '日常通勤'],
    travel: [
      '旅行',
      '出门旅行，想穿得好走、方便活动。',
      '海边旅行造型示例',
      '户外出游',
    ],
    leisure: [
      '休闲',
      '周末休闲逛街，帮我搭一套。',
      '街头休闲造型示例',
      '休闲出街',
    ],
    home: [
      '家庭',
      '在家和家人一起吃饭，想穿得舒适。',
      '居家针织造型示例',
      '家庭日常',
    ],
  };
  const categories = ['上装', '下装', '外套', '连衣裙', '鞋履', '配饰'];
  const colors = [
    '白色',
    '米色',
    '灰色',
    '黑色',
    '蓝色',
    '绿色',
    '棕色',
    '红色',
    '粉色',
    '黄色',
    '紫色',
    '橙色',
    '多色',
  ];
  const nextPiece = {
    上装: '一件上衣',
    下装: '一条裤子或半身裙',
    鞋履: '一双鞋',
    外套: '一件外套',
  };
  let wardrobe = null;
  let scene = 'work';
  let draft = null;
  let busy = false;
  let retry = null;
  let selectedSceneByUser = false;
  const { snapshot, analyze, saveItem, saveLook, updateProfile } =
    window.PocketStore;
  function newId() {
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) =>
      x.toString(16).padStart(2, '0'),
    ).join('');
  }
  function notice(text, again = null) {
    $('notice').hidden = !text;
    $('notice-text').textContent = text || '';
    $('retry').hidden = !again;
    retry = again;
  }
  function setBusy(value) {
    busy = value;
    for (const control of $('workspace').querySelectorAll(
      'input,button,select,textarea',
    ))
      control.disabled = value;
    $('workspace').setAttribute('aria-busy', String(value));
  }
  function failSession(message) {
    $('workspace').hidden = true;
    document.querySelector('.closet-link').hidden = true;
    $('connection').hidden = false;
    $('connection-title').textContent = '重新打开衣橱';
    $('connection-copy').textContent = message;
    $('reconnect').hidden = false;
    wardrobe = null;
    draft = null;
    notice('');
  }
  async function run(job, onRetry = job) {
    if (busy) return;
    setBusy(true);
    try {
      await job();
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        failSession('无法读取本地衣橱，请重新打开。');
      } else {
        const detail = draft?.savedId
          ? '衣服已存入，搭配未完成。' + err.message
          : err.message;
        notice(detail, () => run(onRetry));
        $('notice').scrollIntoView({ block: 'nearest' });
      }
    } finally {
      setBusy(false);
    }
  }
  function updateScene(key) {
    if (!Object.hasOwn(sceneOptions, key)) return;
    scene = key;
    for (const btn of $('scenes').querySelectorAll('button')) {
      btn.setAttribute('aria-pressed', String(btn.dataset.scene === key));
    }
    $('scene-photo').src = './assets/runway-' + key + '.webp';
    $('scene-photo').alt = sceneOptions[key][2];
    $('scene-photo').parentElement.dataset.scene = key;
    $('scene-caption').textContent = sceneOptions[key][0] + ' · 造型参考';
  }
  function piece(item, interactive = false) {
    const el = document.createElement(interactive ? 'button' : 'article');
    el.className = 'piece';
    if (interactive) {
      el.type = 'button';
      el.dataset.id = item.id;
      el.setAttribute('aria-label', '用' + item.name + '搭配');
    }
    const image = document.createElement('img');
    image.alt = item.name;
    image.loading = 'lazy';
    if (item.image) image.src = item.image;
    const title = document.createElement('strong');
    title.textContent = item.name;
    const origin = document.createElement('small');
    if (item.source === 'brand') {
      origin.className = 'brand-origin';
      origin.textContent =
        [item.brandName, item.repName].filter(Boolean).join(' · ') + ' 推荐';
      if (item.price != null && item.price !== '')
        origin.textContent += ' · ¥' + item.price;
    } else {
      origin.textContent = interactive
        ? item.category
        : '我的衣橱 · ' + item.category;
    }
    el.append(image, title, origin);
    return el;
  }
  function renderWardrobe(restoreScene = false) {
    const { name, items, brandItems, look } = wardrobe;
    $('closet-title').textContent = name || '我的衣橱';
    $('closet-count').textContent = items.length + ' 件';
    $('closet-note').textContent = items.length
      ? '点选一件，用它搭配剩下的衣服。'
      : '先拍一件常穿的衣服，再逐件补齐。';
    $('closet-items').replaceChildren(
      ...items.map((item) => piece(item, true)),
    );
    $('manage').hidden = !items.length;
    $('remove-id').replaceChildren(
      ...items.map((it) => new Option(it.name, it.id)),
    );
    $('outfit').hidden = !look;
    if (!look) return;
    if (restoreScene && look.sceneKey) updateScene(look.sceneKey);
    $('look-scene').textContent = look.intent || '';
    const all = new Map([...items, ...brandItems].map((it) => [it.id, it]));
    const worn = (look.ids || []).map((id) => all.get(id)).filter(Boolean);
    $('look-items').replaceChildren(...worn.map((item) => piece(item)));
    const alternatives = (look.brandAlternatives || [])
      .map((id) => all.get(id))
      .filter((it) => it?.source === 'brand');
    $('alternatives').hidden = !alternatives.length;
    $('alternate-items').replaceChildren(
      ...alternatives.map((it) => piece(it)),
    );
    $('look-reply').textContent = look.reply || '';
    const gaps = look.gaps || [];
    $('look-gap').hidden = !gaps.length;
    $('look-gap').textContent = gaps.length
      ? '还缺' +
        gaps.join('、') +
        '。下一张可以拍' +
        (nextPiece[gaps[0]] || gaps[0]) +
        '。'
      : '';
  }

  async function connect() {
    try {
      wardrobe = await snapshot();
      $('connection').hidden = true;
      $('workspace').hidden = false;
      document.querySelector('.closet-link').hidden = false;
      const form = $('prefs');
      for (const key of ['height', 'weight', 'notes', 'avoid'])
        form.elements[key].value = wardrobe.profile[key] || '';
      renderWardrobe(true);
    } catch {
      failSession('浏览器暂时不能读取衣橱，请允许本地存储后重新打开。');
    }
  }
  $('remove-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const id = $('remove-id').value;
    const item = wardrobe.items.find((x) => x.id === id);
    if (item && confirm('从这部设备移除「' + item.name + '」？')) {
      run(async () => {
        await PocketStore.removeItem(id);
        wardrobe = await snapshot();
        renderWardrobe();
        notice('已移出衣橱。');
      });
    }
  });
  $('prefs').addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    try {
      await updateProfile(values);
      wardrobe = await snapshot();
      $('prefs-feedback').textContent = '已保存';
    } catch {
      $('prefs-feedback').textContent = '保存失败，请检查设备存储空间。';
    }
  });
  function showReview() {
    const cat = $('garment-category'),
      color = $('garment-color');
    cat.value = draft.category;
    color.value = draft.color;
    $('garment-name').value = draft.name;
    $('use-cut').checked = draft.useCut;
    $('cut-control').hidden = !draft.cut;
    $('garment-preview').src = draft.useCut ? draft.cut : draft.original;
    $('review-note').textContent =
      draft.category && draft.color
        ? '看看名称、品类和主色是否合适。'
        : '有些特征需要你确认，选好后就能搭配。';
    $('review').hidden = false;
    notice('');
    $('review').scrollIntoView({ block: 'start' });
  }
  async function readPhoto(file, manual) {
    if (file.size > 24 * 1024 * 1024) {
      notice('照片超过 24 MB，请在相册里选择较小的图片。');
      return;
    }
    notice('正在手机上识别衣物、提取颜色…');
    $('review').hidden = true;
    draft = null;
    const result = await analyze(file);
    const { category, color } = result;
    draft = {
      id: newId(),
      original: result.original,
      cut: result.cut,
      useCut: Boolean(result.cut),
      name: color + category,
      color,
      category,
      savedId: '',
      operation: null,
    };
    if (manual || !category || !color) {
      showReview();
      return;
    }
    await saveDraft();
  }
  function requestedText() {
    return $('message').value.trim() || sceneOptions[scene][1];
  }
  function lookOperation(text, anchorId, semantic) {
    return { text, anchorId, semantic, scene, payload: null };
  }
  async function match(op) {
    notice('正在从你的衣橱选衣搭配…');
    if (!op.payload) {
      wardrobe = await snapshot();
      if (op.anchorId && !wardrobe.items.some((it) => it.id === op.anchorId))
        throw Error('这件衣服已移出衣橱，请重新选择。');
      const look = Stylist.recommend({
        text: op.text,
        scope: 'own',
        items: [...wardrobe.items, ...wardrobe.brandItems],
        profile: wardrobe.profile,
        history: wardrobe.history,
        includeBrand: wardrobe.brandMatching,
        lockedIds: op.anchorId ? [op.anchorId] : [],
        semanticText: sceneOptions[op.scene][3],
      });
      op.payload = {
        clientId: newId(),
        text: op.text,
        anchorId: op.anchorId,
        baseRevision: wardrobe.revision,
        look,
      };
    }
    let saved;
    try {
      saved = await saveLook(op.payload);
    } catch (err) {
      if (err.status === 409) {
        op.payload = null;
        if (!op.recalculated) {
          op.recalculated = true;
          return match(op);
        }
      }
      throw err;
    }
    wardrobe.look = saved.look;
    wardrobe.revision = saved.revision;
    wardrobe.anchorId = op.anchorId;
    $('message').value = '';
    renderWardrobe(true);
    $('outfit').scrollIntoView({ block: 'start' });
  }
  async function saveDraft() {
    const d = draft;
    if (!d) return;
    if (!d.savedId) {
      notice('正在把' + d.name + '存入衣橱…');
      const response = await saveItem({
        clientId: d.id,
        name: d.name,
        category: d.category,
        color: d.color,
        image: d.useCut ? d.cut : d.original,
      });
      d.savedId = response.item.id;
      wardrobe.items = [
        response.item,
        ...wardrobe.items.filter((it) => it.id !== d.savedId),
      ];
      renderWardrobe();
    }
    $('review').hidden = true;
    if (!d.operation)
      d.operation = lookOperation(
        requestedText(),
        d.savedId,
        Boolean($('message').value.trim()),
      );
    await match(d.operation);
    notice(d.name + '已存入衣橱，搭配已保存到这部设备。');
    draft = null;
  }

  for (const [id, values] of [
    ['garment-category', categories],
    ['garment-color', colors],
  ]) {
    $(id).add(new Option('请选择', ''));
    for (const val of values) $(id).add(new Option(val, val));
  }
  for (const id of ['camera', 'album', 'next-camera']) {
    $(id).addEventListener('change', (event) => {
      const file = event.target.files[0];
      event.target.value = '';
      if (!file) return;
      const manual = $('manual').checked;
      run(
        () => readPhoto(file, manual),
        () => (draft ? saveDraft() : readPhoto(file, manual)),
      );
    });
  }
  $('confirm-form').addEventListener('submit', (event) => {
    event.preventDefault();
    if (!draft || !$('confirm-form').reportValidity()) return;
    Object.assign(draft, {
      name: $('garment-name').value.trim(),
      category: $('garment-category').value,
      color: $('garment-color').value,
      useCut: $('use-cut').checked && Boolean(draft.cut),
    });
    run(saveDraft);
  });
  function updateName() {
    if (!draft) return;
    const oldAuto = draft.color + draft.category;
    if (!$('garment-name').value || $('garment-name').value === oldAuto) {
      $('garment-name').value =
        $('garment-color').value + $('garment-category').value;
    }
    draft.color = $('garment-color').value;
    draft.category = $('garment-category').value;
  }
  $('garment-category').addEventListener('change', updateName);
  $('garment-color').addEventListener('change', updateName);
  $('use-cut').addEventListener('change', () => {
    if (draft)
      $('garment-preview').src = $('use-cut').checked
        ? draft.cut
        : draft.original;
  });
  $('discard').addEventListener('click', () => {
    draft = null;
    $('review').hidden = true;
    notice('');
  });
  function requestMatch(text, anchorId, semantic = false) {
    const op = lookOperation(text, anchorId, semantic);
    run(async () => {
      await match(op);
      notice('搭配已保存到这部设备。');
    });
  }
  $('scenes').addEventListener('click', (event) => {
    const btn = event.target.closest('[data-scene]');
    if (!btn || busy || !wardrobe) return;
    updateScene(btn.dataset.scene);
    selectedSceneByUser = true;
    if (draft || !(wardrobe.items.length || wardrobe.brandItems.length)) return;
    requestMatch(sceneOptions[scene][1], wardrobe.anchorId || '');
  });
  $('closet-items').addEventListener('click', (event) => {
    const btn = event.target.closest('button[data-id]');
    if (!btn || busy) return;
    requestMatch(
      requestedText(),
      btn.dataset.id,
      Boolean($('message').value.trim()),
    );
  });
  $('chat-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const msg = $('message').value.trim();
    if (busy || !msg || !wardrobe) return;
    if (draft || !(wardrobe.items.length || wardrobe.brandItems.length)) {
      notice(
        draft
          ? '核对当前照片后，会按这条需求搭配。'
          : '需求已记下，拍第一件衣服就会按这条需求搭配。',
      );
      $('notice').scrollIntoView({ block: 'nearest' });
      return;
    }
    requestMatch(msg, wardrobe.anchorId || '', true);
  });
  $('retry').addEventListener('click', () => retry?.());
  $('reconnect').addEventListener('click', connect);
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !wardrobe || busy || draft) return;
    const previous = wardrobe;
    try {
      const latest = await snapshot();
      if (
        !busy &&
        !draft &&
        wardrobe === previous &&
        latest.revision !== previous.revision
      ) {
        wardrobe = latest;
        renderWardrobe(!selectedSceneByUser);
      }
    } catch (err) {
      if (err.status === 401 || err.status === 403)
        failSession('暂时无法读取本地衣橱，请重新打开。');
    }
  });
  connect();
})();
