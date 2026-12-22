import { useEffect, useState, type ImgHTMLAttributes, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

export interface ImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "placeholder"> {
  /** Shown if the image fails to load */
  fallback?: ReactNode;
  /** Click to open a full-screen view */
  preview?: boolean;
  fit?: "cover" | "contain";
  rounded?: boolean;
}

export function Image({ src, alt = "", fallback, preview = true, fit = "cover", rounded = true, width, height, className, style, ...props }: ImageProps) {
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");
  const [open, setOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  useEffect(() => setState("loading"), [src]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const box = cn("relative inline-block overflow-hidden bg-zinc-100 dark:bg-zinc-800", rounded && "rounded-[var(--ui-radius)]", className);
  if (state === "error" || !src) {
    return (
      <span className={cn(box, "inline-flex items-center justify-center text-zinc-400")} style={{ width, height, ...style }}>
        {fallback ?? <Icon name="file" size={24} />}
      </span>
    );
  }
  return (
    <>
      <span className={cn(box, preview && "group cursor-zoom-in")} style={{ width, height, ...style }} onClick={() => preview && state === "ok" && (setZoom(1), setOpen(true))}>
        {state === "loading" && <span className="absolute inset-0 animate-pulse bg-zinc-200 dark:bg-zinc-700" />}
        <img src={src} alt={alt} onLoad={() => setState("ok")} onError={() => setState("error")} className={cn("size-full transition", fit === "cover" ? "object-cover" : "object-contain", state !== "ok" && "opacity-0")} {...props} />
        {preview && state === "ok" && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-sm font-medium text-white opacity-0 transition group-hover:opacity-100">
            <Icon name="eye" size={18} className="me-1.5" /> Preview
          </span>
        )}
      </span>
      {open && typeof document !== "undefined" && createPortal(
        <div role="dialog" aria-modal="true" aria-label={alt || "Image preview"} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-6 motion-safe:animate-[ui-fade-in_.15s]" onClick={() => setOpen(false)}>
          <img src={src} alt={alt} className="max-h-full max-w-full rounded-lg shadow-2xl transition-transform" style={{ transform: `scale(${zoom})` }} onClick={(e) => e.stopPropagation()} />
          <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-1 rounded-full bg-zinc-900/80 p-1 text-white" onClick={(e) => e.stopPropagation()}>
            <button type="button" aria-label="Zoom out" onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} className="flex size-9 items-center justify-center rounded-full hover:bg-white/15"><Icon name="minus" size={16} /></button>
            <span className="flex w-12 items-center justify-center text-xs tabular-nums">{Math.round(zoom * 100)}%</span>
            <button type="button" aria-label="Zoom in" onClick={() => setZoom((z) => Math.min(3, z + 0.25))} className="flex size-9 items-center justify-center rounded-full hover:bg-white/15"><Icon name="plus" size={16} /></button>
            <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="flex size-9 items-center justify-center rounded-full hover:bg-white/15"><Icon name="x" size={16} /></button>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
