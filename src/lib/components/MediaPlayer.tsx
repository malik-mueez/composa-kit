import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from "react";
import { cn } from "../utils/cn";
import { useTr } from "../utils/i18n";

export interface MediaTrack { src: string; label: string; srcLang: string; default?: boolean }
export interface MediaPlayerProps {
  src: string;
  /** "audio" draws a compact card with no picture. */
  kind?: "video" | "audio";
  poster?: string;
  /** Shown on the audio card and used as the player's accessible name. */
  title?: string;
  /** Subtitle files (WebVTT). The CC button shows the first one. */
  tracks?: MediaTrack[];
  speeds?: number[];
  className?: string;
}

const P = {
  play: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  vol: "M4 9v6h4l5 4V5L8 9H4zm12.5 3a4.5 4.5 0 0 0-2.5-4v8a4.5 4.5 0 0 0 2.5-4z",
  mute: "M4 9v6h4l5 4V5L8 9H4zm12.6 3 2.2-2.2 1.4 1.4-2.2 2.2 2.2 2.2-1.4 1.4-2.2-2.2-2.2 2.2-1.4-1.4 2.2-2.2-2.2-2.2 1.4-1.4z",
  full: "M4 4h6v2H6v4H4zm10 0h6v6h-2V6h-4zM4 14h2v4h4v2H4zm14 0h2v6h-6v-2h4z",
};
const fmt = (s: number) => {
  if (!Number.isFinite(s)) return "0:00";
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = String(Math.floor(s % 60)).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${x}` : `${m}:${x}`;
};

/** Video or audio with its own controls: seek, volume, speed, captions, full screen and keyboard shortcuts
 *  (Space/K play, J/L ±10 s, arrows ±5 s and volume, M mute, F full screen, C captions). */
export function MediaPlayer({ src, kind = "video", poster, title, tracks = [], speeds = [0.5, 1, 1.25, 1.5, 2], className }: MediaPlayerProps) {
  const tr = useTr();
  const box = useRef<HTMLDivElement>(null);
  const m = useRef<HTMLMediaElement>(null);
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);
  const [vol, setVol] = useState(1);
  const [muted, setMuted] = useState(false);
  const [rate, setRate] = useState(1);
  const [cc, setCc] = useState(tracks.some((x) => x.default));
  const video = kind === "video";

  const toggle = () => { const v = m.current; if (!v) return; if (v.paused) void v.play().catch(() => undefined); else v.pause(); };
  const seek = (s: number) => { const v = m.current; if (v) v.currentTime = Math.max(0, Math.min(v.duration || 0, s)); };
  const volume = (x: number) => { const v = m.current; if (!v) return; v.volume = Math.max(0, Math.min(1, x)); v.muted = v.volume === 0; };
  const full = () => { const b = box.current; if (!b) return; if (b.ownerDocument.fullscreenElement) void b.ownerDocument.exitFullscreen(); else void b.requestFullscreen?.().catch(() => undefined); };
  useEffect(() => { const list = m.current?.textTracks; for (let i = 0; i < (list?.length ?? 0); i++) list![i].mode = cc && i === 0 ? "showing" : "hidden"; }, [cc]);
  useEffect(() => { if (m.current) m.current.playbackRate = rate; }, [rate]);

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement).tagName;
    if ((tag === "INPUT" && e.key.startsWith("Arrow")) || tag === "SELECT" || (tag === "BUTTON" && (e.key === " " || e.key === "Enter"))) return;
    const v = m.current;
    if (!v || e.ctrlKey || e.metaKey || e.altKey) return;
    const acts: Record<string, () => void> = {
      " ": toggle, k: toggle, j: () => seek(v.currentTime - 10), l: () => seek(v.currentTime + 10),
      ArrowLeft: () => seek(v.currentTime - 5), ArrowRight: () => seek(v.currentTime + 5),
      ArrowUp: () => volume(v.volume + 0.1), ArrowDown: () => volume(v.volume - 0.1),
      m: () => { v.muted = !v.muted; }, f: () => video && full(), c: () => tracks.length && setCc((x) => !x),
    };
    const a = acts[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (a) { e.preventDefault(); a(); }
  };

  const events = {
    onPlay: () => setPlaying(true), onPause: () => setPlaying(false), onEnded: () => setPlaying(false),
    onTimeUpdate: () => setT(m.current?.currentTime ?? 0), onLoadedMetadata: () => setDur(m.current?.duration ?? 0), onDurationChange: () => setDur(m.current?.duration ?? 0),
    onVolumeChange: () => { setVol(m.current?.volume ?? 1); setMuted(!!m.current?.muted); },
  };
  const ib = cn("grid size-8 shrink-0 place-items-center rounded-md transition focus-visible:outline-2 focus-visible:outline-primary", video ? "hover:bg-white/15" : "hover:bg-[var(--ui-surface-raised)]");
  const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden><path d={d} /></svg>;

  return (
    <div ref={box} role="region" aria-label={title ?? (video ? "Video player" : "Audio player")} tabIndex={0} onKeyDown={onKey} dir="ltr"
      className={cn("group relative overflow-hidden rounded-[var(--ui-radius-card)] outline-none focus-visible:ring-2 focus-visible:ring-primary",
        video ? "bg-black text-white" : "border border-[var(--ui-border)] bg-[var(--ui-surface)] p-3 text-[var(--ui-text)]", className)}>
      {video ? (
        <video ref={m as RefObject<HTMLVideoElement>} src={src} poster={poster} playsInline preload="metadata" onClick={toggle} className="block aspect-video w-full cursor-pointer bg-black" {...events}>
          {tracks.map((tr) => <track key={tr.src} kind="subtitles" src={tr.src} label={tr.label} srcLang={tr.srcLang} default={tr.default} />)}
        </video>
      ) : (
        <>
          <audio ref={m as RefObject<HTMLAudioElement>} src={src} preload="metadata" {...events} />
          {title && <p className="mb-2 truncate px-1 text-sm font-semibold text-[var(--ui-heading)]">{title}</p>}
        </>
      )}
      {video && !playing && (
        <button type="button" onClick={toggle} aria-label={tr("Play")} className="absolute inset-0 m-auto grid size-16 place-items-center rounded-full bg-black/60 text-white transition hover:scale-105 hover:bg-primary">
          <svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor" aria-hidden><path d={P.play} /></svg>
        </button>
      )}
      <div className={cn("flex items-center gap-1.5", video && "absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent px-3 pt-6 pb-2 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100", video && playing && "opacity-0")}>
        <button type="button" onClick={toggle} aria-label={tr(playing ? "Pause" : "Play")} className={ib}><Ico d={playing ? P.pause : P.play} /></button>
        <span className="shrink-0 px-1 text-xs tabular-nums">{fmt(t)} / {fmt(dur)}</span>
        <input type="range" aria-label={tr("Seek")} min={0} max={dur || 0} step={0.1} value={Math.min(t, dur || 0)} aria-valuetext={`${fmt(t)} of ${fmt(dur)}`}
          onChange={(e) => seek(Number(e.target.value))} className="h-1 min-w-0 flex-1 cursor-pointer accent-[var(--ui-primary)]" />
        <button type="button" onClick={() => { if (m.current) m.current.muted = !m.current.muted; }} aria-label={tr(muted ? "Unmute" : "Mute")} className={ib}><Ico d={muted || vol === 0 ? P.mute : P.vol} /></button>
        <input type="range" aria-label={tr("Volume")} min={0} max={1} step={0.05} value={muted ? 0 : vol} onChange={(e) => volume(Number(e.target.value))} className="h-1 w-16 cursor-pointer accent-[var(--ui-primary)] max-sm:hidden" />
        <select aria-label={tr("Playback speed")} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="h-8 shrink-0 cursor-pointer rounded-md bg-transparent px-1 text-xs">
          {speeds.map((s) => <option key={s} value={s} className="text-black">{s}×</option>)}
        </select>
        {tracks.length > 0 && <button type="button" onClick={() => setCc((x) => !x)} aria-pressed={cc} aria-label={tr("Captions")} className={cn(ib, "text-[11px] font-bold", cc && "text-primary")}>CC</button>}
        {video && <button type="button" onClick={full} aria-label={tr("Full screen")} className={ib}><Ico d={P.full} /></button>}
      </div>
    </div>
  );
}
