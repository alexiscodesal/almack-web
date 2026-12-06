/* Frutas Fusión — motor del juego (física con Matter.js y dibujo en canvas). */
(function () {
  'use strict';
  const FF = (window.FF = window.FF || {});
  const { Engine, Bodies, Body, Composite, Events, Vertices } = Matter;
  const FRUITS = FF.FRUITS;
  const LAST = FRUITS.length - 1;

  // Mundo: el interior del cajón va de x=0 a 400 y de y=0 (borde) a 560 (fondo)
  const BOX_W = 400, BOX_H = 560, WALL = 16;
  const LINE_Y = 0;          // línea de peligro = borde del cajón
  const DROP_Y = -80;        // altura a la que se sujeta la fruta
  const VIEW = { x: -WALL - 8, y: -158, w: BOX_W + 2 * (WALL + 8), h: 158 + BOX_H + WALL + 10 };
  const STEP = 1000 / 60;
  const DROP_COOLDOWN = 480;
  const OVER_LIMIT = 2200;   // ms seguidos por encima de la línea
  const GRACE = 1300;        // ms de margen para una fruta recién soltada
  const DANGER_MARGIN = 46;

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function vibrate(ms) {
    if (!FF.Store.settings.vibrate) return;
    try {
      if (window.AndroidBridge && window.AndroidBridge.vibrate) window.AndroidBridge.vibrate(ms);
      else if (navigator.vibrate) navigator.vibrate(ms);
    } catch (e) { /* sin vibración */ }
  }
  FF.vibrate = vibrate;

  function lighten(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const m = (c) => Math.round(c + (255 - c) * k);
    return `rgb(${m(r)},${m(g)},${m(b)})`;
  }

  class Game {
    constructor(canvas, hooks) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.hooks = hooks || {};
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      this.scale = 1; this.offX = 0; this.offY = 0; this.cssW = 1; this.cssH = 1;
      this.visuals = { images: [], shapes: [], ring: true, bg: null };
      this.textures = [];
      this.shapes = [];
      this.particles = [];
      this.popups = [];
      this.waves = [];
      this.state = 'idle';
      this.raf = 0;
      this.lastFrame = 0;
      this.acc = 0;
      this.pulse = 0;
      this.mergeQueue = [];

      this.engine = Engine.create({ positionIterations: 10, velocityIterations: 8 });
      this.engine.gravity.y = 1.6;
      this.world = this.engine.world;
      this.addWalls();
      const onPairs = (e) => this.onPairs(e);
      Events.on(this.engine, 'collisionStart', onPairs);
      Events.on(this.engine, 'collisionActive', onPairs);

      this.bindInput();
      const ro = new ResizeObserver(() => this.resize());
      ro.observe(canvas.parentElement);
      this.resize();
    }

    // ---------- Configuración visual ----------
    setVisuals(v) {
      this.visuals = v;
      this.shapes = FRUITS.map((f, i) => {
        try { return computeShape(v, i); } catch (e) { return null; }
      });
      this.buildTextures();
      this.buildCrate();
      this.draw();
    }

    resize() {
      const parent = this.canvas.parentElement;
      const w = Math.max(1, parent.clientWidth), h = Math.max(1, parent.clientHeight);
      if (w === this.cssW && h === this.cssH && this.textures.length) return;
      this.cssW = w; this.cssH = h;
      this.canvas.width = Math.round(w * this.dpr);
      this.canvas.height = Math.round(h * this.dpr);
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
      this.scale = Math.min(w / VIEW.w, h / VIEW.h);
      this.offX = (w - VIEW.w * this.scale) / 2;
      this.offY = (h - VIEW.h * this.scale) / 2;
      this.buildTextures();
      this.buildCrate();
      this.draw();
    }

    textureFor(level, pxSize) { return makeTexture(this.visuals, level, pxSize); }

    buildTextures() {
      if (!this.visuals.images.length) return;
      const k = this.scale * this.dpr;
      this.textures = FRUITS.map((f, i) => this.textureFor(i, f.r * 2 * k));
    }

    // Cajón de madera dibujado una vez por tamaño de pantalla
    buildCrate() {
      const k = this.scale * this.dpr;
      const W = Math.ceil(VIEW.w * k), H = Math.ceil(VIEW.h * k);
      const back = document.createElement('canvas'); back.width = W; back.height = H;
      const front = document.createElement('canvas'); front.width = W; front.height = H;
      const tf = (g) => { g.setTransform(k, 0, 0, k, -VIEW.x * k, -VIEW.y * k); };

      // fondo: tablas horizontales con rendijas
      const b = back.getContext('2d'); tf(b);
      const planks = 6, ph = BOX_H / planks;
      for (let i = 0; i < planks; i++) {
        const y = i * ph;
        const grad = b.createLinearGradient(0, y, 0, y + ph);
        grad.addColorStop(0, '#B87A43'); grad.addColorStop(1, '#9C6334');
        b.fillStyle = grad;
        b.fillRect(0, y + 2, BOX_W, ph - 4);
        b.strokeStyle = 'rgba(70,38,14,.25)'; b.lineWidth = 1;
        for (let j = 0; j < 4; j++) {
          const gy = y + 8 + ((j * 13 + i * 7) % (ph - 14));
          b.beginPath(); b.moveTo(0, gy);
          b.bezierCurveTo(BOX_W * 0.3, gy + 3, BOX_W * 0.6, gy - 3, BOX_W, gy + 1);
          b.stroke();
        }
      }
      b.fillStyle = '#4A2A12';
      for (let i = 0; i <= planks; i++) b.fillRect(0, i * ph - 2, BOX_W, 4);
      // sombra interior
      const sh = b.createLinearGradient(0, 0, 0, 60);
      sh.addColorStop(0, 'rgba(40,20,6,.45)'); sh.addColorStop(1, 'rgba(40,20,6,0)');
      b.fillStyle = sh; b.fillRect(0, 0, BOX_W, 60);

      // frente: laterales y tabla inferior
      const f = front.getContext('2d'); tf(f);
      const board = (x, y, w, h, vertical) => {
        const grad = vertical ? f.createLinearGradient(x, 0, x + w, 0) : f.createLinearGradient(0, y, 0, y + h);
        grad.addColorStop(0, '#E2AE74'); grad.addColorStop(0.5, '#CF9156'); grad.addColorStop(1, '#A9692F');
        f.fillStyle = grad;
        roundRect(f, x, y, w, h, 4); f.fill();
        f.strokeStyle = '#6E3E17'; f.lineWidth = 1.5; f.stroke();
      };
      board(-WALL, -14, WALL, BOX_H + WALL + 14, true);
      board(BOX_W, -14, WALL, BOX_H + WALL + 14, true);
      board(-WALL, BOX_H, BOX_W + 2 * WALL, WALL, false);
      f.fillStyle = '#5A3212';
      [[-WALL / 2, 6], [-WALL / 2, BOX_H - 8], [BOX_W + WALL / 2, 6], [BOX_W + WALL / 2, BOX_H - 8],
        [-WALL / 2, BOX_H + WALL / 2], [BOX_W + WALL / 2, BOX_H + WALL / 2], [BOX_W / 2, BOX_H + WALL / 2]]
        .forEach(([x, y]) => { f.beginPath(); f.arc(x, y, 2.2, 0, Math.PI * 2); f.fill(); });

      this.crateBack = back; this.crateFront = front;
    }

    // ---------- Física ----------
    addWalls() {
      const opts = { isStatic: true, friction: 0.2, restitution: 0.05, label: 'wall' };
      Composite.add(this.world, [
        Bodies.rectangle(-50, -70, 100, 1460, opts),
        Bodies.rectangle(BOX_W + 50, -70, 100, 1460, opts),
        Bodies.rectangle(BOX_W / 2, BOX_H + 50, BOX_W + 400, 100, opts)
      ]);
    }

    fruits() { return Composite.allBodies(this.world).filter((b) => b.label === 'fruit'); }

    shapeOf(level) { return this.shapes[level] || ROUND; }

    // (x, y) es el centro del cuerpo; con fromImageCenter es el centro de la imagen (al soltar)
    makeFruit(level, x, y, grow, fromImageCenter) {
      const r = FRUITS[level].r;
      const sh = this.shapeOf(level);
      const start = grow ? 0.55 : 1;
      const opts = {
        label: 'fruit', restitution: 0.12, friction: 0.08, frictionStatic: 0.3,
        frictionAir: 0.012, density: 0.0012, slop: 0.02
      };
      const px = fromImageCenter ? x + sh.cen.x * r * start : x;
      const py = fromImageCenter ? y + sh.cen.y * r * start : y;
      let body;
      if (sh.circle) {
        body = Bodies.circle(px, py, sh.r * r * start, opts);
      } else {
        const verts = sh.verts.map((p) => ({ x: p.x * r * start, y: p.y * r * start }));
        body = Body.create(Object.assign({ position: { x: px, y: py }, vertices: verts }, opts));
        // con "imágenes siempre derechas" las piezas con forma no giran, para que dibujo y choque coincidan
        if (this.visuals.upright) Body.setInertia(body, Infinity);
      }
      body.level = level;
      body.growScale = start;
      body.imgOff = { x: -sh.cen.x * r, y: -sh.cen.y * r };   // centro de la imagen respecto al cuerpo
      body.spawn = this.simTime;
      body.overT = 0;
      return body;
    }

    // x a la que se suelta la pieza, sin que su silueta atraviese las paredes
    dropX(level) {
      const r = FRUITS[level].r, sh = this.shapeOf(level);
      return clamp(this.aimX, -sh.minX * r + 1, BOX_W - sh.maxX * r - 1);
    }

    onPairs(e) {
      for (const p of e.pairs) {
        const a = p.bodyA, b = p.bodyB;
        if (a.label !== 'fruit' || b.label !== 'fruit') continue;
        if (a.merging || b.merging || a.level !== b.level) continue;
        a.merging = b.merging = true;
        this.mergeQueue.push([a, b]);
      }
    }

    processMerges() {
      if (!this.mergeQueue.length) return;
      const q = this.mergeQueue; this.mergeQueue = [];
      for (const [a, b] of q) {
        Composite.remove(this.world, a);
        Composite.remove(this.world, b);
        const x = (a.position.x + b.position.x) / 2, y = (a.position.y + b.position.y) / 2;
        const level = a.level;
        if (level === LAST) {
          this.addScore(FF.WATERMELON_BONUS, x, y);
          this.burst(x, y, FRUITS[LAST].color, 46, 1.8);
          FF.Audio.Sfx.watermelon();
          vibrate(90);
          continue;
        }
        const nl = level + 1;
        const nb = this.makeFruit(nl, x, y, true);
        Body.setVelocity(nb, {
          x: (a.velocity.x + b.velocity.x) * 0.25,
          y: Math.min(0, (a.velocity.y + b.velocity.y) * 0.25) - 1.2
        });
        Composite.add(this.world, nb);
        this.addScore(FRUITS[nl].pts, x, y);
        this.burst(x, y, FRUITS[nl].color, 10 + nl * 2, 1 + nl * 0.06);
        if (nl > this.maxLevel) { this.maxLevel = nl; if (this.hooks.onMaxLevel) this.hooks.onMaxLevel(nl); }
        if (nl === LAST) { FF.Audio.Sfx.watermelon(); vibrate(70); }
        else { FF.Audio.Sfx.merge(nl); vibrate(nl >= 6 ? 40 : 20); }
      }
    }

    growStep() {
      for (const b of this.fruits()) {
        if (b.growScale < 1) {
          const ns = Math.min(1, b.growScale + 0.075);
          const k = ns / b.growScale;
          Body.scale(b, k, k);
          b.growScale = ns;
        }
      }
    }

    checkDanger() {
      let danger = false;
      for (const b of this.fruits()) {
        if (b.position.y > BOX_H + 300 || !isFinite(b.position.y)) { Composite.remove(this.world, b); continue; }
        if (this.simTime - b.spawn < GRACE) { b.overT = 0; continue; }
        const top = b.bounds.min.y;
        if (top < LINE_Y) {
          b.overT += STEP;
          if (b.overT > OVER_LIMIT) { this.gameOver(); return; }
        } else b.overT = 0;
        if (top < LINE_Y + DANGER_MARGIN) danger = true;
      }
      if (danger && !this.danger) vibrate(15);
      this.danger = danger;
    }

    step() {
      Engine.update(this.engine, STEP);
      this.simTime += STEP;
      this.processMerges();
      this.growStep();
      this.checkDanger();
      if (this.simTime - this.lastAutosave > 3000) { this.lastAutosave = this.simTime; this.autosave(); }
    }

    // ---------- Partida ----------
    clearFruits() {
      for (const b of this.fruits()) Composite.remove(this.world, b);
      this.mergeQueue = [];
    }

    newGame() {
      this.clearFruits();
      this.simTime = 0;
      this.lastDrop = -DROP_COOLDOWN;
      this.lastAutosave = 0;
      this.score = 0;
      this.maxLevel = 0;
      this.danger = false;
      this.particles = []; this.popups = []; this.waves = [];
      this.current = FF.randomDropLevel();
      this.next = FF.randomDropLevel();
      this.aimX = BOX_W / 2;
      this.aiming = false;
      this.emitAll();
      this.resume();
    }

    restore(s) {
      this.clearFruits();
      this.simTime = 0;
      this.lastDrop = -DROP_COOLDOWN;
      this.lastAutosave = 0;
      this.score = s.score || 0;
      this.maxLevel = s.maxLevel || 0;
      this.current = s.current || 0;
      this.next = s.next || 0;
      this.aimX = BOX_W / 2;
      this.particles = []; this.popups = []; this.waves = [];
      for (const f of s.fruits || []) {
        if (!(f.l >= 0 && f.l <= LAST)) continue;
        const b = this.makeFruit(f.l, f.x, f.y, false);
        Body.setAngle(b, f.a || 0);
        Body.setVelocity(b, { x: f.vx || 0, y: f.vy || 0 });
        b.spawn = -GRACE;
        Composite.add(this.world, b);
      }
      this.emitAll();
      this.resume();
    }

    serialize() {
      if (this.state !== 'playing' && this.state !== 'paused') return null;
      return {
        v: 1, score: this.score, maxLevel: this.maxLevel, current: this.current, next: this.next,
        fruits: this.fruits().map((b) => ({
          l: b.level, x: +b.position.x.toFixed(2), y: +b.position.y.toFixed(2), a: +b.angle.toFixed(3),
          vx: +b.velocity.x.toFixed(2), vy: +b.velocity.y.toFixed(2)
        }))
      };
    }

    autosave() { const s = this.serialize(); if (s) FF.Store.saveGame(s); }

    emitAll() {
      const h = this.hooks;
      if (h.onScore) h.onScore(this.score);
      if (h.onNext) h.onNext(this.next);
      if (h.onMaxLevel) h.onMaxLevel(this.maxLevel);
    }

    addScore(pts, x, y) {
      this.score += pts;
      this.popups.push({ x, y, text: '+' + pts, life: 1 });
      if (this.hooks.onScore) this.hooks.onScore(this.score);
    }

    canDrop() { return this.state === 'playing' && this.simTime - this.lastDrop >= DROP_COOLDOWN; }

    drop() {
      if (!this.canDrop()) return;
      const x = this.dropX(this.current);
      const b = this.makeFruit(this.current, x, DROP_Y, false, true);
      Body.setAngle(b, (Math.random() - 0.5) * 0.4);
      Composite.add(this.world, b);
      this.lastDrop = this.simTime;
      this.current = this.next;
      this.next = FF.randomDropLevel();
      if (this.hooks.onNext) this.hooks.onNext(this.next);
      FF.Audio.Sfx.drop();
    }

    pause() {
      if (this.state !== 'playing') return;
      this.state = 'paused';
      this.aiming = false;
      this.autosave();
      cancelAnimationFrame(this.raf); this.raf = 0;
      this.draw();
    }

    resume() {
      this.state = 'playing';
      this.lastFrame = 0; this.acc = 0;
      if (!this.raf) this.raf = requestAnimationFrame((t) => this.frame(t));
    }

    stop() {
      this.state = 'idle';
      cancelAnimationFrame(this.raf); this.raf = 0;
    }

    gameOver() {
      if (this.state === 'over') return;
      this.state = 'over';
      this.aiming = false;
      FF.Store.saveGame(null);
      FF.Audio.Sfx.gameOver();
      vibrate(220);
      this.overAnim = 1;
      if (this.hooks.onGameOver) setTimeout(() => this.hooks.onGameOver(this.score), 900);
    }

    // ---------- Bucle ----------
    frame(t) {
      this.raf = 0;
      if (this.state !== 'playing' && this.state !== 'over') return;
      const dt = this.lastFrame ? Math.min(100, t - this.lastFrame) : STEP;
      this.lastFrame = t;
      if (this.state === 'playing') {
        this.acc += dt;
        let n = 0;
        while (this.acc >= STEP && n < 4 && this.state === 'playing') { this.step(); this.acc -= STEP; n++; }
        if (n === 4) this.acc = 0;
      }
      this.pulse += dt / 1000;
      this.updateFx(dt / STEP);
      this.draw();
      if (this.state === 'playing' || (this.state === 'over' && this.overAnim > 0)) {
        if (this.state === 'over') this.overAnim -= dt / 900;
        this.raf = requestAnimationFrame((tt) => this.frame(tt));
      }
    }

    burst(x, y, color, n, power) {
      const light = lighten(color, 0.45);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = (1.5 + Math.random() * 3.5) * power;
        this.particles.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.5, life: 1,
          decay: 0.022 + Math.random() * 0.02, size: (2.5 + Math.random() * 4.5) * power,
          color: Math.random() < 0.5 ? color : light
        });
      }
      this.waves.push({ x, y, r: 10, life: 1, color: light, power });
    }

    updateFx(k) {
      for (const p of this.particles) { p.vy += 0.16 * k; p.x += p.vx * k; p.y += p.vy * k; p.life -= p.decay * k; }
      this.particles = this.particles.filter((p) => p.life > 0);
      for (const p of this.popups) { p.y -= 0.9 * k; p.life -= 0.018 * k; }
      this.popups = this.popups.filter((p) => p.life > 0);
      for (const w of this.waves) { w.r += 3.2 * w.power * k; w.life -= 0.045 * k; }
      this.waves = this.waves.filter((w) => w.life > 0);
    }

    draw() {
      const g = this.ctx, d = this.dpr;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, this.canvas.width, this.canvas.height);
      const bg = this.visuals.bg;
      if (bg) {
        const cw = this.canvas.width, ch = this.canvas.height;
        const k = Math.max(cw / bg.width, ch / bg.height);
        g.drawImage(bg, (cw - bg.width * k) / 2, (ch - bg.height * k) / 2, bg.width * k, bg.height * k);
      }
      g.setTransform(d, 0, 0, d, this.offX * d, this.offY * d);
      if (this.crateBack) {
        g.globalAlpha = bg ? 0.55 : 1;
        g.drawImage(this.crateBack, 0, 0, VIEW.w * this.scale, VIEW.h * this.scale);
        g.globalAlpha = 1;
      }
      const s = this.scale;
      g.scale(s, s);
      g.translate(-VIEW.x, -VIEW.y);

      // línea de peligro
      const warn = this.danger && this.state === 'playing';
      const pulse = warn ? 0.5 + 0.5 * Math.sin(this.pulse * 9) : 0;
      g.save();
      g.setLineDash([10, 8]);
      g.lineWidth = warn ? 3 + pulse * 3 : 2.5;
      g.strokeStyle = warn ? `rgba(255,70,50,${0.6 + pulse * 0.4})` : 'rgba(255,244,220,.55)';
      g.beginPath(); g.moveTo(0, LINE_Y); g.lineTo(BOX_W, LINE_Y); g.stroke();
      g.restore();

      // guía y fruta sujeta
      const showHeld = this.state === 'playing' && this.canDrop() && this.textures.length;
      if (showHeld) {
        const r = FRUITS[this.current].r;
        const x = this.dropX(this.current);
        g.save();
        g.setLineDash([4, 7]);
        g.lineWidth = 2;
        g.strokeStyle = 'rgba(255,244,220,.45)';
        g.beginPath(); g.moveTo(x, DROP_Y + this.shapeOf(this.current).maxY * r); g.lineTo(x, BOX_H); g.stroke();
        g.restore();
      }

      // frutas
      if (this.textures.length) {
        const over = this.state === 'over';
        for (const b of this.fruits()) {
          const tex = this.textures[b.level];
          const s = b.growScale, r = FRUITS[b.level].r * s;
          g.save();
          g.translate(b.position.x, b.position.y);
          if (!this.visuals.upright) g.rotate(b.angle);
          if (over && b.bounds.min.y < LINE_Y + DANGER_MARGIN) g.globalAlpha = 0.6 + 0.4 * Math.sin(this.pulse * 14);
          g.drawImage(tex, b.imgOff.x * s - r, b.imgOff.y * s - r, r * 2, r * 2);
          g.restore();
        }
        if (showHeld) {
          const r = FRUITS[this.current].r;
          const x = this.dropX(this.current);
          g.drawImage(this.textures[this.current], x - r, DROP_Y - r, r * 2, r * 2);
        }
        if (FF.debugShapes) {   // solo para pruebas: dibuja la silueta física
          g.lineWidth = 1.5; g.strokeStyle = '#00E5FF';
          for (const b of this.fruits()) {
            g.beginPath(); b.vertices.forEach((v, i) => (i ? g.lineTo(v.x, v.y) : g.moveTo(v.x, v.y))); g.closePath(); g.stroke();
          }
        }
      }

      // efectos
      for (const w of this.waves) {
        g.globalAlpha = Math.max(0, w.life) * 0.6;
        g.strokeStyle = w.color; g.lineWidth = 4 * w.life + 1;
        g.beginPath(); g.arc(w.x, w.y, w.r, 0, Math.PI * 2); g.stroke();
      }
      for (const p of this.particles) {
        g.globalAlpha = Math.max(0, p.life);
        g.fillStyle = p.color;
        g.beginPath(); g.arc(p.x, p.y, p.size * (0.4 + 0.6 * p.life), 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;

      g.setTransform(d, 0, 0, d, this.offX * d, this.offY * d);
      if (this.crateFront) g.drawImage(this.crateFront, 0, 0, VIEW.w * s, VIEW.h * s);
      g.scale(s, s);
      g.translate(-VIEW.x, -VIEW.y);

      // puntos flotantes
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '600 26px Fredoka, sans-serif';
      for (const p of this.popups) {
        g.globalAlpha = Math.min(1, p.life * 1.6);
        g.lineWidth = 5; g.strokeStyle = 'rgba(42,28,16,.85)';
        g.strokeText(p.text, p.x, p.y);
        g.fillStyle = '#FFF4DC';
        g.fillText(p.text, p.x, p.y);
      }
      g.globalAlpha = 1;
    }

    // ---------- Control táctil ----------
    toWorldX(clientX) {
      const rect = this.canvas.getBoundingClientRect();
      return (clientX - rect.left - this.offX) / this.scale + VIEW.x;
    }

    bindInput() {
      const c = this.canvas;
      c.addEventListener('pointerdown', (e) => {
        if (this.state !== 'playing') return;
        e.preventDefault();
        this.aiming = true;
        this.pointerId = e.pointerId;
        try { c.setPointerCapture(e.pointerId); } catch (err) { /* ignorar */ }
        this.aimX = this.toWorldX(e.clientX);
        if (!this.raf) this.draw();
      });
      c.addEventListener('pointermove', (e) => {
        if (!this.aiming || e.pointerId !== this.pointerId) return;
        e.preventDefault();
        this.aimX = this.toWorldX(e.clientX);
      });
      const up = (e) => {
        if (!this.aiming || e.pointerId !== this.pointerId) return;
        this.aiming = false;
        if (e.type === 'pointerup') { this.aimX = this.toWorldX(e.clientX); this.drop(); }
      };
      c.addEventListener('pointerup', up);
      c.addEventListener('pointercancel', up);
    }
  }

  // ---------- Silueta física de cada pieza ----------
  // Se calcula a partir de la imagen: contorno exterior (envolvente convexa) sin rabitos finos.
  // Coordenadas en unidades del radio de la pieza, con origen en el centro de la imagen.
  const ROUND = { circle: true, r: 1, cen: { x: 0, y: 0 }, minX: -1, maxX: 1, minY: -1, maxY: 1 };
  const SHAPE_PX = 96;

  function alphaMask(visuals, level) {
    const c = makeTexture(visuals, level, SHAPE_PX);
    const d = c.getContext('2d').getImageData(0, 0, SHAPE_PX, SHAPE_PX).data;
    const m = new Uint8Array(SHAPE_PX * SHAPE_PX);
    for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 110 ? 1 : 0;
    return m;
  }

  // erosión (erode=true) o dilatación con un disco de radio rad
  function morph(m, rad, erode) {
    const N = SHAPE_PX, out = new Uint8Array(m.length);
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        let v = erode ? 1 : 0;
        for (let dy = -rad; dy <= rad; dy++) {
          for (let dx = -rad; dx <= rad; dx++) {
            if (dx * dx + dy * dy > rad * rad) continue;
            const xx = x + dx, yy = y + dy;
            const s = xx < 0 || yy < 0 || xx >= N || yy >= N ? 0 : m[yy * N + xx];
            if (erode && !s) v = 0;
            if (!erode && s) v = 1;
          }
        }
        out[y * N + x] = v;
      }
    }
    return out;
  }

  function convexHull(pts) {
    pts.sort((a, b) => a.x - b.x || a.y - b.y);
    const cross = (o, a, b) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);
    const lower = [], upper = [];
    for (const p of pts) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) lower.pop();
      lower.push(p);
    }
    for (let i = pts.length - 1; i >= 0; i--) {
      const p = pts[i];
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) upper.pop();
      upper.push(p);
    }
    upper.pop(); lower.pop();
    return lower.concat(upper);
  }

  // quita los vértices que menos aportan hasta dejar maxN
  function simplify(poly, maxN) {
    const p = poly.slice();
    const tri = (a, b, c) => Math.abs((b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)) / 2;
    while (p.length > maxN) {
      let best = 0, bestA = Infinity;
      for (let i = 0; i < p.length; i++) {
        const a = tri(p[(i - 1 + p.length) % p.length], p[i], p[(i + 1) % p.length]);
        if (a < bestA) { bestA = a; best = i; }
      }
      p.splice(best, 1);
    }
    return p;
  }

  function computeShape(visuals, level) {
    const N = SHAPE_PX, h = N / 2;
    let m = alphaMask(visuals, level);
    m = morph(morph(m, 2, true), 2, false);   // apertura: fuera rabitos y bordes muy finos
    const pts = [];
    for (let y = 0; y < N; y++) {
      let a = -1, b = -1;
      for (let x = 0; x < N; x++) if (m[y * N + x]) { if (a < 0) a = x; b = x; }
      if (a >= 0) pts.push({ x: a, y: y }, { x: a, y: y + 1 }, { x: b + 1, y: y }, { x: b + 1, y: y + 1 });
    }
    if (pts.length < 8) return null;
    const poly = simplify(convexHull(pts).map((p) => ({ x: (p.x - h) / h, y: (p.y - h) / h })), 20);
    if (poly.length < 3) return null;
    const cen = Vertices.centre(poly);
    const ds = poly.map((p) => Math.hypot(p.x - cen.x, p.y - cen.y));
    const xs = poly.map((p) => p.x), ys = poly.map((p) => p.y);
    const box = { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
    if (Math.min(...ds) / Math.max(...ds) > 0.9) {
      // casi redonda: mejor un círculo, que rueda con naturalidad
      const rr = ds.reduce((s, d) => s + d, 0) / ds.length;
      return Object.assign({ circle: true, r: rr, cen: { x: cen.x, y: cen.y } }, box);
    }
    return Object.assign({ circle: false, verts: Vertices.clockwiseSort(poly), cen: { x: cen.x, y: cen.y } }, box);
  }
  FF.computeShape = computeShape;

  // Textura de una fruta: dibujo original, foto recortada en círculo o imagen libre
  function makeTexture(visuals, level, pxSize) {
    const size = Math.max(8, Math.ceil(pxSize));
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    const img = visuals.images[level];
    const custom = visuals.custom && visuals.custom[level];
    if (!img) {
      g.fillStyle = FRUITS[level].color;
      g.beginPath(); g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); g.fill();
      return c;
    }
    if (!custom) {
      g.drawImage(img, 0, 0, size, size);
      return c;
    }
    const iw = img.width, ih = img.height;
    if (visuals.shapes[level] === 'free') {
      const k = Math.min(size / iw, size / ih);
      g.drawImage(img, (size - iw * k) / 2, (size - ih * k) / 2, iw * k, ih * k);
      return c;
    }
    const ring = visuals.ring ? Math.max(2, size * 0.06) : 0;
    g.save();
    g.beginPath(); g.arc(size / 2, size / 2, size / 2 - ring * 0.5, 0, Math.PI * 2); g.clip();
    const k = Math.max(size / iw, size / ih);
    g.drawImage(img, (size - iw * k) / 2, (size - ih * k) / 2, iw * k, ih * k);
    g.restore();
    if (ring) {
      g.lineWidth = ring;
      g.strokeStyle = FRUITS[level].color;
      g.beginPath(); g.arc(size / 2, size / 2, size / 2 - ring / 2, 0, Math.PI * 2); g.stroke();
      g.lineWidth = Math.max(1, ring * 0.25);
      g.strokeStyle = 'rgba(255,255,255,.55)';
      g.beginPath(); g.arc(size / 2, size / 2, size / 2 - ring * 1.05, Math.PI * 1.05, Math.PI * 1.55); g.stroke();
    }
    return c;
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  FF.Game = Game;
  FF.makeTexture = makeTexture;
  FF.GAME_CONST = { BOX_W, BOX_H, LINE_Y, DROP_Y, VIEW };
})();
