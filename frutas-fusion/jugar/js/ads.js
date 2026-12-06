/* Frutas Fusión — anuncios (solo en la app de Android).
 *
 * - El banner lo pone la app debajo del juego; aquí no se toca.
 * - El intersticial se pide solo en una pausa natural (fin de partida, salir
 *   al menú, empezar de nuevo) y solo cuando se han jugado al menos 5 minutos
 *   desde el anterior. Nunca a mitad de partida.
 * - El tiempo cuenta solo con la partida en marcha y la app en pantalla, y se
 *   guarda en el teléfono para que las partidas cortas también sumen.
 * - En la versión web (sin AndroidBridge) no hay anuncios: todo esto no hace nada.
 */
(function () {
  'use strict';
  const FF = window.FF;
  const bridge = window.AndroidBridge;
  const native = !!(bridge && typeof bridge.startAds === 'function');

  const INTERVAL_MS = 5 * 60 * 1000;
  const KEY = 'ff.anuncios';
  const TICK_MS = 1000;

  let played = 0;
  try { played = Math.max(0, +localStorage.getItem(KEY) || 0); } catch (e) { /* sin almacenamiento */ }
  let last = performance.now();
  let sinceSave = 0;
  let showing = false;
  let subscribed = false;   // suscripción «Sin anuncios» activa
  let pending = null;
  let playingNow = () => false;

  function save() {
    try { localStorage.setItem(KEY, String(Math.round(played))); } catch (e) { /* nada */ }
    sinceSave = 0;
  }

  setInterval(() => {
    const now = performance.now();
    const dt = Math.min(now - last, 2 * TICK_MS); // si el teléfono se durmió, no cuenta
    last = now;
    if (!native || subscribed || showing || document.hidden || !playingNow()) return;
    played += dt;
    sinceSave += dt;
    if (sinceSave >= 5000) save();
  }, TICK_MS);

  const Ads = {
    native,
    get showing() { return showing; },
    /** La interfaz indica cómo saber si hay una partida en marcha. */
    setPlayingProbe(fn) { playingNow = fn; },
    playedMs() { return played; },
    due() { return native && !subscribed && played >= INTERVAL_MS; },
    setSubscribed(v) { subscribed = !!v; },
    get subscribed() { return subscribed; },

    /**
     * Pausa natural: si toca anuncio, lo muestra y, al cerrarlo, sigue con next().
     * Si no toca o no hay anuncio listo, sigue al momento. next(true) = hubo anuncio.
     */
    breakpoint(next) {
      if (showing) return;
      if (!this.due()) { next(false); return; }
      let shown = false;
      try { shown = !!bridge.showInterstitial(); } catch (e) { shown = false; }
      if (!shown) { next(false); return; }
      showing = true;
      played = 0; save();
      pending = next;
      try { FF.Audio.Music.pause(); FF.Audio.Music.stopPreview(); } catch (e) { /* nada */ }
    },

    /** Franja de edad a partir del año de nacimiento (se toma la edad más baja posible). */
    ageGroup(year) {
      const age = new Date().getFullYear() - year - 1;
      if (age < 13) return 'child';
      if (age < 16) return 'minor';
      return 'adult';
    },
    start(year) {
      if (!native) return;
      try { bridge.startAds(this.ageGroup(year)); } catch (e) { console.warn('Anuncios:', e); }
    },
    privacyOptionsRequired() {
      if (!native) return false;
      try { return !!bridge.privacyOptionsRequired(); } catch (e) { return false; }
    },
    showPrivacyOptions() {
      if (native) try { bridge.showPrivacyOptions(); } catch (e) { /* nada */ }
    }
  };

  window.onAdClosed = function () {
    showing = false;
    last = performance.now();
    const n = pending; pending = null;
    if (n) n(true);
  };

  FF.Ads = Ads;
})();
