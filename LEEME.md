# Web de Almack (almack.es)

Web estática (HTML + CSS), sin base de datos ni cookies. Publicada con GitHub Pages; dominio y correo en Arsys.

## Estructura
- `index.html`: portada, aplicaciones, quiénes somos y contacto.
- `aviso-legal.html`, `privacidad.html`, `cookies.html`: textos legales (LSSI y RGPD).
- `aplicaciones/`: catálogo de apps (una tarjeta por app).
- `ajedrez/`: ficha de «Ajedrez con Avellana» (`index.html`), sus imágenes (`img/`) y sus páginas legales.
- `chispalandia/`: ficha de «Chispalandia» (`index.html`), sus estilos propios (`chispalandia.css`, todo con el prefijo `.chispa`), sus imágenes (`img/`) y sus páginas legales.
- `jornada-fiscal/`: ficha de «Jornada Fiscal» (`index.html`), sus estilos propios (`jornada-fiscal.css`, todo bajo `.tema-jornada`), sus imágenes (`img/`) y sus páginas legales.
- `tarjetero/`: ficha de «Tarjetero» (`index.html`), sus colores (`tarjetero.css`), sus imágenes (`img/`) y sus páginas legales.
- `trato-rural/`: ficha de «Trato Rural» (`index.html`), sus colores (`trato-rural.css`, clase `tema-trato` en el
  `<body>`), sus imágenes (`img/`) y sus páginas legales.
- `ficha-viajero/`: ficha de «Ficha Viajero» (`index.html`), sus colores (`ficha-viajero.css`, clase `tema-ficha` en el
  `<body>`), sus imágenes (`img/`) y sus páginas legales.
- `frutas-fusion/`: ficha de «Frutas Fusión» (`index.html`), sus estilos propios (`frutas.css`, todo bajo `.tema-frutas`), sus imágenes (`img/`), sus páginas legales y el juego para el navegador (`jugar/`).
- `app-ads.txt`: verificación de AdMob, en la raíz. Vale para todas las apps de la misma cuenta de AdMob.
- `apps/_plantilla/`: plantilla antigua de ficha de app + política de privacidad.
- `assets/`: estilos (`css/estilos.css`) y logo (`img/logo.svg`).
- `.htaccess`, `robots.txt`, `sitemap.xml`, `404.html`: configuración del servidor y buscadores.

## Añadir una aplicación
1. Copia la carpeta `ajedrez/` a `nombre-app/` (minúsculas, sin espacios ni tildes) y cambia textos, imágenes de `img/`,
   enlace a Google Play y páginas legales. Si la app no usa el tema de Avellana, quita `tema-avellana` del `<body>`.
2. En `aplicaciones/index.html` copia el bloque `<article class="tarjeta tarjeta-app">` y ponlo el primero.
   Opcional: haz lo mismo en la portada (`index.html`, sección Aplicaciones).
3. Añade sus URLs a `sitemap.xml`.
   **Regla de Google Play:** las tarjetas no llevan etiqueta de estado (ni «En Google Play» ni «Próximamente»).
   Cuando la app esté disponible en Google Play, su tarjeta (en `aplicaciones/index.html` y en la portada) y su
   ficha llevan la insignia oficial «Disponible en Google Play» (`/assets/img/insignias/google-play-es.svg`, sin
   modificar), enlazada a la ficha de Play con `target="_blank" rel="noopener"`, y nunca un texto en su lugar.
4. Si usa otra red de anuncios, añade su línea a `app-ads.txt` (no hace falta repetir la de AdMob).

## Ajedrez con Avellana
- Las rutas `ajedrez/privacidad.html`, `terminos.html`, `aviso-legal.html`, `condiciones.html`, `licencias.html`
  y `/app-ads.txt` están dadas a Google Play y AdMob: **no cambiarlas de sitio**. El texto legal (entre los
  comentarios «TEXTO LEGAL» y «FIN DEL TEXTO LEGAL») es el mismo que va dentro de la app: no editarlo aquí.
- Cuando la app esté publicada en Google Play: en `ajedrez/index.html` borra el `<span class="proximamente">`
  y quita `hidden` del enlace de la insignia oficial. En las tarjetas, pon la insignia (ver «Regla de Google Play»).
- Letra Fredoka (licencia OFL) alojada en `assets/fonts/`, sin cargar nada de Google Fonts.

## Chispalandia
- Las rutas `chispalandia/`, `privacidad.html`, `condiciones.html`, `aviso-legal.html` y `licencias.html` están dadas
  a la app, a Google Play y a AdMob: **no cambiarlas de sitio**.
- El contenido de cada página (entre los comentarios «CONTENIDO» y «/CONTENIDO») lo genera el proyecto de
  Chispalandia (`herramientas/web_almack.py`) y los textos legales son los mismos que lleva la app: no editarlos aquí.
  Si cambian, se regenera el paquete y se sustituye solo esa parte; la cabecera y el pie son los de la web.
