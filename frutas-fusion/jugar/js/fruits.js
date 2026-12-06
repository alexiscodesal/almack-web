/* Frutas Fusión — definición de las 11 frutas y sus dibujos.
   Cereza, fresa, melocotón, granada, piña, melón y sandía son SVG propios;
   kiwi, aguacate, mango y papaya son ilustraciones PNG (img/frutas/).
   Cada dibujo ocupa un cuadrado cuyo círculo inscrito es lo que mide la fruta en la física. */
(function () {
  'use strict';

  // r: radio en el mundo de juego (el cajón mide 400 de ancho)
  // pts: puntos que da CREAR esta fruta al fusionar dos de la anterior
  const FRUITS = [
    { id: 'cereza',    name: 'Cereza',     r: 15,  pts: 1,  color: '#B3132B' },
    { id: 'fresa',     name: 'Fresa',      r: 21,  pts: 3,  color: '#EE3B4B' },
    { id: 'kiwi',      name: 'Kiwi',       r: 27,  pts: 6,  color: '#7FB52E', img: 'img/frutas/kiwi.png' },
    { id: 'aguacate',  name: 'Aguacate',   r: 34,  pts: 10, color: '#3F6E27', img: 'img/frutas/aguacate.png' },
    { id: 'mango',     name: 'Mango',      r: 41,  pts: 15, color: '#F59E1B', img: 'img/frutas/mango.png' },
    { id: 'papaya',    name: 'Papaya',     r: 49,  pts: 21, color: '#EE7A2B', img: 'img/frutas/papaya.png' },
    { id: 'melocoton', name: 'Melocotón',  r: 57,  pts: 28, color: '#FF8E6B' },
    { id: 'granada',   name: 'Granada',    r: 66,  pts: 36, color: '#C22F55' },
    { id: 'pina',      name: 'Piña',       r: 78,  pts: 45, color: '#E8A21F' },
    { id: 'melon',     name: 'Melón',      r: 93,  pts: 55, color: '#4E7D3A' },
    { id: 'sandia',    name: 'Sandía',     r: 110, pts: 66, color: '#2E8B3E' }
  ];
  const WATERMELON_BONUS = 100; // dos sandías juntas desaparecen
  const DROPPABLE = 5;           // solo caen al azar las 5 primeras
  const DROP_WEIGHTS = [30, 25, 20, 15, 10];

  const hl = (cx, cy, rx, ry, rot, op) =>
    `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="#fff" opacity="${op}"/>`;

  function rg(id, stops, cx = '36%', cy = '32%', r = '75%') {
    return `<radialGradient id="${id}" cx="${cx}" cy="${cy}" r="${r}">` +
      stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('') +
      `</radialGradient>`;
  }

  // Pequeño generador pseudoaleatorio para que los detalles sean siempre iguales
  function rng(seed) {
    let s = seed;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
  }

  function strawberrySeeds() {
    const out = [];
    const rows = [[-52, -18, 5], [-34, 6, 5], [-16, 28, 4], [2, 50, 3], [20, 72, 2]];
    rows.forEach(([y, , n], i) => {
      const half = [62, 58, 48, 34, 16][i];
      for (let k = 0; k < n; k++) {
        const x = -half + (2 * half * (k + 0.5)) / n;
        out.push(`<ellipse cx="${x.toFixed(1)}" cy="${y + 8}" rx="3.2" ry="5" fill="#FFE27A" opacity=".95"/>`);
      }
    });
    return out.join('');
  }

  function pineappleGrid() {
    let out = '';
    for (let i = -6; i <= 6; i++) {
      out += `<line x1="${i * 24 - 90}" y1="-70" x2="${i * 24 + 90}" y2="110" stroke="#B9741A" stroke-width="3.5" opacity=".75"/>`;
      out += `<line x1="${i * 24 + 90}" y1="-70" x2="${i * 24 - 90}" y2="110" stroke="#B9741A" stroke-width="3.5" opacity=".75"/>`;
    }
    const r = rng(7);
    for (let i = 0; i < 26; i++) {
      out += `<path d="M${(r() * 130 - 65).toFixed(0)},${(r() * 140 - 50).toFixed(0)} l3,-6 l3,6z" fill="#8F5612" opacity=".6"/>`;
    }
    return out;
  }

  function melonSpots() {
    const r = rng(11); let out = '';
    for (let i = 0; i < 38; i++) {
      const x = r() * 170 - 85, y = r() * 130 - 65;
      if (x * x / (92 * 92) + y * y / (74 * 74) > 0.92) continue;
      const w = 6 + r() * 14, h = 3 + r() * 6;
      out += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${w.toFixed(0)}" ry="${h.toFixed(0)}" transform="rotate(${(r() * 60 - 30).toFixed(0)} ${x.toFixed(0)} ${y.toFixed(0)})" fill="#8DB461" opacity=".55"/>`;
    }
    return out;
  }

  function watermelonStripes() {
    let out = '';
    for (let i = -4; i <= 4; i++) {
      const x = i * 24;
      out += `<path d="M${x},-98 q7,16 0,32 q-7,16 0,32 q7,16 0,32 q-7,16 0,32 q7,16 0,32 q-7,16 0,32" stroke="#14532A" stroke-width="11" fill="none" stroke-linecap="round" opacity=".9"/>`;
    }
    return out;
  }

  const ART = {
    cereza: () =>
      `<defs>${rg('g', [[0, '#F05A70'], [0.55, '#B3132B'], [1, '#6E0716']])}</defs>
      <path d="M2,-62 C6,-80 16,-92 32,-98" stroke="#6B4A1E" stroke-width="8" fill="none" stroke-linecap="round"/>
      <path d="M24,-92 C44,-110 74,-98 80,-80 C58,-70 36,-76 24,-92Z" fill="#4FA33A"/>
      <path d="M30,-90 C46,-92 62,-88 74,-82" stroke="#2F7A26" stroke-width="3" fill="none"/>
      <circle cx="0" cy="12" r="86" fill="url(#g)"/>
      <path d="M-14,-70 Q0,-58 14,-70" stroke="#7A0A1C" stroke-width="5" fill="none" stroke-linecap="round" opacity=".7"/>
      ${hl(-36, -20, 20, 12, -35, 0.6)}${hl(-12, -44, 7, 4, -20, 0.5)}`,

    fresa: () =>
      `<defs>${rg('g', [[0, '#FF7A7F'], [0.6, '#EE3B4B'], [1, '#A3172A']], '40%', '30%')}</defs>
      <path d="M-86,-34 C-96,34 -36,96 0,98 C36,96 96,34 86,-34 C70,-74 -70,-74 -86,-34Z" fill="url(#g)"/>
      ${strawberrySeeds()}
      <g fill="#3E9B35">
        <path d="M0,-58 L-58,-70 L-26,-50Z"/><path d="M0,-58 L58,-70 L26,-50Z"/>
        <path d="M0,-58 L-34,-88 L-14,-56Z"/><path d="M0,-58 L34,-88 L14,-56Z"/>
        <path d="M0,-58 L0,-92 L10,-60 L-10,-60Z"/>
      </g>
      <path d="M0,-72 L4,-98" stroke="#2F7A26" stroke-width="7" stroke-linecap="round"/>
      ${hl(-44, -26, 16, 9, -40, 0.45)}`,

    melocoton: () =>
      `<defs>${rg('g', [[0, '#FFE1A8'], [0.45, '#FFB27A'], [0.8, '#F2685A'], [1, '#C8403E']], '30%', '28%', '80%')}</defs>
      <circle cx="0" cy="6" r="92" fill="url(#g)"/>
      <path d="M2,-84 C-26,-40 -22,30 -6,92" stroke="#D9564B" stroke-width="5" fill="none" opacity=".55"/>
      <path d="M2,-84 C26,-104 60,-100 70,-84 C48,-72 24,-74 2,-84Z" fill="#4FA33A"/>
      ${hl(-40, -30, 26, 16, -30, 0.4)}`,

    granada: () =>
      `<defs>${rg('g', [[0, '#F56C8E'], [0.55, '#C22F55'], [1, '#6E1230']])}</defs>
      <path d="M-26,-74 L-30,-98 L-14,-86 L0,-100 L14,-86 L30,-98 L26,-74Z" fill="#8E1F3D"/>
      <path d="M-20,-78 L-22,-92 L-10,-84 L0,-94 L10,-84 L22,-92 L20,-78Z" fill="#E8B04A" opacity=".55"/>
      <circle cx="0" cy="10" r="88" fill="url(#g)"/>
      <path d="M-60,-30 C-70,10 -60,50 -34,74" stroke="#8E1F3D" stroke-width="4" fill="none" opacity=".35"/>
      <path d="M58,-40 C72,0 64,44 40,72" stroke="#8E1F3D" stroke-width="4" fill="none" opacity=".3"/>
      ${hl(-36, -30, 24, 14, -35, 0.5)}${hl(30, 50, 10, 5, -30, 0.2)}`,

    pina: () =>
      `<defs>${rg('g', [[0, '#FFE07A'], [0.55, '#F2B53A'], [1, '#B66E0E']])}
        <clipPath id="c"><ellipse cx="0" cy="22" rx="80" ry="78"/></clipPath></defs>
      <g fill="#3E9B35">
        <path d="M0,-52 C-8,-80 -4,-96 0,-100 C4,-96 8,-80 0,-52Z"/>
        <path d="M-6,-50 C-36,-70 -48,-90 -50,-98 C-30,-92 -12,-76 -6,-50Z"/>
        <path d="M6,-50 C36,-70 48,-90 50,-98 C30,-92 12,-76 6,-50Z"/>
        <path d="M-10,-48 C-50,-52 -70,-66 -78,-74 C-52,-76 -26,-66 -10,-48Z" fill="#4FB043"/>
        <path d="M10,-48 C50,-52 70,-66 78,-74 C52,-76 26,-66 10,-48Z" fill="#4FB043"/>
      </g>
      <ellipse cx="0" cy="22" rx="80" ry="78" fill="url(#g)"/>
      <g clip-path="url(#c)">${pineappleGrid()}</g>
      ${hl(-34, -6, 20, 12, -35, 0.45)}`,

    melon: () =>
      `<defs>${rg('g', [[0, '#7FAE52'], [0.6, '#4E7D3A'], [1, '#26451C']], '38%', '30%')}
        <clipPath id="c"><ellipse cx="0" cy="0" rx="96" ry="78"/></clipPath></defs>
      <g transform="rotate(-18)">
        <ellipse cx="0" cy="0" rx="96" ry="78" fill="url(#g)"/>
        <g clip-path="url(#c)">${melonSpots()}</g>
        <path d="M-96,0 C-60,-10 60,-10 96,0" stroke="#2F5422" stroke-width="3" fill="none" opacity=".5"/>
        <path d="M94,-4 C102,-10 106,-18 104,-26" stroke="#6B4A1E" stroke-width="7" fill="none" stroke-linecap="round"/>
        ${hl(-34, -36, 30, 10, -6, 0.35)}
      </g>`,

    sandia: () =>
      `<defs>${rg('g', [[0, '#7CCB5E'], [0.6, '#2E8B3E'], [1, '#165C26']])}
        <clipPath id="c"><circle cx="0" cy="0" r="96"/></clipPath></defs>
      <circle cx="0" cy="0" r="96" fill="url(#g)"/>
      <g clip-path="url(#c)">${watermelonStripes()}</g>
      <circle cx="0" cy="-90" r="6" fill="#6B4A1E"/>
      ${hl(-40, -40, 30, 16, -35, 0.4)}`
  };

  function svgFor(id, px) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="-100 -100 200 200">${ART[id]()}</svg>`;
  }

  // Imágenes por defecto (se cargan una vez)
  let defaultImagesPromise = null;
  function loadDefaultImages() {
    if (defaultImagesPromise) return defaultImagesPromise;
    defaultImagesPromise = Promise.all(FRUITS.map((f) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = f.img ? f.img : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgFor(f.id, 512));
    })));
    return defaultImagesPromise;
  }

  function randomDropLevel(rand) {
    const total = DROP_WEIGHTS.reduce((a, b) => a + b, 0);
    let x = (rand ? rand() : Math.random()) * total;
    for (let i = 0; i < DROPPABLE; i++) {
      x -= DROP_WEIGHTS[i];
      if (x < 0) return i;
    }
    return 0;
  }

  window.FF = window.FF || {};
  Object.assign(window.FF, { FRUITS, WATERMELON_BONUS, DROPPABLE, svgFor, loadDefaultImages, randomDropLevel });
})();
