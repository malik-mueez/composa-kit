import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

/** The crop in the picture's own pixels */
export interface CropArea { x: number; y: number; width: number; height: number }

export interface ImageCropperProps {
  src: string;
  /** Width ÷ height of the crop, e.g. 1 (square), 16 / 9 */
  aspect?: number;
  /** "round" shows a circle (avatars); the crop itself stays a square */
  shape?: "rect" | "round";
  /** Called whenever the crop changes */
  onChange?: (area: CropArea) => void;
  maxZoom?: number;
  height?: number;
  /** Rule-of-thirds lines inside the frame */
  grid?: boolean;
  /** Needed to export pictures from another site (the server must allow it) */
  crossOrigin?: "anonymous" | "use-credentials";
  alt?: string;
  className?: string;
}

/** Cut out the area as a new picture: returns a Blob (PNG by default). Resize with `width`. */
export async function cropImage(src: string, area: CropArea, { width = area.width, type = "image/png", quality = 0.92 }: { width?: number; type?: string; quality?: number } = {}): Promise<Blob> {
  const img = new window.Image();
  img.crossOrigin = "anonymous";
  img.src = src;
  await img.decode();
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width);
  canvas.height = Math.round((width * area.height) / area.width);
  canvas.getContext("2d")!.drawImage(img, area.x, area.y, area.width, area.height, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not export the crop"))), type, quality));
}

