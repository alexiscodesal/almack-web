/* Frutas Fusión en el navegador: prueba de 5 minutos.
   Este archivo está FUERA de jugar/ a propósito: jugar/ lo genera el proyecto del juego
   (scripts/web.py) y se sobrescribe al regenerarlo. Solo hace falta una línea en
   jugar/index.html, después de js/ui.js:
     <script src="../limite-navegador.js"></script>
   Cuenta solo el tiempo de partida de verdad (pantalla de juego visible, sin pausa
   ni pantalla final) y lo guarda en localStorage («ff.prueba»), así que el límite
   se mantiene aunque se recargue la página. */
(function () {
  'use strict';
  var LIMITE_MS = 5 * 60 * 1000;
  var CLAVE = 'ff.prueba';
  var PLAY = 'https://play.google.com/store/apps/details?id=com.frutasfusion.juego';

  function leer() {
    try { var v = JSON.parse(localStorage.getItem(CLAVE)); return v && typeof v.ms === 'number' ? v.ms : 0; }
    catch (e) { return 0; }
  }
  function guardar(ms) {
    try { localStorage.setItem(CLAVE, JSON.stringify({ ms: Math.round(ms) })); } catch (e) { /* ignorar */ }
  }

  var usado = leer();
  var acabado = false;
  var css = document.createElement('style');
  css.textContent =
    '#ff-prueba-reloj{position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:60;' +
    'font:600 12px/1 Nunito,system-ui,sans-serif;color:#fff;background:rgba(23,58,46,.82);' +
    'padding:5px 10px;border-radius:999px;pointer-events:none;font-variant-numeric:tabular-nums}' +
    '#ff-prueba-reloj[hidden]{display:none}' +
    '#ff-prueba-fin{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;' +
    'padding:24px;background:rgba(10,30,22,.88);font-family:Nunito,system-ui,sans-serif}' +
    '#ff-prueba-fin .caja{max-width:340px;background:#173A2E;color:#fff;border-radius:18px;padding:26px 22px;' +
    'text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.4)}' +
    '#ff-prueba-fin h2{font-family:Fredoka,Nunito,sans-serif;font-size:26px;margin:0 0 10px}' +
    '#ff-prueba-fin p{font-size:16px;line-height:1.45;margin:0 0 18px;opacity:.92}' +
    '#ff-prueba-fin a{display:inline-block;background:#F5B731;color:#173A2E;font-weight:800;' +
    'text-decoration:none;padding:12px 20px;border-radius:999px}';
  document.head.appendChild(css);

  var reloj = document.createElement('div');
  reloj.id = 'ff-prueba-reloj';
  reloj.hidden = true;
  reloj.setAttribute('aria-hidden', 'true');
  document.body.appendChild(reloj);

  function jugando() {
    var juego = document.getElementById('scr-game');
    if (!juego || !juego.classList.contains('active') || document.hidden) return false;
    var pausa = document.getElementById('dlg-pause');
    var fin = document.getElementById('dlg-over');
    return !(pausa && !pausa.hidden) && !(fin && !fin.hidden);
  }

  function terminar() {
    if (!acabado) {
      acabado = true;
      reloj.hidden = true;
      var capa = document.createElement('div');
      capa.id = 'ff-prueba-fin';
      capa.setAttribute('role', 'dialog');
      capa.setAttribute('aria-modal', 'true');
      capa.innerHTML =
        '<div class="caja"><h2>¡Se acabó la prueba!</h2>' +
        '<p>En el navegador puedes jugar 5 minutos a Frutas Fusión. Para seguir jugando, ' +
        'descarga la app gratis en Google Play.</p>' +
        '<a href="' + PLAY + '" rel="noopener">Descargar en Google Play</a></div>';
      document.body.appendChild(capa);
    }
    // Pausa la partida, la guarda y para la música (lo mismo que al cambiar de pestaña).
    try { if (typeof window.onAndroidPause === 'function') window.onAndroidPause(); } catch (e) { /* ignorar */ }
  }

  function texto(ms) {
    var s = Math.max(0, Math.ceil((LIMITE_MS - ms) / 1000));
    return 'Prueba: ' + Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }

  var ultimo = Date.now();
  var sinGuardar = 0;
  function tic() {
    var ahora = Date.now();
    var paso = Math.min(ahora - ultimo, 2000); // ignora saltos (pestaña dormida, reloj del sistema)
    ultimo = ahora;
    if (usado >= LIMITE_MS) { if (!acabado || jugando()) terminar(); return; }
    if (jugando()) {
      usado += paso;
      sinGuardar += paso;
      if (sinGuardar >= 3000 || usado >= LIMITE_MS) { guardar(usado); sinGuardar = 0; }
      reloj.textContent = texto(usado);
      reloj.hidden = false;
      if (usado >= LIMITE_MS) terminar();
    } else {
      if (sinGuardar) { guardar(usado); sinGuardar = 0; }
      reloj.hidden = true;
    }
  }

  window.addEventListener('pagehide', function () { if (sinGuardar) guardar(usado); });
  if (usado >= LIMITE_MS) terminar();
  setInterval(tic, 500);
})();
