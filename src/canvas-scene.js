(() => {
  'use strict';

  window.startCanvasScene = function startCanvasScene() {
    const $ = (selector) => document.querySelector(selector);
    const all = (selector) => Array.from(document.querySelectorAll(selector));
    const container = $('#canvasContainer');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    document.body.classList.add('canvas-scene');
    container.append(canvas);
    const TAU = Math.PI * 2;
    const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
    const mix = (a, b, t) => a + (b - a) * t;
    const noise = (i) => { const n = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return n - Math.floor(n); };
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sprites = all('[data-turn-idx]');
    const eyePositions = [
      [], [], [[540.5, 120.8, 4.7, .08]], [[518.1, 120.8, 10.62, .66]],
      [[508, 120.8, 13, 1]], [[481, 120.9, 13.18, 1], [563.9, 121.7, 5.93, .22]],
      [[438.6, 121.3, 13.6, 1], [545.5, 122.3, 10.22, .56]],
      [[400.5, 121.7, 14.02, 1], [528.7, 123, 13.16, .9]],
      [[386, 121.8, 14.2, 1], [522.1, 123.2, 14.2, 1]]
    ];
    const themes = {
      classic: { gold: '247,205,103', aurora: '72,173,149', filter: 'none' },
      matcha: { gold: '156,228,155', aurora: '67,216,169', filter: 'hue-rotate(59deg) saturate(.82)' },
      cocoa: { gold: '238,149,92', aurora: '164,96,91', filter: 'hue-rotate(-18deg) saturate(.85)' },
      berry: { gold: '248,154,181', aurora: '160,88,192', filter: 'hue-rotate(-78deg) saturate(.74)' }
    };
    const stars = Array.from({ length: 286 }, (_, i) => [noise(i + 500), noise(i + 900), noise(i + 1300)]);
    const motes = Array.from({ length: 890 }, (_, i) => [noise(i + 2051), noise(i + 70), noise(i + 6000)]);
    const poses = [15, 13, 11, 9, 7, 5, 4];
    const hangYs = [.39, 1.09, 1.83, 2.53, 3.22, 3.94, 4.58];
    const frogs = [];
    const touches = new Map();
    const art = Array.from({ length: 8 }, (_, index) => makeArt(index));
    const state = { mode: 'tree', pose: 'hang', mood: 'smirk', theme: 'classic', lens: 0, angle: .13, zoom: 1, lift: 0, drag: null };
    let shown = [];
    let starHit;
    let last = performance.now();
    let elapsed = 0;
    let sound;
    let muted = true;

    function makeArt(index) {
      const layer = document.createElement('canvas');
      layer.width = layer.height = 88;
      const brush = layer.getContext('2d');
      const palettes = [['#303718', '#cfab63'], ['#12403b', '#67b394'], ['#461d36', '#c485a7'], ['#442816', '#bc8045']];
      const [background, color] = palettes[index % palettes.length];
      brush.fillStyle = background;
      brush.fillRect(0, 0, 88, 88);
      for (let j = 0; j < 68; j++) {
        const radius = 2 + noise(j + 225 + index * 7) * 9;
        brush.globalAlpha = .16 + noise(j + 87) * .42;
        brush.fillStyle = color;
        brush.beginPath();
        brush.arc(noise(index * 11 + j) * 88, noise(index * 30 + j * 23) * 88, radius, 0, TAU);
        brush.fill();
      }
      return layer;
    }

    function tone(index = 0) {
      if (muted || !window.AudioContext) return;
      sound ||= new AudioContext();
      sound.resume().catch(() => {});
      const oscillator = sound.createOscillator();
      const envelope = sound.createGain();
      const now = sound.currentTime;
      oscillator.type = 'sine';
      oscillator.frequency.value = [523.25, 659.25, 783.99, 1046.5][index % 4];
      envelope.gain.setValueAtTime(.07, now);
      envelope.gain.exponentialRampToValueAtTime(.001, now + .4);
      oscillator.connect(envelope).connect(sound.destination);
      oscillator.start(now);
      oscillator.stop(now + .4);
    }

    function makeFrog(row, index, total) {
      const id = frogs.length;
      const yaw = index / total * TAU + row * 1.46;
      const height = hangYs[row] ?? .5;
      const radius = 2.58 * (1 - height / 5.35) + .12;
      const jitter = noise(id + 4) - .5;
      const ring = id / 64 * TAU;
      const spiral = id * 2.39996;
      const bias = 1 - ((id % 64) + .5) / 32;
      const spread = Math.sqrt(Math.max(.04, 1 - bias * bias));
      const wide = 1.1 + noise(id + 14) * 2.2;
      const orbitRadius = id % 2 ? 3.13 : 2.38;
      const heart = window.mochiHeartPoint((id % 64) / 64);
      const column = (id % 6) / 6 * TAU;
      const a = { x: Math.cos(yaw) * radius, y: height + jitter * .17, z: Math.sin(yaw) * radius };
      const layouts = {
        tree: a,
        neat: { ...a, y: height },
        stack: { x: Math.cos(column) * 2.12, y: .46 + Math.floor(id / 6) * .43, z: Math.sin(column) * 2.12 },
        heart: { x: heart.x * .165, y: 2.79 + heart.y * .143, z: 0 },
        scatter: { x: Math.cos(spiral) * wide, y: .42 + noise(id + 222) * .22, z: Math.sin(spiral) * wide },
        nebula: { x: Math.cos(spiral) * spread * wide, y: 2.34 + bias * 1.77 + jitter * .28, z: Math.sin(spiral) * spread * wide },
        vortex: { x: Math.cos(ring) * orbitRadius, y: 2.18 + Math.sin(ring) * orbitRadius * .34, z: Math.sin(ring) * orbitRadius * .91 },
        gather: id < 14 ? { x: Math.cos(id / 14 * TAU) * 3.08, y: .61, z: Math.sin(id / 14 * TAU) * 3.08 } : a
      };
      frogs.push({ id, yaw, layouts, pos: { ...a }, bounce: 0, phase: noise(id + 103) * TAU });
    }

    poses.forEach((count, row) => { for (let i = 0; i < count; i++) makeFrog(row, i, count); });

    function sizeScene(width, height, photo) {
      const contentHeight = height - (photo ? 0 : Math.min(64, height * .15));
      const unit = Math.min(width / (state.mode === 'tree' ? 7.05 : 8.1), contentHeight / 7.65) * state.zoom;
      const floor = contentHeight * .885;
      const top = contentHeight * .135;
      return { width, height, unit, floor, top, vertical: (floor - top) / 5.45 * state.zoom };
    }

    function project(x, y, z, view) {
      const f = clamp(10.5 / (10.5 - z), .64, 1.52);
      return { x: view.width * .5 + x * view.unit * f,
        y: view.floor - (y - z * (.195 + state.lift)) * view.vertical * f, f, z };
    }

    function rotate(x, z, angle) {
      return [x * Math.cos(angle) - z * Math.sin(angle), x * Math.sin(angle) + z * Math.cos(angle)];
    }

    function glow(brush, x, y, rx, ry, inner, outer) {
      brush.save();
      brush.translate(x, y);
      brush.scale(rx, ry);
      const color = brush.createRadialGradient(0, 0, 0, 0, 0, 1);
      color.addColorStop(0, inner);
      color.addColorStop(1, outer);
      brush.fillStyle = color;
      brush.fillRect(-1, -1, 2, 2);
      brush.restore();
    }

    function background(brush, view, theme) {
      const { width: w, height: h, floor, unit } = view;
      const sky = brush.createLinearGradient(0, 0, w * .32, h);
      sky.addColorStop(0, '#101226');
      sky.addColorStop(.55, '#16162d');
      sky.addColorStop(1, '#0c0a13');
      brush.fillStyle = sky;
      brush.fillRect(0, 0, w, h);
      const wave = Math.sin(elapsed * .24) * .085;
      glow(brush, w * (.24 + wave), h * .22, Math.min(w * .55, h * .68), h * .53,
        `rgba(${theme.aurora},.34)`, `rgba(${theme.aurora},0)`);
      glow(brush, w * .77, h * .47, w * .55, h * .53, '#27214f54', '#26204c00');
      for (const [x, seedY, depth] of stars) {
        const y = (seedY * h + elapsed * (3 + depth * 10)) % h;
        const opacity = (.15 + depth * .45) * (.78 + .22 * Math.sin(elapsed * 1.2 + seedY * 47));
        brush.fillStyle = `rgba(243,236,249,${opacity})`;
        const radius = depth ** 4 * 1.44 + .28;
        brush.beginPath();
        brush.arc(x * w, y, radius, 0, TAU);
        brush.fill();
      }
      glow(brush, w * .5, floor, unit * 4.1, unit * .88, `rgba(${theme.gold},.13)`, `rgba(${theme.gold},0)`);
      brush.save();
      brush.strokeStyle = `rgba(${theme.gold},.48)`;
      brush.shadowColor = `rgba(${theme.gold},.81)`;
      brush.shadowBlur = 12;
      brush.lineWidth = Math.max(1.5, unit * .049);
      brush.beginPath();
      brush.ellipse(w * .5, floor + unit * .25, unit * 2.27, unit * .54, 0, 0, TAU);
      brush.stroke();
      brush.shadowBlur = 0;
      brush.lineWidth = 1;
      brush.strokeStyle = 'rgba(252,228,166,.14)';
      brush.beginPath();
      brush.ellipse(w * .5, floor + unit * .25, unit * 2.82, unit * .74, 0, 0, TAU);
      brush.stroke();
      brush.restore();
    }

    function treeLights(brush, view, theme, treeAlpha) {
      if (treeAlpha < .03) return;
      brush.save();
      brush.globalAlpha = treeAlpha;
      for (const [height, radial, index] of motes) {
        const y = height * 5.2;
        const r = (2.52 * (1 - height) + .09) * Math.sqrt(radial);
        const ang = index * TAU + state.angle;
        const pt = project(Math.cos(ang) * r, y, Math.sin(ang) * r, view);
        const opacity = .18 + index * .46 + Math.sin(elapsed * 1.2 + radial * 24) * .12;
        brush.fillStyle = index > .56 ? `rgba(${theme.gold},${opacity})` : `rgba(199,226,213,${opacity})`;
        const pixel = Math.max(.7, index * 1.9 * pt.f * view.unit / 77);
        brush.fillRect(pt.x, pt.y, pixel, pixel);
      }
      for (const [phase, opacity] of [[0, .66], [2.48, .30]]) {
        brush.beginPath();
        for (let i = 0; i <= 350; i++) {
          const t = i / 350;
          const r = 2.7 * (1 - t) ** .96 + .03;
          const angle = t * TAU * 8 + phase + state.angle;
          const pt = project(Math.cos(angle) * r, .05 + t * 5.3, Math.sin(angle) * r, view);
          if (i === 0) brush.moveTo(pt.x, pt.y);
          else brush.lineTo(pt.x, pt.y);
        }
        brush.strokeStyle = `rgba(232,236,229,${opacity})`;
        brush.lineWidth = view.unit * .016;
        brush.stroke();
      }
      brush.restore();
    }

    function diamond(brush, view, theme) {
      const star = { x: view.width * .5, y: view.floor - view.vertical * 5.45 };
      const size = clamp(view.unit * .43, 13, 44);
      const glowSize = size * (2.45 + Math.sin(elapsed * 1.2) * .12);
      glow(brush, star.x, star.y, glowSize, glowSize, 'rgba(255,239,165,.77)', `rgba(${theme.gold},0)`);
      const points = [[star.x, star.y - size], [star.x + size * .40, star.y], [star.x, star.y + size], [star.x - size * .36, star.y]];
      brush.beginPath();
      points.forEach(([x,y], i) => i ? brush.lineTo(x,y) : brush.moveTo(x,y));
      brush.closePath();
      brush.fillStyle = '#fffce8';
      brush.fill();
      brush.beginPath();
      brush.moveTo(star.x, star.y - size);
      brush.lineTo(star.x + size * .40, star.y);
      brush.lineTo(star.x, star.y + size);
      brush.closePath();
      brush.fillStyle = '#e8ddb5';
      brush.fill();
      return { ...star, radius: size };
    }

    function drawPhoto(brush, item) {
      const { frame, x, y, size } = item;
      const border = Math.max(1, size * .045);
      const dim = size - border * 2;
      brush.save();
      brush.translate(x, y);
      brush.rotate(Math.sin(elapsed + frame) * .045);
      brush.fillStyle = '#e6cb83';
      brush.fillRect(-size / 2, -size / 2, size, size);
      const image = art[frame];
      const edge = Math.min(image.width, image.height);
      brush.drawImage(image, (image.width - edge) / 2, (image.height - edge) / 2, edge, edge,
        -dim / 2, -dim / 2, dim, dim);
      brush.restore();
    }

    function drawFrog(brush, item, theme) {
      const { frog, x, y, size } = item;
      const direction = (state.mode === 'heart' ? .28 * Math.sin(frog.phase) : frog.yaw + state.angle)
        + Math.sin(elapsed * .61 + frog.phase) * .17;
      const turn = (Math.cos(direction) * .5 + .5) * 8;
      const sprite = sprites[Math.round(turn)];
      if (!sprite?.complete || !sprite.naturalWidth) return;
      brush.save();
      brush.translate(x, y - frog.bounce * size * .30);
      brush.scale(Math.sin(direction) < 0 ? -1 : 1, 1);
      brush.rotate(Math.sin(elapsed * 1.25 + frog.phase) * .053);
      const squish = Math.sin(frog.bounce * 10) * frog.bounce * .08;
      const top = -size * (.51 - squish);
      const height = size * (1 - squish);
      brush.filter = theme.filter;
      brush.drawImage(sprite, -size * .5, top, size, height);
      brush.filter = 'none';

      for (const [ex, ey, radius, alpha] of eyePositions[Math.round(turn)]) {
        const px = size * (ex / 900 - .5);
        const py = top + height * ey / 920;
        brush.globalAlpha = alpha;
        brush.fillStyle = '#211b12';
        brush.beginPath();
        brush.ellipse(px, py, size * radius / 900, height * (state.mood === 'zen' ? 4 : 14.2) / 920, 0, 0, TAU);
        brush.fill();
      }
      brush.globalAlpha = 1;
      if (state.mood === 'happy' && turn > 6) {
        const my = top + height * .196;
        brush.fillStyle = '#73361f';
        brush.beginPath();
        brush.ellipse(size * .006, my, size * .032, size * .009, 0, 0, TAU);
        brush.fill();
      }
      brush.restore();
    }

    function render(brush, width, height, photo = false) {
      const view = sizeScene(width, height, photo);
      const theme = themes[state.theme];
      background(brush, view, theme);
      const top = diamond(brush, view, theme);
      treeLights(brush, view, theme, state.mode === 'tree' || state.mode === 'gather' ? 1 : state.mode === 'scatter' ? .28 : .12);
      const orbitAngle = state.mode === 'heart' ? 0 : state.angle;
      const items = frogs.map((frog) => {
        const [x, z] = rotate(frog.pos.x, frog.pos.z, orbitAngle);
        const y = frog.pos.y + Math.sin(elapsed * 1.35 + frog.phase) * .028;
        const pt = project(x, y, z, view);
        const size = view.unit * pt.f * (.79 + noise(frog.id + 46) * .15) * (state.mode === 'heart' ? .81 : 1);
        return { ...pt, frog, size };
      });
      art.forEach((_, frame) => {
        const a = frame / art.length * TAU + state.angle;
        const free = state.mode === 'nebula' || state.mode === 'scatter';
        const altitude = free ? 1.65 + frame % 4 * .56 : .78 + (frame % 6) * .52;
        const radii = free ? [1.9, 2.65, 2.35] : [1.1, 1.6, .85];
        const r = radii[frame % 3];
        const pt = project(Math.sin(a) * r, altitude, Math.cos(a) * r, view);
        items.push({ ...pt, frame, size: view.unit * pt.f * (free ? .45 : .24) });
      });
      items.sort((a,b) => a.z - b.z);
      for (const item of items) {
        if (item.frog) drawFrog(brush, item, theme);
        else drawPhoto(brush, item);
      }
      if (!photo) {
        shown = items;
        starHit = top;
      }
    }

    function tick(now) {
      const dt = Math.min((now - last) / 1000, .045);
      last = now;
      if (!reducedMotion) elapsed += dt;
      if (!state.drag && !reducedMotion) state.angle += dt * .15;
      const mode = state.mode === 'tree' ? state.pose === 'hang' ? 'tree' : state.pose : state.mode;
      const blend = 1 - Math.exp(-6 * dt);
      for (const frog of frogs) {
        const target = frog.layouts[mode];
        for (const coordinate of ['x', 'y', 'z']) {
          frog.pos[coordinate] = mix(frog.pos[coordinate], target[coordinate], blend);
        }
        frog.bounce = Math.max(0, frog.bounce - dt * 1.5);
      }
      const dpr = Math.min(devicePixelRatio || 1, 1.6);
      const w = container.clientWidth;
      const h = container.clientHeight;
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(ctx, w, h);
      requestAnimationFrame(tick);
    }

    function markState(selector, value, attribute, activeClass = 'active') {
      all(selector).forEach((button) => {
        const active = button.getAttribute(attribute) === value;
        button.classList.toggle(activeClass, active);
        button.setAttribute('aria-pressed', String(active));
      });
    }

    function setMode(mode) {
      state.mode = mode;
      if (mode === 'tree') state.pose = 'hang';
      markState('[data-mode]', mode, 'data-mode');
      markState('[data-pose]', state.pose, 'data-pose');
      document.body.classList.toggle('gather-active', mode === 'gather');
      tone(1);
    }

    function wave() {
      frogs.forEach((frog, index) => setTimeout(() => { frog.bounce = .81; }, index * 17));
      tone(2);
    }

    all('[data-mode]').forEach((button) => button.onclick = () => setMode(button.dataset.mode));
    all('[data-pose]').forEach((button) => button.onclick = () => {
      setMode('tree');
      state.pose = button.dataset.pose;
      markState('[data-pose]', state.pose, 'data-pose');
    });
    all('[data-mood]').forEach((button) => button.onclick = () => {
      state.mood = button.dataset.mood;
      markState('[data-mood]', state.mood, 'data-mood');
      tone(0);
    });
    all('[data-glaze]').forEach((button) => button.onclick = () => {
      state.theme = button.dataset.glaze;
      markState('[data-glaze]', state.theme, 'data-glaze', 'selected');
      tone(2);
    });
    all('[data-lens]').forEach((button) => button.onclick = () => {
      const lens = Number(button.dataset.lens);
      state.zoom = [1, 1.08, 1.33][lens];
      state.lift = [0, -.105, .038][lens];
      markState('[data-lens]', button.dataset.lens, 'data-lens');
      tone(1);
    });
    setMode('tree');
    $('#islandOrbBtn').onclick = () => $('#installationIsland').classList.toggle('collapsed');
    $('#islandFoldBtn').onclick = () => $('#installationIsland').classList.add('collapsed');
    $('#nailongWaveBtn').onclick = wave;
    $('#partyGatherBtn').onclick = () => setMode(state.mode === 'gather' ? 'tree' : 'gather');
    $('#returnTreeBtn').onclick = () => setMode('tree');
    $('#cheersToastBtn').onclick = wave;
    $('#sitPovBtn').onclick = () => { state.lift = state.lift ? 0 : -.13; state.zoom = state.zoom === 1 ? 1.18 : 1; };
    $('#soundToggle').onclick = () => {
      muted = !muted;
      $('#soundToggle').classList.toggle('muted', muted);
      $('#soundToggle').setAttribute('aria-pressed', String(!muted));
      tone(0);
    };

    const track = $('#slideToGatherTrack');
    const fill = $('#slideToGatherFill');
    let slideOrigin;
    let slideValue = 0;
    track.onpointerdown = (event) => { slideOrigin = event.clientX; track.setPointerCapture(event.pointerId); };
    track.onpointermove = (event) => {
      if (slideOrigin === undefined) return;
      slideValue = clamp((event.clientX - slideOrigin) / (track.clientWidth - 26), 0, 1);
      fill.style.width = `${slideValue * 100}%`;
      track.setAttribute('aria-valuenow', String(Math.round(slideValue * 100)));
    };
    function finishSlide() {
      if (slideValue > .68) setMode('gather');
      slideValue = 0;
      slideOrigin = undefined;
      fill.style.width = '0%';
      track.setAttribute('aria-valuenow', '0');
    }
    track.onpointerup = finishSlide;
    track.onpointercancel = finishSlide;
    track.onkeydown = (event) => {
      if (['Enter',' ','ArrowRight','End'].includes(event.key)) {
        event.preventDefault();
        setMode('gather');
      }
    };

    $('#photoUploadBtn').onclick = () => $('#photoFileInput').click();
    const originalArt = art.slice();
    window.mochiTreeReady?.({
      applyPhotos(images) {
        for (let index = 0; index < art.length; index++) {
          art[index] = images[index] || originalArt[index];
        }
      },
    });

    const modal = $('#postcardModal');
    const openButton = $('#postcardBtn');
    const downloadButton = $('#postcardDownloadBtn');
    openButton.onclick = () => {
      const poster = document.createElement('canvas');
      poster.width = 900;
      poster.height = 1125;
      const ink = poster.getContext('2d');
      const paper = ink.createLinearGradient(0, 0, 0, 1125);
      paper.addColorStop(0, '#fcfaf5');
      paper.addColorStop(1, '#ede4d2');
      ink.fillStyle = paper;
      ink.fillRect(0, 0, 900, 1125);
      ink.save();
      ink.beginPath();
      ink.roundRect(54, 54, 792, 929, 32);
      ink.clip();
      ink.translate(54, 54);
      render(ink, 792, 929, true);
      ink.restore();
      ['#eabf45','#66a27e','#eee1c4','#645b48','#246750'].forEach((color, idx) => {
        ink.fillStyle = color;
        ink.beginPath();
        ink.arc(362 + 44 * idx, 1048, 10, 0, TAU);
        ink.fill();
      });
      const image = $('#postcardPreviewImg');
      image.src = poster.toDataURL('image/png');
      downloadButton.href = image.src;
      modal.classList.add('open');
      downloadButton.focus();
      tone(3);
      window.confetti?.({ particleCount: 36, spread: 58, origin: { y: .65 }, disableForReducedMotion: true });
    };
    function closePostcard() {
      modal.classList.remove('open');
      openButton.focus();
    }
    $('#postcardCloseBtn').onclick = closePostcard;
    modal.onclick = (event) => { if (event.target === modal) closePostcard(); };
    function distance() {
      const [a,b] = touches.values();
      return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    }

    container.onpointerdown = (event) => {
      touches.set(event.pointerId, event);
      container.setPointerCapture(event.pointerId);
      if (touches.size === 1) {
        state.drag = { x: event.clientX, y: event.clientY, moved: 0, pinch: false, id: event.pointerId };
        container.classList.add('dragging');
      } else {
        state.drag.pinch = true;
      }
    };
    container.onpointermove = (event) => {
      if (!touches.has(event.pointerId)) return;
      const before = touches.size > 1 ? distance() : 0;
      touches.set(event.pointerId, event);
      if (touches.size > 1) {
        if (before) state.zoom = clamp(state.zoom * distance() / before, .67, 1.78);
        return;
      }
      if (!state.drag || state.drag.pinch || event.pointerId !== state.drag.id) return;
      const dx = event.clientX - state.drag.x;
      const dy = event.clientY - state.drag.y;
      state.drag.moved += Math.hypot(dx, dy);
      state.angle += dx * .012;
      state.lift = clamp(state.lift - dy * .0016, -.14, .18);
      state.drag.x = event.clientX;
      state.drag.y = event.clientY;
    };

    function endPointer(event) {
      touches.delete(event.pointerId);
      if (touches.size || !state.drag) return;
      if (event.type === 'pointerup' && !state.drag.pinch && state.drag.moved < 7) {
        const { clientX: x, clientY: y } = event;
        const hit = shown.findLast((item) => item.frog
          ? Math.hypot(x - item.x, y - item.y) < item.size * .35
          : Math.abs(x - item.x) < item.size * .55 && Math.abs(y - item.y) < item.size * .55);
        if (hit?.frog) {
          hit.frog.bounce = 1;
          tone(hit.frog.id);
        } else if (hit && window.mochiOpenPhoto?.(hit.frame)) {
          tone(1);
        } else if (starHit && Math.hypot(x - starHit.x, y - starHit.y) < starHit.radius * 1.25) {
          wave();
        }
      }
      state.drag = null;
      container.classList.remove('dragging');
    }
    container.onpointerup = endPointer;
    container.onpointercancel = endPointer;
    container.addEventListener('wheel', (event) => {
      event.preventDefault();
      state.zoom = clamp(state.zoom * Math.exp(-event.deltaY * .0012), .67, 1.78);
    }, { passive: false });
    window.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && modal.classList.contains('open')) return closePostcard();
      if (event.target.matches?.('button, input, textarea') || event.ctrlKey || event.altKey || event.metaKey) return;
      const mode = ['tree','heart','scatter','nebula','vortex'][Number(event.key) - 1];
      if (mode) setMode(mode);
    });
    requestAnimationFrame(tick);
    return true;
  };
})();
