# Parth Mandore — Multi-Theme Developer Portfolio

An interactive software engineering portfolio showcasing distributed systems, backend engineering, full-stack architecture, and applied AI across four switchable visual themes.

---

## Themes Overview

1. **Space (`?theme=space`)**: A 3D deep-space interactive journey powered by Three.js, custom GLSL shaders, and GSAP scroll choreography—featuring a gravitational singularity hero, a 7-planet solar system showcasing project dossiers, 7 scroll-navigable technology constellations, and a star-formed contact beacon nexus.
2. **Netflix Version (`?theme=netflix`)**: A self-contained streaming-inspired portfolio built with React 18, TypeScript, Tailwind CSS v4, Framer Motion, and Lenis smooth scrolling, embedded cleanly with synchronized cross-frame theme switching.
3. **Dark (`?theme=dark`)**: A developer-focused dark repository interface featuring responsive project showcase cards, categorized technical skills, and a direct contact section.
4. **Light (`?theme=light`)**: A high-contrast daytime portfolio variant sharing the repository interface structure with accessible light-mode styling.

---

## Key Features

- **Unified Theme Orchestrator**: Persistent client-side theme switching across **Space**, **Netflix Version**, **Dark**, and **Light** (`localStorage` + URL `?theme=` sync), plus standalone entry points under `themes/`.
- **Master Scroll Spine (`master-journey-controller.js`)**: Continuous scroll-linked camera and HUD synchronization across the black hole hero, planetary waypoints, sky map, technology constellations, and final contact view.
- **Interactive 3D Solar System & Dossiers**: 7 textured planetary project encounters (`RepoMentor AI`, `GymBuddy AI Trainer`, `Career AI Platform`, `MindPulse AI`, `Spotify Web Player`, `URL Shortener Service`, `Gyan`) with multi-screen architecture modals.
- **Technology Constellations (`technology-constellation.js`)**: 39 technologies organized across 7 interactive star constellations with zoomed star inspection.
- **Responsive Design & Privacy Controls**: Supports desktop, laptop, and mobile viewports with an optional analytics/storage consent banner and dedicated `404.html` fallback.

---

## Project Structure

```text
grand-unified-portfolio-space-journey/
├── index.html                        # Unified entry point with theme orchestrator
├── style.css                         # Global stylesheet & theme CSS imports
├── script.js                         # Theme manager, privacy controls & core UI logic
├── 404.html                          # Custom error fallback page
├── netlify.toml                      # Netlify build, CSP, and cache headers config
├── _headers                          # Static security and caching headers
├── robots.txt                        # Search crawler rules
├── sitemap.xml                       # Sitemap index
├── site.webmanifest                  # Web app manifest
├── LICENSE                           # MIT License
├── README.md                         # Project documentation
├── favicon.ico / favicon.svg / *.png # Site icons & Apple touch icon
│
├── themes/
│   ├── dark/
│   │   ├── index.html                # Standalone Dark theme entry point
│   │   ├── css/github-classic.css    # GitHub Classic Light/Dark styles
│   │   └── js/github-classic.js      # Project showcase, tabs & form logic
│   ├── light/
│   │   ├── index.html                # Standalone Light theme entry point
│   │   ├── css/github-classic.css
│   │   └── js/github-classic.js
│   ├── space/
│   │   ├── index.html                # Redirect entry for Space theme
│   │   ├── css/space-cinematic.css   # Space UI, HUD, and layout styles
│   │   ├── galaxy-journey/           # 3D solar system, constellations & journey engines
│   │   └── assets/textures/          # Planetary/celestial textures & CREDITS.md
│   └── netflix/
│       ├── index.html                # Production streaming bundle entry point
│       ├── index.dev.html            # Vite HTML entry template for development
│       ├── package.json              # React/Vite dependencies and build scripts
│       ├── vite.config.ts            # Vite + React + Tailwind configuration
│       ├── tsconfig*.json            # TypeScript configuration
│       ├── src/                      # React/TypeScript components, hooks & portfolio data
│       ├── public/                   # Source public static assets
│       ├── scripts/build-images.mjs  # Portrait WebP & Open Graph image generator
│       └── assets/                   # Built production assets & media
│
├── shared/
│   └── assets/                       # Shared project thumbnails, portraits, OG image & CV PDF
│
└── vendor/                           # Vendored client libraries (Three.js, GSAP, ScrollTrigger)
```

---

## How to Run Locally

### Static Preview (All Themes)

The unified portfolio and all four themes run from pre-built static assets without requiring a runtime server framework. Serve the repository root using any static HTTP server:

```bash
# Python 3
python -m http.server

# Node.js
npx serve .
```

Then open the URL printed in your terminal to launch the unified portfolio, or open any standalone entry path directly (`/themes/dark/`, `/themes/light/`, `/themes/space/`, `/themes/netflix/`).

### Rebuilding the Streaming (`netflix`) React Theme (Optional)

If you modify files inside `themes/netflix/src/`:

```bash
cd themes/netflix
npm install
npm run dev       # Start Vite dev server (uses index.dev.html)
```

To build the production bundle served by the unified iframe (`npm run build` compiles from `index.html` into `dist/`):

```bash
cd themes/netflix
cp index.dev.html index.html
npm run build
cp -r dist/* .
rm -rf dist
```

---

## Technology Stack

- **Core & Space Experience**: HTML5, CSS3, Vanilla JavaScript, Three.js (`r128`), custom GLSL shaders, GSAP & ScrollTrigger
- **Streaming Experience (`themes/netflix`)**: React 18, TypeScript, Vite 6, Tailwind CSS v4, Framer Motion, Lenis
- **Hosting & Tooling**: Static HTML/CSS/JS compatible with Netlify and GitHub Pages (`netlify.toml`, `_headers`, `site.webmanifest`)

---

## License

Licensed under the [MIT License](LICENSE).
