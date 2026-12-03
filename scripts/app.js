/**
 * Art Studio application controller: state management, 42-style search & filter,
 * liked styles persistence, gyro cards, pigment loading, compare, and PNG export.
 */
(() => {
  'use strict';

  const LIKED_STORAGE_KEY = 'art-studio-liked-styles-v1';
  const HEART_SVG = '<svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path d="M10 17.2s-6.2-3.9-7.6-7.6C1.4 7 2.8 4.2 5.7 4.2c1.8 0 3.3 1 4.3 2.5 1-1.5 2.5-2.5 4.3-2.5 2.9 0 4.3 2.8 3.3 5.4-1.4 3.7-7.6 7.6-7.6 7.6z"/></svg>';

  const {
    CATEGORIES,
    STYLE_CATALOG,
    STYLE_NAMES,
    searchStyles,
    applyStyle,
    helpers,
    createEffectsController
  } = window.ArtStudio;
  const { prepareSourceImage } = helpers;

  function debounce(fn, waitMs) {
    let timerId = 0;
    return (...args) => {
      window.clearTimeout(timerId);
      timerId = window.setTimeout(() => fn(...args), waitMs);
    };
  }

  function updateSliderTrack(input) {
    const min = Number(input.min) || 0;
    const max = Number(input.max) || 100;
    const val = Number(input.value);
    const pct = ((val - min) / Math.max(1, max - min)) * 100;
    input.style.setProperty('--pct', `${pct.toFixed(1)}%`);
  }

  function loadLikedStyles() {
    try {
      const raw = window.localStorage.getItem(LIKED_STORAGE_KEY);
      if (!raw) {
        return new Set();
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? new Set(parsed.filter((n) => STYLE_NAMES.includes(n))) : new Set();
    } catch {
      return new Set();
    }
  }

  function saveLikedStyles(likedSet) {
    try {
      window.localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify(Array.from(likedSet)));
    } catch {
      // Ignore storage quota or private browsing errors cleanly
    }
  }

  function init() {
    const effects = createEffectsController();

    const dropZone = document.getElementById('drop-zone');
    const fileInput = document.getElementById('file-input');
    const statusMsg = document.getElementById('status-msg');
    const workspace = document.getElementById('editor-workspace');

    const styleCountEl = document.getElementById('style-count');
    const activeStyleBadge = document.getElementById('active-style-badge');
    const styleSearchInput = document.getElementById('style-search');
    const btnClearSearch = document.getElementById('btn-clear-search');
    const categoryTabsEl = document.getElementById('category-tabs');
    const styleList = document.getElementById('style-list');
    const styleEmptyEl = document.getElementById('style-empty');
    const styleEmptyMsg = document.getElementById('style-empty-msg');
    const btnResetFilter = document.getElementById('btn-reset-filter');

    const btnRotate = document.getElementById('btn-rotate');
    const btnReset = document.getElementById('btn-reset');
    const inputBrightness = document.getElementById('input-brightness');
    const inputContrast = document.getElementById('input-contrast');
    const inputStrength = document.getElementById('input-strength');

    const valBrightness = document.getElementById('val-brightness');
    const valContrast = document.getElementById('val-contrast');
    const valStrength = document.getElementById('val-strength');

    const btnCompare = document.getElementById('btn-compare');
    const btnDownload = document.getElementById('btn-download');
    const artworkFrame = document.querySelector('.artwork-frame');
    const paintOverlay = document.getElementById('paint-overlay');
    const comparePill = document.getElementById('compare-pill');
    const previewImg = document.getElementById('preview-img');

    const sourceCanvas = document.createElement('canvas');
    const resultCanvas = document.createElement('canvas');
    const blendCanvas = document.createElement('canvas');

    const state = {
      photo: null,
      style: STYLE_NAMES[0],
      category: 'All',
      query: '',
      liked: loadLikedStyles(),
      turn: 0,
      brightness: 100,
      contrast: 100,
      strength: 100,
      origImageData: null,
      artImageData: null,
      origDataUrl: '',
      artDataUrl: '',
      comparing: false,
      renderTimerId: 0,
      renderToken: 0
    };

    const styleCardRefs = new Map();
    const categoryChips = new Map();
    let dragDepth = 0;

    function setStatus(text) {
      statusMsg.textContent = text;
    }

    function setPaintingState(active) {
      if (paintOverlay) {
        paintOverlay.hidden = !active;
      }
      if (artworkFrame) {
        artworkFrame.classList.toggle('is-painting', active);
      }
    }

    function syncControlReadouts() {
      inputBrightness.value = String(state.brightness);
      inputContrast.value = String(state.contrast);
      inputStrength.value = String(state.strength);
      valBrightness.textContent = `${state.brightness}%`;
      valContrast.textContent = `${state.contrast}%`;
      valStrength.textContent = `${state.strength}%`;
      updateSliderTrack(inputBrightness);
      updateSliderTrack(inputContrast);
      updateSliderTrack(inputStrength);
    }

    function syncSelectedStyleUI() {
      styleCardRefs.forEach((refs, name) => {
        const selected = name === state.style;
        refs.card.classList.toggle('is-selected', selected);
        refs.trigger.setAttribute('aria-pressed', String(selected));
      });
      if (activeStyleBadge) {
        activeStyleBadge.textContent = state.style;
      }
    }

    function syncCategoryChips() {
      categoryChips.forEach((chip, cat) => {
        chip.setAttribute('aria-selected', String(cat === state.category));
        if (cat === 'Liked') {
          chip.textContent = `♥ Liked (${state.liked.size})`;
        }
      });
    }

    function applyFilterView() {
      const matches = searchStyles(state.query, state.category, state.liked);
      const visibleNames = new Set(matches.map((item) => item.name));

      styleCardRefs.forEach((refs, name) => {
        refs.card.hidden = !visibleNames.has(name);
      });

      if (styleCountEl) {
        styleCountEl.textContent = `(${matches.length})`;
      }
      if (btnClearSearch) {
        btnClearSearch.hidden = state.query.length === 0;
      }
      if (styleEmptyEl) {
        const isEmpty = matches.length === 0;
        styleEmptyEl.hidden = !isEmpty;
        styleList.hidden = isEmpty;
        if (isEmpty && styleEmptyMsg) {
          styleEmptyMsg.textContent =
            state.category === 'Liked' && state.liked.size === 0
              ? 'Tap the ♥ heart on any style card to build your liked collection.'
              : 'No matching art styles found.';
        }
      }
    }

    function buildCategoryTabs() {
      const fragment = document.createDocumentFragment();
      CATEGORIES.forEach((cat) => {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.role = 'tab';
        chip.className = 'cat-chip';
        chip.textContent = cat === 'Liked' ? `♥ Liked (${state.liked.size})` : cat;
        chip.setAttribute('aria-selected', String(cat === state.category));
        chip.addEventListener('click', () => {
          state.category = cat;
          syncCategoryChips();
          applyFilterView();
        });
        categoryChips.set(cat, chip);
        fragment.appendChild(chip);
      });
      categoryTabsEl.appendChild(fragment);
    }

    function buildStyleCards() {
      const fragment = document.createDocumentFragment();
      STYLE_CATALOG.forEach((item) => {
        const card = document.createElement('div');
        card.className = 'style-card';

        const sheen = document.createElement('span');
        sheen.className = 'gyro-card__sheen';
        sheen.setAttribute('aria-hidden', 'true');

        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'style-card__trigger';
        trigger.setAttribute('aria-pressed', String(item.name === state.style));

        const art = document.createElement('span');
        art.className = 'style-card__art';
        art.setAttribute('aria-hidden', 'true');
        art.innerHTML = item.svg;

        const copy = document.createElement('span');
        copy.className = 'style-card__meta';

        const title = document.createElement('span');
        title.className = 'style-card__name';
        title.textContent = item.name;

        const tag = document.createElement('span');
        tag.className = 'style-card__tag';
        tag.textContent = item.tag;

        copy.append(title, tag);
        trigger.append(art, copy);

        trigger.addEventListener('click', () => {
          if (state.style === item.name && state.artImageData) {
            return;
          }
          state.style = item.name;
          syncSelectedStyleUI();
          if (state.origImageData) {
            scheduleFilterRender();
          }
        });

        const likeBtn = document.createElement('button');
        likeBtn.type = 'button';
        likeBtn.className = 'style-card__like';
        likeBtn.innerHTML = HEART_SVG;
        likeBtn.setAttribute('aria-label', `Like ${item.name}`);
        likeBtn.setAttribute('aria-pressed', String(state.liked.has(item.name)));
        likeBtn.addEventListener('click', (event) => {
          event.stopPropagation();
          if (state.liked.has(item.name)) {
            state.liked.delete(item.name);
          } else {
            state.liked.add(item.name);
          }
          likeBtn.setAttribute('aria-pressed', String(state.liked.has(item.name)));
          saveLikedStyles(state.liked);
          syncCategoryChips();
          if (state.category === 'Liked') {
            applyFilterView();
          }
        });

        card.append(sheen, trigger, likeBtn);
        effects.registerGyroCard(card, 8);
        styleCardRefs.set(item.name, { card, trigger, likeBtn });
        fragment.appendChild(card);
      });
      styleList.appendChild(fragment);
    }

    function compositeOutput() {
      if (!state.origImageData || !state.artImageData) {
        return;
      }

      const width = resultCanvas.width;
      const height = resultCanvas.height;
      const rCtx = resultCanvas.getContext('2d');
      rCtx.globalAlpha = 1;
      rCtx.putImageData(state.origImageData, 0, 0);

      blendCanvas.width = width;
      blendCanvas.height = height;
      blendCanvas.getContext('2d').putImageData(state.artImageData, 0, 0);

      rCtx.globalAlpha = state.strength / 100;
      rCtx.drawImage(blendCanvas, 0, 0);
      rCtx.globalAlpha = 1;

      state.artDataUrl = resultCanvas.toDataURL('image/png');
      btnDownload.href = state.artDataUrl;
      if (!state.comparing) {
        previewImg.src = state.artDataUrl;
      }
    }

    function scheduleFilterRender() {
      if (!state.origImageData) {
        return;
      }

      window.clearTimeout(state.renderTimerId);
      const token = ++state.renderToken;
      setStatus('Painting…');
      setPaintingState(true);

      state.renderTimerId = window.setTimeout(() => {
        if (token !== state.renderToken || !state.origImageData) {
          return;
        }
        state.artImageData = applyStyle(state.style, state.origImageData);
        compositeOutput();
        if (token === state.renderToken) {
          setPaintingState(false);
          setStatus('');
        }
      }, 36);
    }

    function prepareSource() {
      if (!state.photo) {
        return;
      }

      state.origImageData = prepareSourceImage(
        state.photo,
        {
          turn: state.turn,
          brightness: state.brightness,
          contrast: state.contrast
        },
        sourceCanvas
      );

      resultCanvas.width = sourceCanvas.width;
      resultCanvas.height = sourceCanvas.height;
      state.origDataUrl = sourceCanvas.toDataURL('image/png');
      state.artImageData = null;

      scheduleFilterRender();
    }

    function loadPhotoFile(file) {
      if (!file) {
        return;
      }
      if (file.type && !file.type.startsWith('image/')) {
        setStatus("Couldn't read that file. Try a JPG or PNG.");
        return;
      }

      const objectUrl = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        if ((img.naturalWidth || img.width) <= 0 || (img.naturalHeight || img.height) <= 0) {
          setStatus("Couldn't read that image. Try another JPG or PNG.");
          return;
        }

        state.photo = img;
        state.turn = 0;
        state.brightness = 100;
        state.contrast = 100;
        state.strength = 100;
        syncControlReadouts();

        workspace.hidden = false;
        dropZone.classList.add('drop-zone--compact');
        prepareSource();
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        setStatus("Couldn't read that file. Try a JPG or PNG.");
      };

      img.src = objectUrl;
    }

    function showOriginalPreview() {
      if (!state.origDataUrl || state.comparing) {
        return;
      }
      state.comparing = true;
      btnCompare.classList.add('btn--compare-active');
      if (comparePill) {
        comparePill.hidden = false;
      }
      previewImg.src = state.origDataUrl;
    }

    function showArtPreview() {
      if (!state.comparing) {
        return;
      }
      state.comparing = false;
      btnCompare.classList.remove('btn--compare-active');
      if (comparePill) {
        comparePill.hidden = true;
      }
      if (state.artDataUrl) {
        previewImg.src = state.artDataUrl;
      }
    }

    buildCategoryTabs();
    buildStyleCards();
    syncSelectedStyleUI();
    applyFilterView();
    syncControlReadouts();

    // Live style search & filter reset
    styleSearchInput.addEventListener('input', () => {
      state.query = styleSearchInput.value;
      applyFilterView();
    });

    btnClearSearch.addEventListener('click', () => {
      state.query = '';
      styleSearchInput.value = '';
      applyFilterView();
      styleSearchInput.focus();
    });

    btnResetFilter.addEventListener('click', () => {
      state.query = '';
      state.category = 'All';
      styleSearchInput.value = '';
      syncCategoryChips();
      applyFilterView();
    });

    fileInput.addEventListener('change', (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = '';
      loadPhotoFile(file);
    });

    document.addEventListener('dragenter', (event) => {
      if (!event.dataTransfer || !Array.from(event.dataTransfer.types).includes('Files')) {
        return;
      }
      event.preventDefault();
      dragDepth += 1;
      dropZone.classList.add('is-drag-over');
    });

    document.addEventListener('dragover', (event) => {
      if (!event.dataTransfer || !Array.from(event.dataTransfer.types).includes('Files')) {
        return;
      }
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    });

    document.addEventListener('dragleave', () => {
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) {
        dropZone.classList.remove('is-drag-over');
      }
    });

    document.addEventListener('drop', (event) => {
      event.preventDefault();
      dragDepth = 0;
      dropZone.classList.remove('is-drag-over');
      const file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];
      loadPhotoFile(file);
    });

    btnRotate.addEventListener('click', () => {
      state.turn = (state.turn + 1) % 4;
      prepareSource();
    });

    btnReset.addEventListener('click', () => {
      state.turn = 0;
      state.brightness = 100;
      state.contrast = 100;
      state.strength = 100;
      syncControlReadouts();
      prepareSource();
    });

    const debouncedPrepare = debounce(prepareSource, 90);

    function syncBrightness() {
      state.brightness = Number(inputBrightness.value);
      valBrightness.textContent = `${state.brightness}%`;
      updateSliderTrack(inputBrightness);
    }
    inputBrightness.addEventListener('input', () => {
      syncBrightness();
      debouncedPrepare();
    });
    inputBrightness.addEventListener('change', () => {
      syncBrightness();
      prepareSource();
    });

    function syncContrast() {
      state.contrast = Number(inputContrast.value);
      valContrast.textContent = `${state.contrast}%`;
      updateSliderTrack(inputContrast);
    }
    inputContrast.addEventListener('input', () => {
      syncContrast();
      debouncedPrepare();
    });
    inputContrast.addEventListener('change', () => {
      syncContrast();
      prepareSource();
    });

    function syncStrength() {
      state.strength = Number(inputStrength.value);
      valStrength.textContent = `${state.strength}%`;
      updateSliderTrack(inputStrength);
      if (state.artImageData) {
        compositeOutput();
      }
    }
    inputStrength.addEventListener('input', syncStrength);
    inputStrength.addEventListener('change', syncStrength);

    btnCompare.addEventListener('pointerdown', showOriginalPreview);
    btnCompare.addEventListener('pointerup', showArtPreview);
    btnCompare.addEventListener('pointercancel', showArtPreview);
    btnCompare.addEventListener('pointerleave', showArtPreview);
    btnCompare.addEventListener('blur', showArtPreview);

    btnCompare.addEventListener('keydown', (event) => {
      if (event.code === 'Space' || event.key === 'Enter') {
        event.preventDefault();
        showOriginalPreview();
      }
    });
    btnCompare.addEventListener('keyup', (event) => {
      if (event.code === 'Space' || event.key === 'Enter') {
        showArtPreview();
      }
    });

    btnDownload.addEventListener('click', async (event) => {
      if (!state.artDataUrl) {
        event.preventDefault();
        return;
      }
      if (!window.claude || typeof window.claude.use !== 'function') {
        return;
      }
      event.preventDefault();
      try {
        const downloads = await window.claude.use('downloads');
        if (!downloads) {
          throw new Error('Downloads API unavailable');
        }
        const blob = await new Promise((resolve) => resultCanvas.toBlob(resolve, 'image/png'));
        await downloads.save({ filename: 'art.png', data: blob });
      } catch {
        setStatus('Not saved. You can right-click or long-press the image instead.');
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();