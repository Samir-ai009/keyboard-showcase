# NEON 75 — Interactive 3D Keyboard Showcase

Scroll-driven 3D product showcase for a fictional gasket-mount keyboard, built with Vite, React 19, TypeScript, Three.js and React Three Fiber.

## Features

- Fixed full-viewport WebGL canvas with six scroll chapters and alternating model/text layout
- Procedural 3D keyboard model (custom tapered keycaps, instanced switches, poron gaskets, brass weight, soft shadows)
- Interactive key presses via physical keyboard or mouse with real Topre Purple Hybrid sound recordings (MIT, Mechvibes)
- Live finish switcher: Graphite, Titanium, Stealth
- Self-hosted fonts and local audio — no external asset CDNs

## Commands

```bash
npm install
npm run dev      # local dev server
npm run build    # tsc -b && vite build -> dist/
npm run preview  # preview production build
```

## Sound credits

Real Topre Purple Hybrid recordings by Mechvibes (MIT License), sliced via OpenThock. See `public/sounds/CREDITS.txt`.