- Las páginas no llevan scripts ni cookies (app infantil del programa Familias): no añadir analítica ni contenidos de terceros.
- Cuando la app esté publicada en Google Play (`com.chispalandia.juegos`): en `chispalandia/index.html` cambia
  `<p class="chispa-estado">Próximamente en Google Play</p>` por la insignia oficial, como en Ajedrez, y pon la insignia en las tarjetas.

## Jornada Fiscal
- Las rutas `jornada-fiscal/`, `privacidad.html`, `condiciones.html`, `aviso-legal.html` y `licencias.html` están dadas
  a la app (`es.jornadafiscal.app`), a Google Play y a AdMob: **no cambiarlas de sitio**. La dirección de la política de
  privacidad que va en Play Console es `https://almack.es/jornada-fiscal/privacidad.html`.
- El contenido de cada página (entre los comentarios «CONTENIDO» y «/CONTENIDO») y `jornada-fiscal.css` los genera el
  proyecto de la app (`node gen_web.js ruta/a/jornada-fiscal`); los textos legales son los mismos que lleva la app:
  no editarlos aquí. Si cambian, se regenera y se sustituye.
- Las capturas de `img/` son de la app con datos de ejemplo y un mapa dibujado; se pueden cambiar por capturas hechas
  en un móvil (1080 × 1920 y su versión de 540 × 960, en WebP, con los mismos nombres).
- Usa la misma cuenta de AdMob que las otras apps: `app-ads.txt` no cambia.
- Publicada en Google Play desde diciembre de 2026: la ficha y las dos tarjetas (`aplicaciones/index.html` e
  `index.html`) enseñan la insignia oficial.
- App de iPhone (mismo identificador `es.jornadafiscal.app`), publicada en el App Store de España el 12 de diciembre
  de 2026 (`https://apps.apple.com/es/app/jornada-fiscal/id6846243668`): usa
  estas mismas páginas. La política de privacidad lleva un aviso al principio y el apartado 14 «Aplicación de iPhone»,
  que también escribe `gen_web.js` (cuenta lo mismo que la política que lleva dentro la app de iPhone). En App Store
  Connect, la política de privacidad es `https://almack.es/jornada-fiscal/privacidad.html` y la URL de soporte
  `https://almack.es/jornada-fiscal/`. Las condiciones de uso y las licencias de la web describen todavía solo la app
  de Android. La ficha enlaza al App Store junto a la insignia de Google Play con el botón propio de la web (clase
  `tienda`, icono de teléfono y el texto «App Store»). La tarjeta de la portada lleva la insignia oficial de Apple «Consíguelo en el App Store»
  (`assets/img/insignias/app-store-es.svg`, la de España) a la derecha de la de Google Play; la de Aplicaciones sigue
  solo con Google Play.

## Tarjetero
- Ficha en `tarjetero/` (`index.html`), sus colores (`tarjetero.css`, clase `tema-tarjetero` en el `<body>`), sus
  imágenes (`img/`) y sus páginas legales: `privacidad.html`, `terminos.html`, `condiciones.html`, `aviso-legal.html`
  y `licencias.html` (más `apache-2.0.txt`, enlazado desde las licencias).
- Esas rutas están dadas a la app y a Google Play: **no cambiarlas de sitio**. El texto legal (entre «TEXTO LEGAL» y
  «FIN DEL TEXTO LEGAL») es el mismo que lleva la app en `app/src/main/assets/legal/`: no editarlo aquí.
- Publicada en Google Play el 7-dic-2026 (`es.almack.tarjetero`): insignia oficial en la ficha y en las tarjetas
  de la portada y de Aplicaciones.
- Capturas: las 5 de su ficha de Google Play (`img/captura-N.webp` de 1080 × 1920 y `img/captura-N-540.webp`),
  réplicas de las pantallas de la app con tarjetas y datos inventados.

## Trato Rural
- Compraventa de material de granja entre usuarios (app `es.almack.tratorural`, con servidor propio en
  `https://tratorural.almack.es`, en Clouding). Sin anuncios publicitarios ni compras. Solo mayores de 18 años.
- Las rutas `trato-rural/privacidad.html`, `terminos.html`, `aviso-legal.html`, `borrar-cuenta.html` y `licencias.html`
  están dadas a la app, a Google Play (política de privacidad y URL para borrar la cuenta) y al servidor (que redirige
  `/privacidad`, `/condiciones` y `/borrar-cuenta` aquí): **no cambiarlas de sitio**.
