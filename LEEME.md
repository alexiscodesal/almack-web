# Web de Almack (almack.es)

Web estática (HTML + CSS), sin base de datos ni cookies. Publicada con GitHub Pages; dominio y correo en Arsys.

## Estructura
- `index.html`: portada, aplicaciones, quiénes somos y contacto.
- `aviso-legal.html`, `privacidad.html`, `cookies.html`: textos legales (LSSI y RGPD).
- `apps/_plantilla/`: plantilla de ficha de app + su política de privacidad (para Google Play y App Store).
- `assets/`: estilos (`css/estilos.css`) y logo (`img/logo.svg`).
- `.htaccess`, `robots.txt`, `sitemap.xml`, `404.html`: configuración del servidor y buscadores.

## Añadir una aplicación
1. Copia `apps/_plantilla` a `apps/nombre-app` y rellena NOMBRE_APP, textos, `icono.png` y enlaces.
2. Quita `<meta name="robots" content="noindex">` de sus dos páginas.
3. En `index.html`, sustituye una tarjeta "Nueva aplicación" por la de la app y quita la clase `desactivada` de los botones.
4. Añade sus URLs a `sitemap.xml`.
5. En las tiendas usa como URL de privacidad `https://almack.es/apps/nombre-app/privacidad.html`
   y como URL de eliminación de cuenta `https://almack.es/privacidad.html#eliminar-cuenta`.

## Pendiente de confirmar
- Correo de contacto: contacto@almack.es (comprobar que existe en Arsys).
