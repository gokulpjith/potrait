/**
 * Catalog and search registry for all 42 world art styles across 7 traditions.
 */
(() => {
  'use strict';

  const { filters } = window.ArtStudio;

  const ICONS = {
    pencil: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 23L20 8l3 3L8 26H5v-3z"/><path d="M6 7l7-3M5 13l10-5M15 22l8-6" opacity="0.55"/></svg>',
    hatch: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M5 21L21 5M5 14L14 5M14 23L23 14"/><path d="M5 7l16 16M11 5l12 12" opacity="0.55"/></svg>',
    ink: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M14 4c3 5 6 8.5 6 12.5a6 6 0 0 1-12 0C8 12.5 11 9 14 4z"/><circle cx="14" cy="17" r="2" fill="currentColor" stroke="none"/></svg>',
    blueprint: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.4"><rect x="4" y="4" width="20" height="20" rx="2"/><path d="M4 11h20M11 4v20M17 11v13" opacity="0.65"/></svg>',
    brush: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M4 18c4-7 10-7 14-2s5 4 7-3" stroke-width="3.2"/><path d="M5 10c5-4 11-4 16 1" stroke-width="2" opacity="0.65"/><path d="M7 23c4-3 9-2 14 0" stroke-width="2" opacity="0.5"/></svg>',
    wash: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor"><path d="M14 4c5.5.4 9.6 4.1 9.5 9.6-.1 5.6-3.9 10.1-9.5 10.4-5.9.3-10-4.2-9.5-9.8C5 8.5 8.5 3.6 14 4z" stroke-width="1.6"/><path d="M14 8.5c3.2.2 5.5 2.4 5.4 5.5-.1 3.1-2.4 5.7-5.6 5.6-3.1-.1-5.4-2.5-5.3-5.7.1-3.1 2.4-5.6 5.5-5.4z" stroke-width="1.3" opacity="0.65"/></svg>',
    dots: '<svg viewBox="0 0 28 28" fill="currentColor"><circle cx="14" cy="14" r="2.3"/><circle cx="14" cy="7" r="1.7"/><circle cx="20.2" cy="10.5" r="1.6"/><circle cx="20.2" cy="17.5" r="1.7"/><circle cx="14" cy="21" r="1.6"/><circle cx="7.8" cy="17.5" r="1.7"/><circle cx="7.8" cy="10.5" r="1.6"/></svg>',
    riso: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="13" r="6.5"/><circle cx="16.5" cy="15.5" r="6.5" stroke-dasharray="3 2.5" opacity="0.72"/><circle cx="14.2" cy="14.2" r="1.8" fill="currentColor" stroke="none"/></svg>',
    pop: '<svg viewBox="0 0 28 28" fill="currentColor"><circle cx="8" cy="8" r="3.4"/><circle cx="19" cy="8.5" r="2.4" opacity="0.7"/><circle cx="8.5" cy="19" r="2.4" opacity="0.7"/><circle cx="19.5" cy="19.5" r="3.8"/><circle cx="14" cy="14" r="1.7" opacity="0.5"/></svg>',
    woodblock: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 19c4-4 8-4 12 0s8 4 8 0M4 13c5-5 11-5 20 0M8 8c4-3 8-3 12 0"/></svg>',
    ascii: '<svg viewBox="0 0 28 28" fill="currentColor"><text x="14" y="18" text-anchor="middle" font-family="monospace" font-size="14" font-weight="700">@#</text></svg>',
    poly: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><polygon points="4,6 14,4 11,13 4,14"/><polygon points="16,4 24,7 22,15 13,13"/><polygon points="4,16 11,15 14,24 5,22"/><polygon points="13,15 22,17 24,24 16,24"/></svg>',
    weave: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 9h16M6 19h16M9 6v16M19 6v16" opacity="0.8"/><rect x="11" y="11" width="6" height="6" fill="currentColor" stroke="none" opacity="0.5"/></svg>',
    comic: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M14 4l2.8 5.2 5.8-.6-3.2 5 4.4 4-5.7 1.4.5 5.6-4.6-3.4-4.6 3.4.5-5.6L4.2 17.6l4.4-4-3.2-5 5.8.6z"/></svg>',
    prism: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor"><polygon points="14,3 24,22 4,22" stroke-width="1.8"/><polygon points="14,8 20,19 8,19" stroke-width="1.2" opacity="0.65"/></svg>',
    crt: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="4" y="5" width="20" height="18" rx="3"/><path d="M6 10h12M10 14h12M6 18h10" opacity="0.82"/></svg>',
    pixel: '<svg viewBox="0 0 28 28" fill="currentColor"><rect x="5" y="5" width="5" height="5"/><rect x="11" y="5" width="5" height="5" opacity="0.55"/><rect x="17" y="11" width="5" height="5"/><rect x="11" y="17" width="5" height="5"/><rect x="5" y="11" width="5" height="5" opacity="0.7"/></svg>',
    film: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 9V5h4M19 5h4v4M5 19v4h4M19 23h4v-4"/><circle cx="14" cy="14" r="4.5"/><circle cx="14" cy="14" r="1.3" fill="currentColor" stroke="none"/></svg>'
  };

  const CATEGORIES = Object.freeze([
    'All',
    'Liked',
    'Drawing',
    'Painting',
    'Print',
    'Craft',
    'Comic',
    'Digital',
    'Film'
  ]);

  const STYLE_CATALOG = Object.freeze([
    // Drawing & Ink
    { name: 'Color Dodge', category: 'Drawing', tag: 'Graphite Wash', keywords: 'pencil sketch drawing graphite illustration procreate', svg: ICONS.pencil },
    { name: 'Charcoal', category: 'Drawing', tag: 'Soft Vine', keywords: 'charcoal drawing dark sketch smudge portrait', svg: ICONS.pencil },
    { name: 'Crosshatch', category: 'Drawing', tag: 'Copperplate', keywords: 'etching engraving pen ink line hatch', svg: ICONS.hatch },
    { name: 'Sumi-e', category: 'Drawing', tag: 'East Asian Ink', keywords: 'japanese chinese ink wash calligraphy brush', svg: ICONS.ink },
    { name: 'Red Chalk', category: 'Drawing', tag: 'Sanguine', keywords: 'renaissance red ochre chalk sketch davinci', svg: ICONS.pencil },
    { name: 'Blueprint', category: 'Drawing', tag: 'Cyanotype', keywords: 'architecture technical blue cyan drawing', svg: ICONS.blueprint },

    // Painting & Fine Art
    { name: 'Impasto', category: 'Painting', tag: 'Knife Oil', keywords: 'oil painting vangogh textured stroke thick', svg: ICONS.brush },
    { name: 'Aquarelle', category: 'Painting', tag: 'Wet Pigment', keywords: 'watercolor wash paint bleed paper', svg: ICONS.wash },
    { name: 'Impressionism', category: 'Painting', tag: 'Monet Dab', keywords: 'impressionist french painting dappled light', svg: ICONS.brush },
    { name: 'Pointillism', category: 'Painting', tag: 'Seurat Dots', keywords: 'stipple dots neo-impressionism seurat', svg: ICONS.dots },
    { name: 'Gouache', category: 'Painting', tag: 'Matte Tempera', keywords: 'opaque matte poster paint tempera', svg: ICONS.wash },
    { name: 'Fresco', category: 'Painting', tag: 'Plaster Mural', keywords: 'ancient roman renaissance mural wall plaster', svg: ICONS.wash },
    { name: 'Chiaroscuro', category: 'Painting', tag: 'Baroque Light', keywords: 'rembrandt baroque dramatic shadow spotlight', svg: ICONS.ink },

    // Printmaking & Graphic
    { name: 'Risograph', category: 'Print', tag: 'Offset Ink', keywords: 'riso zine indie poster halftone print', svg: ICONS.riso },
    { name: 'Woodcut', category: 'Print', tag: 'Lino Relief', keywords: 'linocut woodblock carving relief black white', svg: ICONS.woodblock },
    { name: 'Pop Halftone', category: 'Print', tag: 'Warhol Pop', keywords: 'pop art screenprint warhol benday comic dots', svg: ICONS.pop },
    { name: 'Ukiyo-e', category: 'Print', tag: 'Woodblock', keywords: 'japanese hokusai woodblock print edo', svg: ICONS.woodblock },
    { name: 'Bauhaus', category: 'Print', tag: 'Modernist', keywords: 'bauhaus geometric primary german poster', svg: ICONS.blueprint },
    { name: 'ASCII Print', category: 'Print', tag: 'Glyph Matrix', keywords: 'ascii text terminal typography code art', svg: ICONS.ascii },

    // Mosaic, Glass & Craft
    { name: 'Voronoi', category: 'Craft', tag: 'Poly Facets', keywords: 'mosaic geometric crystal stained facets', svg: ICONS.poly },
    { name: 'Stained Glass', category: 'Craft', tag: 'Cathedral', keywords: 'gothic church glass lead window mosaic', svg: ICONS.poly },
    { name: 'Cubism', category: 'Craft', tag: 'Faceted Plane', keywords: 'picasso braque geometric abstract fragment', svg: ICONS.poly },
    { name: 'Byzantine', category: 'Craft', tag: 'Gold Tesserae', keywords: 'byzantine gold ancient tile mosaic', svg: ICONS.poly },
    { name: 'Tapestry', category: 'Craft', tag: 'Woven Loom', keywords: 'textile fabric woven rug thread embroidery', svg: ICONS.weave },
    { name: 'Azulejo', category: 'Craft', tag: 'Cobalt Tile', keywords: 'portuguese ceramic blue tile pottery', svg: ICONS.weave },

    // Illustration & Comic
    { name: 'Ligne Claire', category: 'Comic', tag: 'Clean Ink', keywords: 'cartoon tintin franco belgian cel ink', svg: ICONS.comic },
    { name: 'Manga', category: 'Comic', tag: 'Screentone', keywords: 'anime japanese comic black white halftone', svg: ICONS.comic },
    { name: 'Noir Graphic', category: 'Comic', tag: 'Selective Pop', keywords: 'sin city noir monochrome selective red', svg: ICONS.comic },
    { name: 'Low Poly', category: 'Comic', tag: 'Triangular', keywords: 'triangle 3d mesh geometric polygon', svg: ICONS.poly },
    { name: 'Paper Cutout', category: 'Comic', tag: 'Layered Craft', keywords: 'papercraft shadow silhouette collage', svg: ICONS.woodblock },

    // Digital & Glitch
    { name: 'Chromatic', category: 'Digital', tag: 'Prism Bloom', keywords: 'neon glow cyberpunk rgb aberration', svg: ICONS.prism },
    { name: 'CRT Vapor', category: 'Digital', tag: 'Scan Glitch', keywords: 'vhs glitch vaporwave retro tv scanline', svg: ICONS.crt },
    { name: 'Synthwave', category: 'Digital', tag: '80s Neon', keywords: 'outrun retrowave neon magenta cyan', svg: ICONS.prism },
    { name: 'Pixel Art', category: 'Digital', tag: '16-Bit Retro', keywords: '8bit 16bit game sprite dither', svg: ICONS.pixel },
    { name: 'Thermal', category: 'Digital', tag: 'Heat Map', keywords: 'infrared predator thermal camera heat', svg: ICONS.prism },
    { name: 'Hologram', category: 'Digital', tag: 'Sci-Fi Beam', keywords: 'holo futuristic wireframe cyan projection', svg: ICONS.crt },

    // Photography & Analog Film
    { name: '35mm Film', category: 'Film', tag: 'Halation 800T', keywords: 'cinestill kodak analog cinema grain vintage', svg: ICONS.film },
    { name: 'Silver Gelatin', category: 'Film', tag: 'B&W Darkroom', keywords: 'black white monochrome ansel adams leica', svg: ICONS.film },
    { name: 'Sepia Tint', category: 'Film', tag: 'Archival 1900', keywords: 'vintage antique brown old photo', svg: ICONS.film },
    { name: 'Polaroid', category: 'Film', tag: 'Instant Warm', keywords: 'instant film sx70 nostalgia retro', svg: ICONS.film },
    { name: 'Duotone', category: 'Film', tag: 'Editorial Tone', keywords: 'spotify gradient two tone terracotta poster', svg: ICONS.riso },
    { name: 'Infrared', category: 'Film', tag: 'Aerochrome', keywords: 'kodak aerochrome false color crimson film', svg: ICONS.film }
  ]);

  const STYLE_NAMES = Object.freeze(STYLE_CATALOG.map((item) => item.name));
  const STYLE_META = Object.freeze(
    STYLE_CATALOG.reduce((acc, item) => {
      acc[item.name] = item;
      return acc;
    }, {})
  );

  function searchStyles(query, category, likedSet) {
    const q = (query || '').trim().toLowerCase();
    return STYLE_CATALOG.filter((item) => {
      if (category === 'Liked') {
        if (!likedSet || !likedSet.has(item.name)) {
          return false;
        }
      } else if (category && category !== 'All' && item.category !== category) {
        return false;
      }

      if (!q) {
        return true;
      }
      const haystack = `${item.name} ${item.tag} ${item.category} ${item.keywords}`.toLowerCase();
      return haystack.includes(q);
    });
  }

  function applyStyle(styleName, imageData) {
    const fn = filters[styleName] || filters[STYLE_NAMES[0]];
    return fn(imageData);
  }

  window.ArtStudio.CATEGORIES = CATEGORIES;
  window.ArtStudio.STYLE_CATALOG = STYLE_CATALOG;
  window.ArtStudio.STYLE_NAMES = STYLE_NAMES;
  window.ArtStudio.STYLE_META = STYLE_META;
  window.ArtStudio.searchStyles = searchStyles;
  window.ArtStudio.applyStyle = applyStyle;
})();