/** Drag the picture and zoom it under a fixed frame: the way profile-photo croppers work on phones. */
export function ImageCropper({ src, aspect = 1, shape = "rect", onChange, maxZoom = 4, height = 320, grid = true, crossOrigin, alt = "Picture to crop", className }: ImageCropperProps) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: height });
  const [nat, setNat] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [off, setOff] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);

  useLayoutEffect(() => {
    const el = box.current;
    const RO = el?.ownerDocument.defaultView?.ResizeObserver;
    if (!el) return;
    setSize({ w: el.clientWidth, h: el.clientHeight });
    if (!RO) return;
    const ro = new RO(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => { setZoom(1); setOff({ x: 0, y: 0 }); }, [src, aspect]);

  // Frame: the aspect fitted into 80% of the box. Base scale: the picture just covers the frame.
  const ratio = shape === "round" ? 1 : aspect;
  const fw = Math.min(size.w * 0.8, size.h * 0.8 * ratio), fh = fw / ratio;
  const base = nat.w && fw ? Math.max(fw / nat.w, fh / nat.h) : 1, scale = base * zoom;
  const dw = nat.w * scale, dh = nat.h * scale;
  const clamp = (o: { x: number; y: number }, s = scale) => {
    const mx = Math.max(0, (nat.w * s - fw) / 2), my = Math.max(0, (nat.h * s - fh) / 2);
    return { x: Math.min(mx, Math.max(-mx, o.x)), y: Math.min(my, Math.max(-my, o.y)) };
  };
  const pos = clamp(off);

  const area: CropArea | null = nat.w && fw ? { x: Math.round((dw / 2 - pos.x - fw / 2) / scale), y: Math.round((dh / 2 - pos.y - fh / 2) / scale), width: Math.round(fw / scale), height: Math.round(fh / scale) } : null;
  const key = area && `${area.x},${area.y},${area.width},${area.height}`;
  const last = useRef("");
  useEffect(() => { if (area && key !== last.current) { last.current = key!; onChange?.(area); } }); // eslint-disable-line react-hooks/exhaustive-deps

  const zoomTo = (z: number) => { const nz = Math.min(maxZoom, Math.max(1, z)); setOff((o) => clamp({ x: (o.x * nz) / zoom, y: (o.y * nz) / zoom }, base * nz)); setZoom(nz); };

  // Wheel zoom needs a non-passive listener to stop the page from scrolling
  const zoomRef = useRef(zoomTo);
  zoomRef.current = zoomTo;
  const zoomNow = useRef(zoom);
  zoomNow.current = zoom;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => { e.preventDefault(); zoomRef.current(zoomNow.current * Math.exp(-e.deltaY * 0.0015)); };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  const down = (e: PointerEvent<HTMLDivElement>) => { if (e.button > 0) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, ox: pos.x, oy: pos.y }; };
  const move = (e: PointerEvent<HTMLDivElement>) => { const d = drag.current; if (d) setOff(clamp({ x: d.ox + e.clientX - d.x, y: d.oy + e.clientY - d.y })); };
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 40 : 8;
    const moves: Record<string, [number, number]> = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) { e.preventDefault(); setOff(clamp({ x: pos.x + moves[e.key][0], y: pos.y + moves[e.key][1] })); }
    else if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomTo(zoom * 1.15); }
    else if (e.key === "-") { e.preventDefault(); zoomTo(zoom / 1.15); }
    else if (e.key === "0") { e.preventDefault(); setZoom(1); setOff({ x: 0, y: 0 }); }
  };

  return (
    <div className={cn("w-full", className)}>
      <div ref={box} tabIndex={0} role="application" aria-roledescription="image cropper"
        aria-label={`${alt}. Drag or use arrow keys to move, plus and minus to zoom, 0 to reset.`}
        onPointerDown={down} onPointerMove={move} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} onKeyDown={keys}
        className="relative cursor-grab touch-none select-none overflow-hidden rounded-[var(--ui-radius)] bg-zinc-900 outline-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing"
        style={{ height }}>
        <img src={src} alt="" crossOrigin={crossOrigin} draggable={false} onLoad={(e) => setNat({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          className="pointer-events-none absolute left-1/2 top-1/2 max-w-none" style={{ width: dw || undefined, height: dh || undefined, transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))`, visibility: nat.w ? "visible" : "hidden" }} />
        {fw > 0 && (
          <div aria-hidden className={cn("pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.55)]", shape === "round" ? "rounded-full" : "rounded-sm")} style={{ width: fw, height: fh }}>
            {grid && shape === "rect" && <div className="absolute inset-0 bg-[linear-gradient(to_right,transparent_calc(33.33%-0.5px),rgba(255,255,255,.45)_calc(33.33%-0.5px),rgba(255,255,255,.45)_calc(33.33%+0.5px),transparent_calc(33.33%+0.5px),transparent_calc(66.66%-0.5px),rgba(255,255,255,.45)_calc(66.66%-0.5px),rgba(255,255,255,.45)_calc(66.66%+0.5px),transparent_calc(66.66%+0.5px)),linear-gradient(to_bottom,transparent_calc(33.33%-0.5px),rgba(255,255,255,.45)_calc(33.33%-0.5px),rgba(255,255,255,.45)_calc(33.33%+0.5px),transparent_calc(33.33%+0.5px),transparent_calc(66.66%-0.5px),rgba(255,255,255,.45)_calc(66.66%-0.5px),rgba(255,255,255,.45)_calc(66.66%+0.5px),transparent_calc(66.66%+0.5px))]" />}
          </div>
        )}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" aria-label="Zoom out" onClick={() => zoomTo(zoom / 1.25)} disabled={zoom <= 1} className="rounded-md p-1 text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"><Icon name="minus" className="size-4" /></button>
        <input type="range" aria-label="Zoom" min={1} max={maxZoom} step={0.01} value={zoom} onChange={(e) => zoomTo(Number(e.target.value))} className="h-1.5 flex-1 cursor-pointer accent-[var(--ui-primary)]" />
        <button type="button" aria-label="Zoom in" onClick={() => zoomTo(zoom * 1.25)} disabled={zoom >= maxZoom} className="rounded-md p-1 text-zinc-600 hover:bg-zinc-100 disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-zinc-800"><Icon name="plus" className="size-4" /></button>
        <span className="w-10 text-end text-xs text-zinc-500 tabular-nums">{Math.round(zoom * 100)}%</span>
      </div>
    </div>
  );
}
