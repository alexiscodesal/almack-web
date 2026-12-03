# Web de Almack (almack.es)

Web estática (HTML + CSS), sin base de datos ni cookies. Publicada con GitHub Pages; dominio y correo en Arsys.

## Estructura
- `index.html`: portada, aplicaciones, quiénes somos y contacto.
- `aviso-legal.html`, `privacidad.html`, `cookies.html`: textos legales (LSSI y RGPD).
- `aplicaciones/`: catálogo de apps (una tarjeta por app).
- `ajedrez/`: ficha de «Ajedrez con Avellana» (`index.html`), sus imágenes (`img/`) y sus páginas legales.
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
4. Si usa otra red de anuncios, añade su línea a `app-ads.txt` (no hace falta repetir la de AdMob).

## Ajedrez con Avellana
- Las rutas `ajedrez/privacidad.html`, `terminos.html`, `aviso-legal.html`, `condiciones.html`, `licencias.html`
  y `/app-ads.txt` están dadas a Google Play y AdMob: **no cambiarlas de sitio**. El texto legal (entre los
  comentarios «TEXTO LEGAL» y «FIN DEL TEXTO LEGAL») es el mismo que va dentro de la app: no editarlo aquí.
- Cuando la app esté publicada en Google Play: en `ajedrez/index.html` borra el `<span class="proximamente">`
  y quita `hidden` del enlace de la insignia oficial. Cambia también «Próximamente en Google Play» en las tarjetas.
- Letra Fredoka (licencia OFL) alojada en `assets/fonts/`, sin cargar nada de Google Fonts.

## Pendiente de confirmar
- Correo de contacto: contacto@almack.es (comprobar que existe en Arsys).
