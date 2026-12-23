# Design brief — NEON 75 as a scroll-driven 3D experience

Reference quality target: a fixed full-viewport 3D scene with the copy laid over it,
chaptered by scroll. The reference site's content and model are NOT to be copied —
only the design language (grid, typography scale, edge labels, chapter system).

## Architecture (mandatory)

- One fixed full-viewport canvas: `position: fixed; inset: 0;` and a single `<Canvas>`
  instance for the whole page. Never create a second Canvas.
- One tall scroll track, roughly 6000px, divided into 6 named chapters.
  Chapter index and chapter-local progress come from scroll position,
  not from IntersectionObserver.
- Content is absolutely positioned overlay on top of the canvas.
  No opaque background panels over the canvas area. If a block needs separation,
  use a hairline border or a scrim with low alpha, never a solid `background`.
- Camera rig: per-chapter target position and lookAt, interpolated with damping.
  Model: per-chapter rotation plus an explode/separate offset.
- The keyboard model stays PROCEDURAL three.js primitives.
  No `.glb`, no external asset hosts, no CDN environment maps
  (in particular: no `<Environment preset=...>`, which fetches from a CDN).

## Chapters

1. `hero` — the assembled keyboard, slow idle rotation, outline headline.
2. `core` — camera moves to the PCB plate, keycaps lift slightly.
3. `cooling` — case tilts to show the interior, foam and weights visible.
4. `finishes` — the shell faces the camera, material switcher is live.
5. `numbers` — keyboard shrinks to the corner, spec table takes the frame.
6. `cta` — keyboard returns centered, form and closing statement.

## Tokens

- Background `#090B09`, text `#F2F4EF`, accent `#8FE000`,
  hairline `rgba(242,244,239,0.12)`.
- `Syne Variable` — display headings. `Manrope Variable` — body.
  `IBM Plex Mono` — labels, numbers, edge text.
  All three are open licensed and must be self-hosted as woff2 in `src/assets/fonts`.
  No Google Fonts runtime requests.
- Background decoration: concentric circles, 1px stroke, opacity 0.06.
- Type scale: hero heading between `clamp(4rem, 12vw, 11rem)`, body `1.05rem`,
  mono labels `0.7rem` with `letter-spacing: 0.14em` and uppercase.

## Signature devices (all required)

1. Hero headline where the last word is outline only:
   `color: transparent; -webkit-text-stroke: 1px var(--text);`
2. Mono edge labels pinned to all four viewport edges, and the chapter number
   inside a 28px circle next to the chapter title.
3. Top scroll-progress bar, 2px, accent color, driven by the same scroll value.
4. `PAUSE` toggle that stops the idle auto-rotation without stopping scroll motion.
5. Right-edge vertical chapter indicator `01..06`, active one filled, others hairline.
6. Live material switcher: three finishes (`Graphite`, `Titanium`, `Stealth`),
  each changing the real mesh material and metalness/roughness, with a readout
  `LIVE MATERIAL / <name> / 0n`.

## Sections after the experience

marquee strip, performance block, comparison table across three generations
of the board, specifications, inquiry form, final CTA.

## Process rules

- Implement ONE chapter per turn. After it: run `npm run build`, report PASS or FAIL,
  then STOP and wait for the next instruction.
- Do not modify `src/components/Keyboard3D.tsx` beyond the chapter rig you were given.
- If `apply_patch` reports a hunk mismatch twice, stop and say so.
  Do not switch to `sed`, `python`, `certutil` or base64 to force the change.
- Never write files with PowerShell redirection (`>`, `Out-File`, `Set-Content`) —
  it produces UTF-16. Use `apply_patch` or the file-write tools.
- Do not run `taskkill /IM node.exe`. The dev server is not yours to kill.
- After every edit: `npm run build` must pass before you describe the result.
