'use strict';

window.PocketStore = (() => {
  let dbPromise;
  function database() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open('yijian-pocket-wardrobe', 1);
        req.onupgradeneeded = () => {
          req.result.createObjectStore('items', { keyPath: 'id' });
          req.result.createObjectStore('settings');
        };
        req.onsuccess = () => {
          req.result.onversionchange = () => {
            req.result.close();
            dbPromise = null;
          };
          resolve(req.result);
        };
        req.onerror = () => reject(req.error);
      }).catch((error) => {
        dbPromise = null;
        throw error;
      });
    }
    return dbPromise;
  }
  function blank() {
    return { profile: {}, history: [], look: null, anchorId: '', revision: 0 };
  }
  function request(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  async function snapshot() {
    const tx = (await database()).transaction(
      ['items', 'settings'],
      'readonly',
    );
    const [items, saved] = await Promise.all([
      request(tx.objectStore('items').getAll()),
      request(tx.objectStore('settings').get('wardrobe')),
    ]);
    return {
      name: '我的衣橱',
      brandItems: [],
      brandMatching: false,
      ...(saved || blank()),
      items: items.sort((a, b) => b.created - a.created),
    };
  }
  async function update(change) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(['items', 'settings'], 'readwrite');
      const settings = tx.objectStore('settings');
      const items = tx.objectStore('items');
      let result, reason;
      const req = settings.get('wardrobe');
      req.onsuccess = () => {
        const state = req.result || blank();
        try {
          result = change(state, items);
          settings.put(state, 'wardrobe');
        } catch (error) {
          reason = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = () =>
        reject(reason || Error('保存失败，请检查浏览器权限和设备存储空间。'));
    });
  }
  function saveItem({ clientId, name, category, color, image }) {
    return update((state, items) => {
      const item = {
        id: clientId,
        name,
        category,
        color,
        image,
        source: 'own',
        styles: [],
        season: [],
        fit: '不限',
        notes: '',
        created: Date.now(),
      };
      items.put(item);
      state.revision++;
      return { item, revision: state.revision };
    });
  }
  function saveLook({ clientId, text, anchorId, look, baseRevision }) {
    return update((state) => {
      if (state.lastLookId === clientId)
        return { look: state.look, revision: state.revision };
      if (state.revision !== baseRevision) {
        const err = Error('衣橱刚刚更新，正在重新选搭。');
        err.status = 409;
        throw err;
      }
      state.look = { ...look, title: look.intent };
      state.history = [
        ...state.history,
        { role: 'user', text },
        {
          role: 'assistant',
          text: look.reply,
          intent: look.intent,
          sceneKey: look.sceneKey,
          ids: look.ids,
        },
      ].slice(-70);
      state.anchorId = look.ids.includes(anchorId) ? anchorId : '';
      state.lastLookId = clientId;
      state.revision++;
      return { look: state.look, revision: state.revision };
    });
  }
  function updateProfile(profile) {
    return update((state) => {
      state.profile = { ...state.profile, ...profile };
      state.revision++;
    });
  }
  function removeItem(id) {
    return update((state, items) => {
      items.delete(id);
      if (state.look?.ids.includes(id)) state.look = null;
      if (state.anchorId === id) state.anchorId = '';
      state.history = state.history.filter((m) => !m.ids?.includes(id));
      state.revision++;
    });
  }
  async function analyze(file) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      try {
        await image.decode();
      } catch {
        throw Error(
          '浏览器读不了这张照片，请拍一张新照片或选用 JPG、PNG 图片。',
        );
      }
      const canvas = document.createElement('canvas');
      const factor = Math.min(
        1,
        960 / Math.max(image.naturalWidth, image.naturalHeight),
      );
      canvas.width = Math.max(1, Math.round(image.naturalWidth * factor));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * factor));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const sample = document.createElement('canvas');
      const scale = 96 / Math.max(canvas.width, canvas.height);
      sample.width = Math.max(1, Math.round(canvas.width * scale));
      sample.height = Math.max(1, Math.round(canvas.height * scale));
      const small = sample.getContext('2d', { willReadFrequently: true });
      small.drawImage(canvas, 0, 0, sample.width, sample.height);
      const pixels = small.getImageData(0, 0, sample.width, sample.height);
      const info = window.WardrobeVisual.analyzePixels(
        pixels.data,
        pixels.width,
        pixels.height,
      );
      return {
        original: canvas.toDataURL('image/jpeg', 0.86),
        cut: null,
        category: info.confident ? info.category : '',
        color: info.color || '',
      };
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return { snapshot, saveItem, saveLook, updateProfile, removeItem, analyze };
})();
