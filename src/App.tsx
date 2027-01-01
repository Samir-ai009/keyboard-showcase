import { useCallback, useEffect, useRef, useState } from "react";
import { Experience, type ChapterState, type Finish } from "./components/Experience";
import { playBottomOut } from "./lib/sound";
import "./index.css";

const KEY_MAP: Record<string, string> = {
  " ": "SPACE",
  Control: "Ctrl",
  Meta: "Win",
  Shift: "Shift",
  Alt: "Alt",
  CapsLock: "Caps",
  Enter: "Enter",
  Backspace: "Backspace",
  Tab: "Tab",
  Escape: "`",
};

const CHAPTERS = [
  { n: "01", tag: "ACOUSTICS", title: ["SOUND", "LIKE", "NOTHING"], sub: "SECONDS" },
  { n: "02", tag: "GASKET MOUNT", title: ["A NEW", "PLATE."], sub: "" },
  { n: "03", tag: "MASS", title: ["HEAVIER", "THAN IT", "LOOKS."], sub: "" },
  { n: "04", tag: "FINISHES", title: ["YOUR", "SIGNATURE."], sub: "" },
  { n: "05", tag: "SPECIFICATIONS", title: ["THE", "NUMBERS."], sub: "" },
  { n: "06", tag: "ORDER", title: ["TYPE", "YOURSELF."], sub: "" },
];

const FINISH_LIST: { id: Finish; name: string; note: string }[] = [
  { id: "carbon", name: "Carbon", note: "Anodised 6063, matte" },
  { id: "frost", name: "Frost", note: "Bead-blasted silver, cool sheen" },
  { id: "onyx", name: "Onyx", note: "Ceramic coat, zero glare" },
];

const SPECS: [string, string][] = [
  ["Layout", "60% compact · 60 keys"],
  ["Case", "CNC 6063 aluminium, 1.8 kg"],
  ["Mount", "Gasket, 24 poron"],
  ["Plate", "FR4 / aluminium / POM"],
  ["PCB", "Hot-swap, south-facing"],
  ["Sound foam", "Poron + IXPE layers"],
  ["Connection", "USB-C · BT 5.0 · 2.4 GHz"],
  ["Battery", "4000 mAh"],
  ["Polling", "1000 Hz wired"],
];

const COMPARE: [string, string, string, string][] = [
  ["Mount system", "Gasket, 24 poron", "Integrated tray", "Top mount"],
  ["Case mass", "1.8 kg", "0.9 kg", "0.6 kg"],
  ["Sound profile", "Deep, marbly", "Sharp, clacky", "High, pingy"],
  ["Plate options", "3 materials", "1 material", "1 material"],
  ["Hot-swap", "Standard", "Solder only", "Solder only"],
];

