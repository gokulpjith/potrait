# Art Studio: World Art Image-to-Art Editor

A single-page browser art studio offering **42 world art styles across 7 artistic traditions** — built with HTML, CSS, vanilla JavaScript, and the Canvas API with zero dependencies or build step.

## Features
- **42 World Art Styles across 7 Traditions**:
  - **Drawing & Ink**: `Color Dodge`, `Charcoal`, `Crosshatch`, `Sumi-e`, `Red Chalk`, `Blueprint`
  - **Painting & Fine Art**: `Impasto`, `Aquarelle`, `Impressionism`, `Pointillism`, `Gouache`, `Fresco`, `Chiaroscuro`
  - **Printmaking & Graphic**: `Risograph`, `Woodcut`, `Pop Halftone`, `Ukiyo-e`, `Bauhaus`, `ASCII Print`
  - **Mosaic, Glass & Craft**: `Voronoi`, `Stained Glass`, `Cubism`, `Byzantine`, `Tapestry`, `Azulejo`
  - **Illustration & Comic**: `Ligne Claire`, `Manga`, `Noir Graphic`, `Low Poly`, `Paper Cutout`
  - **Digital & Glitch**: `Chromatic`, `CRT Vapor`, `Synthwave`, `Pixel Art`, `Thermal`, `Hologram`
  - **Photography & Analog Film**: `35mm Film`, `Silver Gelatin`, `Sepia Tint`, `Polaroid`, `Duotone`, `Infrared`
- **Search, Category Filtering & Liked Collection**: Live keyword search (by style name, medium, region, or era), tradition tabs, and persistent `♥ Liked` favorites stored locally in `localStorage`.
- **Three-Color Earthy Atelier UI**: Charred Umber (`#16120f`), Terracotta Clay (`#c86d42`), and Raw Bone Parchment (`#efe4d2`) with opening pigment curtain (`#studio-loader`), 3D Gyro Cards, liquid gooey processing overlay, and glowing controls.

## Run
Open `index.html` directly in a modern browser, or start a local static server:
```bash
npm start
```

## Privacy
All image processing and liked-style preferences stay locally in your browser. Photos are never uploaded to any server.