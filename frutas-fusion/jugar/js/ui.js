/* Frutas Fusión — interfaz: menú, partida, temas, editor, opciones y diálogos. */
(function () {
  'use strict';
  const FF = window.FF;
  const Store = FF.Store;
  const A = FF.Audio;
  const FRUITS = FF.FRUITS;
  const LAST = FRUITS.length - 1;
  const S = () => Store.settings;
  const $ = (s, root) => (root || document).querySelector(s);
  const $$ = (s, root) => Array.from((root || document).querySelectorAll(s));
  const icon = (n) => `<svg><use href="#i-${n}"/></svg>`;
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const layer = $('#layer');

  let game = null;
  let current = 'menu';
  let activeTheme = null, activeVisuals = null, icons = [], defaultIcons = [];
  let bestAtStart = 0;

  // ---------- Avisos y espera ----------
  let toastTimer = null;
  function toast(msg, ms) {
    const old = $('.toast', layer); if (old) old.remove();
    const t = document.createElement('div');
    t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
    layer.appendChild(t);
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), ms || 2600);
  }
  let busyEl = null;
  function busy(on) {
    if (on && !busyEl) { busyEl = document.createElement('div'); busyEl.className = 'busy'; busyEl.innerHTML = '<span></span>'; layer.appendChild(busyEl); }
    if (!on && busyEl) { busyEl.remove(); busyEl = null; }
  }

  // ---------- Diálogos (pila para el botón Atrás) ----------
  const modals = [];
  function pushModal(node, onBack) { modals.push({ node, onBack }); }
  function popModal(node) { const i = modals.findIndex((m) => m.node === node); if (i >= 0) modals.splice(i, 1); }
  function closeTopModal() {
    const m = modals[modals.length - 1];
    if (!m) return false;
    m.onBack();
    return true;
  }

  function overlay(html, cls) {
    const ov = document.createElement('div');
    ov.className = 'overlay' + (cls ? ' ' + cls : '');
    ov.innerHTML = html;
    layer.appendChild(ov);
    return ov;
  }

  function askName(title, initial, okLabel) {
    return new Promise((resolve) => {
      const ov = overlay(`<div class="dialog paper" role="dialog" aria-modal="true">
        <h3>${esc(title)}</h3>
        <input type="text" maxlength="30" placeholder="Por ejemplo: Familia" value="${esc(initial || '')}" aria-label="Nombre del tema">
        <div class="err"></div>
        <div class="btns row"><button class="btn paper-btn" data-x>Cancelar</button><button class="btn primary" data-ok>${esc(okLabel)}</button></div>
      </div>`, 'top');
      const input = $('input', ov), err = $('.err', ov);
      const done = (v) => { popModal(ov); ov.remove(); resolve(v); };
      const ok = () => {
        const v = input.value.trim();
        if (!v) { err.textContent = 'Escribe un nombre para el tema.'; input.focus(); return; }
        done(v);
      };
      $('[data-x]', ov).onclick = () => done(null);
      $('[data-ok]', ov).onclick = ok;
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') ok(); });
      ov.addEventListener('click', (e) => { if (e.target === ov) done(null); });
      pushModal(ov, () => done(null));
      setTimeout(() => { input.focus(); input.select(); }, 60);
    });
  }

  function confirmBox(title, text, okLabel, danger) {
    return new Promise((resolve) => {
      const ov = overlay(`<div class="dialog paper" role="alertdialog" aria-modal="true">
        <h3>${esc(title)}</h3><p>${esc(text)}</p>
        <div class="btns row"><button class="btn paper-btn" data-x>Cancelar</button>
        <button class="btn primary" data-ok style="${danger ? 'background:var(--tomato);color:#fff' : ''}">${esc(okLabel)}</button></div>
      </div>`);
      const done = (v) => { popModal(ov); ov.remove(); resolve(v); };
      $('[data-x]', ov).onclick = () => done(false);
      $('[data-ok]', ov).onclick = () => done(true);
      ov.addEventListener('click', (e) => { if (e.target === ov) done(false); });
      pushModal(ov, () => done(false));
    });
  }

  // options: [{key, label, icon, danger}]
  function sheet(title, options) {
    return new Promise((resolve) => {
      const opts = options.filter(Boolean);
      const ov = overlay(`<div class="sheet paper" role="dialog" aria-modal="true">
        <div class="grip"></div><h4>${esc(title)}</h4>
        ${opts.map((o, i) => `<button class="opt${o.danger ? ' danger' : ''}" data-i="${i}">${icon(o.icon || 'check')}${esc(o.label)}</button>`).join('')}
        <button class="opt cancel" data-x>Cancelar</button></div>`, 'bottom');
      const done = (v) => { popModal(ov); ov.remove(); resolve(v); };
      $$('[data-i]', ov).forEach((b) => { b.onclick = () => done(opts[+b.dataset.i].key); });
      $('[data-x]', ov).onclick = () => done(null);
      ov.addEventListener('click', (e) => { if (e.target === ov) done(null); });
      pushModal(ov, () => done(null));
    });
  }

  // ---------- Selector de archivos del teléfono ----------
  function pickFiles(inputId) {
    return new Promise((resolve) => {
      const input = $('#' + inputId);
      let settled = false;
      const finish = (v) => { if (settled) return; settled = true; input.onchange = null; input.oncancel = null; resolve(v); };
      input.value = '';
      input.onchange = () => finish(input.files && input.files.length ? Array.from(input.files) : null);
      input.oncancel = () => finish(null);
      input.click();
    });
  }

  // ---------- Imágenes ----------
  async function blobToImage(blob) {
    if (!blob) return null;
    if (window.createImageBitmap) {
      try { return await createImageBitmap(blob); } catch (e) { /* probar con <img> */ }
    }
    return new Promise((resolve) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  function canvasToBlob(c, type, q) {
    return new Promise((resolve) => c.toBlob((b) => resolve(b), type, q));
  }

  function shrinkToCanvas(img, maxSide) {
    const k = Math.min(1, maxSide / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * k));
    c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  function rotate90(src) {
    const c = document.createElement('canvas');
    c.width = src.height; c.height = src.width;
    const g = c.getContext('2d');
    g.translate(c.width, 0); g.rotate(Math.PI / 2);
    g.drawImage(src, 0, 0);
    return c;
  }

  // Pantalla para encuadrar la foto dentro de la fruta
  function cropImage(file) {
    return new Promise(async (resolve) => {
      busy(true);
      const img = await blobToImage(file);
      busy(false);
      if (!img) { toast('No se pudo abrir esa imagen. Prueba con una foto JPG o PNG.'); resolve(null); return; }
      let src = shrinkToCanvas(img, 2048);
      if (img.close) img.close();
      const maybeAlpha = /png|webp|gif/i.test(file.type || '') || /\.(png|webp|gif)$/i.test(file.name || '');

      const wrap = document.createElement('div');
      wrap.className = 'crop-wrap';
      wrap.innerHTML = `
        <h3>Encuadra la foto</h3>
        <p class="tip">Arrastra para moverla y pellizca o usa la barra para acercar.</p>
        <div class="crop-stage"><canvas></canvas></div>
        <div class="crop-tools">
          <div class="line">${icon('zoom')}<input type="range" min="0" max="100" value="0" aria-label="Acercar"><button class="icon-btn" data-rot aria-label="Girar">${icon('rotate')}</button></div>
          <label class="switch-line"><span>Recortar en círculo</span><span class="switch"><input type="checkbox" checked><span></span></span></label>
          <div class="btns"><button class="btn paper-btn" data-x>Cancelar</button><button class="btn primary" data-ok>Usar foto</button></div>
        </div>`;
      layer.appendChild(wrap);
      const stage = $('.crop-stage', wrap), cv = $('canvas', stage), g = cv.getContext('2d');
      const slider = $('input[type=range]', wrap), circleBox = $('.switch input', wrap);
      if (!maybeAlpha) circleBox.checked = true;

      let circle = true, zoom = 1, cx = src.width / 2, cy = src.height / 2, S = 1;
      const minZoom = () => (circle ? 1 : Math.min(src.width, src.height) / Math.max(src.width, src.height));
      const baseScale = () => S / Math.min(src.width, src.height);
      const scale = () => baseScale() * zoom;
      const setSlider = () => {
        const z0 = minZoom();
        slider.value = Math.round(((zoom - z0) / (4 - z0)) * 100);
        slider.style.setProperty('--p', slider.value + '%');
      };
      const clampCenter = () => {
        const L = S / scale(), h = L / 2;
        cx = src.width >= L ? Math.max(h, Math.min(src.width - h, cx)) : src.width / 2;
        cy = src.height >= L ? Math.max(h, Math.min(src.height - h, cy)) : src.height / 2;
      };
      const draw = () => {
        const sc = scale();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.clearRect(0, 0, S, S);
        if (!circle) { // cuadros para ver la transparencia
          const q = S / 12;
          for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
            g.fillStyle = (x + y) % 2 ? '#2A3D35' : '#22332C'; g.fillRect(x * q, y * q, q + 1, q + 1);
          }
        }
        g.setTransform(sc, 0, 0, sc, S / 2 - cx * sc, S / 2 - cy * sc);
        g.drawImage(src, 0, 0);
        g.setTransform(1, 0, 0, 1, 0, 0);
        if (circle) {
          g.fillStyle = 'rgba(5,14,10,.62)';
          g.beginPath(); g.rect(0, 0, S, S); g.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2, true); g.fill();
          g.strokeStyle = 'rgba(255,244,220,.9)'; g.lineWidth = Math.max(2, S / 160);
          g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, Math.PI * 2); g.stroke();
        }
      };
      const fit = () => {
        S = Math.round(stage.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
        cv.width = cv.height = S;
        clampCenter(); draw();
      };
      requestAnimationFrame(fit);
      setSlider();

      slider.addEventListener('input', () => {
        const z0 = minZoom();
        zoom = z0 + (4 - z0) * (slider.value / 100);
        slider.style.setProperty('--p', slider.value + '%');
        clampCenter(); draw();
      });
      circleBox.addEventListener('change', () => {
        circle = circleBox.checked;
        zoom = Math.max(zoom, minZoom());
        setSlider(); clampCenter(); draw();
      });
      $('[data-rot]', wrap).onclick = () => {
        src = rotate90(src);
        const ox = cx; cx = src.width - cy; cy = ox;
        clampCenter(); draw();
      };

      // arrastrar y pellizcar
      const pts = new Map();
      let lastDist = 0;
      stage.addEventListener('pointerdown', (e) => {
        stage.setPointerCapture(e.pointerId);
        pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size === 2) { const [a, b] = Array.from(pts.values()); lastDist = Math.hypot(a.x - b.x, a.y - b.y); }
      });
      stage.addEventListener('pointermove', (e) => {
        if (!pts.has(e.pointerId)) return;
        const prev = pts.get(e.pointerId);
        const cur = { x: e.clientX, y: e.clientY };
        pts.set(e.pointerId, cur);
        const cssToCanvas = S / stage.clientWidth;
        if (pts.size === 1) {
          const sc = scale();
          cx -= ((cur.x - prev.x) * cssToCanvas) / sc;
          cy -= ((cur.y - prev.y) * cssToCanvas) / sc;
        } else if (pts.size === 2) {
          const [a, b] = Array.from(pts.values());
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (lastDist > 0) zoom = Math.max(minZoom(), Math.min(4, zoom * (d / lastDist)));
          lastDist = d;
          setSlider();
        }
        clampCenter(); draw();
      });
      const lift = (e) => { pts.delete(e.pointerId); lastDist = 0; if (pts.size === 2) { const [a, b] = Array.from(pts.values()); lastDist = Math.hypot(a.x - b.x, a.y - b.y); } };
      stage.addEventListener('pointerup', lift);
      stage.addEventListener('pointercancel', lift);

      const done = (v) => { popModal(wrap); wrap.remove(); resolve(v); };
      $('[data-x]', wrap).onclick = () => done(null);
      $('[data-ok]', wrap).onclick = async () => {
        const OUT = 512;
        const out = document.createElement('canvas');
        out.width = out.height = OUT;
        const o = out.getContext('2d');
        const L = S / scale();
        const usePng = !circle && maybeAlpha;
        if (!usePng) { o.fillStyle = '#ffffff'; o.fillRect(0, 0, OUT, OUT); }
        const k = OUT / L;
        o.setTransform(k, 0, 0, k, OUT / 2 - cx * k, OUT / 2 - cy * k);
        o.drawImage(src, 0, 0);
        const blob = await canvasToBlob(out, usePng ? 'image/png' : 'image/jpeg', 0.9);
        done(blob ? { blob, shape: circle ? 'circle' : 'free' } : null);
      };
      pushModal(wrap, () => done(null));
    });
  }

  async function prepareBackground(file) {
    const img = await blobToImage(file);
    if (!img) return null;
    const c = shrinkToCanvas(img, 1600);
    if (img.close) img.close();
    return canvasToBlob(c, 'image/jpeg', 0.85);
  }

  // ---------- Audios cortos para efectos ----------
  function encodeWav(buffer, seconds) {
    const rate = buffer.sampleRate;
    const n = Math.min(buffer.length, Math.floor(rate * seconds));
    const chs = Math.min(2, buffer.numberOfChannels);
    const data = new DataView(new ArrayBuffer(44 + n * chs * 2));
    const w = (o, s) => { for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); data.setUint32(4, 36 + n * chs * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, chs, true);
    data.setUint32(24, rate, true); data.setUint32(28, rate * chs * 2, true); data.setUint16(32, chs * 2, true);
    data.setUint16(34, 16, true); w(36, 'data'); data.setUint32(40, n * chs * 2, true);
    const fade = Math.floor(rate * 0.25);
    const channels = []; for (let c = 0; c < chs; c++) channels.push(buffer.getChannelData(c));
    let off = 44;
    for (let i = 0; i < n; i++) {
      const env = n < buffer.length && i > n - fade ? (n - i) / fade : 1;
      for (let c = 0; c < chs; c++) {
        const v = Math.max(-1, Math.min(1, channels[c][i] * env));
        data.setInt16(off, v < 0 ? v * 0x8000 : v * 0x7fff, true); off += 2;
      }
    }
    return new Blob([data], { type: 'audio/wav' });
  }

  const MAX_EFFECT_FILE = 3 * 1024 * 1024;
  async function prepareEffect(file) {
    const ctx = A.ensureCtx();
    if (!ctx) return file;
    if (file.size > MAX_EFFECT_FILE) return 'big';
    let buf = null;
    try {
      const ab = await file.arrayBuffer();
      buf = await new Promise((res) => {
        try { const p = ctx.decodeAudioData(ab, res, () => res(null)); if (p && p.catch) p.catch(() => res(null)); }
        catch (e) { res(null); }
      });
    } catch (e) { buf = null; }
    if (!buf) return null;
    if (buf.duration <= 4.05 && file.size < 1500000) return file;
    return encodeWav(buf, 4);
  }

  // ---------- Temas: carga de imágenes ----------
  const visualsCache = new Map();
  async function buildVisuals(theme) {
    const defaults = await FF.loadDefaultImages();
    const images = defaults.slice();
    const custom = FRUITS.map(() => false);
    const shapes = theme.fruits.map((f) => f.shape || 'circle');
    await Promise.all(theme.fruits.map(async (f, i) => {
      if (!f.img) return;
      const im = await blobToImage(await Store.getBlob(f.img));
      if (im) { images[i] = im; custom[i] = true; }
    }));
    const bg = theme.bg ? await blobToImage(await Store.getBlob(theme.bg)) : null;
    return { images, custom, shapes, ring: theme.ring !== false, upright: !!theme.upright, bg };
  }
  function visualsFor(theme, fresh) {
    if (fresh || !visualsCache.has(theme.id)) visualsCache.set(theme.id, buildVisuals(theme));
    return visualsCache.get(theme.id);
  }
  const iconURL = (vis, level, px) => FF.makeTexture(vis, level, px || 96).toDataURL('image/png');

  async function applyActiveTheme(fresh) {
    activeTheme = await Store.getTheme(S().themeId);
    if (activeTheme.builtIn && S().themeId !== Store.CLASSIC_ID) Store.setSetting('themeId', Store.CLASSIC_ID);
    activeVisuals = await visualsFor(activeTheme, fresh);
    icons = FRUITS.map((f, i) => iconURL(activeVisuals, i, 96));
    A.setThemeSounds(activeTheme);
    if (game) game.setVisuals(activeVisuals);
    renderEvo();
    $('#menu-theme').textContent = activeTheme.name;
    if (game && game.state !== 'idle') $('#hud-next').src = icons[game.next] || '';
    drawPile();
  }

  // ---------- Enlaces externos ----------
  function openExternal(href) {
    if (!/^(https?:|mailto:)/i.test(href || '')) return;
    const b = window.AndroidBridge;
    if (b && b.openExternal) b.openExternal(href);
    else window.open(href, '_blank', 'noopener');
  }

  // ---------- Textos legales (los mismos que en almack.es/frutas-fusion) ----------
  const LEGAL_DOCS = ['privacidad', 'terminos', 'condiciones', 'aviso-legal', 'licencias'];
  function openLegal(doc) {
    const ov = overlay(`<div class="legal-view" role="dialog" aria-modal="true" aria-label="Información legal">
      <header class="bar"><button class="icon-btn" data-x aria-label="Volver">${icon('back')}</button><h2>Información legal</h2></header>
      <div class="scroll"><article class="legal-doc paper"></article></div></div>`, 'full');
    const art = $('.legal-doc', ov), scroller = $('.scroll', ov);
    const done = () => { popModal(ov); ov.remove(); };
    $('[data-x]', ov).onclick = done;
    pushModal(ov, done);
    async function load(name) {
      try {
        const r = await fetch('legal/' + name + '.html', { cache: 'no-cache' });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        art.innerHTML = await r.text();
      } catch (e) {
        art.innerHTML = '<p>No se pudo abrir este texto. También está en <a href="https://almack.es/frutas-fusion/">almack.es/frutas-fusion</a>.</p>';
      }
      scroller.scrollTop = 0;
    }
    art.addEventListener('click', (e) => {
      const a = e.target.closest('a'); if (!a) return;
      e.preventDefault();
      const href = a.getAttribute('href') || '';
      const m = href.match(/^([a-z-]+)\.html$/);
      if (m && LEGAL_DOCS.includes(m[1])) load(m[1]);
      else openExternal(href);
    });
    load(LEGAL_DOCS.includes(doc) ? doc : 'privacidad');
  }

  // ---------- Pantalla neutral de edad (solo en la app, por los anuncios) ----------
  function askBirthYear() {
    return new Promise((resolve) => {
      const now = new Date().getFullYear();
      let opts = '<option value="" selected disabled>Elige el año</option>';
      for (let y = now; y >= now - 100; y--) opts += `<option value="${y}">${y}</option>`;
      const ov = overlay(`<div class="dialog paper age-gate" role="dialog" aria-modal="true" aria-labelledby="age-title">
        <h3 id="age-title">¡Hola!</h3>
        <p>Antes de empezar, dinos en qué año naciste.</p>
        <select aria-label="Año de nacimiento">${opts}</select>
        <div class="btns"><button class="btn primary" data-ok disabled>Continuar</button></div>
        <p class="fine">Solo se guarda en este teléfono. Sirve para que los anuncios sean adecuados para tu edad. <a href="#" data-legal>Política de privacidad</a></p>
      </div>`);
      const sel = $('select', ov), ok = $('[data-ok]', ov);
      sel.onchange = () => { ok.disabled = !sel.value; };
      $('[data-legal]', ov).onclick = (e) => { e.preventDefault(); openLegal('privacidad'); };
      ok.onclick = () => {
        const y = +sel.value;
        if (!y) return;
        popModal(ov); ov.remove();
        resolve(y);
      };
      // Atrás en esta pantalla: salir de la app (no se puede jugar sin contestar).
      pushModal(ov, () => { try { window.AndroidBridge.exitApp(); } catch (e) { /* nada */ } });
    });
  }

  async function startAds() {
    if (!FF.Ads.native) return;
    let y = +S().birthYear || 0;
    const now = new Date().getFullYear();
    if (!(y >= now - 120 && y <= now)) {
      y = await askBirthYear();
      Store.setSetting('birthYear', y);
    }
    FF.Ads.start(y);
  }

  function renderPrivacy() {
    $('#btn-privacy-ads').hidden = !FF.Ads.privacyOptionsRequired();
  }
  window.onPrivacyChanged = function () { if (current === 'options') renderPrivacy(); };

  // ---------- Suscripción «Sin anuncios» (solo en la app de Android) ----------
  const subNative = !!(window.AndroidBridge && window.AndroidBridge.subscriptionState);
  let sub = { known: false, active: false };
  const WAIVER = 'Quiero que la eliminación de anuncios empiece ahora mismo y acepto que, por ello, pierdo mi derecho de desistimiento de 14 días.';
  const DAY = 24 * 3600 * 1000;
  const subPrice = () => sub.price || '7,99 €';
  const fmtDate = (ms) => (ms ? new Date(ms).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');
  const fmtDateTime = (ms) => (ms ? new Date(ms).toLocaleString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
  function readSub() {
    if (!subNative) return;
    try { sub = Object.assign({ known: false, active: false }, JSON.parse(window.AndroidBridge.subscriptionState() || '{}')); } catch (e) { /* nada */ }
    FF.Ads.setSubscribed(!!sub.active);
  }
  function ageNow() { const y = +S().birthYear || 0; return y ? new Date().getFullYear() - y - 1 : 99; }

  function renderSub() {
    if (!subNative) return;
    const btn = $('#btn-noads');
    if (btn) btn.hidden = !(sub.known && !sub.active && sub.available !== false);
    $('#sub-section').hidden = false;
    const card = $('#sub-card');
    if (!card) return;
    if (!sub.known) { card.innerHTML = '<div class="setting"><span class="txt"><span class="sub">Comprobando tu suscripción…</span></span></div>'; return; }
    if (sub.active) {
      const when = sub.autoRenewing ? `Se renueva el ${fmtDate(sub.periodEnd)} por ${esc(subPrice())}` : `Cancelada: sin anuncios hasta el ${fmtDate(sub.periodEnd)}`;
      card.innerHTML = `<div class="setting"><svg class="lead sub-ok"><use href="#i-check"/></svg><span class="txt"><span class="nm">Suscripción activa: sin anuncios</span><span class="sub">${when}</span></span></div>
        <button class="setting link" data-sub="manage"><span class="txt"><span class="nm">Gestionar o cancelar en Google Play</span></span><svg class="chev"><use href="#i-chev"/></svg></button>
        ${S().subReceipt ? '<button class="setting link" data-sub="receipt"><span class="txt"><span class="nm">Ver justificante</span></span><svg class="chev"><use href="#i-chev"/></svg></button>' : ''}`;
    } else {
      card.innerHTML = `<div class="setting"><span class="txt"><span class="nm">Quitar los anuncios</span><span class="sub">${esc(subPrice())} al año, IVA incluido. Se renueva cada año; puedes cancelarla cuando quieras.</span></span>
          <button class="btn small primary" data-sub="offer"${sub.available === false ? ' disabled' : ''}>Ver</button></div>
        <button class="setting link" data-sub="restore"><span class="txt"><span class="nm">Restaurar compra</span><span class="sub">Si ya la pagaste con esta cuenta de Google Play</span></span><svg class="chev"><use href="#i-chev"/></svg></button>
        ${sub.available === false ? '<p class="sub-na">Google Play no está disponible ahora en este dispositivo.</p>' : ''}`;
    }
  }

  function openSubOffer() {
    if (!subNative) return;
    if (sub.active) { toast('Ya tienes la suscripción «Sin anuncios» activa.'); return; }
    const under18 = ageNow() < 18;
    const a = 6 + Math.floor(Math.random() * 4), b = 6 + Math.floor(Math.random() * 4);
    const ov = overlay(`<div class="dialog paper sub-offer" role="dialog" aria-modal="true" aria-labelledby="sub-title">
      <h3 id="sub-title">Quitar los anuncios</h3>
      <p class="sub-price"><b>${esc(subPrice())}</b> al año <span>IVA incluido</span></p>
      <ul class="sub-points">
        <li>Sin banner ni anuncios a pantalla completa en Frutas Fusión.</li>
        <li>En todos tus dispositivos con esta cuenta de Google Play.</li>
        <li><b>Se renueva cada año</b> por ${esc(subPrice())} hasta que la canceles en Google Play. Te avisaremos al menos 15 días antes de cada renovación.</li>
        <li>Si la cancelas, sigues sin anuncios hasta el final del año pagado.</li>
      </ul>
      ${under18 ? `<div class="sub-minor"><p>Si eres menor de edad, pide permiso a tu padre, madre o tutor antes de comprar.</p>
        <label>Pregunta para adultos: ¿cuánto es ${a} × ${b}?<input type="number" inputmode="numeric" data-gate aria-label="Respuesta"></label></div>` : ''}
      <label class="waiver"><input type="checkbox" data-waiver><span>${esc(WAIVER).replace('pierdo mi derecho de desistimiento de 14 días', '<b>pierdo mi derecho de desistimiento de 14 días</b>')}</span></label>
      <div class="btns"><button class="btn primary" data-buy disabled>Pagar con Google Play</button><button class="btn paper-btn" data-x>Ahora no</button></div>
      <p class="fine"><a href="#" data-doc="condiciones">Condiciones de la suscripción</a> · <a href="#" data-doc="privacidad">Privacidad</a></p>
    </div>`);
    const buy = $('[data-buy]', ov), waiver = $('[data-waiver]', ov), gate = $('[data-gate]', ov);
    const check = () => { buy.disabled = !(waiver.checked && (!gate || +gate.value === a * b)); };
    waiver.onchange = check;
    if (gate) gate.oninput = check;
    const done = () => { popModal(ov); ov.remove(); };
    $('[data-x]', ov).onclick = done;
    $$('[data-doc]', ov).forEach((l) => { l.onclick = (e) => { e.preventDefault(); openLegal(l.dataset.doc); }; });
    buy.onclick = () => {
      if (buy.disabled) return;
      Store.setSetting('subConsent', { ts: Date.now(), text: WAIVER, price: subPrice() });
      done();
      busy(true);
      setTimeout(() => busy(false), 20000);  // por si Google Play no responde
      try { window.AndroidBridge.buySubscription(); } catch (e) { busy(false); }
    };
    pushModal(ov, done);
  }

  function buildReceipt() {
    const c = S().subConsent || {};
    return [
      'Justificante de suscripción · Frutas Fusión',
      '',
      'Producto: suscripción anual «Sin anuncios» de Frutas Fusión (sin banner ni anuncios a pantalla completa).',
      `Precio: ${subPrice()} al año, IVA incluido. Se renueva cada año hasta que la canceles en Google Play; te avisaremos al menos 15 días antes.`,
      `Fecha de compra: ${fmtDateTime(sub.purchaseTime)}`,
      `Número de pedido de Google Play: ${sub.orderId || '—'}`,
      `Próxima renovación: ${fmtDate(sub.periodEnd)}`,
      '',
      `Consentimiento expreso dado el ${fmtDateTime(c.ts)}: «${c.text || WAIVER}»`,
      'Por ello no se aplica el derecho de desistimiento de 14 días (art. 103.m del texto refundido de la Ley General para la Defensa de los Consumidores y Usuarios). Tus derechos de garantía no cambian.',
      '',
      'Vendedor: ALMACK INGENIERIA Y SERVICIOS, S.L. · NIF B75493031 · Calle Mayor, 11, 24329 Sahagún (León), España · contacto@almack.es',
      'Condiciones de la suscripción: https://almack.es/frutas-fusion/condiciones.html',
      'Gestionar o cancelar: Google Play › Pagos y suscripciones › Suscripciones'
    ].join('\n');
  }

  function showReceipt(fresh) {
    const text = fresh ? buildReceipt() : (S().subReceipt || buildReceipt());
    if (fresh) Store.setSetting('subReceipt', text);
    let canNotify = true;
    try { canNotify = window.AndroidBridge.notificationsEnabled(); } catch (e) { /* nada */ }
    const ov = overlay(`<div class="dialog paper sub-receipt" role="dialog" aria-modal="true" aria-labelledby="rc-title">
      <h3 id="rc-title">${fresh ? '¡Listo! Ya no verás anuncios' : 'Justificante de tu suscripción'}</h3>
      ${fresh ? '<p>Guarda o envíate este justificante: confirma tu compra y tu renuncia al desistimiento.</p>' : ''}
      <pre class="receipt">${esc(text)}</pre>
      <div class="btns">
        <button class="btn primary" data-share>Enviar o guardar el justificante</button>
        ${fresh && !canNotify ? '<button class="btn paper-btn" data-notify>Avisarme antes de renovar</button>' : ''}
        <button class="btn paper-btn" data-x>Cerrar</button>
      </div></div>`);
    const done = () => { popModal(ov); ov.remove(); };
    $('[data-x]', ov).onclick = done;
    $('[data-share]', ov).onclick = () => { try { window.AndroidBridge.shareText('Justificante de Frutas Fusión: suscripción Sin anuncios', text); } catch (e) { /* nada */ } };
    const nb = $('[data-notify]', ov);
    if (nb) nb.onclick = () => { try { window.AndroidBridge.requestNotifications(); } catch (e) { /* nada */ } nb.remove(); };
    pushModal(ov, done);
  }

  // Aviso dentro del juego antes de la renovación (además de la notificación y del correo de Google Play)
  function maybeRenewalNotice() {
    if (!sub.active || !sub.autoRenewing || !sub.periodEnd || current !== 'menu' || modals.length) return;
    const left = sub.periodEnd - Date.now();
    if (left > 30 * DAY || left <= 0 || S().subNoticeFor === sub.periodEnd) return;
    Store.setSetting('subNoticeFor', sub.periodEnd);
    const ov = overlay(`<div class="dialog paper" role="dialog" aria-modal="true" aria-labelledby="rn-title">
      <h3 id="rn-title">Tu suscripción se renueva pronto</h3>
      <p>La suscripción «Sin anuncios» se renovará el <b>${fmtDate(sub.periodEnd)}</b> por <b>${esc(subPrice())}</b>. Si no la cancelas, Google Play te cobrará y seguirás sin anuncios otro año. Si no quieres renovarla, cancélala en Google Play antes de esa fecha.</p>
      <div class="btns"><button class="btn primary" data-manage>Gestionar en Google Play</button><button class="btn paper-btn" data-x>Entendido</button></div></div>`);
    const done = () => { popModal(ov); ov.remove(); };
    $('[data-x]', ov).onclick = done;
    $('[data-manage]', ov).onclick = () => { try { window.AndroidBridge.manageSubscription(); } catch (e) { /* nada */ } done(); };
    pushModal(ov, done);
  }

  window.onSubscriptionChanged = function (state) {
    sub = Object.assign({ known: false, active: false }, state || {});
    FF.Ads.setSubscribed(!!sub.active);
    renderSub();
    setTimeout(maybeRenewalNotice, 600);
  };
  window.onPurchaseResult = function (status, state) {
    busy(false);
    if (state) window.onSubscriptionChanged(state);
    if (status === 'ok') showReceipt(true);
    else if (status === 'pending') toast('El pago está pendiente. Cuando Google Play lo confirme, se quitarán los anuncios.', 4500);
    else if (status === 'owned') toast('Ya tenías la suscripción: la hemos recuperado.');
    else if (status === 'unavailable') toast('La suscripción no está disponible ahora. Comprueba la conexión y que Google Play esté actualizado.', 4500);
    else if (status !== 'cancelled') toast('No se pudo completar la compra. Inténtalo de nuevo más tarde.', 4000);
  };
  window.onNotificationsResult = function (granted) {
    toast(granted ? 'Te avisaremos antes de cada renovación.' : 'Sin permiso de notificaciones: te avisaremos dentro del juego y Google Play te enviará un correo.', 4200);
  };

  // ---------- Menú ----------
  let pileLayout = null;
  function computePile() {
    const { Engine, Bodies, Composite, Body } = Matter;
    const eng = Engine.create();
    eng.gravity.y = 1.4;
    const W = 360, H = 200, k = 0.62;
    Composite.add(eng.world, [
      Bodies.rectangle(W / 2, H + 25, W * 2, 50, { isStatic: true }),
      Bodies.rectangle(-25, 0, 50, H * 4, { isStatic: true }),
      Bodies.rectangle(W + 25, 0, 50, H * 4, { isStatic: true })
    ]);
    const order = [[9, 70], [10, 190], [8, 300], [7, 120], [6, 250], [5, 40], [4, 330], [3, 160], [2, 220], [1, 100], [0, 280]];
    const bodies = [];
    order.forEach(([lvl, x], i) => {
      const b = Bodies.circle(x, -60 - i * 70, FRUITS[lvl].r * k, { restitution: 0.1, friction: 0.3, density: 0.001 });
      Body.setAngle(b, (i * 0.7) % 1 - 0.5);
      b.lvl = lvl; bodies.push(b);
    });
    Composite.add(eng.world, bodies);
    for (let s = 0; s < 700; s++) Engine.update(eng, 1000 / 60);
    pileLayout = { W, H, items: bodies.map((b) => ({ l: b.lvl, x: b.position.x, y: b.position.y, a: b.angle, r: FRUITS[b.lvl].r * k })) };
  }
  function drawPile() {
    const cv = $('#menu-pile');
    if (!cv || !activeVisuals || current !== 'menu') return;
    if (!pileLayout) computePile();
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const g = cv.getContext('2d');
    const top = Math.min(...pileLayout.items.map((it) => it.y - it.r));
    const ph = pileLayout.H - top;
    const sc = Math.min(w / pileLayout.W, h / ph);
    g.setTransform(dpr * sc, 0, 0, dpr * sc, (w - pileLayout.W * sc) / 2 * dpr, (h - ph * sc) * dpr - top * sc * dpr);
    for (const it of pileLayout.items) {
      const tex = FF.makeTexture(activeVisuals, it.l, it.r * 2 * sc * dpr);
      g.save(); g.translate(it.x, it.y); if (!activeVisuals.upright) g.rotate(it.a);
      g.drawImage(tex, -it.r, -it.r, it.r * 2, it.r * 2);
      g.restore();
    }
  }

  function refreshMenu() {
    $('#menu-best').textContent = S().best;
    $('#btn-continue').hidden = !Store.loadGame();
  }

  function show(name) {
    $$('.screen').forEach((s) => s.classList.toggle('active', s.id === 'scr-' + name));
    current = name;
    if (name === 'menu') { refreshMenu(); requestAnimationFrame(drawPile); setTimeout(maybeRenewalNotice, 400); }
  }

  function goMenu() {
    A.Music.pause();
    A.Music.stopPreview();
    show('menu');
  }

  // ---------- Partida ----------
  function renderEvo() {
    const evo = $('#evo');
    evo.innerHTML = icons.map((src, i) => `<img src="${src}" alt="${esc(FRUITS[i].name)}" data-l="${i}">`).join('');
    markEvo(game ? game.maxLevel || 0 : 0);
  }
  function markEvo(max) {
    $$('#evo img').forEach((im) => {
      const l = +im.dataset.l;
      im.classList.toggle('got', l <= max);
      im.classList.toggle('top', l === max);
    });
  }

  const hooks = {
    onScore(s) {
      $('#hud-score').textContent = s;
      if (s > S().best) Store.setSetting('best', s);
      $('#hud-best').textContent = S().best;
    },
    onNext(l) { $('#hud-next').src = icons[l] || ''; },
    onMaxLevel(m) { markEvo(m); },
    onGameOver(score) { showGameOver(score); }
  };

  async function startGame(saved) {
    closeDialog('#dlg-over'); closeDialog('#dlg-pause');
    show('game');
    await nextFrame();
    game.resize();
    bestAtStart = S().best;
    if (saved) game.restore(saved);
    else { Store.saveGame(null); game.newGame(); }
    A.Music.start();
  }

  function openDialog(sel, onBack) {
    const d = $(sel);
    if (!d.hidden) return;
    d.hidden = false;
    pushModal(d, onBack);
  }
  function closeDialog(sel) {
    const d = $(sel);
    if (d.hidden) return;
    d.hidden = true;
    popModal(d);
  }

  function openPause() {
    if (current !== 'game' || game.state !== 'playing') return;
    game.pause();
    renderPause();
    openDialog('#dlg-pause', resumeGame);
  }
  function renderPause() {
    const s = S();
    const name = A.Music.currentName();
    $('#pause-song').textContent = name || 'Música apagada';
    $('#pause-next').hidden = !(s.musicOn && s.musicSource === 'mine' && A.Music.songs.length > 1);
    $('#q-music').classList.toggle('off', !s.musicOn);
    $('#q-sfx').classList.toggle('off', !s.sfxOn);
  }
  function resumeGame() {
    closeDialog('#dlg-pause');
    game.resume();
    if (S().musicOn) A.Music.start();
  }

  function showGameOver(score) {
    const isRecord = score > bestAtStart && score > 0;
    if (score > S().best) Store.setSetting('best', score);
    $('#over-score').textContent = score;
    const rec = $('#over-rec');
    rec.textContent = isRecord ? '¡Nuevo récord!' : 'Récord ' + S().best;
    rec.classList.toggle('new', isRecord);
    const m = game.maxLevel || 0;
    $('#over-fruit').innerHTML = `<img src="${icons[m]}" alt="">Fruta más grande: ${esc(FRUITS[m].name)}`;
    openDialog('#dlg-over', overToMenu);
  }
  function overToMenu() {
    FF.Ads.breakpoint(() => { closeDialog('#dlg-over'); game.stop(); goMenu(); });
  }

  // ---------- Pantalla de temas ----------
  async function renderThemes() {
    const list = $('#theme-list');
    const themes = await Store.listThemes();
    const activeId = S().themeId;
    const html = [];
    for (const t of themes) {
      const vis = await visualsFor(t);
      const peek = [0, 2, 4, 7, 10].map((l) => `<img src="${iconURL(vis, l, 72)}" alt="">`).join('');
      const imgs = t.fruits.filter((f) => f.img).length;
      const sonidos = t.fruits.filter((f) => f.snd).length + (t.drop ? 1 : 0) + (t.over ? 1 : 0);
      const sonTxt = sonidos ? `${sonidos} ${sonidos === 1 ? 'sonido propio' : 'sonidos propios'}` : '';
      let meta;
      if (t.builtIn) meta = 'Frutas y sonidos originales';
      else if (t.preset) meta = sonTxt ? `Tema incluido, con ${sonTxt}` : 'Tema incluido';
      else if (imgs || sonidos) meta = [imgs ? `${imgs} ${imgs === 1 ? 'imagen' : 'imágenes'}` : '', sonidos ? `${sonidos} ${sonidos === 1 ? 'sonido' : 'sonidos'}` : ''].filter(Boolean).join(' y ');
      else meta = 'Aún sin imágenes ni sonidos';
      const on = t.id === activeId;
      html.push(`<div class="theme-card paper${on ? ' active' : ''}" data-id="${esc(t.id)}">
        <div class="info"><div class="name">${esc(t.name)}${on ? '<span class="badge">En uso</span>' : ''}</div><div class="meta">${esc(meta)}</div>
          <div class="peek">${peek}</div></div>
        <div class="acts">${on ? '' : '<button class="btn small primary" data-use>Usar</button>'}${t.builtIn ? '' : `<button class="icon-btn" data-edit aria-label="Editar ${esc(t.name)}">${icon('edit')}</button>`}</div>
      </div>`);
    }
    list.innerHTML = html.join('');
    $('#btn-restore-presets').hidden = !(await Store.missingPresets()).length;
  }

  async function useTheme(id) {
    Store.setSetting('themeId', id);
    busy(true);
    await applyActiveTheme();
    busy(false);
    toast(`Jugarás con el tema «${activeTheme.name}»`);
  }

  async function createTheme() {
    const name = await askName('Nuevo tema', '', 'Crear');
    if (!name) return;
    const t = Store.emptyTheme(name);
    await Store.saveTheme(t);
    Store.setSetting('themeId', t.id);
    await applyActiveTheme(true);
    await openEditor(t.id);
  }

  // ---------- Editor de tema ----------
  let editing = null, editVisuals = null;

  async function openEditor(id) {
    busy(true);
    editing = await Store.getTheme(id);
    if (editing.builtIn) { busy(false); return; }
    editVisuals = await visualsFor(editing);
    busy(false);
    renderEditor();
    show('editor');
    $('#scr-editor .scroll').scrollTop = 0;
  }

  function renderEditor() {
    const t = editing;
    $('#ed-title').textContent = t.name;
    const isActive = t.id === S().themeId;
    $('#ed-use').innerHTML = isActive ? `${icon('play')}Jugar con este tema` : `${icon('check')}Usar este tema`;
    $('#ed-fruits').innerHTML = FRUITS.map((f, i) => {
      const slot = t.fruits[i];
      const sub = (slot.img ? '<span class="on">Imagen propia</span>' : 'Dibujo original') +
        (slot.snd ? ' y <span class="on">sonido propio</span>' : '');
      return `<li class="fruit-row paper" data-i="${i}">
        <div class="pic"><img class="main" src="${iconURL(editVisuals, i, 108)}" alt="">${slot.img ? `<img class="orig" src="${defaultIcons[i]}" alt="">` : ''}</div>
        <div class="txt"><div class="nm">${i + 1}. ${esc(f.name)}</div><div class="sub">${sub}</div></div>
        <div class="acts">
          <button class="chip${slot.img ? ' set' : ''}" data-act="img" aria-label="Imagen de ${esc(f.name)}">${icon('image')}Imagen</button>
          <button class="chip${slot.snd ? ' set' : ''}" data-act="snd" aria-label="Sonido de ${esc(f.name)}">${icon('sound')}Sonido</button>
        </div></li>`;
    }).join('');
    $('#ed-extras').innerHTML = `
      <div class="paper extra-row" data-x="bg"><div class="txt"><div class="nm">Fondo del juego</div><div class="sub">${t.bg ? '<span style="color:var(--leaf);font-weight:800">Foto propia</span> detrás del cajón' : 'Una foto detrás del cajón'}</div></div>
        <button class="chip${t.bg ? ' set' : ''}" data-act="bg">${icon('image')}Imagen</button></div>
      <div class="paper extra-row" data-x="drop"><div class="txt"><div class="nm">Sonido al soltar</div><div class="sub">Cuando cae una fruta</div></div>
        <button class="chip${t.drop ? ' set' : ''}" data-act="drop">${icon('sound')}Sonido</button></div>
      <div class="paper extra-row" data-x="over"><div class="txt"><div class="nm">Sonido de fin de partida</div><div class="sub">Cuando se llena el cajón</div></div>
        <button class="chip${t.over ? ' set' : ''}" data-act="over">${icon('sound')}Sonido</button></div>
      <label class="paper extra-row"><div class="txt"><div class="nm">Borde de color en las fotos</div><div class="sub">Ayuda a saber qué fruta es cada foto</div></div>
        <span class="switch"><input type="checkbox" id="ed-ring"${t.ring !== false ? ' checked' : ''}><span></span></span></label>
      <label class="paper extra-row"><div class="txt"><div class="nm">Imágenes siempre derechas</div><div class="sub">No giran al rodar: útil para números, letras y caras</div></div>
        <span class="switch"><input type="checkbox" id="ed-upright"${t.upright ? ' checked' : ''}><span></span></span></label>`;
    $('#ed-ring').onchange = (e) => saveEdit(() => { editing.ring = e.target.checked; }, false);
    $('#ed-upright').onchange = (e) => saveEdit(() => { editing.upright = e.target.checked; }, false);
  }

  async function saveEdit(mutate, reloadImages, oldBlobs) {
    mutate();
    await Store.saveTheme(editing);
    for (const id of oldBlobs || []) { if (id) { A.Sfx.forget(id); await Store.deleteBlob(id); } }
    editVisuals = await visualsFor(editing, true);
    renderEditor();
    if (editing.id === S().themeId) await applyActiveTheme(false);
  }

  async function editFruitImage(i) {
    const slot = editing.fruits[i];
    const key = await sheet(FRUITS[i].name, [
      { key: 'pick', label: slot.img ? 'Cambiar por otra foto' : 'Elegir foto del teléfono', icon: 'image' },
      slot.img && { key: 'remove', label: 'Volver al dibujo original', icon: 'restart', danger: true }
    ]);
    if (key === 'pick') {
      const files = await pickFiles('in-image');
      if (!files) return;
      const res = await cropImage(files[0]);
      if (!res) return;
      busy(true);
      const id = await Store.saveBlob(res.blob);
      const old = slot.img;
      await saveEdit(() => { slot.img = id; slot.shape = res.shape; slot.preset = false; }, true, [old]);
      busy(false);
      toast(`Foto puesta en ${FRUITS[i].name}`);
    } else if (key === 'remove') {
      const old = slot.img;
      await saveEdit(() => { slot.img = null; slot.shape = 'circle'; slot.preset = false; }, true, [old]);
    }
  }

  async function editSound(label, getId, setId, fallback) {
    const cur = getId();
    const key = await sheet(label, [
      { key: 'pick', label: cur ? 'Cambiar por otro audio' : 'Elegir audio del teléfono', icon: 'sound' },
      { key: 'listen', label: cur ? 'Escuchar el sonido propio' : 'Escuchar el sonido original', icon: 'play' },
      cur && { key: 'remove', label: 'Volver al sonido original', icon: 'restart', danger: true }
    ]);
    if (key === 'listen') A.Sfx.preview(cur, fallback);
    else if (key === 'pick') {
      const files = await pickFiles('in-audio');
      if (!files) return;
      busy(true);
      const blob = await prepareEffect(files[0]);
      if (blob === 'big') { busy(false); toast('Ese audio es demasiado largo para un efecto. Elige uno corto (de pocos segundos) o súbelo como canción en Opciones.', 4500); return; }
      if (!blob) { busy(false); toast('No se pudo leer ese audio. Prueba con un archivo mp3, m4a u ogg.'); return; }
      const id = await Store.saveBlob(blob);
      await saveEdit(() => setId(id), false, [cur]);
      busy(false);
      A.Sfx.preview(id, fallback);
      toast(blob !== files[0] ? 'Sonido guardado (se usan sus primeros 4 segundos)' : 'Sonido guardado');
    } else if (key === 'remove') {
      await saveEdit(() => setId(null), false, [cur]);
    }
  }

  async function editBackground() {
    const cur = editing.bg;
    const key = await sheet('Fondo del juego', [
      { key: 'pick', label: cur ? 'Cambiar por otra foto' : 'Elegir foto del teléfono', icon: 'image' },
      cur && { key: 'remove', label: 'Quitar el fondo', icon: 'trash', danger: true }
    ]);
    if (key === 'pick') {
      const files = await pickFiles('in-image');
      if (!files) return;
      busy(true);
      const blob = await prepareBackground(files[0]);
      if (!blob) { busy(false); toast('No se pudo abrir esa imagen. Prueba con una foto JPG o PNG.'); return; }
      const id = await Store.saveBlob(blob);
      await saveEdit(() => { editing.bg = id; }, true, [cur]);
      busy(false);
    } else if (key === 'remove') {
      await saveEdit(() => { editing.bg = null; }, true, [cur]);
    }
  }

  // ---------- Opciones ----------
  function setRange(input, v) { input.value = Math.round(v * 100); input.style.setProperty('--p', input.value + '%'); }

  function renderOptions() {
    const s = S();
    $('#opt-music').checked = s.musicOn;
    $('#music-card').classList.toggle('disabled', !s.musicOn);
    $$('#music-card .seg button').forEach((b) => b.classList.toggle('on', b.dataset.src === s.musicSource));
    setRange($('#opt-music-vol'), s.musicVol);
    $('#opt-shuffle').checked = s.shuffle;
    $('#opt-sfx').checked = s.sfxOn;
    setRange($('#opt-sfx-vol'), s.sfxVol);
    $('#opt-vibrate').checked = s.vibrate;
    $('#opt-best-sub').textContent = s.best + ' puntos';
    renderSongs();
    renderPrivacy();
    renderSub();
  }

  function renderSongs() {
    const songs = A.Music.songs;
    $('#song-empty').hidden = songs.length > 0;
    $('#shuffle-row').hidden = songs.length < 2;
    const playingId = A.Music.previewId;
    $('#song-list').innerHTML = songs.map((s) => `<li class="song${s.id === playingId ? ' playing' : ''}" data-id="${esc(s.id)}">
      <span class="nm">${esc(s.name)}</span>
      <button class="mini" data-act="play" aria-label="${s.id === playingId ? 'Parar' : 'Escuchar'} ${esc(s.name)}">${icon(s.id === playingId ? 'stop' : 'play')}</button>
      <button class="mini del" data-act="del" aria-label="Quitar ${esc(s.name)}">${icon('trash')}</button></li>`).join('');
  }

  const AUDIO_EXT = /\.(mp3|m4a|aac|ogg|oga|opus|wav|flac|webm|3gp|amr|mid|midi)$/i;
  async function addSongs() {
    const files = await pickFiles('in-songs');
    if (!files) return;
    busy(true);
    let n = 0;
    const firstTime = A.Music.songs.length === 0;
    for (const f of files) {
      if (!(f.type && f.type.startsWith('audio')) && !AUDIO_EXT.test(f.name || '')) continue;
      try { await Store.addSong(f); n++; } catch (e) { /* sin espacio u otro error */ }
    }
    await A.Music.reloadSongs();
    busy(false);
    if (!n) { toast('Esos archivos no son de audio. Elige canciones mp3, m4a, ogg o wav.'); return; }
    if (firstTime && S().musicSource !== 'mine') Store.setSetting('musicSource', 'mine');
    renderOptions();
    toast(n === 1 ? 'Canción añadida' : `${n} canciones añadidas`);
  }

  // ---------- Botón Atrás y ciclo de vida ----------
  window.onAndroidBack = function () {
    if (closeTopModal()) return true;
    if (current === 'game') {
      if (game.state === 'playing') openPause();
      else if (game.state === 'over') overToMenu();
      return true;
    }
    if (current === 'editor') { show('themes'); renderThemes(); return true; }
    if (current === 'themes' || current === 'options') { goMenu(); return true; }
    return false;
  };

  window.onAndroidPause = function () {
    if (current === 'game' && game.state === 'playing') openPause();
    if (game) game.autosave();
    A.Music.pause();
    A.Music.stopPreview();
    if (current === 'options') renderSongs();
  };
  window.onAndroidResume = function () {
    if (FF.Ads.showing) return;
    if (current === 'game' && game.state !== 'idle' && S().musicOn) A.Music.start();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) window.onAndroidPause(); else window.onAndroidResume();
  });

  // ---------- Conexión de botones ----------
  function bind() {
    $('#btn-play').onclick = async () => {
      if (Store.loadGame()) {
        const ok = await confirmBox('Empezar de nuevo', 'Tienes una partida a medias. Si empiezas otra, se perderá.', 'Empezar');
        if (!ok) return;
      }
      startGame(null);
    };
    $('#btn-continue').onclick = () => { const s = Store.loadGame(); startGame(s); };
    $('#btn-themes').onclick = async () => { show('themes'); await renderThemes(); };
    $('#btn-options').onclick = async () => { await A.Music.reloadSongs(); renderOptions(); show('options'); };
    $$('[data-back]').forEach((b) => { b.onclick = () => window.onAndroidBack(); });

    // Partida
    $('#btn-pause').onclick = openPause;
    $('#pause-resume').onclick = resumeGame;
    $('#pause-restart').onclick = async () => {
      const ok = await confirmBox('Empezar de nuevo', 'Se perderá la partida actual.', 'Empezar');
      if (!ok) return;
      closeDialog('#dlg-pause');
      FF.Ads.breakpoint((afterAd) => {
        bestAtStart = S().best;
        Store.saveGame(null);
        game.newGame();
        if (afterAd && S().musicOn) A.Music.start();
      });
    };
    $('#pause-menu').onclick = () => { closeDialog('#dlg-pause'); game.autosave(); game.stop(); FF.Ads.breakpoint(goMenu); };
    $('#pause-next').onclick = () => { A.Music.next(); setTimeout(renderPause, 250); };
    $('#q-music').onclick = () => {
      Store.setSetting('musicOn', !S().musicOn);
      if (S().musicOn) A.Music.start(); else A.Music.pause();
      setTimeout(renderPause, 200);
    };
    $('#q-sfx').onclick = () => { Store.setSetting('sfxOn', !S().sfxOn); A.applyVolumes(); renderPause(); };
    A.Music.onSongChange = () => { if (!$('#dlg-pause').hidden) renderPause(); };
    $('#over-again').onclick = () => FF.Ads.breakpoint(() => { closeDialog('#dlg-over'); startGame(null); });
    $('#over-menu').onclick = overToMenu;

    // Temas
    $('#btn-new-theme').onclick = createTheme;
    $('#btn-restore-presets').onclick = async () => {
      busy(true);
      try { await Store.seedPresets(true); toast('Temas incluidos recuperados'); }
      catch (e) { toast('No se pudieron recuperar los temas incluidos.'); }
      busy(false);
      await renderThemes();
    };
    $('#theme-list').addEventListener('click', async (e) => {
      const card = e.target.closest('.theme-card'); if (!card) return;
      const id = card.dataset.id;
      if (e.target.closest('[data-edit]')) { await openEditor(id); return; }
      if (id !== S().themeId) { await useTheme(id); await renderThemes(); }
    });

    // Editor
    $('#ed-rename').onclick = async () => {
      const name = await askName('Nombre del tema', editing.name, 'Guardar');
      if (!name) return;
      await saveEdit(() => { editing.name = name; }, false);
    };
    $('#ed-fruits').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]'); if (!btn) return;
      const i = +btn.closest('.fruit-row').dataset.i;
      if (btn.dataset.act === 'img') editFruitImage(i);
      else {
        const fb = i === LAST ? () => A.Sfx.synth.watermelon() : () => A.Sfx.synth.merge(i);
        editSound(`Sonido de ${FRUITS[i].name}`, () => editing.fruits[i].snd, (id) => { editing.fruits[i].snd = id; }, fb);
      }
    });
    $('#ed-extras').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-act]'); if (!btn) return;
      const act = btn.dataset.act;
      if (act === 'bg') editBackground();
      else if (act === 'drop') editSound('Sonido al soltar', () => editing.drop, (id) => { editing.drop = id; }, () => A.Sfx.synth.drop());
      else if (act === 'over') editSound('Sonido de fin de partida', () => editing.over, (id) => { editing.over = id; }, () => A.Sfx.synth.gameOver());
    });
    $('#ed-use').onclick = async () => {
      if (editing.id !== S().themeId) { await useTheme(editing.id); renderEditor(); return; }
      const saved = Store.loadGame();
      startGame(saved || null);
    };
    $('#ed-delete').onclick = async () => {
      const extra = editing.preset ? ' Podrás recuperarlo desde la lista de temas.' : '';
      const ok = await confirmBox('Borrar tema', `Se borrará «${editing.name}» con sus imágenes y sonidos.${extra}`, 'Borrar', true);
      if (!ok) return;
      busy(true);
      const wasActive = editing.id === S().themeId;
      await Store.deleteTheme(editing);
      visualsCache.delete(editing.id);
      if (wasActive) { Store.setSetting('themeId', Store.CLASSIC_ID); await applyActiveTheme(); }
      busy(false);
      show('themes');
      await renderThemes();
      toast('Tema borrado');
    };

    // Opciones
    $('#opt-music').onchange = (e) => { Store.setSetting('musicOn', e.target.checked); if (!e.target.checked) A.Music.pause(); renderOptions(); };
    $$('#music-card .seg button').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.src === 'mine' && !A.Music.songs.length) toast('Añade canciones abajo para usar las tuyas');
        Store.setSetting('musicSource', b.dataset.src);
        A.Music.restartSource();
        renderOptions();
      };
    });
    $('#opt-music-vol').oninput = (e) => { Store.setSetting('musicVol', e.target.value / 100); e.target.style.setProperty('--p', e.target.value + '%'); A.applyVolumes(); };
    $('#opt-shuffle').onchange = (e) => Store.setSetting('shuffle', e.target.checked);
    $('#opt-sfx').onchange = (e) => { Store.setSetting('sfxOn', e.target.checked); A.applyVolumes(); if (e.target.checked) A.Sfx.tap(); };
    $('#opt-sfx-vol').oninput = (e) => { Store.setSetting('sfxVol', e.target.value / 100); e.target.style.setProperty('--p', e.target.value + '%'); A.applyVolumes(); };
    $('#opt-sfx-vol').onchange = () => { if (S().sfxOn) A.Sfx.merge(3); };
    $('#opt-vibrate').onchange = (e) => { Store.setSetting('vibrate', e.target.checked); if (e.target.checked) FF.vibrate(40); };
    $('#btn-reset-best').onclick = async () => {
      const ok = await confirmBox('Poner el récord a cero', `Tu récord actual es ${S().best} puntos.`, 'Poner a cero', true);
      if (!ok) return;
      Store.setSetting('best', 0);
      renderOptions();
    };
    $('#btn-add-songs').onclick = addSongs;
    $('#song-list').addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-act]'); if (!btn) return;
      const id = btn.closest('.song').dataset.id;
      const song = A.Music.songs.find((s) => s.id === id); if (!song) return;
      if (btn.dataset.act === 'play') {
        if (A.Music.previewId === id) A.Music.stopPreview();
        else if (!(await A.Music.preview(song, renderSongs))) toast('No se pudo reproducir esa canción.');
        renderSongs();
      } else {
        const ok = await confirmBox('Quitar canción', `Se quitará «${song.name}» de tus canciones.`, 'Quitar', true);
        if (!ok) return;
        if (A.Music.previewId === id) A.Music.stopPreview();
        await Store.deleteSong(song);
        await A.Music.reloadSongs();
        A.Music.restartSource();
        renderOptions();
      }
    });
    $('#btn-goto-theme-sounds').onclick = async () => {
      if (activeTheme && !activeTheme.builtIn) { await openEditor(activeTheme.id); return; }
      show('themes');
      await renderThemes();
      toast('El tema Clásico no se puede cambiar. Usa o crea otro tema para poner tus sonidos.', 3600);
    };

    // Privacidad y legal
    $('#btn-privacy-ads').onclick = () => FF.Ads.showPrivacyOptions();
    // Suscripción
    if ($('#btn-noads')) $('#btn-noads').onclick = openSubOffer;
    $('#sub-card').addEventListener('click', (e) => {
      const b = e.target.closest('[data-sub]'); if (!b || b.disabled) return;
      const act = b.dataset.sub;
      if (act === 'offer') openSubOffer();
      else if (act === 'restore') { try { window.AndroidBridge.restorePurchases(); } catch (e2) { /* nada */ } toast('Comprobando tus compras en Google Play…'); }
      else if (act === 'manage') { try { window.AndroidBridge.manageSubscription(); } catch (e2) { /* nada */ } }
      else if (act === 'receipt') showReceipt(false);
    });
    $$('[data-legal-doc]').forEach((b) => { b.onclick = () => openLegal(b.dataset.legalDoc); });

    window.addEventListener('resize', () => { if (current === 'menu') drawPile(); });
  }

  // ---------- Inicio ----------
  async function init() {
    await Store.initPersist();
    A.applyVolumes();
    try { await Store.seedPresets(); } catch (e) { console.warn('Temas incluidos:', e); }
    try { await Promise.race([document.fonts.load('600 26px Fredoka'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) { /* seguir */ }
    game = new FF.Game($('#cv'), hooks);
    const classic = await Store.getTheme(Store.CLASSIC_ID);
    const classicVis = await visualsFor(classic);
    defaultIcons = FRUITS.map((f, i) => iconURL(classicVis, i, 56));
    await applyActiveTheme();
    await A.Music.reloadSongs();
    bind();
    FF.Ads.setPlayingProbe(() => current === 'game' && game && game.state === 'playing');
    readSub();
    renderSub();
    show('menu');
    await startAds();
  }

  init().catch((e) => { console.error(e); toast('Algo falló al abrir el juego: ' + e.message, 6000); });

  FF.UI = { show, toast, openLegal, get current() { return current; }, get game() { return game; } };
})();
