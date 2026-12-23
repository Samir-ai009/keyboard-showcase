# Keyboard showcase — agent rules

Stack: Vite 8.4.5 + React 19.3 + TypeScript ~7.1 + three 0.188 / @react-three/fiber 9.8.2 / drei 10.7.9 / @react-three/postprocessing 3.2.2.
Build: `npm run build` (= `tsc -b && vite build`). Dev server: `http://localhost:5178/` — it binds `[::1]` only, so `127.0.0.1:5178` returns nothing.

## Writing files (these caused two hangs and a broken build)

Shell commands run through **PowerShell**, not bash. Therefore:

- Never write source files with redirection or echo: `>`, `>>`, `echo.`, `Out-File`, `Set-Content`, `new-item`. PowerShell emits **UTF-16LE with BOM**, which corrupts `.ts`/`.tsx`/`.css`/`.py` sources.
- Never use bash heredocs (`cat > f << 'EOF'`) — PowerShell throws a `ParseException` and the file ends up empty.
- Never `Remove-Item` a source file and then patch it. Never round-trip source through base64 + `certutil -decode`; it truncates silently.
- Use the file-writing tool for **whole files**. If the file has no content you can match against, do not use `apply_patch` Update mode — writing the entire file instead is what avoids the infinite-patch hang.
- Output must be UTF-8 without BOM.

## After every edit

1. `npx tsc -b` and read the real exit status.
2. Confirm the file is not truncated: check byte size and that the expected `export` statements are present.
3. Only then report success. Never claim a file is fixed from the exit code of the write command alone.

## Design work

`DESIGN_BRIEF.md` in this directory is the source of truth for the scroll-driven 3D rebuild: architecture, chapters, tokens, required devices. Read it before touching `src/App.tsx` or `src/index.css`, and implement one chapter per turn.

## Stop condition

`src/components/Keyboard3D.tsx` must export `KeyboardScene`, `KeyboardCase`, `Keycap`, `Spacebar` (~383 lines / 11.2 kB). A known-good copy is at `C:\Users\samir\.cline\Keyboard3D.recovered.tsx` — restore it with `Copy-Item` rather than regenerating the component. If the same file needs repairing twice, stop and report the blocker instead of trying a third method.