- El texto legal (entre «TEXTO LEGAL» y «FIN DEL TEXTO LEGAL») lo genera el proyecto de Trato Rural (`legal/` +
  `legal.py --web RUTA_A_ESTA_WEB`) y es el mismo que lleva la app en `android/app/src/main/assets/legal/`: no
  editarlo aquí.
- Las capturas de `img/` son de la app con datos de ejemplo (1080 × 1920 y su versión de 540 × 960, en WebP).
- Publicada en Google Play el 10 de diciembre de 2026 (`es.almack.tratorural`, solo España): la ficha muestra la
  insignia oficial, igual que las tarjetas.
- App de iPhone (mismo paquete `es.almack.tratorural`) desde el 11 de diciembre de 2026: usa estas mismas páginas
  legales. En App Store Connect, la política de privacidad es `https://almack.es/trato-rural/privacidad.html` y la
  URL de soporte `https://almack.es/trato-rural/`. Los términos (punto 11) llevan el contrato de licencia estándar
  de Apple. Publicada en el App Store el 12 de diciembre de 2026 (solo España, iOS 16.4 o superior):
  https://apps.apple.com/es/app/trato-rural-compraventa-campo/id6846174452. La ficha y las dos tarjetas muestran la
  insignia oficial del App Store (`assets/img/insignias/app-store-es.svg`) junto a la de Google Play.

## Ficha Viajero
- Registro de viajeros para alojamientos (Real Decreto 933/2021): app `es.almack.fichaviajero`, sin acceso a Internet
  ni anuncios; suscripción anual de 39,99 € con 7 días gratis (Google Play). Solo mayores de 18 años (uso profesional).
- Las rutas `ficha-viajero/privacidad.html`, `terminos.html`, `condiciones.html`, `aviso-legal.html` y `licencias.html`
  (más los textos completos de las licencias: `apache-2.0.txt`, `lgpl-3.0.txt`, `lgpl-2.1.txt`, `gpl-3.0.txt` y
  `unicode-license.txt`) están dadas a la app y a Google Play: **no cambiarlas de sitio**. La política de privacidad
  para Play Console es `https://almack.es/ficha-viajero/privacidad.html`.
- El texto legal (entre «TEXTO LEGAL» y «FIN DEL TEXTO LEGAL») y los `.txt` los genera el proyecto de la app
  (`python3 herramientas/legal.py --raiz . --web RUTA_A_ESTA_WEB`) y son los mismos que lleva la app en
  `app/src/main/assets/legal/`: no editarlos aquí.
- Las capturas de `img/` reproducen las pantallas de la app con datos ficticios (las de lectura no admiten capturas
  reales); se pueden cambiar por capturas hechas en un móvil (1080 × 1920 y 540 × 960, en WebP, con los mismos nombres).
- Cuando la app esté publicada en Google Play: en `ficha-viajero/index.html` borra el `<span class="proximamente">`
  y quita `hidden` del enlace de la insignia oficial; en las tarjetas de la portada y de Aplicaciones, añade la insignia
  (ver «Regla de Google Play»).

## Frutas Fusión
- Carpeta `frutas-fusion/`: ficha (`index.html`, estilos propios en `frutas.css` bajo `.tema-frutas`), imágenes (`img/`),
  páginas legales y el juego para el navegador en `jugar/` (sin anuncios ni cookies; solo almacenamiento local).
- Las rutas `frutas-fusion/privacidad.html`, `terminos.html`, `condiciones.html`, `aviso-legal.html` y `licencias.html` están dadas a la app,
  a Google Play y a AdMob: **no cambiarlas de sitio**.
- El texto legal (entre «TEXTO LEGAL» y «FIN DEL TEXTO LEGAL») y la carpeta `jugar/` los genera el proyecto de
  Frutas Fusión (`python3 scripts/web.py RUTA_A_ESTA_WEB`): no editarlos aquí; se regeneran.
- Publicada en Google Play el 7 de diciembre de 2026 (`com.frutasfusion.juego`): la ficha muestra la insignia
  oficial, igual que las tarjetas.
- **Prueba de 5 minutos en el navegador:** `frutas-fusion/limite-navegador.js` (fuera de `jugar/` para que no se
  pierda al regenerar) cuenta el tiempo de partida y, a los 5 minutos, pausa el juego y muestra una pantalla que
  invita a descargar la app en Google Play. Guarda los minutos en `localStorage` (`ff.prueba`, listado en `cookies.html`).
  Se engancha con **una línea** en `jugar/index.html`, justo después de `js/ui.js`:
  `<script src="../limite-navegador.js"></script>`. **Al regenerar `jugar/` con `scripts/web.py` esa línea se
  pierde:** hay que añadirla en la plantilla del proyecto del juego (o volver a ponerla aquí después de regenerar).

## Pendiente de confirmar
- Correo de contacto: contacto@almack.es (comprobar que existe en Arsys).
