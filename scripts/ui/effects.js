/**
 * Artistic UI effects:
 * - Opening atelier pigment curtain (#studio-loader)
 * - 3D Gyro + pointer-tilt cards with specular foil sheen & inner Z-parallax
 * - Cursor-tracking glow buttons
 * - Ambient warm ember/parchment motes canvas
 */
(() => {
  'use strict';

  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let reducedMotion = motionQuery.matches;

  if (typeof motionQuery.addEventListener === 'function') {
    motionQuery.addEventListener('change', (ev) => {
      reducedMotion = ev.matches;
    });
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function initAtelierLoader() {
    const loader = document.getElementById('studio-loader');
    if (!loader) {
      return;
    }

    if (reducedMotion) {
      loader.hidden = true;
      loader.setAttribute('aria-hidden', 'true');
      return;
    }

    const dismiss = () => {
      loader.classList.add('is-dismissed');
      loader.setAttribute('aria-hidden', 'true');
      window.setTimeout(() => {
        loader.hidden = true;
      }, 900);
    };

    window.setTimeout(dismiss, 1050);
  }

  function createGyroManager() {
    const trackedCards = new Set();
    let gyroOffset = { rx: 0, ry: 0, gx: 50, gy: 50, active: false };
    let baseBeta = null;
    let baseGamma = null;
    let gyroListening = false;
    let rafId = 0;

    function tick() {
      rafId = 0;
      let anyMoving = false;

      trackedCards.forEach((card) => {
        if (!card.el.isConnected) {
          trackedCards.delete(card);
          return;
        }
        if (reducedMotion) {
          card.el.style.setProperty('--rx', '0deg');
          card.el.style.setProperty('--ry', '0deg');
          card.el.style.setProperty('--px', '0px');
          card.el.style.setProperty('--py', '0px');
          return;
        }

        let tx = 0;
        let ty = 0;
        let tgx = 50;
        let tgy = 50;

        if (card.hovered) {
          tx = card.targetRx;
          ty = card.targetRy;
          tgx = card.targetGx;
          tgy = card.targetGy;
        } else if (gyroOffset.active) {
          const factor = card.maxTilt / 8;
          tx = clamp(gyroOffset.rx * factor, -card.maxTilt, card.maxTilt);
          ty = clamp(gyroOffset.ry * factor, -card.maxTilt, card.maxTilt);
          tgx = gyroOffset.gx;
          tgy = gyroOffset.gy;
        }

        card.rx = lerp(card.rx, tx, 0.16);
        card.ry = lerp(card.ry, ty, 0.16);
        card.gx = lerp(card.gx, tgx, 0.16);
        card.gy = lerp(card.gy, tgy, 0.16);

        const settled =
          Math.abs(card.rx - tx) < 0.03 &&
          Math.abs(card.ry - ty) < 0.03 &&
          Math.abs(card.gx - tgx) < 0.15 &&
          Math.abs(card.gy - tgy) < 0.15;

        if (!settled || card.hovered || gyroOffset.active) {
          anyMoving = true;
        }

        const normX = (card.ry / Math.max(1, card.maxTilt)) * 4.5;
        const normY = (-card.rx / Math.max(1, card.maxTilt)) * 4.5;

        card.el.style.setProperty('--rx', `${card.rx.toFixed(2)}deg`);
        card.el.style.setProperty('--ry', `${card.ry.toFixed(2)}deg`);
        card.el.style.setProperty('--gx', `${card.gx.toFixed(1)}%`);
        card.el.style.setProperty('--gy', `${card.gy.toFixed(1)}%`);
        card.el.style.setProperty('--px', `${normX.toFixed(2)}px`);
        card.el.style.setProperty('--py', `${normY.toFixed(2)}px`);

        const tilted = Math.abs(card.rx) > 0.25 || Math.abs(card.ry) > 0.25;
        card.el.classList.toggle('is-tilted', tilted);
      });

      if (anyMoving && !reducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function ensureLoop() {
      if (!rafId && !reducedMotion && trackedCards.size > 0) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function onOrientation(event) {
      if (event.beta === null || event.gamma === null || reducedMotion) {
        return;
      }
      if (baseBeta === null) {
        baseBeta = event.beta;
        baseGamma = event.gamma;
      }
      const dBeta = clamp(event.beta - baseBeta, -30, 30);
      const dGamma = clamp(event.gamma - baseGamma, -30, 30);
      gyroOffset = {
        rx: (-dBeta / 30) * 8,
        ry: (dGamma / 30) * 8,
        gx: clamp(50 + (dGamma / 30) * 42, 8, 92),
        gy: clamp(50 + (dBeta / 30) * 42, 8, 92),
        active: true
      };
      ensureLoop();
    }

    function startDeviceGyro() {
      if (gyroListening || typeof window.DeviceOrientationEvent === 'undefined') {
        return;
      }
      gyroListening = true;
      window.addEventListener('deviceorientation', onOrientation, { passive: true });
    }

    function register(el, maxTilt) {
      const card = {
        el,
        maxTilt: Number(maxTilt) || Number(el.dataset.gyroMax) || 7,
        hovered: false,
        rx: 0,
        ry: 0,
        gx: 50,
        gy: 50,
        targetRx: 0,
        targetRy: 0,
        targetGx: 50,
        targetGy: 50
      };

      el.addEventListener('pointermove', (event) => {
        if (reducedMotion || event.pointerType === 'touch') {
          return;
        }
        const rect = el.getBoundingClientRect();
        if (rect.width <= 0 || rect.height <= 0) {
          return;
        }
        const nx = clamp((event.clientX - rect.left) / rect.width, 0, 1);
        const ny = clamp((event.clientY - rect.top) / rect.height, 0, 1);
        card.hovered = true;
        card.targetRx = (0.5 - ny) * (card.maxTilt * 2);
        card.targetRy = (nx - 0.5) * (card.maxTilt * 2);
        card.targetGx = nx * 100;
        card.targetGy = ny * 100;
        ensureLoop();
      });

      el.addEventListener('pointerleave', () => {
        card.hovered = false;
        ensureLoop();
      });

      trackedCards.add(card);
    }

    const gyroBtn = document.getElementById('btn-gyro-enable');
    if (
      typeof window.DeviceOrientationEvent !== 'undefined' &&
      typeof window.DeviceOrientationEvent.requestPermission === 'function' &&
      window.matchMedia('(pointer: coarse)').matches &&
      gyroBtn
    ) {
      gyroBtn.hidden = false;
      gyroBtn.addEventListener('click', async () => {
        try {
          const result = await window.DeviceOrientationEvent.requestPermission();
          if (result === 'granted') {
            startDeviceGyro();
            gyroBtn.hidden = true;
          }
        } catch {
          gyroBtn.hidden = true;
        }
      });
    } else {
      startDeviceGyro();
    }

    return { register };
  }

  function attachGlowTracking(rootEl) {
    if (!rootEl) {
      return;
    }
    rootEl.addEventListener('pointermove', (event) => {
      const target = event.target.closest('[data-glow]');
      if (!target) {
        return;
      }
      const rect = target.getBoundingClientRect();
      target.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      target.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
  }

  function initAmbientMotes(canvas) {
    if (!canvas) {
      return;
    }
    const ctx = canvas.getContext('2d');
    const MOTES = 20;
    const motes = Array.from({ length: MOTES }, () => ({
      x: Math.random(),
      y: Math.random(),
      vy: -(0.008 + Math.random() * 0.018),
      vx: (Math.random() - 0.5) * 0.006,
      r: 0.9 + Math.random() * 1.8,
      warm: Math.random() > 0.45,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.14 + Math.random() * 0.28
    }));

    let width = 0;
    let height = 0;
    let lastMs = 0;
    let rafId = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function frame(nowMs) {
      rafId = 0;
      if (reducedMotion || document.hidden) {
        ctx.clearRect(0, 0, width, height);
        return;
      }
      if (!lastMs) {
        lastMs = nowMs;
      }
      const elapsed = nowMs - lastMs;
      if (elapsed >= 33) {
        const dt = Math.min(0.1, elapsed / 1000);
        lastMs = nowMs;
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < motes.length; i += 1) {
          const m = motes[i];
          m.y += m.vy * dt;
          m.x += (m.vx + Math.sin(nowMs * 0.0007 + m.phase) * 0.004) * dt;
          if (m.y < -0.03) {
            m.y = 1.03;
            m.x = Math.random();
          }
          const px = m.x * width;
          const py = m.y * height;
          const fade = Math.min(1, m.y * 5, (1 - m.y) * 5);
          const a = (m.alpha * fade).toFixed(2);
          ctx.fillStyle = m.warm
            ? `rgba(200, 109, 66, ${a})`
            : `rgba(239, 228, 210, ${a})`;
          ctx.beginPath();
          ctx.arc(px, py, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      rafId = window.requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener('resize', resize, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !reducedMotion && !rafId) {
        lastMs = 0;
        rafId = window.requestAnimationFrame(frame);
      }
    });

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(frame);
    }
  }

  function createEffectsController() {
    initAtelierLoader();
    const gyro = createGyroManager();
    document.querySelectorAll('[data-gyro]').forEach((el) => gyro.register(el));
    attachGlowTracking(document.body);
    initAmbientMotes(document.getElementById('ambient-motes'));

    return {
      registerGyroCard: (el, maxTilt) => gyro.register(el, maxTilt)
    };
  }

  window.ArtStudio = window.ArtStudio || {};
  window.ArtStudio.createEffectsController = createEffectsController;
})();