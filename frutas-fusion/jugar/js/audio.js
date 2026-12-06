/* Frutas Fusión — sonido.
   - Efectos: sintetizados por defecto; cada tema puede sustituirlos por audios propios.
   - Música: una melodía incluida (sintetizada) o las canciones que suba el jugador. */
(function () {
  'use strict';
  const FF = (window.FF = window.FF || {});
  const S = () => FF.Store.settings;

  let ctx = null, sfxGain = null, musicGain = null, noiseBuf = null;

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      sfxGain = ctx.createGain();
      sfxGain.connect(ctx.destination);
      musicGain = ctx.createGain();
      musicGain.connect(ctx.destination);
      applyVolumes();
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function applyVolumes() {
    if (!ctx) return;
    const s = S();
    sfxGain.gain.value = s.sfxOn ? s.sfxVol : 0;
    musicGain.gain.value = s.musicVol * 0.55;
    if (songEl) songEl.volume = clamp01(s.musicVol);
    if (previewEl) previewEl.volume = clamp01(s.musicVol);
  }
  const clamp01 = (v) => Math.max(0, Math.min(1, v));

  // ---------- Síntesis básica ----------
  function tone(type, f0, f1, t0, dur, vol, dest) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t0);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur * 0.6);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }

  function noise(t0, dur, vol, freq, dest) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(dest || sfxGain);
    src.start(t0, Math.random() * 0.3); src.stop(t0 + dur + 0.02);
  }

  const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

  const Synth = {
    drop() {
      const t = ctx.currentTime;
      tone('triangle', 320, 120, t, 0.14, 0.35);
      noise(t, 0.04, 0.12, 1800);
    },
    merge(level) {
      const t = ctx.currentTime;
      const f = 900 * Math.pow(0.885, level);
      tone('sine', f * 0.7, f * 1.3, t, 0.26, 0.5);
      tone('sine', f * 1.4, f * 2.6, t + 0.01, 0.14, 0.12);
      if (level >= 7) {
        [0, 4, 7].forEach((st, i) => tone('triangle', midi(76 + st), 0, t + 0.08 + i * 0.07, 0.25, 0.12));
      }
    },
    watermelon() {
      const t = ctx.currentTime;
      [72, 76, 79, 84, 88].forEach((m, i) => tone('triangle', midi(m), 0, t + i * 0.09, 0.45, 0.22));
      noise(t + 0.45, 0.6, 0.06, 6000);
    },
    gameOver() {
      const t = ctx.currentTime;
      [67, 64, 60, 55].forEach((m, i) => tone('triangle', midi(m), midi(m) * 0.97, t + i * 0.18, 0.4, 0.28));
    },
    tap() {
      const t = ctx.currentTime;
      tone('sine', 1200, 900, t, 0.05, 0.08);
    }
  };

  // ---------- Sonidos propios ----------
  const bufferCache = new Map(); // blobId -> Promise<AudioBuffer|null>
  function getBuffer(blobId) {
    if (!blobId) return Promise.resolve(null);
    if (!bufferCache.has(blobId)) {
      bufferCache.set(blobId, FF.Store.getBlob(blobId)
        .then((blob) => (blob ? blob.arrayBuffer() : null))
        .then((ab) => (ab ? decode(ab) : null))
        .catch(() => null));
    }
    return bufferCache.get(blobId);
  }
  function decode(ab) {
    ensureCtx();
    return new Promise((resolve) => {
      try {
        const p = ctx.decodeAudioData(ab, resolve, () => resolve(null));
        if (p && p.catch) p.catch(() => resolve(null));
      } catch (e) { resolve(null); }
    });
  }

  const MAX_EFFECT_SECONDS = 4;
  let voices = [];
  function playBuffer(buf, maxSeconds) {
    if (!buf) return null;
    const t = ctx.currentTime;
    voices = voices.filter((v) => v.end > t);
    if (voices.length >= 6) { try { voices[0].src.stop(); } catch (e) { /* ya parado */ } voices.shift(); }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    const len = Math.min(buf.duration, maxSeconds || MAX_EFFECT_SECONDS);
    g.gain.setValueAtTime(1, t);
    if (buf.duration > len) {
      g.gain.setValueAtTime(1, t + len - 0.3);
      g.gain.linearRampToValueAtTime(0.0001, t + len);
    }
    src.connect(g); g.connect(sfxGain);
    src.start(t); src.stop(t + len + 0.02);
    voices.push({ src, end: t + len });
    return src;
  }

  // Sonidos del tema activo
  let themeSounds = { fruits: [], drop: null, over: null };
  function setThemeSounds(theme) {
    themeSounds = {
      fruits: theme.fruits.map((f) => f.snd || null),
      drop: theme.drop || null,
      over: theme.over || null
    };
    themeSounds.fruits.concat([themeSounds.drop, themeSounds.over]).forEach((id) => { if (id) getBuffer(id); });
  }

  function playCustomOr(blobId, fallback) {
    if (!ensureCtx()) return;
    const s = S();
    if (!s.sfxOn || s.sfxVol <= 0) return;
    if (!blobId) { fallback(); return; }
    getBuffer(blobId).then((buf) => { if (buf) playBuffer(buf); else fallback(); });
  }

  const Sfx = {
    drop: () => playCustomOr(themeSounds.drop, Synth.drop),
    merge: (level) => playCustomOr(themeSounds.fruits[level], () => Synth.merge(level)),
    watermelon: () => playCustomOr(themeSounds.fruits[FF.FRUITS.length - 1], Synth.watermelon),
    gameOver: () => playCustomOr(themeSounds.over, Synth.gameOver),
    tap: () => { if (ensureCtx() && S().sfxOn) Synth.tap(); },
    // Para escuchar desde el editor de temas
    preview(blobId, fallback) {
      if (!ensureCtx()) return;
      const prev = sfxGain.gain.value;
      sfxGain.gain.value = Math.max(prev, 0.6);
      const restore = () => setTimeout(() => applyVolumes(), 4200);
      if (blobId) getBuffer(blobId).then((b) => { if (b) playBuffer(b); else if (fallback) fallback(); restore(); });
      else { if (fallback) fallback(); restore(); }
    },
    synth: Synth,
    forget(blobId) { bufferCache.delete(blobId); }
  };

  // ---------- Música incluida (secuenciador sencillo) ----------
  const CHORDS = [
    { bass: 48, notes: [60, 64, 67] }, { bass: 45, notes: [57, 60, 64] },
    { bass: 41, notes: [57, 60, 65] }, { bass: 43, notes: [59, 62, 67] }
  ];
  const _ = null;
  const MELODY = [
    [72, _, 76, 79, _, 76, 74, _], [72, _, 69, 72, _, 76, _, 74],
    [69, _, 72, 77, _, 76, 72, _], [74, _, 79, _, 77, 76, 74, _],
    [79, _, 76, 72, _, 74, 76, _], [81, _, 79, 76, _, 72, _, 69],
    [77, _, 76, 72, _, 69, 72, _], [74, 76, 74, _, 71, _, 67, _]
  ];
  const STEP = 60 / 104 / 2; // corcheas a 104 ppm

  const Builtin = {
    timer: null, step: 0, next: 0,
    start() {
      if (!ensureCtx() || this.timer) return;
      this.next = ctx.currentTime + 0.1;
      this.timer = setInterval(() => this.tick(), 40);
    },
    stop() { if (this.timer) { clearInterval(this.timer); this.timer = null; } },
    pluck(m, t, vol, dur) {
      tone('sine', midi(m), 0, t, dur, vol, musicGain);
      tone('triangle', midi(m) * 2, 0, t, dur * 0.4, vol * 0.25, musicGain);
    },
    tick() {
      while (this.next < ctx.currentTime + 0.2) {
        const t = this.next, s = this.step;
        const bar = Math.floor(s / 8) % 8, beat = s % 8;
        const ch = CHORDS[bar % 4];
        if (beat === 0 || beat === 4) tone('triangle', midi(ch.bass - (beat === 4 ? 0 : 12) + 12), 0, t, 0.42, 0.22, musicGain);
        if (beat === 2 || beat === 6) ch.notes.forEach((n) => this.pluck(n, t, 0.045, 0.3));
        const m = MELODY[bar][beat];
        if (m) this.pluck(m, t, 0.13, 0.5);
        if (beat % 2 === 1) noise(t, 0.05, 0.035, 7000, musicGain);
        this.step++;
        this.next += STEP;
      }
    }
  };

  // ---------- Canciones propias ----------
  let songEl = null, songUrl = null, songs = [], songIdx = -1, playing = false, onSongChange = null;
  let previewEl = null, previewUrl = null, previewSongId = null, onPreviewEnd = null;

  async function reloadSongs() { songs = await FF.Store.listSongs(); return songs; }

  function useOwnSongs() { return S().musicSource === 'mine' && songs.length > 0; }

  async function playSongAt(i) {
    if (!songs.length) return;
    songIdx = ((i % songs.length) + songs.length) % songs.length;
    const song = songs[songIdx];
    const blob = await FF.Store.getBlob(song.blobId);
    if (!blob) return;
    if (!songEl) {
      songEl = new Audio();
      songEl.addEventListener('ended', () => Music.next());
      songEl.addEventListener('error', () => { if (playing) setTimeout(() => Music.next(), 300); });
    }
    if (songUrl) URL.revokeObjectURL(songUrl);
    songUrl = URL.createObjectURL(blob);
    songEl.src = songUrl;
    songEl.volume = clamp01(S().musicVol);
    if (playing) songEl.play().catch(() => {});
    if (onSongChange) onSongChange(song.name);
  }

  function pickNextIndex() {
    if (!songs.length) return -1;
    if (S().shuffle && songs.length > 1) {
      let n; do { n = Math.floor(Math.random() * songs.length); } while (n === songIdx);
      return n;
    }
    return songIdx + 1;
  }

  const Music = {
    reloadSongs,
    get songs() { return songs; },
    set onSongChange(fn) { onSongChange = fn; },
    currentName() {
      if (!S().musicOn) return null;
      if (useOwnSongs() && songIdx >= 0 && songs[songIdx]) return songs[songIdx].name;
      return 'Música incluida';
    },
    async start() {
      Music.stopPreview();
      if (!S().musicOn) { Music.pause(); return; }
      ensureCtx();
      playing = true;
      if (useOwnSongs()) {
        Builtin.stop();
        if (songEl && songEl.src && songIdx >= 0 && songIdx < songs.length) {
          songEl.play().catch(() => {});
        } else {
          await playSongAt(S().shuffle ? Math.floor(Math.random() * songs.length) : 0);
        }
      } else {
        if (songEl) songEl.pause();
        Builtin.start();
      }
    },
    pause() {
      playing = false;
      Builtin.stop();
      if (songEl) songEl.pause();
    },
    stop() {
      Music.pause();
      if (songEl) { songEl.removeAttribute('src'); songEl.load(); }
      if (songUrl) { URL.revokeObjectURL(songUrl); songUrl = null; }
      songIdx = -1;
    },
    next() {
      if (!useOwnSongs()) return;
      playSongAt(pickNextIndex());
    },
    restartSource() {
      const was = playing;
      Music.stop();
      if (was) Music.start();
    },
    // Escuchar una canción desde Opciones
    async preview(song, onEnd) {
      Music.stopPreview();
      const blob = await FF.Store.getBlob(song.blobId);
      if (!blob) return false;
      if (!previewEl) {
        previewEl = new Audio();
        previewEl.addEventListener('ended', () => { const cb = onPreviewEnd; Music.stopPreview(); if (cb) cb(); });
      }
      previewUrl = URL.createObjectURL(blob);
      previewEl.src = previewUrl;
      previewEl.volume = clamp01(S().musicVol);
      previewSongId = song.id;
      onPreviewEnd = onEnd || null;
      try { await previewEl.play(); return true; } catch (e) { Music.stopPreview(); return false; }
    },
    stopPreview() {
      if (previewEl) previewEl.pause();
      if (previewUrl) { URL.revokeObjectURL(previewUrl); previewUrl = null; }
      previewSongId = null;
    },
    get previewId() { return previewSongId; }
  };

  // Desbloquear el audio con el primer toque
  const unlock = () => { ensureCtx(); };
  window.addEventListener('pointerdown', unlock, { passive: true });

  FF.Audio = { ensureCtx, applyVolumes, setThemeSounds, Sfx, Music, getBuffer };
})();
