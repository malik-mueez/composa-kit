import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { cn } from "../utils/cn";
import { useTr } from "../utils/i18n";
import { Icon } from "./icons";

export interface MapPin {
  id: string;
  lat: number;
  lng: number;
  /** Name read out and shown in the card. */
  label: string;
  /** Extra lines in the card that opens when the pin is chosen. */
  content?: ReactNode;
  /** Any CSS colour. Default: the primary colour. */
  color?: string;
}
export interface PinMapProps {
  pins: MapPin[];
  /** [lat, lng]. Default: fits all pins. */
  center?: [number, number];
  /** 1–18. Default: fits all pins. */
  zoom?: number;
  height?: number;
  /** Tile address with {z}, {x}, {y} (and optional {s}). Default: OpenStreetMap. */
  tileUrl?: string;
  /** Credit shown in the corner; required by most tile providers. */
  attribution?: ReactNode;
  /** Pins closer than this many pixels join into one bubble with a count. 0 turns it off. Default 44. */
  cluster?: number;
  /** Controlled selected pin. */
  selected?: string | null;
  onSelect?: (pin: MapPin | null) => void;
  /** Accessible name of the map. */
  label?: string;
  className?: string;
}

const TILE = 256;
const OSM = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const clampLat = (lat: number) => Math.max(-85.05, Math.min(85.05, lat));
/** Web Mercator: degrees to world pixels at zoom z. */
export function project(lat: number, lng: number, z: number) {
  const s = TILE * 2 ** z, r = (clampLat(lat) * Math.PI) / 180;
  return { x: ((lng + 180) / 360) * s, y: (0.5 - Math.log((1 + Math.sin(r)) / (1 - Math.sin(r))) / (4 * Math.PI)) * s };
}
export function unproject(x: number, y: number, z: number): [number, number] {
  const s = TILE * 2 ** z, n = Math.PI - (2 * Math.PI * y) / s;
  return [(180 / Math.PI) * Math.atan(Math.sinh(n)), (x / s) * 360 - 180];
}
/** Center and zoom that show every pin inside a box of w×h pixels. */
export function fitPins(pins: { lat: number; lng: number }[], w: number, h: number, pad = 48): { center: [number, number]; zoom: number } {
  if (!pins.length) return { center: [20, 0], zoom: 2 };
  if (pins.length === 1) return { center: [pins[0].lat, pins[0].lng], zoom: 12 };
  for (let z = 16; z >= 1; z--) {
    const pts = pins.map((p) => project(p.lat, p.lng, z));
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    if (Math.max(...xs) - Math.min(...xs) <= w - pad * 2 && Math.max(...ys) - Math.min(...ys) <= h - pad * 2)
      return { center: unproject((Math.max(...xs) + Math.min(...xs)) / 2, (Math.max(...ys) + Math.min(...ys)) / 2, z), zoom: z };
  }
  return { center: [20, 0], zoom: 1 };
}
/** Greedy screen-space clustering: each pin joins the first group within `px`. */
export function clusterPins<T extends { x: number; y: number }>(pts: T[], px: number): { x: number; y: number; items: T[] }[] {
  const groups: { x: number; y: number; items: T[] }[] = [];
  for (const p of pts) {
    const g = px > 0 ? groups.find((g) => Math.hypot(g.x - p.x, g.y - p.y) < px) : undefined;
    if (g) { g.items.push(p); g.x = g.items.reduce((a, b) => a + b.x, 0) / g.items.length; g.y = g.items.reduce((a, b) => a + b.y, 0) / g.items.length; }
    else groups.push({ x: p.x, y: p.y, items: [p] });
  }
  return groups;
}

/** Real map with pins: drag to pan, buttons / Ctrl+wheel / + − to zoom, arrow keys to pan, nearby pins grouped
 *  into a counted bubble (click to zoom in), and a card for the chosen pin. Every pin is a button, and a list of
 *  places is available to screen readers. Tiles come from OpenStreetMap unless you pass `tileUrl`. */
