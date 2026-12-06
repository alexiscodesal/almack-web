/* Frutas Fusión — almacenamiento local.
   IndexedDB guarda los archivos (fotos, sonidos, canciones) y los temas.
   localStorage guarda los ajustes pequeños y la partida en curso. */
(function () {
  'use strict';
  const FF = (window.FF = window.FF || {});
  const DB_NAME = 'frutas-fusion';
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
        if (!db.objectStoreNames.contains('themes')) db.createObjectStore('themes', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('songs')) db.createObjectStore('songs', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function tx(store, mode, fn) {
    return open().then((db) => new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const os = t.objectStore(store);
      let result;
      const r = fn(os);
      if (r && 'onsuccess' in r) r.onsuccess = () => { result = r.result; };
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error || new Error('Operación cancelada'));
    }));
  }

  const DB = {
    get: (store, key) => tx(store, 'readonly', (os) => os.get(key)),
    getAll: (store) => tx(store, 'readonly', (os) => os.getAll()),
    put: (store, value, key) => tx(store, 'readwrite', (os) => (key === undefined ? os.put(value) : os.put(value, key))),
    del: (store, key) => tx(store, 'readwrite', (os) => os.delete(key))
  };

  function newId(prefix) {
    return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  // ---------- Archivos ----------
  async function saveBlob(blob) {
    const id = newId('b_');
    await DB.put('blobs', blob, id);
    return id;
  }
  const getBlob = (id) => (id ? DB.get('blobs', id) : Promise.resolve(null));
  const deleteBlob = (id) => (id ? DB.del('blobs', id) : Promise.resolve());

  // ---------- Temas ----------
  const CLASSIC_ID = 'clasico';

  function emptyTheme(name) {
    return {
      id: newId('t_'),
      name: name,
      createdAt: Date.now(),
      fruits: FF.FRUITS.map(() => ({ img: null, shape: 'circle', snd: null })),
      bg: null,
      drop: null,
      over: null,
      ring: true
    };
  }

  function classicTheme() {
    const t = emptyTheme('Clásico');
    t.id = CLASSIC_ID;
    t.builtIn = true;
    return t;
  }

  async function listThemes() {
    const custom = (await DB.getAll('themes')) || [];
    custom.sort((a, b) => a.createdAt - b.createdAt);
    return [classicTheme()].concat(custom);
  }

  async function getTheme(id) {
    if (!id || id === CLASSIC_ID) return classicTheme();
    const t = await DB.get('themes', id);
    return t || classicTheme();
  }

  const saveTheme = (theme) => DB.put('themes', theme);

  function themeBlobIds(t) {
    const ids = [t.bg, t.drop, t.over];
    t.fruits.forEach((f) => { ids.push(f.img, f.snd); });
    return ids.filter(Boolean);
  }

  async function deleteTheme(theme) {
    for (const id of themeBlobIds(theme)) await deleteBlob(id);
    await DB.del('themes', theme.id);
  }

  // ---------- Canciones ----------
  async function listSongs() {
    const s = (await DB.getAll('songs')) || [];
    s.sort((a, b) => a.addedAt - b.addedAt);
    return s;
  }
  async function addSong(file) {
    const blobId = await saveBlob(file);
    const name = (file.name || 'Canción').replace(/\.[a-z0-9]{2,4}$/i, '');
    const song = { id: newId('s_'), name: name, blobId: blobId, addedAt: Date.now() };
    await DB.put('songs', song);
    return song;
  }
  async function deleteSong(song) {
    await deleteBlob(song.blobId);
    await DB.del('songs', song.id);
  }

  // ---------- Ajustes ----------
  const SETTINGS_KEY = 'ff.settings';
  const SAVE_KEY = 'ff.partida';
  const DEFAULTS = {
    themeId: CLASSIC_ID,
    musicOn: true,
    musicSource: 'builtin', // 'builtin' | 'mine'
    musicVol: 0.6,
    shuffle: false,
    sfxOn: true,
    sfxVol: 0.8,
    vibrate: true,
    best: 0,
    presetsSeeded: [],
    birthYear: null
  };
  // Todo se guarda dos veces: en localStorage (lectura inmediata) y en IndexedDB,
  // que confirma la escritura al momento aunque el sistema cierre la app justo después.
  const kvPut = (key, val) => DB.put('blobs', val, 'kv:' + key).catch(() => {});
  const kvGet = (key) => DB.get('blobs', 'kv:' + key).catch(() => null);
  const lsGet = (key) => { try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : null; } catch (e) { return null; } };
  const lsSet = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) { /* ignorar */ } };
  const newer = (a, b) => ((a && a.ts) || 0) >= ((b && b.ts) || 0) ? a : b;

  let settings = Object.assign({}, DEFAULTS, lsGet(SETTINGS_KEY) || {});
  let saved = lsGet(SAVE_KEY);
  let kvTimer = null;

  function saveSettings() {
    settings.ts = Date.now();
    lsSet(SETTINGS_KEY, settings);
    clearTimeout(kvTimer);
    kvTimer = setTimeout(() => kvPut('settings', Object.assign({}, settings)), 250);
  }
  function setSetting(k, v) { settings[k] = v; saveSettings(); }

  function saveGame(state) {
    saved = state ? Object.assign({}, state, { ts: Date.now() }) : { cleared: true, ts: Date.now() };
    lsSet(SAVE_KEY, saved);
    kvPut('partida', saved);
  }
  function loadGame() { return saved && !saved.cleared && saved.fruits ? saved : null; }

  async function initPersist() {
    const [kvSettings, kvSaved] = await Promise.all([kvGet('settings'), kvGet('partida')]);
    if (kvSettings && newer(kvSettings, settings) === kvSettings) settings = Object.assign({}, DEFAULTS, kvSettings);
    if (kvSaved) saved = newer(kvSaved, saved);
  }

  // ---------- Temas incluidos (Números, Cascos y Cocina) ----------
  // Se copian a la base de datos la primera vez, así se pueden cambiar como cualquier tema propio.
  // version: se sube cuando cambian sus imágenes; al abrir la app se actualizan las piezas originales
  // (las que el jugador no ha sustituido por una foto suya).
  const PRESETS = [
    { id: 'preset_numeros', name: 'Números', dir: 'numeros', order: 1, version: 1 },
    { id: 'preset_cascos', name: 'Cascos', dir: 'cascos', order: 2, version: 2 },   // 1.2: cascos de colores
    { id: 'preset_cocina', name: 'Cocina', dir: 'cocina', order: 3, version: 1 }
  ];
  const presetUrl = (p, i) => `img/temas/${p.dir}/${String(i + 1).padStart(2, '0')}.webp`;

  async function installPreset(p) {
    const t = emptyTheme(p.name);
    t.id = p.id;
    t.createdAt = p.order;
    t.preset = true;
    t.presetVersion = p.version;
    t.ring = false;
    t.upright = true;   // las imágenes no giran al rodar (un 6 no se confunde con un 9)
    const ids = [];
    try {
      for (let i = 0; i < FF.FRUITS.length; i++) {
        const res = await fetch(presetUrl(p, i));
        if (!res.ok) throw new Error('Falta una imagen del tema ' + p.name);
        const id = await saveBlob(await res.blob());
        ids.push(id);
        t.fruits[i] = { img: id, shape: 'free', snd: null, preset: true };
      }
      await saveTheme(t);
    } catch (e) {
      for (const id of ids) await deleteBlob(id);
      throw e;
    }
  }

  // Actualiza las imágenes de un tema incluido ya instalado a la versión nueva.
  // Una pieza es "original" si lleva la marca preset o, en temas de la 1.1 (sin marca), si su imagen es
  // WebP: las fotos que pone el jugador se guardan siempre como JPG o PNG.
  async function upgradePreset(p, t) {
    for (let i = 0; i < FF.FRUITS.length; i++) {
      const slot = t.fruits[i];
      if (!slot || !slot.img) continue;
      let original = slot.preset === true;
      if (!original && slot.preset === undefined && !t.presetVersion) {
        const old = await getBlob(slot.img);
        original = !!old && old.type === 'image/webp';
      }
      if (!original) continue;
      const res = await fetch(presetUrl(p, i));
      if (!res.ok) continue;
      const id = await saveBlob(await res.blob());
      await deleteBlob(slot.img);
      t.fruits[i] = Object.assign({}, slot, { img: id, shape: 'free', preset: true });
    }
    t.presetVersion = p.version;
    await saveTheme(t);
  }

  async function upgradePresets() {
    for (const p of PRESETS) {
      const t = await DB.get('themes', p.id);
      if (t && (t.presetVersion || 1) < p.version) await upgradePreset(p, t);
    }
  }

  async function missingPresets() {
    const out = [];
    for (const p of PRESETS) if (!(await DB.get('themes', p.id))) out.push(p);
    return out;
  }

  // force = true reinstala los que falten aunque ya se hubieran instalado antes (y borrado)
  async function seedPresets(force) {
    const done = (settings.presetsSeeded || []).slice();
    let changed = false;
    for (const p of PRESETS) {
      if (!force && done.indexOf(p.id) >= 0) continue;
      if (!(await DB.get('themes', p.id))) await installPreset(p);
      if (done.indexOf(p.id) < 0) { done.push(p.id); changed = true; }
    }
    if (changed) setSetting('presetsSeeded', done);
    await upgradePresets();
  }

  // Pedir que el sistema no borre los datos si falta espacio
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* ignorar */ }

  FF.Store = {
    DB, saveBlob, getBlob, deleteBlob,
    CLASSIC_ID, emptyTheme, listThemes, getTheme, saveTheme, deleteTheme,
    listSongs, addSong, deleteSong,
    get settings() { return settings; }, setSetting,
    saveGame, loadGame, initPersist,
    PRESETS, seedPresets, missingPresets
  };
})();