export default function App() {
  const [chapter, setChapter] = useState(0);
  const [finish, setFinish] = useState<Finish>("carbon");
  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [sent, setSent] = useState(false);
  const soundRef = useRef(soundOn);
  const state = useRef<ChapterState>({
    progress: 0,
    local: 0,
    index: 0,
    paused: false,
    pressSeq: 0,
    pressKey: "",
  });
  const bar = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const hud = useRef<HTMLDivElement>(null);

  useEffect(() => {
    state.current.paused = paused;
  }, [paused]);

  useEffect(() => {
    soundRef.current = soundOn;
  }, [soundOn]);

  const triggerKey = useCallback((legend: string, sound: boolean) => {
    state.current.pressKey = legend === "SPACE" ? "SPACE" : legend;
    state.current.pressSeq += 1;
    playBottomOut(legend === "SPACE", sound && soundRef.current);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA" || t.isContentEditable)) return;
      if (e.repeat || e.ctrlKey || e.metaKey) return;
      const legend = e.key === " " ? "SPACE" : e.key.length === 1 ? e.key.toUpperCase() : (KEY_MAP[e.key] ?? "");
      if (!legend) return;
      if (e.key === " ") e.preventDefault();
      triggerKey(legend, true);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [triggerKey]);

  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>(".block > *, .final > *"));
    els.forEach((el) => el.classList.add("reveal"));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          e.target.classList.add("in");
          io.unobserve(e.target);
        });
      },
      { rootMargin: "0px 0px -12% 0px", threshold: 0.15 },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    let raf = 0;
    const inners = Array.from(document.querySelectorAll<HTMLElement>(".chapter-inner"));
    const ease = (k: number) => k * k * (3 - 2 * k);
    const read = () => {
      raf = 0;
      const el = track.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const span = el.offsetHeight - window.innerHeight;
      const scrolled = Math.min(Math.max(-rect.top, 0), span);
      const progress = span > 0 ? scrolled / span : 0;
      const raw = Math.min(scrolled / window.innerHeight, CHAPTERS.length);
      const index = Math.min(Math.floor(raw), CHAPTERS.length - 1);
      const local = Math.min(raw - index, 1);
      state.current.progress = progress;
      state.current.index = index;
      state.current.local = local;
      if (bar.current) bar.current.style.transform = `scaleX(${progress})`;
      const fade = 1 - Math.min(Math.max((progress - 0.93) / 0.07, 0), 1);
      if (layer.current) layer.current.style.opacity = fade.toFixed(3);
      if (hud.current) hud.current.style.opacity = fade.toFixed(3);
      inners.forEach((inner, i) => {
        const d = raw - i;
        const enterT = Math.max(0, Math.min((d + 0.34) / 0.32, 1));
        const exitT = Math.max(0, Math.min((0.98 - d) / 0.32, 1));
        const s = ease(Math.min(enterT, exitT));
        const dir = i % 2 === 0 ? -1 : 1;
        const x = dir * (1 - s) * 76;
        inner.style.opacity = s.toFixed(3);
        inner.style.transform = `translate3d(${x.toFixed(1)}px, ${((1 - s) * 18).toFixed(1)}px, 0)`;
        inner.dataset.on = s > 0.6 ? "true" : "false";
        inner.style.visibility = s > 0.05 ? "visible" : "hidden";
      });
      setChapter((c) => (c === index ? c : index));
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const active = CHAPTERS[chapter];

  return (
    <div className="site">
      <div className="page-progress" ref={bar} />

      <header className="top">
        <div className="brand">
          <span className="mark">N75</span>
          <span className="brand-a">NEON</span>
          <span className="brand-b">75</span>
        </div>
        <nav className="nav">
          <a href="#ch-1">Acoustics</a>
          <a href="#ch-3">Mass</a>
          <a href="#ch-4">Finishes</a>
          <a href="#ch-5">Specs</a>
        </nav>
        <div className="top-right">
          <span className="mono dim">GASKET / 2026</span>
          <button
            className="pause"
            aria-pressed={soundOn}
            onClick={() => setSoundOn((s) => !s)}
          >
            <span className="pause-dot" data-on={soundOn} />
            {soundOn ? "SOUND ON" : "SOUND OFF"}
          </button>
          <button className="pause" onClick={() => setPaused((p) => !p)}>
            <span className="pause-dot" data-on={!paused} />
            {paused ? "RESUME" : "PAUSE"}
          </button>
        </div>
      </header>

      <div className="experience" ref={track}>
        <div className="canvas-layer" ref={layer}>
          <Experience
            state={state}
            finish={finish}
            onKeyPress={(legend) => triggerKey(legend, true)}
          />
        </div>

        <div className="hud" ref={hud}>
          <span className="edge ml">{active.tag}</span>
          <span className="edge tr">
            {active.n} / {String(CHAPTERS.length).padStart(2, "0")}
          </span>
          <span className="edge bl">RUN 04 / 250 BOARDS</span>
          <span className="edge br">SCROLL / ROTATE / DISCOVER</span>
          <div className="chapter-rail">
            {CHAPTERS.map((c, i) => (
              <span key={c.n} className="tick" data-on={i === chapter}>
                {c.n}
              </span>
            ))}
          </div>
          <div className="live">
            <span className="live-dot" />
            <span className="mono live-label">LIVE MATERIAL</span>
            <span className="mono dim">{finish.toUpperCase()} / {String(FINISH_LIST.findIndex((f) => f.id === finish) + 1).padStart(2, "0")}</span>
          </div>
        </div>

        {CHAPTERS.map((c, i) => (
          <section
            className="chapter"
            id={`ch-${i + 1}`}
            key={c.n}
            data-active={i === chapter}
            data-side={i % 2 === 0 ? "left" : "right"}
          >
            <div className="chapter-inner">
              <div className="chapter-head">
                <span className="circle">{c.n}</span>
                <span className="mono">{c.tag}</span>
              </div>
              <h2 className="display">
                {c.title.map((word, wi) => (
                  <span
                    key={word}
                    className={wi === c.title.length - 1 && c.sub ? "outline" : undefined}
                  >
                    {word}
                    {wi === c.title.length - 1 && c.sub ? ` ${c.sub}` : ""}
                    {wi < c.title.length - 1 ? <br /> : null}
                  </span>
                ))}
              </h2>

              {i === 0 && (
                <>
                  <p className="lede">
                    Sixty keys on a gasket-mounted aluminium slab, tuned by three layers of foam
                    until it stops sounding like a keyboard and starts sounding like a decision.
                  </p>
                  <span className="mono type-hint">
                    <span className="hint-desktop">TYPE ON YOUR KEYBOARD OR CLICK A KEY — LIVE SOUND</span>
                    <span className="hint-touch">TAP A KEY — LIVE SOUND</span>
                  </span>
                </>
              )}
              {i === 1 && (
                <p className="lede">
                  The plate floats on twenty-four poron strips. Nothing is screwed to the case, so
                  the whole deck moves as one piece and the bottom-out lands flat.
                </p>
              )}
              {i === 2 && (
                <p className="lede">
                  One point eight kilos of 6063, machined from billet, with a machined weight under
                  the PCB. It does not slide when you type hard on it.
                </p>
              )}
              {i === 3 && (
                <div className="finishes">
                  {FINISH_LIST.map((f, fi) => (
                    <button
                      key={f.id}
                      className="finish"
                      data-on={f.id === finish}
                      onClick={() => setFinish(f.id)}
                    >
                      <span className="finish-dot" />
                      <span className="finish-name">{f.name}</span>
                      <span className="finish-note mono">{f.note}</span>
                      <span className="finish-idx mono">{String(fi + 1).padStart(2, "0")}</span>
                    </button>
                  ))}
                  <p className="current mono">
                    CURRENT CONFIGURATION
                    <strong>{FINISH_LIST.find((f) => f.id === finish)?.name}</strong>
                  </p>
                </div>
              )}
              {i === 4 && (
                <table className="mini">
                  <tbody>
                    {SPECS.slice(0, 5).map(([k, v]) => (
                      <tr key={k}>
                        <th className="mono">{k}</th>
                        <td>{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              {i === 5 && (
                <p className="lede">
                  Three finishes, five keycap profiles, one board. Tell us how you type and we will
                  build it before the next run closes.
                </p>
              )}
            </div>
          </section>
        ))}
      </div>

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {Array.from({ length: 6 }).map((_, i) => (
            <span key={i} className="mono">
              NEON 75 · GASKET MOUNT · CNC ALUMINIUM · HOT-SWAP · PORON FOAM ·
            </span>
          ))}
        </div>
      </div>

      <section className="block">
        <span className="mono kicker">02 / ACOUSTIC PROFILE</span>
        <h3 className="block-title">Measured, not described.</h3>
        <div className="grid3">
          {[
            ["Deep", "180–320 Hz", "The dominant band. Marbled, not hollow."],
            ["Flat", "< 3 dB", "Variation across the board edge to edge."],
            ["Clean", "> 2 kHz", "No ping. The plate is damped, not braced."],
          ].map(([a, b, c]) => (
            <div className="cell" key={a}>
              <span className="cell-big">{a}</span>
              <span className="mono cell-mid">{b}</span>
              <p>{c}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="block">
        <span className="mono kicker">03 / AGAINST THE ALTERNATIVE</span>
        <h3 className="block-title">Three ways to build the same thing.</h3>
        <span className="mono swipe-hint" aria-hidden="true">SWIPE TABLE →</span>
        <div className="compare-scroll">
          <table className="compare">
            <thead>
              <tr>
                <th className="mono">&nbsp;</th>
                <th className="mono">NEON 75</th>
                <th className="mono">TRAY MOUNT</th>
                <th className="mono">TOP MOUNT</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map((row) => (
                <tr key={row[0]}>
                  <th className="mono">{row[0]}</th>
                  <td className="win">{row[1]}</td>
                  <td>{row[2]}</td>
                  <td>{row[3]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="block">
        <span className="mono kicker">04 / SPECIFICATION</span>
        <h3 className="block-title">Everything else.</h3>
        <dl className="specs">
          {SPECS.map(([k, v]) => (
            <div className="spec-row" key={k}>
              <dt className="mono">{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="block inquiry">
        <span className="mono kicker">05 / RESERVE</span>
        <h3 className="block-title">Build yours.</h3>
        {sent ? (
          <p className="lede">Received. We reply with a build sheet within two working days.</p>
        ) : (
          <form
            className="form"
            onSubmit={(e) => {
              e.preventDefault();
              setSent(true);
            }}
          >
            <label>
              <span className="mono">NAME</span>
              <input required name="name" autoComplete="name" />
            </label>
            <label>
              <span className="mono">EMAIL</span>
              <input required type="email" name="email" autoComplete="email" />
            </label>
            <label>
              <span className="mono">FINISH</span>
              <select name="finish" defaultValue="carbon">
                {FINISH_LIST.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="submit" type="submit">
              Reserve a slot
            </button>
          </form>
        )}
      </section>

      <footer className="final">
        <h2 className="display">
          GO <span className="outline">BEYOND THE KEYSTROKE.</span>
        </h2>
        <div className="final-row mono">
          <span>NEON 75 / 2026</span>
          <span>MADE IN SMALL RUNS</span>
          <span>© 2026</span>
        </div>
      </footer>
    </div>
  );
}