export function PinMap({ pins, center, zoom, height = 420, tileUrl = OSM, attribution = <>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="underline">OpenStreetMap</a></>, cluster = 44, selected: selProp, onSelect, label = "Map", className }: PinMapProps) {
  const tr = useTr();
  const uid = useId();
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  useLayoutEffect(() => {
    const el = box.current; if (!el) return;
    setW(el.clientWidth || 640);
    const ro = new ResizeObserver(() => setW(el.clientWidth || 640));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const fit = useMemo(() => fitPins(pins, w, height), [pins, w, height]);
  const [view, setView] = useState<{ lat: number; lng: number; z: number } | null>(null);
  // Until the user moves the map, follow the props (or the fit).
  const v = view ?? { lat: (center ?? fit.center)[0], lng: (center ?? fit.center)[1], z: zoom ?? fit.zoom };
  const [selInner, setSelInner] = useState<string | null>(null);
  const sel = selProp !== undefined ? selProp : selInner;
  const choose = (p: MapPin | null) => { setSelInner(p?.id ?? null); onSelect?.(p); };
  const [hint, setHint] = useState(false);

  const c = project(v.lat, v.lng, v.z);
  const left = c.x - w / 2, top = c.y - height / 2;
  const setZoom = useCallback((z: number, at?: { x: number; y: number }) => {
    setView((cur) => {
      const s = cur ?? v;
      const nz = Math.max(1, Math.min(18, Math.round(z)));
      if (nz === s.z) return s;
      if (!at) return { ...s, z: nz };
      // Keep the point under the cursor still.
      const cc = project(s.lat, s.lng, s.z);
      const wx = cc.x - w / 2 + at.x, wy = cc.y - height / 2 + at.y, k = 2 ** (nz - s.z);
      const [lat, lng] = unproject(wx * k - at.x + w / 2, wy * k - at.y + height / 2, nz);
      return { lat, lng, z: nz };
    });
  }, [v, w, height]);
  const panBy = (dx: number, dy: number) => setView((cur) => {
    const s = cur ?? v, cc = project(s.lat, s.lng, s.z);
    const [lat, lng] = unproject(cc.x + dx, cc.y + dy, s.z);
    return { lat, lng: ((lng + 540) % 360) - 180, z: s.z };
  });

  // Drag to pan.
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button,a")) return;
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current; if (!d) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 3) return;
    d.moved = true; d.x = e.clientX; d.y = e.clientY;
    panBy(-dx, -dy);
  };
  const onPointerUp = () => { if (drag.current && !drag.current.moved) choose(null); drag.current = null; };

  // Ctrl/⌘ + wheel zooms; a plain wheel scrolls the page and shows a hint instead of trapping it.
  useEffect(() => {
    const el = box.current; if (!el) return;
    let t: ReturnType<typeof setTimeout>;
    const on = (e: WheelEvent) => {
      if (!(e.ctrlKey || e.metaKey)) { setHint(true); clearTimeout(t); t = setTimeout(() => setHint(false), 1200); return; }
      e.preventDefault();
      const r = el.getBoundingClientRect();
      setZoom((view ?? v).z + (e.deltaY < 0 ? 1 : -1), { x: e.clientX - r.left, y: e.clientY - r.top });
    };
    el.addEventListener("wheel", on, { passive: false });
    return () => { el.removeEventListener("wheel", on); clearTimeout(t); };
  });

  // Tiles covering the view.
  const n = 2 ** v.z;
  const tiles: { key: string; src: string; x: number; y: number }[] = [];
  for (let ty = Math.floor(top / TILE); ty <= Math.floor((top + height) / TILE); ty++) {
    if (ty < 0 || ty >= n) continue;
    for (let tx = Math.floor(left / TILE); tx <= Math.floor((left + w) / TILE); tx++) {
      const wx = ((tx % n) + n) % n;
      tiles.push({ key: `${v.z}/${tx}/${ty}`, x: tx * TILE - left, y: ty * TILE - top,
        src: tileUrl.replace("{z}", String(v.z)).replace("{x}", String(wx)).replace("{y}", String(ty)).replace("{s}", "abc"[(wx + ty) % 3]) });
    }
  }

  const pts = pins.map((p) => { const q = project(p.lat, p.lng, v.z); return { pin: p, x: q.x - left, y: q.y - top }; });
  const groups = clusterPins(pts, cluster);
  const active = pins.find((p) => p.id === sel);
  const activePt = active && pts.find((p) => p.pin.id === active.id);

  return (
    <div className={cn("relative overflow-hidden rounded-[var(--ui-radius-card)] border border-[var(--ui-border)] bg-[var(--ui-surface-raised)] font-sans text-[var(--ui-text)] select-none", className)} style={{ height }}>
      <div ref={box} role="application" aria-roledescription={tr("map")} aria-label={tr(label)} aria-describedby={`${uid}-help`} tabIndex={0}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={() => (drag.current = null)}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) { if (e.key === "Escape") { choose(null); box.current?.focus(); } return; }
          const step = 80, k = e.key;
          if (k === "ArrowLeft") panBy(-step, 0); else if (k === "ArrowRight") panBy(step, 0);
          else if (k === "ArrowUp") panBy(0, -step); else if (k === "ArrowDown") panBy(0, step);
          else if (k === "+" || k === "=") setZoom(v.z + 1); else if (k === "-" || k === "_") setZoom(v.z - 1);
          else if (k === "Escape") choose(null);
          else return;
          e.preventDefault();
        }}
        className="absolute inset-0 cursor-grab touch-none outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset active:cursor-grabbing">
        <p id={`${uid}-help`} className="sr-only">{tr("Arrow keys move the map, plus and minus zoom. Tab moves through the pins.")}</p>
        <div aria-hidden className="absolute inset-0">
          {tiles.map((t) => <img key={t.key} src={t.src} alt="" draggable={false} loading="lazy" className="absolute max-w-none" style={{ left: t.x, top: t.y, width: TILE, height: TILE }} />)}
        </div>
        {groups.map((g) => {
          if (g.items.length > 1) {
            const names = g.items.map((i) => i.pin.label);
            return (
              <button key={g.items[0].pin.id} type="button" onClick={() => setZoom(v.z + 2, { x: g.x, y: g.y })}
                aria-label={`${g.items.length} ${tr("places")}: ${names.slice(0, 3).join(", ")}${names.length > 3 ? "…" : ""}. ${tr("Zoom in")}`}
                className="absolute grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[3px] border-white bg-primary text-sm font-bold text-white shadow-lg transition hover:scale-110 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none"
                style={{ left: g.x, top: g.y }}>{g.items.length}</button>
            );
          }
          const { pin, x, y } = g.items[0], on = pin.id === sel;
          return (
            <button key={pin.id} type="button" onClick={() => choose(on ? null : pin)} aria-label={pin.label} aria-pressed={on} aria-controls={on ? `${uid}-card` : undefined}
              className={cn("absolute -translate-x-1/2 -translate-y-full transition hover:scale-110 focus-visible:outline-none focus-visible:[&>svg]:drop-shadow-[0_0_0_3px_var(--ui-primary)]", on && "z-10 scale-125")}
              style={{ left: x, top: y, color: pin.color ?? "var(--ui-primary)" }}>
              <svg width="28" height="36" viewBox="0 0 28 36" aria-hidden className="drop-shadow-md">
                <path d="M14 35s12-11.6 12-21A12 12 0 0 0 2 14c0 9.4 12 21 12 21Z" fill="currentColor" stroke="white" strokeWidth="2" />
                <circle cx="14" cy="14" r="4.5" fill="white" />
              </svg>
            </button>
          );
        })}
        {active && activePt && (
          <div id={`${uid}-card`} role="dialog" aria-label={active.label}
            className="absolute z-20 w-60 rounded-xl border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 text-sm shadow-xl"
            // One transform only: a translate class plus an inline transform would add up and push the card off the map.
            style={{ left: Math.max(126, Math.min(w - 126, activePt.x)), ...(activePt.y > 160 ? { top: activePt.y - 52, transform: "translate(-50%, -100%)" } : { top: activePt.y + 10, transform: "translateX(-50%)" }) }}>
            <div className="flex items-start gap-2">
              <p className="flex-1 font-semibold text-[var(--ui-heading)]">{active.label}</p>
              <button type="button" onClick={() => { choose(null); box.current?.focus(); }} aria-label={tr("Close")} className="-me-1 -mt-1 rounded p-1 text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-raised)]"><Icon name="x" size={14} /></button>
            </div>
            {active.content && <div className="mt-1 text-[var(--ui-text-secondary)]">{active.content}</div>}
          </div>
        )}
      </div>

      <div className="absolute end-3 top-3 flex flex-col overflow-hidden rounded-lg border border-[var(--ui-border)] bg-[var(--ui-surface)] shadow-md">
        <button type="button" onClick={() => setZoom(v.z + 1)} disabled={v.z >= 18} aria-label={tr("Zoom in")} className="grid size-8 place-items-center hover:bg-[var(--ui-surface-raised)] disabled:opacity-40"><Icon name="plus" size={16} /></button>
        <button type="button" onClick={() => setZoom(v.z - 1)} disabled={v.z <= 1} aria-label={tr("Zoom out")} className="grid size-8 place-items-center border-t border-[var(--ui-border)] hover:bg-[var(--ui-surface-raised)] disabled:opacity-40"><Icon name="minus" size={16} /></button>
        {view && <button type="button" onClick={() => setView(null)} aria-label={tr("Show all places")} className="grid size-8 place-items-center border-t border-[var(--ui-border)] text-[10px] font-semibold hover:bg-[var(--ui-surface-raised)]">⤢</button>}
      </div>
      <div className={cn("pointer-events-none absolute inset-0 grid place-items-center bg-black/35 text-sm font-medium text-white transition-opacity", hint ? "opacity-100" : "opacity-0")} aria-hidden>
        {tr("Hold Ctrl (⌘ on Mac) and scroll to zoom")}
      </div>
      {attribution && <div className="absolute end-0 bottom-0 rounded-ss-md bg-[var(--ui-surface)]/85 px-1.5 py-0.5 text-[10px] text-[var(--ui-text-secondary)]">{attribution}</div>}
      <ul className="sr-only" aria-label={tr("Places")}>
        {pins.map((p) => <li key={p.id}>{p.label}</li>)}
      </ul>
    </div>
  );
}
