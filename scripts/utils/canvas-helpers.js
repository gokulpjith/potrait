/**
 * Canvas and pixel-processing primitives shared across all 42 world art styles.
 */
(() => {
  'use strict';

  const MAX_DIMENSION = 900;

  // Normalized 4x4 Bayer dithering matrix [0, 1)
  const BAYER_4X4 = new Float32Array([
    0 / 16, 8 / 16, 2 / 16, 10 / 16,
    12 / 16, 4 / 16, 14 / 16, 6 / 16,
    3 / 16, 11 / 16, 1 / 16, 9 / 16,
    15 / 16, 7 / 16, 13 / 16, 5 / 16
  ]);

  const blurScratchA = document.createElement('canvas');
  const blurScratchB = document.createElement('canvas');

  let filterSupported;
  function supportsCanvasFilter() {
    if (filterSupported !== undefined) {
      return filterSupported;
    }
    const probe = document.createElement('canvas').getContext('2d');
    filterSupported = Boolean(probe && 'filter' in probe);
    return filterSupported;
  }

  function clampByte(value) {
    return value < 0 ? 0 : value > 255 ? 255 : value;
  }

  function clamp(value, min, max) {
    return value < min ? min : value > max ? max : value;
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function luminance(data, offset) {
    return 0.299 * data[offset] + 0.587 * data[offset + 1] + 0.114 * data[offset + 2];
  }

  function hash2D(x, y, seed = 1337) {
    let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }

  function boostSaturation(r, g, b, factor) {
    const l = 0.299 * r + 0.587 * g + 0.114 * b;
    return [
      l + (r - l) * factor,
      l + (g - l) * factor,
      l + (b - l) * factor
    ];
  }

  function screenChannel(base, glow) {
    return 255 - ((255 - clampByte(base)) * (255 - clampByte(glow))) / 255;
  }

  function nearestColor(r, g, b, palette) {
    let best = palette[0];
    let bestDist = 1e9;
    for (let i = 0; i < palette.length; i += 1) {
      const p = palette[i];
      const dr = r - p[0];
      const dg = g - p[1];
      const db = b - p[2];
      const d = dr * dr + dg * dg + db * db;
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  function cloneImageData(imageData) {
    return new ImageData(
      new Uint8ClampedArray(imageData.data),
      imageData.width,
      imageData.height
    );
  }

  function fallbackBoxBlur(imageData, radius) {
    const { width, height, data } = imageData;
    const r = Math.max(1, Math.round(radius));
    const horiz = new Uint8ClampedArray(data.length);
    const out = new ImageData(width, height);
    const dst = out.data;

    for (let y = 0; y < height; y += 1) {
      const rowOffset = y * width;
      for (let x = 0; x < width; x += 1) {
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sa = 0;
        let count = 0;
        const x0 = Math.max(0, x - r);
        const x1 = Math.min(width - 1, x + r);
        for (let k = x0; k <= x1; k += 1) {
          const i = (rowOffset + k) * 4;
          sr += data[i];
          sg += data[i + 1];
          sb += data[i + 2];
          sa += data[i + 3];
          count += 1;
        }
        const di = (rowOffset + x) * 4;
        horiz[di] = sr / count;
        horiz[di + 1] = sg / count;
        horiz[di + 2] = sb / count;
        horiz[di + 3] = sa / count;
      }
    }

    for (let y = 0; y < height; y += 1) {
      const y0 = Math.max(0, y - r);
      const y1 = Math.min(height - 1, y + r);
      const count = y1 - y0 + 1;
      for (let x = 0; x < width; x += 1) {
        let sr = 0;
        let sg = 0;
        let sb = 0;
        let sa = 0;
        for (let k = y0; k <= y1; k += 1) {
          const i = (k * width + x) * 4;
          sr += horiz[i];
          sg += horiz[i + 1];
          sb += horiz[i + 2];
          sa += horiz[i + 3];
        }
        const di = (y * width + x) * 4;
        dst[di] = sr / count;
        dst[di + 1] = sg / count;
        dst[di + 2] = sb / count;
        dst[di + 3] = sa / count;
      }
    }

    return out;
  }

  function blurImageData(imageData, radius) {
    if (radius <= 0) {
      return cloneImageData(imageData);
    }

    if (!supportsCanvasFilter()) {
      return fallbackBoxBlur(imageData, radius);
    }

    const { width, height } = imageData;
    blurScratchA.width = width;
    blurScratchA.height = height;
    blurScratchB.width = width;
    blurScratchB.height = height;

    const ctxA = blurScratchA.getContext('2d');
    ctxA.putImageData(imageData, 0, 0);

    const ctxB = blurScratchB.getContext('2d', { willReadFrequently: true });
    ctxB.filter = 'none';
    ctxB.drawImage(blurScratchA, 0, 0);
    ctxB.filter = `blur(${radius}px)`;
    ctxB.drawImage(blurScratchA, 0, 0);
    ctxB.filter = 'none';

    return ctxB.getImageData(0, 0, width, height);
  }

  function detectSobel(imageData) {
    const { width, height, data } = imageData;
    const total = width * height;
    const mag = new Float32Array(total);
    const gxArr = new Float32Array(total);
    const gyArr = new Float32Array(total);
    const luma = new Float32Array(total);

    for (let i = 0; i < total; i += 1) {
      luma[i] = luminance(data, i * 4);
    }

    for (let y = 1; y < height - 1; y += 1) {
      const row = y * width;
      for (let x = 1; x < width - 1; x += 1) {
        const i = row + x;
        const tl = luma[i - width - 1];
        const tc = luma[i - width];
        const tr = luma[i - width + 1];
        const ml = luma[i - 1];
        const mr = luma[i + 1];
        const bl = luma[i + width - 1];
        const bc = luma[i + width];
        const br = luma[i + width + 1];

        const gx = tr + 2 * mr + br - tl - 2 * ml - bl;
        const gy = bl + 2 * bc + br - tl - 2 * tc - tr;
        gxArr[i] = gx;
        gyArr[i] = gy;
        mag[i] = Math.hypot(gx, gy);
      }
    }

    return { mag, gx: gxArr, gy: gyArr, luma };
  }

  function mapPixels(imageData, transformFn) {
    const out = cloneImageData(imageData);
    const dst = out.data;
    const w = out.width;
    for (let i = 0, p = 0; i < dst.length; i += 4, p += 1) {
      const x = p % w;
      const y = (p / w) | 0;
      const rgb = transformFn(dst[i], dst[i + 1], dst[i + 2], p, x, y);
      dst[i] = clampByte(rgb[0]);
      dst[i + 1] = clampByte(rgb[1]);
      dst[i + 2] = clampByte(rgb[2]);
    }
    return out;
  }

  function adjustBrightnessContrastPixels(imageData, brightnessPct, contrastPct) {
    const brightnessFactor = brightnessPct / 100;
    const contrastFactor = contrastPct / 100;
    const data = imageData.data;

    for (let i = 0; i < data.length; i += 4) {
      for (let c = 0; c < 3; c += 1) {
        let v = data[i + c] * brightnessFactor;
        v = (v - 128) * contrastFactor + 128;
        data[i + c] = clampByte(v);
      }
    }
    return imageData;
  }

  function prepareSourceImage(photo, options, targetCanvas) {
    const { turn, brightness, contrast } = options;
    const srcW = photo.naturalWidth || photo.width;
    const srcH = photo.naturalHeight || photo.height;
    const scale = Math.min(1, MAX_DIMENSION / Math.max(srcW, srcH));
    const drawW = Math.max(1, Math.round(srcW * scale));
    const drawH = Math.max(1, Math.round(srcH * scale));
    const isQuarterTurn = turn % 2 === 1;

    targetCanvas.width = isQuarterTurn ? drawH : drawW;
    targetCanvas.height = isQuarterTurn ? drawW : drawH;

    const ctx = targetCanvas.getContext('2d', { willReadFrequently: true });
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetCanvas.width, targetCanvas.height);

    const canFilter = supportsCanvasFilter();
    if (canFilter) {
      ctx.filter = `brightness(${brightness}%) contrast(${contrast}%)`;
    }

    ctx.translate(targetCanvas.width * 0.5, targetCanvas.height * 0.5);
    ctx.rotate((turn * Math.PI) / 2);
    ctx.drawImage(photo, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
    ctx.restore();

    const imgData = ctx.getImageData(0, 0, targetCanvas.width, targetCanvas.height);
    if (!canFilter && (brightness !== 100 || contrast !== 100)) {
      adjustBrightnessContrastPixels(imgData, brightness, contrast);
      ctx.putImageData(imgData, 0, 0);
    }

    return imgData;
  }

  window.ArtStudio = window.ArtStudio || {};
  window.ArtStudio.helpers = Object.freeze({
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
    mapPixels,
    prepareSourceImage
  });
})();