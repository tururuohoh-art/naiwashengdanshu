(() => {
  'use strict';

  window.createMochiAppearance = (THREE) => {
      const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
      const CELL_W = 450;
      const CELL_H = 460;
      const SCALE_RIG = 0.5;
      const MAX_EYE_OFFSET = 7.4 * SCALE_RIG;

      // Eye positions in the original back-to-front turntable frames.
      const TURN_EYE_TABLE = [
        { angle: 0.0,   re: [567.5, 120.8, 3.8,   14.2, 0.0],   le: [0.0,   0.0,   0.0,   0.0,  0.0] },
        { angle: 22.5,  re: [560.2, 120.8, 3.8,   14.2, 0.0],   le: [0.0,   0.0,   0.0,   0.0,  0.0] },
        { angle: 45.0,  re: [540.5, 120.8, 4.7,   14.2, 0.062], le: [0.0,   0.0,   0.0,   0.0,  0.0] },
        { angle: 67.5,  re: [518.1, 120.8, 10.62, 14.2, 0.531], le: [0.0,   0.0,   0.0,   0.0,  0.0] },
        { angle: 90.0,  re: [508.0, 120.8, 13.0,  14.2, 1.0],   le: [0.0,   0.0,   0.0,   0.0,  0.0] },
        { angle: 112.5, re: [481.0, 120.9, 13.18, 14.2, 1.0],   le: [563.9, 121.7, 5.93,  14.2, 0.177] },
        { angle: 135.0, re: [438.6, 121.3, 13.6,  14.2, 1.0],   le: [545.5, 122.3, 10.22, 14.2, 0.451] },
        { angle: 157.5, re: [400.5, 121.7, 14.02, 14.2, 1.0],   le: [528.7, 123.0, 13.16, 14.2, 0.726] },
        { angle: 180.0, re: [386.0, 121.8, 14.2,  14.2, 1.0],   le: [522.1, 123.2, 14.2,  14.2, 1.0] }
      ];

      const GLAZE_TINTS = {
        classic: null,
        matcha:  { color: '#65c47b', alpha: 0.30, lid: '#a5df86' },
        cocoa:   { color: '#b56e33', alpha: 0.28, lid: '#e0b356' },
        berry:   { color: '#e57b96', alpha: 0.30, lid: '#f6b4a0' }
      };

      const turnImgEls = [...document.querySelectorAll('[data-turn-idx]')];
      // One shared texture with padded cells to prevent sampling another angle.
      const PADDING = 3;
      const STEP_W = CELL_W + PADDING * 2;
      const STEP_H = CELL_H + PADDING * 2;
      const atlasCanvas = document.createElement('canvas');
      atlasCanvas.width = STEP_W * 3;
      atlasCanvas.height = STEP_H * 3;
      const atlasCtx = atlasCanvas.getContext('2d');

      // Scratch cell canvas for clean `source-atop` glaze tinting without bleeding across neighbors
      const cellScratch = document.createElement('canvas');
      cellScratch.width = CELL_W;
      cellScratch.height = CELL_H;
      const cellCtx = cellScratch.getContext('2d');

      const mochiAtlasTex = new THREE.CanvasTexture(atlasCanvas);
      mochiAtlasTex.flipY = false;
      mochiAtlasTex.encoding = THREE.sRGBEncoding;
      mochiAtlasTex.minFilter = THREE.LinearFilter;
      mochiAtlasTex.magFilter = THREE.LinearFilter;

      let lastAtlasSig = '';
      function update(lookDx, lookDy, blinkAmt, mood, glazeKey, force = false) {
        const allReady = turnImgEls.every((im) => im && im.complete && im.naturalWidth > 0);
        if (!allReady) return;

        const sig = `${lookDx.toFixed(3)}|${lookDy.toFixed(3)}|${blinkAmt.toFixed(3)}|${mood}|${glazeKey}`;
        if (!force && sig === lastAtlasSig) return;
        lastAtlasSig = sig;

        atlasCtx.clearRect(0, 0, atlasCanvas.width, atlasCanvas.height);

        const tint = GLAZE_TINTS[glazeKey] || null;
        const lidColor = tint ? tint.lid : '#fce95f';
        const zenClose = mood === 'zen' ? 0.56 : 0.0;
        const lidClose = clamp(Math.max(blinkAmt, zenClose), 0, 1);
        const oy = clamp(lookDy * MAX_EYE_OFFSET * 0.78, -MAX_EYE_OFFSET * 0.78, MAX_EYE_OFFSET * 0.78);

        for (let f = 0; f < 9; f++) {
          const baseImg = turnImgEls[f];
          cellCtx.clearRect(0, 0, CELL_W, CELL_H);
          cellCtx.drawImage(baseImg, 0, 0, CELL_W, CELL_H);

          if (tint) {
            cellCtx.save();
            cellCtx.globalCompositeOperation = 'source-atop';
            cellCtx.fillStyle = tint.color;
            cellCtx.globalAlpha = tint.alpha;
            cellCtx.fillRect(0, 0, CELL_W, CELL_H);
            cellCtx.restore();
          }

          // Draw one set of pupils and eyelids at the measured positions for this angle.
          const eyeMeta = TURN_EYE_TABLE[f];
          [eyeMeta.re, eyeMeta.le].forEach((e) => {
            const ex = e[0] * SCALE_RIG;
            const ey = e[1] * SCALE_RIG;
            const erx = e[2] * SCALE_RIG;
            const ery = e[3] * SCALE_RIG;
            const evis = e[4];
            if (evis <= 0.04 || erx <= 0.25) return;

            const foreshorten = erx / (14.2 * SCALE_RIG);
            const ox = clamp(lookDx * MAX_EYE_OFFSET * foreshorten, -erx * 0.62, erx * 0.62);

            cellCtx.save();
            cellCtx.globalAlpha = clamp(evis * 1.25, 0, 1);
            cellCtx.fillStyle = '#0a0d0e';
            cellCtx.beginPath();
            cellCtx.ellipse(ex + ox, ey + oy, erx, ery, 0, 0, Math.PI * 2);
            cellCtx.fill();

            if (lidClose > 0.02) {
              cellCtx.beginPath();
              cellCtx.ellipse(ex, ey, Math.max(4, erx * 1.85), 13.5, 0, 0, Math.PI * 2);
              cellCtx.clip();
              cellCtx.fillStyle = lidColor;
              cellCtx.fillRect(ex - 16, ey - 15, 32, lidClose * 28);
            }
            cellCtx.restore();
          });

          // Draw the open smile only when the front of the face is visible.
          if (mood === 'happy' && f >= 6) {
            const smileVis = (f - 5.5) / 2.5;
            const shiftX = (8 - f) * 12;
            const widthScale = 0.55 + 0.45 * smileVis;
            const mx = 227 + shiftX;
            const halfM = 18 * widthScale;
            cellCtx.save();
            cellCtx.globalAlpha = clamp(smileVis, 0, 1);
            cellCtx.fillStyle = '#6e2c22';
            cellCtx.beginPath();
            cellCtx.moveTo(mx - halfM, 89);
            cellCtx.quadraticCurveTo(mx, 91, mx + halfM, 89);
            cellCtx.quadraticCurveTo(mx, 103, mx - halfM, 89);
            cellCtx.fill();
            cellCtx.restore();
          }

          const col = f % 3;
          const row = Math.floor(f / 3);
          atlasCtx.drawImage(cellScratch, col * STEP_W + PADDING, row * STEP_H + PADDING);
        }

        mochiAtlasTex.needsUpdate = true;
      }

      Promise.all(turnImgEls.map((image) => image.decode().catch(() => {}))).then(() => {
        if (!lastAtlasSig) update(0, 0, 0, 'smirk', 'classic', true);
      });

      const geometry = new THREE.PlaneGeometry(.76, .78, 20, 28);
      geometry.translate(0, -.36, 0);

      function material() {
        return new THREE.ShaderMaterial({
          transparent: false,
          depthWrite: true,
          depthTest: true,
          uniforms: {
            uAtlas: { value: mochiAtlasTex },
            uCell: { value: new THREE.Vector2(STEP_W, STEP_H) },
            uAtlasSize: { value: new THREE.Vector2(atlasCanvas.width, atlasCanvas.height) },
            uFrame: { value: 8 },
            uFacing: { value: 1 },
            uScale: { value: 1 },
          },
          vertexShader: `
            uniform float uScale;
            varying vec2 vUv;

            void main() {
              vUv = uv;
              vec4 viewPosition = modelViewMatrix * vec4(position, 1.0);

              // A rounded, depth-tested surface gives the ornament depth without
              // widening or narrowing the original silhouette as the camera moves.
              float body = sin(uv.x * 3.14159265) * sin(uv.y * 3.14159265);
              float relief = .105 * uScale * body * body;
              float projectedDepth = min(-.065, viewPosition.z + relief);
              viewPosition.xyz *= projectedDepth / min(-.0001, viewPosition.z);
              gl_Position = projectionMatrix * viewPosition;
            }
          `,
          fragmentShader: `
            uniform sampler2D uAtlas;
            uniform vec2 uCell;
            uniform vec2 uAtlasSize;
            uniform float uFrame;
            uniform float uFacing;
            varying vec2 vUv;

            void main() {
              vec2 cell = vec2(mod(uFrame, 3.0), floor(uFrame / 3.0));
              vec2 local = vec2(uFacing < 0.0 ? 1.0 - vUv.x : vUv.x, 1.0 - vUv.y);
              vec2 pixel = cell * uCell + vec2(3.5) + local * (uCell - vec2(7.0));
              // Render exactly one angle, so eyes and arms never overlap their neighbors.
              vec4 texel = texture2D(uAtlas, pixel / uAtlasSize);
              if (texel.a < .5) discard;
              gl_FragColor = vec4(texel.rgb, 1.0);
            }
          `,
        });
      }

      function face(mesh, relativeAngle, depthScale) {
        const uniforms = mesh.material.uniforms;
        const wrapped = Math.atan2(Math.sin(relativeAngle), Math.cos(relativeAngle));
        const index = 8 - Math.abs(wrapped) * (8 / Math.PI);
        const previous = uniforms.uFrame.value;
        if (Math.abs(index - previous) > .61) uniforms.uFrame.value = Math.round(index);
        const frame = uniforms.uFrame.value;
        uniforms.uFacing.value = frame === 0 || frame === 8 || wrapped >= 0 ? 1 : -1;
        uniforms.uScale.value = depthScale;
      }

      return { geometry, material, face, update };
  };
})();
