import { useEffect, useId, useLayoutEffect, useRef, useState, type PointerEvent } from "react";
import { Tr, useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

type Point = [number, number, number]; // x, y, pressure
export interface SignaturePadProps {
  /** Called after every stroke with a PNG data URL, or null when cleared */
  onChange?: (dataUrl: string | null) => void;
  label?: string;
  hint?: string;
  error?: string;
  height?: number;
  /** Ink colour; default follows the text colour (dark ink on light, light ink on dark) */
  penColor?: string;
  /** Line width in px at normal pressure */
  penWidth?: number;
  placeholder?: string;
  /** Let people type their name instead of drawing (keyboard and screen-reader friendly) */
  allowTyped?: boolean;
  /** Font used for the typed signature */
  typedFont?: string;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  className?: string;
}

/** Draw a signature with mouse, finger or pen, or type it. Undo, clear, high-DPI sharp, PNG out. */
export function SignaturePad({ onChange, label = "Signature", hint, error, height = 180, penColor, penWidth = 2.5, placeholder = "Sign here", allowTyped = true, typedFont = '"Segoe Script", "Brush Script MT", "Snell Roundhand", cursive', disabled, required, id, className }: SignaturePadProps) {
  const tr = useTr(); label = tr(label); placeholder = tr(placeholder);
  const auto = useId();
  const fid = id ?? auto;
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const drawing = useRef<Point[] | null>(null);
  const [count, setCount] = useState(0);
  const [mode, setMode] = useState<"draw" | "type">("draw");
  const [typed, setTyped] = useState("");

  const ink = () => penColor ?? (canvas.current ? getComputedStyle(canvas.current).color : "#18181b");

  const paint = () => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    const dpr = c.ownerDocument.defaultView?.devicePixelRatio ?? 1, w = c.clientWidth, h = c.clientHeight;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = ctx.fillStyle = ink();
    ctx.lineCap = ctx.lineJoin = "round";
    if (mode === "type") {
      if (!typed.trim()) return;
      let size = Math.min(56, h * 0.42);
      ctx.font = `${size}px ${typedFont}`;
      while (size > 14 && ctx.measureText(typed).width > w - 32) { size -= 2; ctx.font = `${size}px ${typedFont}`; }
      ctx.textBaseline = "middle";
      ctx.fillText(typed, 16, h / 2);
      return;
    }
    for (const s of [...strokes.current, ...(drawing.current ? [drawing.current] : [])]) {
      if (s.length === 1) { ctx.beginPath(); ctx.arc(s[0][0], s[0][1], penWidth * 0.6, 0, Math.PI * 2); ctx.fill(); continue; }
      // Smooth: quadratic curves through midpoints, width follows pressure
      for (let i = 1; i < s.length; i++) {
        const [x0, y0] = i > 1 ? [(s[i - 2][0] + s[i - 1][0]) / 2, (s[i - 2][1] + s[i - 1][1]) / 2] : s[0];
        const [x1, y1] = [(s[i - 1][0] + s[i][0]) / 2, (s[i - 1][1] + s[i][1]) / 2];
        ctx.lineWidth = penWidth * (0.6 + 0.8 * (s[i][2] || 0.5));
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(s[i - 1][0], s[i - 1][1], x1, y1); ctx.stroke();
      }
    }
  };

  const emit = () => {
    const empty = mode === "type" ? !typed.trim() : !strokes.current.length;
    onChange?.(empty ? null : canvas.current?.toDataURL("image/png") ?? null);
  };

  useLayoutEffect(paint);
  useEffect(() => {
    const c = canvas.current;
    const RO = c?.ownerDocument.defaultView?.ResizeObserver;
    if (!c || !RO) return;
    const ro = new RO(() => paint());
    ro.observe(c);
    return () => ro.disconnect();
  });
  useEffect(() => { if (mode === "type") emit(); }, [typed, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const at = (e: PointerEvent<HTMLCanvasElement>): Point => { const r = e.currentTarget.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, e.pointerType === "pen" ? e.pressure : 0.5]; };
  const down = (e: PointerEvent<HTMLCanvasElement>) => { if (disabled || mode !== "draw" || e.button > 0) return; e.currentTarget.setPointerCapture(e.pointerId); drawing.current = [at(e)]; paint(); };
  const move = (e: PointerEvent<HTMLCanvasElement>) => { if (!drawing.current) return; for (const p of e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent]) drawing.current.push(at({ ...e, clientX: p.clientX, clientY: p.clientY, pressure: p.pressure } as PointerEvent<HTMLCanvasElement>)); paint(); };
  const up = () => { if (!drawing.current) return; strokes.current.push(drawing.current); drawing.current = null; setCount(strokes.current.length); paint(); emit(); };

  const clear = () => { strokes.current = []; drawing.current = null; setTyped(""); setCount(0); paint(); onChange?.(null); };
  const undo = () => { strokes.current.pop(); setCount(strokes.current.length); paint(); emit(); };
  const isEmpty = mode === "type" ? !typed.trim() : !count;
  const describedBy = [hint && `${fid}-hint`, error && `${fid}-err`].filter(Boolean).join(" ") || undefined;
  const btn = "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800";

  return (
    <div className={cn("w-full", className)}>
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span id={`${fid}-label`} className="text-sm font-medium text-zinc-800 dark:text-zinc-200">{label}{required && <span className="text-red-500" aria-hidden> *</span>}</span>
        {allowTyped && (
          <div role="group" aria-label="Signature method" className="inline-flex rounded-md bg-zinc-100 p-0.5 text-xs dark:bg-zinc-800">
            {(["draw", "type"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} disabled={disabled} onClick={() => { setMode(m); if (m === "draw") onChange?.(strokes.current.length ? canvas.current?.toDataURL("image/png") ?? null : null); }}
                className={cn("rounded px-2 py-0.5 font-medium capitalize", mode === m ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-950 dark:text-white" : "text-zinc-600 dark:text-zinc-400")}>{m}</button>
            ))}
          </div>
        )}
      </div>
      <div className={cn("relative overflow-hidden rounded-[var(--ui-radius)] border bg-white text-zinc-900 dark:bg-zinc-900 dark:text-zinc-100", error ? "border-red-500" : "border-zinc-300 dark:border-zinc-700", disabled && "opacity-50")}>
        <canvas ref={canvas} role="img" aria-labelledby={`${fid}-label`} aria-describedby={describedBy} aria-roledescription="signature pad"
          onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          className={cn("block w-full touch-none", mode === "draw" && !disabled && "cursor-crosshair")} style={{ height }} />
        <div aria-hidden className="pointer-events-none absolute inset-x-6 bottom-9 border-b border-dashed border-zinc-300 dark:border-zinc-700" />
        {isEmpty && mode === "draw" && <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-3 text-center text-xs text-zinc-400">{placeholder}</span>}
        {mode === "type" && (
          <input id={fid} value={typed} disabled={disabled} onChange={(e) => setTyped(e.target.value)} placeholder="Type your full name" aria-labelledby={`${fid}-label`} aria-describedby={describedBy} aria-invalid={!!error || undefined} required={required}
            className="absolute inset-x-3 bottom-2 rounded-md border border-zinc-200 bg-white/90 px-2 py-1 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-zinc-700 dark:bg-zinc-950/90" />
        )}
        <div className="absolute end-2 top-2 flex gap-1">
          {mode === "draw" && <button type="button" className={btn} onClick={undo} disabled={disabled || !count}><Icon name="refresh" className="size-3.5 -scale-x-100" /><Tr>Undo</Tr></button>}
          <button type="button" className={btn} onClick={clear} disabled={disabled || isEmpty}><Icon name="x" className="size-3.5" /><Tr>Clear</Tr></button>
        </div>
      </div>
      {hint && !error && <p id={`${fid}-hint`} className="mt-1 text-xs text-zinc-500">{hint}</p>}
      {error && <p id={`${fid}-err`} className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}
