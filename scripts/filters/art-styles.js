/**
 * 42 world art style implementations organized around clean, parameterized
 * Canvas2D artistic engines covering Drawing & Ink, Painting, Printmaking,
 * Mosaic & Craft, Illustration & Comic, Digital & Glitch, and Analog Film.
 */
(() => {
  'use strict';

  const {
    BAYER_4X4,
    clampByte,
    clamp,
    lerp,
    luminance,
    hash2D,
    boostSaturation,
    screenChannel,
    nearestColor,
    cloneImageData,
    blurImageData,
    detectSobel,
    mapPixels
  } = window.ArtStudio.helpers;

  const paintCanvas = document.createElement('canvas');

  /* ==========================================================================
     Engine 1: Drawing, Sketch & Blueprints
     ========================================================================== */

  function renderSketch(imageData, opts) {
    const {
      blurRadius = 8,
      gamma = 1.45,
      hatchStrength = 26,
      paper = [252, 245, 230],
      ink = [24, 20, 18],
      invertToLightLines = false
    } = opts;

    const { width, height, data } = imageData;
    const invData = new ImageData(width, height);
    const inv = invData.data;

    for (let i = 0; i < data.length; i += 4) {
      const l = luminance(data, i);
      const v = 255 - l;
      inv[i] = v;
      inv[i + 1] = v;
      inv[i + 2] = v;
      inv[i + 3] = 255;
    }

    const blurredInv = blurImageData(invData, blurRadius).data;
    const out = new ImageData(width, height);
    const dst = out.data;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const base = luminance(data, i);
        const mask = blurredInv[i];
        let dodge = mask >= 254 ? 255 : Math.min(255, (base * 255) / Math.max(1, 255 - mask));
        dodge = Math.pow(dodge / 255, gamma) * 255;

        const hatchA = Math.sin((x + y) * 0.85) * 0.5 + 0.5;
        const hatchB = Math.sin((x - y) * 0.85) * 0.5 + 0.5;
        const darkWeight = Math.max(0, 1 - dodge / 200);
        const grain = (hash2D(x, y, 17) - 0.5) * 14;
        const val = clamp(dodge - darkWeight * (hatchA * hatchStrength + hatchB * (hatchStrength * 0.55)) + grain, 0, 255);
        const t = invertToLightLines ? val / 255 : 1 - val / 255;

        dst[i] = clampByte(lerp(paper[0], ink[0], t));
        dst[i + 1] = clampByte(lerp(paper[1], ink[1], t));
        dst[i + 2] = clampByte(lerp(paper[2], ink[2], t));
        dst[i + 3] = 255;
      }
    }

    return out;
  }

  function renderCrosshatch(imageData) {
    const { width, height, data } = blurImageData(imageData, 1);
    const { mag } = detectSobel(imageData);
    const out = new ImageData(width, height);
    const dst = out.data;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = y * width + x;
        const i = idx * 4;
        const l = luminance(data, i);
        let shade = 248;

        if (l < 195 && ((x + y) % 5 === 0)) {
          shade -= 85;
        }
        if (l < 140 && ((x - y + 4096) % 5 === 0)) {
          shade -= 85;
        }
        if (l < 85 && (y % 4 === 0)) {
          shade -= 65;
        }
        if (mag[idx] > 95) {
          shade -= clamp((mag[idx] - 95) * 1.1, 0, 160);
        }
        const grain = (hash2D(x, y, 29) - 0.5) * 10;
        const v = clamp(shade + grain, 18, 250);

        dst[i] = clampByte(v * 0.98);
        dst[i + 1] = clampByte(v * 0.95);
        dst[i + 2] = clampByte(v * 0.89);
        dst[i + 3] = 255;
      }
    }
    return out;
  }

  /* ==========================================================================
     Engine 2: Contour-Oriented Brushstrokes (Impasto, Impressionism, Pointillism)
     ========================================================================== */

  function renderBrushStrokes(imageData, opts) {
    const {
      densityDiv = 94,
      lenScale = 1.35,
      thickScale = 0.72,
      saturation = 1.2,
      ridge = true,
      dotMode = false,
      hueScatter = 16,
      backdrop = null
    } = opts;

    const { width, height, data } = imageData;
    const { gx, gy } = detectSobel(blurImageData(imageData, 1));

    paintCanvas.width = width;
    paintCanvas.height = height;
    const ctx = paintCanvas.getContext('2d', { willReadFrequently: true });

    if (backdrop) {
      ctx.fillStyle = backdrop;
      ctx.fillRect(0, 0, width, height);
    } else {
      ctx.putImageData(imageData, 0, 0);
    }
    ctx.lineCap = 'round';

    const step = Math.max(4, Math.round(Math.max(width, height) / densityDiv));
    const strokes = [];

    for (let y = 0; y < height; y += step) {
      for (let x = 0; x < width; x += step) {
        const jx = clamp(Math.round(x + (hash2D(x, y, 5) - 0.5) * step * 0.85), 0, width - 1);
        const jy = clamp(Math.round(y + (hash2D(x, y, 11) - 0.5) * step * 0.85), 0, height - 1);
        const idx = jy * width + jx;
        const p = idx * 4;

        const theta = Math.atan2(gy[idx], gx[idx]) + Math.PI * 0.5;
        const len = step * (lenScale * 0.8 + hash2D(jx, jy, 23) * lenScale * 0.65);
        const thick = step * (thickScale * 0.8 + hash2D(jx, jy, 31) * thickScale * 0.45);

        const sat = boostSaturation(data[p], data[p + 1], data[p + 2], saturation);
        const vShift = (hash2D(jx, jy, 37) - 0.5) * hueScatter;
        const warmShift = dotMode ? (hash2D(jx, jy, 43) - 0.5) * 26 : 0;

        strokes.push({
          x: jx,
          y: jy,
          dx: Math.cos(theta) * len,
          dy: Math.sin(theta) * len,
          thick,
          r: clampByte(sat[0] + vShift + warmShift) | 0,
          g: clampByte(sat[1] + vShift) | 0,
          b: clampByte(sat[2] + vShift - warmShift) | 0,
          order: hash2D(jx, jy, 53)
        });
      }
    }

    strokes.sort((a, b) => a.order - b.order);

    for (let i = 0; i < strokes.length; i += 1) {
      const s = strokes[i];
      ctx.fillStyle = `rgb(${s.r}, ${s.g}, ${s.b})`;
      ctx.strokeStyle = `rgb(${s.r}, ${s.g}, ${s.b})`;

      if (dotMode) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, Math.max(1.8, s.thick * 0.72), 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.lineWidth = s.thick;
        ctx.beginPath();
        ctx.moveTo(s.x - s.dx, s.y - s.dy);
        ctx.lineTo(s.x + s.dx, s.y + s.dy);
        ctx.stroke();

        if (ridge) {
          ctx.strokeStyle = `rgba(${clampByte(s.r + 28) | 0}, ${clampByte(s.g + 26) | 0}, ${clampByte(s.b + 22) | 0}, 0.28)`;
          ctx.lineWidth = Math.max(1, s.thick * 0.28);
          ctx.beginPath();
          ctx.moveTo(s.x - s.dx * 0.75, s.y - s.dy * 0.75 - 1);
          ctx.lineTo(s.x + s.dx * 0.75, s.y + s.dy * 0.75 - 1);
          ctx.stroke();
        }
      }
    }

    return ctx.getImageData(0, 0, width, height);
  }

  /* ==========================================================================
     Engine 3: Watercolor, Gouache, Fresco & Chiaroscuro
     ========================================================================== */

  function renderWatercolor(imageData, opts) {
    const { blurR = 3, poolWeight = 0.72, satFactor = 1.35, quantStep = 24, warmLift = [16, 13, 9], crackle = false } = opts;
    const soft = blurImageData(imageData, blurR);
    const wide = blurImageData(soft, blurR * 2);
    const { width, height, data } = soft;
    const wideData = wide.data;
    const out = new ImageData(width, height);
    const dst = out.data;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const edgeDiff =
          (Math.abs(data[i] - wideData[i]) +
            Math.abs(data[i + 1] - wideData[i + 1]) +
            Math.abs(data[i + 2] - wideData[i + 2])) /
          255;
        const poolDarken = 1 - clamp(edgeDiff * poolWeight, 0, 0.36);

        const qr = Math.round(data[i] / quantStep) * quantStep;
        const qg = Math.round(data[i + 1] / quantStep) * quantStep;
        const qb = Math.round(data[i + 2] / quantStep) * quantStep;
        const sat = boostSaturation(
          lerp(data[i], qr, 0.52),
          lerp(data[i + 1], qg, 0.52),
          lerp(data[i + 2], qb, 0.52),
          satFactor
        );

        const coarseTooth = (hash2D(x >> 2, y >> 2, 61) - 0.5) * 10;
        const fineTooth = (hash2D(x, y, 91) - 0.5) * 9;
        let crack = 0;
        if (crackle) {
          const v = Math.sin(x * 0.045 + Math.cos(y * 0.06) * 2.2) * Math.cos(y * 0.05 + Math.sin(x * 0.04) * 2.1);
          if (Math.abs(v) < 0.025) {
            crack = -38;
          }
        }

        dst[i] = clampByte(sat[0] * poolDarken + warmLift[0] + coarseTooth + fineTooth + crack);
        dst[i + 1] = clampByte(sat[1] * poolDarken + warmLift[1] + coarseTooth + fineTooth + crack);
        dst[i + 2] = clampByte(sat[2] * poolDarken + warmLift[2] + coarseTooth + fineTooth + crack);
        dst[i + 3] = 255;
      }
    }
    return out;
  }

  function renderChiaroscuro(imageData) {
    const { width, height, data } = imageData;
    const out = cloneImageData(imageData);
    const dst = out.data;
    const cx = width * 0.45;
    const cy = height * 0.4;
    const invMax = 1 / Math.hypot(width, height);

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const lNorm = luminance(data, i) / 255;
        const dNorm = Math.hypot(x - cx, y - cy) * invMax;
        const spotlight = Math.pow(clamp(1.12 - dNorm * 1.45, 0.12, 1), 1.4);
        const curve = Math.pow(lNorm, 1.55) * spotlight * 1.35;
        const sat = boostSaturation(data[i], data[i + 1], data[i + 2], 0.72);

        dst[i] = clampByte(sat[0] * curve * 1.12 + 10);
        dst[i + 1] = clampByte(sat[1] * curve * 0.98 + 7);
        dst[i + 2] = clampByte(sat[2] * curve * 0.78 + 4);
      }
    }
    return out;
  }
  /* ==========================================================================
     Engine 4: Printmaking, Woodcut, Risograph, Ukiyo-e, Poster & ASCII
     ========================================================================== */

  function renderScreenPrint(imageData, opts) {
    const {
      paper = [245, 236, 220],
      inkA = [212, 82, 56],
      inkB = [28, 68, 96],
      shift = 3,
      halftone = true
    } = opts;

    const { width, height, data } = blurImageData(imageData, 1);
    const out = new ImageData(width, height);
    const dst = out.data;

    const cosA = Math.cos(0.49);
    const sinA = Math.sin(0.49);
    const cosB = Math.cos(1.27);
    const sinB = Math.sin(1.27);
    const freq = 0.68;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const ax = clamp(x - shift, 0, width - 1);
        const ay = clamp(y - Math.round(shift * 0.65), 0, height - 1);
        const bx = clamp(x + shift, 0, width - 1);
        const by = clamp(y + Math.round(shift * 0.65), 0, height - 1);

        const ia = (ay * width + ax) * 4;
        const ib = (by * width + bx) * 4;

        const densA = clamp(1 - (data[ia] * 0.55 + data[ia + 1] * 0.45) / 255, 0, 1);
        const densB = clamp(1 - (data[ib + 2] * 0.6 + data[ib + 1] * 0.4) / 255, 0, 1);

        const screenA = halftone ? (Math.sin((x * cosA - y * sinA) * freq) * Math.sin((x * sinA + y * cosA) * freq) + 1) * 0.5 : 0.25;
        const screenB = halftone ? (Math.sin((x * cosB - y * sinB) * freq) * Math.sin((x * sinB + y * cosB) * freq) + 1) * 0.5 : 0.25;
        const tooth = (hash2D(x, y, 42) - 0.5) * 0.14;

        const covA = clamp(densA * 1.18 - screenA * 0.34 + tooth, 0, 0.92);
        const covB = clamp(Math.pow(densB, 1.2) * 1.15 - screenB * 0.34 + tooth, 0, 0.9);

        const oi = (y * width + x) * 4;
        for (let c = 0; c < 3; c += 1) {
          const afterA = paper[c] * (1 - covA * (1 - inkA[c] / 255));
          const afterB = afterA * (1 - covB * (1 - inkB[c] / 255));
          dst[oi + c] = clampByte(afterB);
        }
        dst[oi + 3] = 255;
      }
    }
    return out;
  }

  function renderWoodcut(imageData) {
    const { width, height, data } = blurImageData(imageData, 1);
    const { mag } = detectSobel(imageData);
    const out = new ImageData(width, height);
    const dst = out.data;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = y * width + x;
        const i = idx * 4;
        const l = luminance(data, i);
        const gouge = Math.sin(y * 1.15 + Math.sin(x * 0.04) * 5) * 28;
        const isInk = l + gouge < 118 || mag[idx] > 110;
        const grain = (hash2D(x, y, 71) - 0.5) * 14;

        if (isInk) {
          dst[i] = clampByte(26 + grain);
          dst[i + 1] = clampByte(22 + grain);
          dst[i + 2] = clampByte(20 + grain);
        } else {
          dst[i] = clampByte(242 + grain);
          dst[i + 1] = clampByte(232 + grain);
          dst[i + 2] = clampByte(212 + grain);
        }
        dst[i + 3] = 255;
      }
    }
    return out;
  }

  function renderUkiyoe(imageData) {
    const palette = [
      [28, 30, 38],
      [44, 78, 108],
      [194, 82, 58],
      [212, 168, 92],
      [130, 146, 118],
      [238, 226, 200]
    ];
    const soft = blurImageData(imageData, 1);
    const { mag } = detectSobel(soft);
    const { width, height, data } = soft;
    const out = new ImageData(width, height);
    const dst = out.data;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = y * width + x;
        const i = idx * 4;
        if (mag[idx] > 95) {
          dst[i] = 26;
          dst[i + 1] = 24;
          dst[i + 2] = 28;
          dst[i + 3] = 255;
          continue;
        }
        const col = nearestColor(data[i], data[i + 1], data[i + 2], palette);
        const fiber = (hash2D(x, y, 101) - 0.5) * 12;
        dst[i] = clampByte(col[0] + fiber);
        dst[i + 1] = clampByte(col[1] + fiber);
        dst[i + 2] = clampByte(col[2] + fiber);
        dst[i + 3] = 255;
      }
    }
    return out;
  }

  function renderPosterScreen(imageData, opts) {
    const { stops, edgeThreshold = 120, edgeColor = [22, 15, 42], halftone = false, screentone = false, noirPop = false } = opts;
    const { width, height, data } = blurImageData(imageData, 1);
    const { mag } = detectSobel(imageData);
    const out = new ImageData(width, height);
    const dst = out.data;

    const angle = 0.56;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const cell = Math.max(6, Math.round(Math.max(width, height) / 95));

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = y * width + x;
        const i = idx * 4;

        if (mag[idx] > edgeThreshold) {
          dst[i] = edgeColor[0];
          dst[i + 1] = edgeColor[1];
          dst[i + 2] = edgeColor[2];
          dst[i + 3] = 255;
          continue;
        }

        if (noirPop) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const warmth = r - Math.max(g, b);
          if (warmth > 48 && r > 110) {
            dst[i] = clampByte(r * 1.15);
            dst[i + 1] = clampByte(g * 0.55);
            dst[i + 2] = clampByte(b * 0.45);
          } else {
            const v = luminance(data, i) > 115 ? 236 : 18;
            dst[i] = v;
            dst[i + 1] = v;
            dst[i + 2] = v;
          }
          dst[i + 3] = 255;
          continue;
        }

        const l = luminance(data, i);
        const col = stops
          ? stops[Math.min(stops.length - 1, Math.floor((l / 256) * stops.length))]
          : [Math.round(data[i] / 52) * 52, Math.round(data[i + 1] / 52) * 52, Math.round(data[i + 2] / 52) * 52];

        let toneBoost = 1;
        if (halftone || screentone) {
          const rx = x * cosA - y * sinA;
          const ry = x * sinA + y * cosA;
          const gx = ((rx % cell) + cell) % cell - cell * 0.5;
          const gy = ((ry % cell) + cell) % cell - cell * 0.5;
          const dist = Math.hypot(gx, gy) / (cell * 0.55);
          const dotRadius = clamp(1 - l / 265, 0.1, 0.9);
          const inDot = dist < dotRadius;
          toneBoost = screentone ? (l < 70 ? 0.12 : l > 205 ? 1.0 : inDot ? 0.35 : 0.96) : (inDot ? 0.84 : 1.07);
        }

        dst[i] = clampByte(col[0] * toneBoost);
        dst[i + 1] = clampByte(col[1] * toneBoost);
        dst[i + 2] = clampByte(col[2] * toneBoost);
        dst[i + 3] = 255;
      }
    }
    return out;
  }

  function renderAsciiPrint(imageData) {
    const { width, height, data } = imageData;
    const ramp = ' .,:;-~=+*!?#%@';
    const cellW = Math.max(6, Math.round(width / 110));
    const cellH = Math.round(cellW * 1.55);

    paintCanvas.width = width;
    paintCanvas.height = height;
    const ctx = paintCanvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#120f0d';
    ctx.fillRect(0, 0, width, height);
    ctx.font = `600 ${Math.round(cellH * 0.9)}px Consolas, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    for (let y = 0; y < height; y += cellH) {
      const sy = Math.min(height - 1, (y + cellH * 0.5) | 0);
      for (let x = 0; x < width; x += cellW) {
        const sx = Math.min(width - 1, (x + cellW * 0.5) | 0);
        const i = (sy * width + sx) * 4;
        const l = luminance(data, i) / 255;
        const ch = ramp[Math.min(ramp.length - 1, Math.floor(l * ramp.length))];
        if (ch === ' ') {
          continue;
        }
        ctx.fillStyle = `rgb(${clampByte(data[i] * 1.15)}, ${clampByte(data[i + 1] * 1.15)}, ${clampByte(data[i + 2] * 1.15)})`;
        ctx.fillText(ch, x + cellW * 0.5, y + cellH * 0.5);
      }
    }
    return ctx.getImageData(0, 0, width, height);
  }

  /* ==========================================================================
     Engine 5: Geometric, Mosaic, Glass & Craft (Voronoi, Low Poly, Cubism, Loom)
     ========================================================================== */

  function renderVoronoiStyle(imageData, opts) {
    const {
      div = 40,
      groutWidth = 1.25,
      groutShade = 0.55,
      groutColor = null,
      saturation = 1.0,
      jitter = 0.68,
      palette = null
    } = opts;

    const { width, height, data } = imageData;
    const cellSize = Math.max(11, Math.round(Math.max(width, height) / div));
    const gridW = Math.ceil(width / cellSize) + 2;
    const gridH = Math.ceil(height / cellSize) + 2;
    const totalSeeds = gridW * gridH;

    const seedX = new Float32Array(totalSeeds);
    const seedY = new Float32Array(totalSeeds);
    const seedR = new Uint8Array(totalSeeds);
    const seedG = new Uint8Array(totalSeeds);
    const seedB = new Uint8Array(totalSeeds);

    const margin = (1 - jitter) * 0.5;
    for (let gy = 0; gy < gridH; gy += 1) {
      for (let gx = 0; gx < gridW; gx += 1) {
        const sIdx = gy * gridW + gx;
        const sx = (gx - 0.5 + margin + jitter * hash2D(gx, gy, 7)) * cellSize;
        const sy = (gy - 0.5 + margin + jitter * hash2D(gx, gy, 19)) * cellSize;
        const px = clamp(Math.round(sx), 0, width - 1);
        const py = clamp(Math.round(sy), 0, height - 1);
        const p = (py * width + px) * 4;

        let rgb = boostSaturation(data[p], data[p + 1], data[p + 2], saturation);
        if (palette) {
          rgb = nearestColor(rgb[0], rgb[1], rgb[2], palette);
        }
        seedX[sIdx] = sx;
        seedY[sIdx] = sy;
        seedR[sIdx] = clampByte(rgb[0]);
        seedG[sIdx] = clampByte(rgb[1]);
        seedB[sIdx] = clampByte(rgb[2]);
      }
    }

    const out = new ImageData(width, height);
    const dst = out.data;
    const invMaxD = 1 / (cellSize * cellSize);

    for (let y = 0; y < height; y += 1) {
      const cy = Math.floor(y / cellSize) + 1;
      for (let x = 0; x < width; x += 1) {
        const cx = Math.floor(x / cellSize) + 1;
        let d1 = 1e12;
        let d2 = 1e12;
        let bestSeed = 0;

        for (let oy = -1; oy <= 1; oy += 1) {
          const gy = cy + oy;
          if (gy < 0 || gy >= gridH) {
            continue;
          }
          const rowBase = gy * gridW;
          for (let ox = -1; ox <= 1; ox += 1) {
            const gx = cx + ox;
            if (gx < 0 || gx >= gridW) {
              continue;
            }
            const sIdx = rowBase + gx;
            const dx = x - seedX[sIdx];
            const dy = y - seedY[sIdx];
            const dSq = dx * dx + dy * dy;
            if (dSq < d1) {
              d2 = d1;
              d1 = dSq;
              bestSeed = sIdx;
            } else if (dSq < d2) {
              d2 = dSq;
            }
          }
        }

        const edgeGap = Math.sqrt(d2) - Math.sqrt(d1);
        const oi = (y * width + x) * 4;

        if (groutColor && edgeGap < groutWidth) {
          dst[oi] = groutColor[0];
          dst[oi + 1] = groutColor[1];
          dst[oi + 2] = groutColor[2];
          dst[oi + 3] = 255;
          continue;
        }

        const facetShade = 1.07 - clamp(d1 * invMaxD * 0.16, 0, 0.16);
        const grout = edgeGap < groutWidth ? groutShade + (edgeGap / groutWidth) * (1 - groutShade) : 1;
        const factor = facetShade * grout;

        dst[oi] = clampByte(seedR[bestSeed] * factor);
        dst[oi + 1] = clampByte(seedG[bestSeed] * factor);
        dst[oi + 2] = clampByte(seedB[bestSeed] * factor);
        dst[oi + 3] = 255;
      }
    }
    return out;
  }

  function renderLowPoly(imageData) {
    const { width, height, data } = imageData;
    const step = Math.max(14, Math.round(Math.max(width, height) / 36));
    const cols = Math.ceil(width / step) + 2;
    const rows = Math.ceil(height / step) + 2;
    const vx = new Float32Array(cols * rows);
    const vy = new Float32Array(cols * rows);

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const idx = r * cols + c;
        const jx = (c === 0 || c === cols - 1) ? 0 : (hash2D(c, r, 13) - 0.5) * step * 0.65;
        const jy = (r === 0 || r === rows - 1) ? 0 : (hash2D(c, r, 31) - 0.5) * step * 0.65;
        vx[idx] = c * step + jx;
        vy[idx] = r * step + jy;
      }
    }

    paintCanvas.width = width;
    paintCanvas.height = height;
    const ctx = paintCanvas.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, width, height);

    function paintTri(ax, ay, bx, by, cx, cy) {
      const mx = clamp(Math.round((ax + bx + cx) / 3), 0, width - 1);
      const my = clamp(Math.round((ay + by + cy) / 3), 0, height - 1);
      const p = (my * width + mx) * 4;
      const sat = boostSaturation(data[p], data[p + 1], data[p + 2], 1.15);
      const col = `rgb(${clampByte(sat[0]) | 0}, ${clampByte(sat[1]) | 0}, ${clampByte(sat[2]) | 0})`;
      ctx.fillStyle = col;
      ctx.strokeStyle = col;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.lineTo(cx, cy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    for (let r = 0; r < rows - 1; r += 1) {
      for (let c = 0; c < cols - 1; c += 1) {
        const tl = r * cols + c;
        const tr = tl + 1;
        const bl = (r + 1) * cols + c;
        const br = bl + 1;
        if ((r + c) % 2 === 0) {
          paintTri(vx[tl], vy[tl], vx[tr], vy[tr], vx[br], vy[br]);
          paintTri(vx[tl], vy[tl], vx[br], vy[br], vx[bl], vy[bl]);
        } else {
          paintTri(vx[tl], vy[tl], vx[tr], vy[tr], vx[bl], vy[bl]);
          paintTri(vx[tr], vy[tr], vx[br], vy[br], vx[bl], vy[bl]);
        }
      }
    }
    return ctx.getImageData(0, 0, width, height);
  }

  function renderCubism(imageData) {
    const { width, height, data } = imageData;
    paintCanvas.width = width;
    paintCanvas.height = height;
    const ctx = paintCanvas.getContext('2d', { willReadFrequently: true });
    ctx.putImageData(imageData, 0, 0);

    const shards = 320;
    const baseSize = Math.max(26, Math.round(Math.max(width, height) / 14));

    for (let s = 0; s < shards; s += 1) {
      const cx = Math.floor(hash2D(s, 1, 11) * width);
      const cy = Math.floor(hash2D(s, 2, 17) * height);
      const p = (cy * width + cx) * 4;
      const angle = (hash2D(s, 3, 23) - 0.5) * 1.4;
      const w = baseSize * (0.7 + hash2D(s, 4, 29) * 1.3);
      const h = baseSize * (0.5 + hash2D(s, 5, 37) * 1.2);
      const shift = (hash2D(s, 6, 41) - 0.5) * 28;
      const sat = boostSaturation(data[p], data[p + 1], data[p + 2], 1.18);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle);
      ctx.fillStyle = `rgba(${clampByte(sat[0] + shift) | 0}, ${clampByte(sat[1] + shift) | 0}, ${clampByte(sat[2] + shift) | 0}, 0.72)`;
      ctx.strokeStyle = 'rgba(24, 18, 16, 0.36)';
      ctx.lineWidth = 1.2;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
      ctx.restore();
    }
    return ctx.getImageData(0, 0, width, height);
  }

  function renderTapestry(imageData) {
    return mapPixels(imageData, (r, g, b, _p, x, y) => {
      const threadX = ((x >> 2) + (y >> 2)) & 1;
      const warp = threadX ? Math.sin((x % 4) * 0.8 + 0.4) : Math.sin((y % 4) * 0.8 + 0.4);
      const weave = 0.78 + warp * 0.34;
      const sat = boostSaturation(r, g, b, 1.18);
      return [sat[0] * weave, sat[1] * weave, sat[2] * weave];
    });
  }

  function renderPaperCutout(imageData) {
    const soft = blurImageData(imageData, 3);
    const { width, height, data } = soft;
    const out = new ImageData(width, height);
    const dst = out.data;
    const levels = 6;
    const step = 255 / (levels - 1);

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const l = Math.round(luminance(data, i) / step);
        const sx = clamp(x - 4, 0, width - 1);
        const sy = clamp(y - 4, 0, height - 1);
        const sl = Math.round(luminance(data, (sy * width + sx) * 4) / step);
        const shadow = sl > l ? 0.62 : 1.0;

        const sat = boostSaturation(
          Math.round(data[i] / step) * step,
          Math.round(data[i + 1] / step) * step,
          Math.round(data[i + 2] / step) * step,
          1.22
        );
        dst[i] = clampByte(sat[0] * shadow);
        dst[i + 1] = clampByte(sat[1] * shadow);
        dst[i + 2] = clampByte(sat[2] * shadow);
        dst[i + 3] = 255;
      }
    }
    return out;
  }

  /* ==========================================================================
     Engine 6: Digital, Glitch, Pixel Art & Thermal
     ========================================================================== */

  function renderChromatic(imageData) {
    const { width, height, data } = imageData;
    const { mag } = detectSobel(imageData);

    const glowSrc = new ImageData(width, height);
    const gs = glowSrc.data;
    for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
      const e = clamp((mag[p] - 28) / 140, 0, 1.4);
      const sat = boostSaturation(data[i], data[i + 1], data[i + 2], 1.55);
      gs[i] = clampByte(sat[0] * e * 1.4);
      gs[i + 1] = clampByte(sat[1] * e * 1.35);
      gs[i + 2] = clampByte(sat[2] * e * 1.5);
      gs[i + 3] = 255;
    }
    const bloom = blurImageData(glowSrc, 5).data;

    const out = new ImageData(width, height);
    const dst = out.data;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const maxShift = Math.max(4, Math.round(width * 0.012));

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const nx = (x - cx) / Math.max(1, cx);
        const ny = (y - cy) / Math.max(1, cy);
        const rx = clamp(Math.round(x + nx * maxShift), 0, width - 1);
        const ry = clamp(Math.round(y + ny * maxShift), 0, height - 1);
        const bx = clamp(Math.round(x - nx * maxShift), 0, width - 1);
        const by = clamp(Math.round(y - ny * maxShift), 0, height - 1);

        const ri = (ry * width + rx) * 4;
        const gi = (y * width + x) * 4;
        const bi = (by * width + bx) * 4;

        dst[gi] = clampByte(screenChannel(data[ri] * 0.42, bloom[gi]));
        dst[gi + 1] = clampByte(screenChannel(data[gi + 1] * 0.36, bloom[gi + 1]));
        dst[gi + 2] = clampByte(screenChannel(data[bi + 2] * 0.54 + 12, bloom[gi + 2]));
        dst[gi + 3] = 255;
      }
    }
    return out;
  }

  function renderCrtVapor(imageData) {
    const { width, height, data } = imageData;
    const out = new ImageData(width, height);
    const dst = out.data;
    const stripH = Math.max(8, Math.round(height / 36));

    for (let y = 0; y < height; y += 1) {
      const band = (y / stripH) | 0;
      const tearShift = hash2D(band, 3, 77) > 0.84 ? Math.round((hash2D(band, 9, 83) - 0.5) * 26) : 0;
      const scanline = y % 3 === 0 ? 0.76 : 1.04;

      for (let x = 0; x < width; x += 1) {
        const sxR = clamp(x + tearShift + 3, 0, width - 1);
        const sxG = clamp(x + tearShift, 0, width - 1);
        const sxB = clamp(x + tearShift - 3, 0, width - 1);

        const sub = x % 3;
        const oi = (y * width + x) * 4;
        dst[oi] = clampByte((data[(y * width + sxR) * 4] * 1.05 + 14) * scanline * (sub === 0 ? 1.12 : 0.94));
        dst[oi + 1] = clampByte((data[(y * width + sxG) * 4 + 1] * 0.94 + 4) * scanline * (sub === 1 ? 1.08 : 0.92));
        dst[oi + 2] = clampByte((data[(y * width + sxB) * 4 + 2] * 1.12 + 22) * scanline * (sub === 2 ? 1.14 : 0.95));
        dst[oi + 3] = 255;
      }
    }
    return out;
  }

  function renderSynthwave(imageData) {
    return mapPixels(imageData, (r, g, b, _p, _x, y) => {
      const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const scan = y % 4 === 0 ? 0.86 : 1.03;
      const rr = lerp(24, 245, Math.pow(l, 0.85)) * scan;
      const gg = lerp(12, 210, Math.pow(l, 1.5)) * scan;
      const bb = lerp(64, 255, Math.sin(l * Math.PI * 0.5)) * scan;
      return [rr, gg, bb];
    });
  }

  function renderPixelArt(imageData) {
    const { width, height, data } = imageData;
    const block = Math.max(5, Math.round(Math.max(width, height) / 90));
    const out = new ImageData(width, height);
    const dst = out.data;

    for (let y = 0; y < height; y += 1) {
      const sy = Math.min(height - 1, Math.floor(y / block) * block + (block >> 1));
      const by = Math.floor(y / block) & 3;
      for (let x = 0; x < width; x += 1) {
        const sx = Math.min(width - 1, Math.floor(x / block) * block + (block >> 1));
        const bx = Math.floor(x / block) & 3;
        const dither = (BAYER_4X4[(by << 2) | bx] - 0.45) * 32;
        const si = (sy * width + sx) * 4;
        const oi = (y * width + x) * 4;

        dst[oi] = clampByte(Math.round((data[si] + dither) / 42) * 42);
        dst[oi + 1] = clampByte(Math.round((data[si + 1] + dither) / 42) * 42);
        dst[oi + 2] = clampByte(Math.round((data[si + 2] + dither) / 42) * 42);
        dst[oi + 3] = 255;
      }
    }
    return out;
  }

  function renderThermal(imageData) {
    const ramp = [
      [14, 12, 48],
      [98, 22, 134],
      [214, 52, 68],
      [246, 168, 38],
      [255, 248, 210]
    ];
    return mapPixels(imageData, (r, g, b) => {
      const t = clamp((0.299 * r + 0.587 * g + 0.114 * b) / 255, 0, 0.999) * (ramp.length - 1);
      const idx = t | 0;
      const frac = t - idx;
      const a = ramp[idx];
      const c = ramp[idx + 1];
      return [lerp(a[0], c[0], frac), lerp(a[1], c[1], frac), lerp(a[2], c[2], frac)];
    });
  }

  function renderHologram(imageData) {
    const { mag } = detectSobel(imageData);
    return mapPixels(imageData, (r, g, b, p, _x, y) => {
      const l = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const edge = clamp(mag[p] / 140, 0, 1);
      const beam = y % 3 === 0 ? 0.72 : 1.05;
      const v = clamp(l * 0.65 + edge * 0.85, 0, 1.3) * beam;
      return [48 * v + 10, 218 * v + 22, 244 * v + 32];
    });
  }

  /* ==========================================================================
     Engine 7: Analog Photography & Darkroom Film
     ========================================================================== */

  function renderFilm35mm(imageData) {
    const { width, height, data } = imageData;
    const hlSrc = new ImageData(width, height);
    const hs = hlSrc.data;
    for (let i = 0; i < data.length; i += 4) {
      const t = clamp((luminance(data, i) - 178) / 77, 0, 1);
      hs[i] = clampByte(t * 255);
      hs[i + 1] = clampByte(t * 88);
      hs[i + 2] = clampByte(t * 34);
      hs[i + 3] = 255;
    }
    const halation = blurImageData(hlSrc, 6).data;

    const out = cloneImageData(imageData);
    const dst = out.data;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const invMaxR = 1 / Math.hypot(cx, cy);

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4;
        const lNorm = luminance(data, i) / 255;
        const shadowWeight = 1 - clamp(lNorm * 1.6, 0, 1);
        const hiWeight = clamp((lNorm - 0.45) * 1.8, 0, 1);

        let r = data[i] * 0.96 + 12 - shadowWeight * 8 + hiWeight * 16;
        let g = data[i + 1] * 0.95 + 11 + shadowWeight * 2 + hiWeight * 8;
        let b = data[i + 2] * 0.92 + 13 + shadowWeight * 12 - hiWeight * 10;

        r = screenChannel(r, halation[i] * 0.72);
        g = screenChannel(g, halation[i + 1] * 0.55);
        b = screenChannel(b, halation[i + 2] * 0.4);

        const distNorm = Math.hypot(x - cx, y - cy) * invMaxR;
        const vignette = 1 - Math.pow(distNorm, 2.2) * 0.24;
        const grain = (hash2D(x, y, 109) - 0.5) * 15;

        dst[i] = clampByte(r * vignette + grain);
        dst[i + 1] = clampByte(g * vignette + grain);
        dst[i + 2] = clampByte(b * vignette + grain);
      }
    }
    return out;
  }

  function renderSilverGelatin(imageData) {
    const { width, height } = imageData;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const invR = 1 / Math.hypot(cx, cy);
    return mapPixels(imageData, (r, g, b, _p, x, y) => {
      const l = (0.25 * r + 0.62 * g + 0.13 * b) / 255;
      const sCurve = l * l * (3 - 2 * l);
      const v = sCurve * 244 + 6;
      const vig = 1 - Math.pow(Math.hypot(x - cx, y - cy) * invR, 2) * 0.22;
      const grain = (hash2D(x, y, 31) - 0.5) * 10;
      const out = v * vig + grain;
      return [out, out * 0.99, out * 0.96];
    });
  }

  function renderSepiaTint(imageData) {
    const { width, height } = imageData;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const invR = 1 / Math.hypot(cx, cy);
    return mapPixels(imageData, (r, g, b, _p, x, y) => {
      const l = (0.3 * r + 0.59 * g + 0.11 * b) / 255;
      const vig = 1 - Math.pow(Math.hypot(x - cx, y - cy) * invR, 1.9) * 0.32;
      const grain = (hash2D(x, y, 59) - 0.5) * 14;
      const base = l * 238 * vig + 10 + grain;
      return [base * 1.06, base * 0.9, base * 0.7];
    });
  }

  function renderPolaroid(imageData) {
    const { width, height } = imageData;
    const cx = width * 0.5;
    const cy = height * 0.5;
    const invR = 1 / Math.hypot(cx, cy);
    return mapPixels(imageData, (r, g, b, _p, x, y) => {
      const leak = clamp(1 - Math.hypot(x - width * 0.08, y - height * 0.12) / (width * 0.55), 0, 1);
      const vig = 1 - Math.pow(Math.hypot(x - cx, y - cy) * invR, 2.4) * 0.18;
      const nr = (r * 0.96 + 22 + leak * 46) * vig;
      const ng = (g * 0.95 + 18 + leak * 16) * vig;
      const nb = (b * 0.84 + 24) * vig;
      return [nr, ng, nb];
    });
  }

  function renderDuotone(imageData, darkCol, lightCol) {
    return mapPixels(imageData, (r, g, b) => {
      const t = clamp((0.299 * r + 0.587 * g + 0.114 * b) / 255, 0, 1);
      const curved = t * t * (3 - 2 * t);
      return [
        lerp(darkCol[0], lightCol[0], curved),
        lerp(darkCol[1], lightCol[1], curved),
        lerp(darkCol[2], lightCol[2], curved)
      ];
    });
  }

  function renderInfrared(imageData) {
    // Kodak Aerochrome infrared: lush midtones/greens shift vivid crimson while blue/sky cools deep
    return mapPixels(imageData, (r, g, b) => {
      const foliage = clamp((g - r * 0.55) / 140, 0, 1.4);
      const skyCool = clamp((b - r * 0.7) / 150, 0, 1.2);
      const nr = r * 0.55 + g * 0.85 + foliage * 72 - skyCool * 45;
      const ng = r * 0.42 + g * 0.18 + b * 0.25;
      const nb = b * 0.85 + g * 0.3 + skyCool * 55;
      return [nr, ng, nb];
    });
  }

  /* ==========================================================================
     42 World Art Styles Registry
     ========================================================================== */

  const filters = {
    // Drawing & Ink (6)
    'Color Dodge': (img) => renderSketch(img, { blurRadius: 8, gamma: 1.45, hatchStrength: 26, paper: [250, 243, 228], ink: [26, 22, 20] }),
    'Charcoal': (img) => renderSketch(img, { blurRadius: 12, gamma: 2.1, hatchStrength: 42, paper: [236, 226, 208], ink: [16, 13, 12] }),
    'Crosshatch': renderCrosshatch,
    'Sumi-e': (img) => renderSketch(img, { blurRadius: 6, gamma: 2.4, hatchStrength: 10, paper: [248, 242, 228], ink: [18, 18, 20] }),
    'Red Chalk': (img) => renderSketch(img, { blurRadius: 9, gamma: 1.55, hatchStrength: 24, paper: [248, 236, 214], ink: [158, 62, 40] }),
    'Blueprint': (img) => renderSketch(img, { blurRadius: 5, gamma: 1.85, hatchStrength: 16, paper: [14, 46, 92], ink: [236, 246, 255] }),

    // Painting & Fine Art (7)
    'Impasto': (img) => renderBrushStrokes(img, { densityDiv: 94, lenScale: 1.35, thickScale: 0.72, saturation: 1.2, ridge: true }),
    'Aquarelle': (img) => renderWatercolor(img, { blurR: 3, poolWeight: 0.72, satFactor: 1.35, quantStep: 24 }),
    'Impressionism': (img) => renderBrushStrokes(img, { densityDiv: 106, lenScale: 0.95, thickScale: 0.65, saturation: 1.35, ridge: false, hueScatter: 28 }),
    'Pointillism': (img) => renderBrushStrokes(img, { densityDiv: 105, thickScale: 0.68, saturation: 1.32, dotMode: true, backdrop: '#f5ede0' }),
    'Gouache': (img) => renderWatercolor(img, { blurR: 2, poolWeight: 0.25, satFactor: 1.25, quantStep: 36, warmLift: [6, 5, 4] }),
    'Fresco': (img) => renderWatercolor(img, { blurR: 2, poolWeight: 0.55, satFactor: 0.85, quantStep: 28, warmLift: [26, 20, 12], crackle: true }),
    'Chiaroscuro': renderChiaroscuro,

    // Printmaking & Graphic (6)
    'Risograph': (img) => renderScreenPrint(img, { paper: [245, 236, 220], inkA: [212, 82, 56], inkB: [28, 68, 96], shift: 3, halftone: true }),
    'Woodcut': renderWoodcut,
    'Pop Halftone': (img) => renderPosterScreen(img, { stops: [[24, 17, 58], [223, 46, 108], [242, 155, 56], [247, 235, 210]], edgeThreshold: 125, halftone: true }),
    'Ukiyo-e': renderUkiyoe,
    'Bauhaus': (img) => renderPosterScreen(img, { stops: [[22, 24, 30], [32, 74, 146], [202, 54, 42], [234, 182, 56], [244, 236, 218]], edgeThreshold: 108, edgeColor: [20, 18, 18] }),
    'ASCII Print': renderAsciiPrint,

    // Mosaic, Glass & Craft (6)
    'Voronoi': (img) => renderVoronoiStyle(img, { div: 40, groutWidth: 1.25, groutShade: 0.55, saturation: 1.05 }),
    'Stained Glass': (img) => renderVoronoiStyle(img, { div: 30, groutWidth: 2.1, groutColor: [18, 15, 16], saturation: 1.5 }),
    'Cubism': renderCubism,
    'Byzantine': (img) => renderVoronoiStyle(img, { div: 48, groutWidth: 1.4, groutColor: [42, 34, 26], jitter: 0.2, saturation: 1.15, palette: [[34, 48, 86], [148, 52, 38], [212, 162, 68], [236, 206, 122], [72, 108, 94], [240, 230, 210]] }),
    'Tapestry': renderTapestry,
    'Azulejo': (img) => renderVoronoiStyle(img, { div: 44, groutWidth: 1.35, groutColor: [228, 224, 216], jitter: 0.08, palette: [[20, 48, 104], [48, 92, 162], [116, 154, 204], [242, 239, 232]] }),

    // Illustration & Comic (5)
    'Ligne Claire': (img) => renderPosterScreen(img, { stops: null, edgeThreshold: 96, edgeColor: [18, 16, 20] }),
    'Manga': (img) => renderPosterScreen(img, { stops: [[22, 20, 24], [122, 118, 124], [198, 194, 196], [246, 243, 238]], edgeThreshold: 98, edgeColor: [14, 12, 16], screentone: true }),
    'Noir Graphic': (img) => renderPosterScreen(img, { edgeThreshold: 112, edgeColor: [14, 12, 12], noirPop: true }),
    'Low Poly': renderLowPoly,
    'Paper Cutout': renderPaperCutout,

    // Digital & Glitch (6)
    'Chromatic': renderChromatic,
    'CRT Vapor': renderCrtVapor,
    'Synthwave': renderSynthwave,
    'Pixel Art': renderPixelArt,
    'Thermal': renderThermal,
    'Hologram': renderHologram,

    // Photography & Analog Film (6)
    '35mm Film': renderFilm35mm,
    'Silver Gelatin': renderSilverGelatin,
    'Sepia Tint': renderSepiaTint,
    'Polaroid': renderPolaroid,
    'Duotone': (img) => renderDuotone(img, [24, 18, 16], [218, 122, 74]),
    'Infrared': renderInfrared
  };

  window.ArtStudio = window.ArtStudio || {};
  window.ArtStudio.filters = filters;
})();