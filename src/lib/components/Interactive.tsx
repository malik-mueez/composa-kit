import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { useTr } from "../utils/i18n";

const reduced = () => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ───────────────────────── Before / after ───────────────────────── */

export interface BeforeAfterProps {
  before: string;
  after: string;
  /** Describes the picture, e.g. "Living room". */
  alt: string;
  beforeLabel?: string;
  afterLabel?: string;
  /** Starting split, 0–100. */
  initial?: number;
  className?: string;
}

/** Two pictures on top of each other with a handle to drag between them. The slider is a real range input,
 *  so arrow keys, Home and End work too. */
export function BeforeAfter({ before, after, alt, beforeLabel = "Before", afterLabel = "After", initial = 50, className }: BeforeAfterProps) {
  const tr = useTr();
  const [x, setX] = useState(initial);
  const tag = "pointer-events-none absolute top-3 rounded-full bg-black/60 px-2.5 py-1 text-xs font-medium text-white backdrop-blur";
  return (
    <div dir="ltr" className={cn("relative overflow-hidden rounded-[var(--ui-radius-card)] select-none", className)}>
      <img src={after} alt={`${alt}, ${afterLabel.toLowerCase()}`} className="block w-full" draggable={false} />
      <img src={before} alt={`${alt}, ${beforeLabel.toLowerCase()}`} draggable={false} className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - x}% 0 0)` }} />
      <span className={cn(tag, "left-3")} style={{ opacity: x > 12 ? 1 : 0 }}>{tr(beforeLabel)}</span>
      <span className={cn(tag, "right-3")} style={{ opacity: x < 88 ? 1 : 0 }}>{tr(afterLabel)}</span>
      <span aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_8px_rgba(0,0,0,.4)]" style={{ left: `${x}%` }}>
        <span className="absolute top-1/2 left-1/2 grid size-10 -translate-1/2 place-items-center rounded-full bg-white text-zinc-900 shadow-lg">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6-6 6 6 6M15 6l6 6-6 6" /></svg>
        </span>
      </span>
      <input type="range" min={0} max={100} step={0.5} value={x} onChange={(e) => setX(Number(e.target.value))} aria-label={`${beforeLabel} and ${afterLabel}: share showing ${beforeLabel.toLowerCase()}`} aria-valuetext={`${Math.round(x)}% ${beforeLabel.toLowerCase()}`}
        className="peer absolute inset-0 size-full cursor-ew-resize opacity-0" />
      <span aria-hidden className="pointer-events-none absolute inset-0 rounded-[var(--ui-radius-card)] ring-primary ring-inset peer-focus-visible:ring-4" />
    </div>
  );
}

/* ───────────────────────── Dock ───────────────────────── */

export interface DockItem { id: string; label: string; icon: ReactNode; onClick?: () => void; href?: string; active?: boolean }
export interface DockProps {
  items: DockItem[];
  /** How much the icon under the pointer grows (1 = not at all). */
  magnify?: number;
  /** Icon size in px. */
  size?: number;
  className?: string;
}

/** A row of app icons that grow as the pointer passes over them, with a label above the one in focus.
 *  No growth when the user prefers reduced motion. */
export function Dock({ items, magnify = 1.7, size = 44, className }: DockProps) {
  const refs = useRef<(HTMLElement | null)[]>([]);
  const [scale, setScale] = useState<number[]>([]);
  const move = (x: number) => {
    if (reduced()) return;
    setScale(refs.current.map((el) => { if (!el) return 1; const r = el.getBoundingClientRect(); const d = Math.abs(x - (r.left + r.width / 2)); return 1 + (magnify - 1) * Math.max(0, 1 - d / (size * 2.5)); }));
  };
  return (
    <nav aria-label="Dock" onPointerMove={(e) => e.pointerType === "mouse" && move(e.clientX)} onPointerLeave={() => setScale([])}
      className={cn("mx-auto flex w-fit max-w-full items-end gap-2 rounded-2xl border border-white/20 bg-white/60 px-3 pt-2 pb-2 shadow-xl backdrop-blur-xl dark:bg-zinc-900/60", className)}>
      {items.map((it, i) => {
        const s = scale[i] ?? 1;
        const body = (
          <>
            <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 rounded-md bg-zinc-900 px-2 py-1 text-xs whitespace-nowrap text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">{it.label}</span>
            <span className="absolute inset-0 grid place-items-center rounded-xl bg-[var(--ui-surface)] text-[var(--ui-heading)] shadow-sm [&>svg]:size-1/2">{it.icon}</span>
            {it.active && <span aria-hidden className="absolute -bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full bg-[var(--ui-heading)]" />}
          </>
        );
        const props = {
          ref: (el: HTMLElement | null) => { refs.current[i] = el; },
          "aria-label": it.label, "aria-current": it.active ? ("page" as const) : undefined,
          className: "group relative block min-w-0 shrink rounded-xl outline-none transition-[width] duration-100 ease-out focus-visible:ring-2 focus-visible:ring-primary motion-reduce:transition-none",
          style: { width: size * s, aspectRatio: "1" },
        };
        return it.href ? <a key={it.id} href={it.href} onClick={it.onClick} {...props}>{body}</a> : <button key={it.id} type="button" onClick={it.onClick} {...props}>{body}</button>;
      })}
    </nav>
  );
}

/* ───────────────────────── Stories ───────────────────────── */

export interface StorySlide { src?: string; text?: string; background?: string; /** Seconds. Default 5. */ duration?: number }
export interface Story { id: string; author: string; avatar?: string; time?: string; slides: StorySlide[] }
export interface StoryViewerProps { stories: Story[]; className?: string }

/** Full-height stories with progress bars. Tap the right side (or →) for next, the left side (or ←) for
 *  back, hold or press Space to pause. Starts paused when the user prefers reduced motion. */
export function StoryViewer({ stories, className }: StoryViewerProps) {
  const tr = useTr();
  const [pos, setPos] = useState({ s: 0, i: 0 });
  const [t, setT] = useState(0);
  const [paused, setPaused] = useState(reduced);
  const [held, setHeld] = useState(false);
  const story = stories[pos.s], slide = story?.slides[pos.i];
  const step = (d: 1 | -1) => {
    setT(0);
    setPos(({ s, i }) => {
      if (d === 1) return i < stories[s].slides.length - 1 ? { s, i: i + 1 } : s < stories.length - 1 ? { s: s + 1, i: 0 } : { s, i };
      return i > 0 ? { s, i: i - 1 } : s > 0 ? { s: s - 1, i: stories[s - 1].slides.length - 1 } : { s, i };
    });
  };
  const last = pos.s === stories.length - 1 && pos.i === (story?.slides.length ?? 1) - 1;
  useEffect(() => {
    if (paused || held || !slide) return;
    const ms = (slide.duration ?? 5) * 1000;
    const id = setInterval(() => setT((x) => Math.min(1, x + 100 / ms)), 100);
    return () => clearInterval(id);
  }, [paused, held, slide]);
  useEffect(() => { if (t < 1) return; if (last) setPaused(true); else step(1); }, [t, last]);

  if (!story || !slide) return null;
  const onKey = (e: KeyboardEvent) => {
    const rtl = getComputedStyle(e.currentTarget).direction === "rtl";
    if (e.key === "ArrowRight") { e.preventDefault(); step(rtl ? -1 : 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); step(rtl ? 1 : -1); }
    else if (e.key === " ") { e.preventDefault(); setPaused((p) => !p); }
  };
  return (
    <div className={cn("flex flex-col gap-3 font-sans", className)}>
      <ul className="flex gap-3 overflow-x-auto px-1 pb-1" aria-label={tr("Stories")}>
        {stories.map((st, k) => (
          <li key={st.id}>
            <button type="button" onClick={() => { setPos({ s: k, i: 0 }); setT(0); }} aria-current={k === pos.s || undefined} className="flex w-16 flex-col items-center gap-1 text-xs text-[var(--ui-text-secondary)]">
              <span className={cn("grid size-14 place-items-center rounded-full p-0.5", k === pos.s ? "bg-gradient-to-tr from-amber-400 via-rose-500 to-fuchsia-600" : "bg-[var(--ui-border)]")}>
                <span className="grid size-full place-items-center overflow-hidden rounded-full border-2 border-[var(--ui-surface)] bg-primary/15 text-sm font-semibold text-primary">
                  {st.avatar ? <img src={st.avatar} alt="" className="size-full object-cover" /> : st.author.split(" ").map((w) => w[0]).join("").slice(0, 2)}
                </span>
              </span>
              <span className="w-full truncate text-center">{st.author}</span>
            </button>
          </li>
        ))}
      </ul>
      <div role="region" aria-roledescription="story" aria-label={`${story.author}, ${pos.i + 1} of ${story.slides.length}`} tabIndex={0} onKeyDown={onKey}
        className="relative mx-auto aspect-[9/16] w-full max-w-xs overflow-hidden rounded-2xl bg-zinc-900 text-white outline-none focus-visible:ring-2 focus-visible:ring-primary"
        style={{ background: slide.background }}>
        {slide.src && <img src={slide.src} alt={slide.text ?? ""} className="absolute inset-0 size-full object-cover" draggable={false} />}
        {slide.text && <p className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center font-display text-2xl leading-tight font-semibold [text-shadow:0_2px_12px_rgba(0,0,0,.5)]">{slide.text}</p>}
        <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/60 to-transparent p-3">
          <div className="flex gap-1" aria-hidden>
            {story.slides.map((_, k) => (
              <span key={k} className="h-0.5 flex-1 overflow-hidden rounded-full bg-white/35">
                <span className="block h-full bg-white" style={{ width: `${(k < pos.i ? 1 : k === pos.i ? t : 0) * 100}%` }} />
              </span>
            ))}
          </div>
          <div className="mt-2.5 flex items-center gap-2 text-sm">
            <b className="font-semibold">{story.author}</b>{story.time && <span className="text-white/70">{story.time}</span>}
            <button type="button" onClick={() => setPaused((p) => !p)} aria-label={tr(paused ? "Play" : "Pause")} className="ms-auto grid size-8 place-items-center rounded-full hover:bg-white/15">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden><path d={paused ? "M8 5v14l11-7z" : "M6 5h4v14H6zM14 5h4v14h-4z"} /></svg>
            </button>
          </div>
        </div>
        <button type="button" aria-label={tr("Previous")} onClick={() => step(-1)} onPointerDown={() => setHeld(true)} onPointerUp={() => setHeld(false)} onPointerLeave={() => setHeld(false)} className="absolute start-0 top-16 bottom-0 w-1/3" />
        <button type="button" aria-label={tr("Next")} onClick={() => step(1)} onPointerDown={() => setHeld(true)} onPointerUp={() => setHeld(false)} onPointerLeave={() => setHeld(false)} className="absolute end-0 top-16 bottom-0 w-2/3" />
      </div>
    </div>
  );
}
