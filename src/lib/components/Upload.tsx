import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { useTr } from "../utils/i18n";
import { cn } from "../utils/cn";
import { Icon } from "../dashboard/icons";

/* Upload: drop zone + file list with real per-file progress, cancel, retry, remove,
   image previews and accept / size / count checks. You supply the upload function. */

export type UploadStatus = "uploading" | "done" | "error";
export interface UploadFile {
  id: string;
  name: string;
  size: number;
  type: string;
  status: UploadStatus;
  /** 0–100 */
  progress: number;
  error?: string;
  /** Image preview or the uploaded file's address. */
  url?: string;
  file?: File;
}
export interface UploadContext {
  /** Report progress, 0–100. */
  onProgress: (percent: number) => void;
  /** Aborted when the person cancels or removes the file. */
  signal: AbortSignal;
}
export interface UploadProps {
  /** Send one file. Resolve (optionally with its URL) when done, throw to mark it failed. */
  onUpload?: (file: File, ctx: UploadContext) => Promise<string | void>;
  accept?: string;
  multiple?: boolean;
  /** Bytes. */
  maxSize?: number;
  /** Most files in the list. */
  maxFiles?: number;
  /** "list" rows or a "picture" grid of thumbnails. */
  listType?: "list" | "picture";
  value?: UploadFile[];
  defaultValue?: UploadFile[];
  onChange?: (files: UploadFile[]) => void;
  label?: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
  /** Called with the accepted files each time some are added. */
  onFiles?: (files: File[]) => void;
  /** Same as label (kept for code written for the older Upload). */
  title?: ReactNode;
  /** false hides the built-in file list (manage your own with onFiles). */
  showList?: boolean;
  className?: string;
}

export const formatBytes = (b: number) => (b < 1024 ? `${b} B` : b < 1048576 ? `${Math.round(b / 1024)} KB` : `${(b / 1048576).toFixed(1)} MB`);

/** Does a file match an accept string like "image/*,.pdf"? */
export function matchesAccept(file: { name: string; type: string }, accept?: string): boolean {
  if (!accept) return true;
  const name = file.name.toLowerCase(), type = file.type.toLowerCase();
  return accept.split(",").map((a) => a.trim().toLowerCase()).filter(Boolean).some((a) =>
    a.startsWith(".") ? name.endsWith(a) : a.endsWith("/*") ? type.startsWith(a.slice(0, -1)) : type === a);
}

let seq = 0;
const isImage = (f: { type: string }) => f.type.startsWith("image/");

export function Upload({ onUpload, accept, multiple = true, maxSize, maxFiles, listType = "list", value, defaultValue = [], onChange, label, hint, disabled, onFiles, title, showList = true, className }: UploadProps) {
  const tr = useTr();
  const [inner, setInner] = useState<UploadFile[]>(defaultValue);
  const files = value ?? inner;
  const latest = useRef(files);
  latest.current = files;
  const [drag, setDrag] = useState(false);
  const [notice, setNotice] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const jobs = useRef(new Map<string, AbortController>());
  const urls = useRef(new Set<string>());

  useEffect(() => () => { jobs.current.forEach((c) => c.abort()); urls.current.forEach((u) => URL.revokeObjectURL(u)); }, []);

  const commit = (next: UploadFile[]) => { latest.current = next; if (!value) setInner(next); onChange?.(next); };
  const patch = (id: string, p: Partial<UploadFile>) => commit(latest.current.map((f) => (f.id === id ? { ...f, ...p } : f)));

  const start = (f: UploadFile) => {
    if (!f.file) return;
    if (!onUpload) { patch(f.id, { status: "done", progress: 100 }); return; }
    const ctrl = new AbortController();
    jobs.current.set(f.id, ctrl);
    onUpload(f.file, { signal: ctrl.signal, onProgress: (p) => { if (!ctrl.signal.aborted) patch(f.id, { progress: Math.max(0, Math.min(100, Math.round(p))) }); } })
      .then((url) => { if (!ctrl.signal.aborted) patch(f.id, { status: "done", progress: 100, ...(url ? { url } : {}) }); })
      .catch((e: unknown) => { if (!ctrl.signal.aborted) patch(f.id, { status: "error", error: e instanceof Error && e.message ? e.message : tr("Upload failed") }); })
      .finally(() => jobs.current.delete(f.id));
  };

  const take = (list: FileList | File[] | null) => {
    if (!list || disabled) return;
    let arr = [...list];
    if (!multiple) arr = arr.slice(0, 1);
    const skipped: string[] = [];
    const room = maxFiles ? Math.max(0, maxFiles - (multiple ? latest.current.length : 0)) : Infinity;
    const added: UploadFile[] = [];
    for (const file of arr) {
      if (!matchesAccept(file, accept)) { skipped.push(`${file.name}: ${tr("file type not allowed")}`); continue; }
      if (added.length >= room) { skipped.push(`${file.name}: ${tr("too many files")}`); continue; }
      const big = maxSize !== undefined && file.size > maxSize;
      let url: string | undefined;
      if (isImage(file) && typeof URL.createObjectURL === "function") { url = URL.createObjectURL(file); urls.current.add(url); }
      added.push({ id: `up-${++seq}`, name: file.name, size: file.size, type: file.type, file, url, progress: 0,
        status: big ? "error" : "uploading", error: big ? `${tr("Larger than")} ${formatBytes(maxSize!)}` : undefined });
    }
    setNotice(skipped.length ? skipped.join(". ") : added.length ? `${added.length} ${tr(added.length === 1 ? "file added" : "files added")}` : "");
    if (!added.length) return;
    onFiles?.(added.filter((f) => f.status === "uploading").map((f) => f.file!));
    const base = multiple ? latest.current : [];
    if (!multiple) latest.current.forEach((f) => jobs.current.get(f.id)?.abort());
    commit([...base, ...added]);
    added.filter((f) => f.status === "uploading").forEach(start);
  };

  const remove = (f: UploadFile) => {
    jobs.current.get(f.id)?.abort();
    if (f.url && urls.current.has(f.url)) { URL.revokeObjectURL(f.url); urls.current.delete(f.url); }
    commit(latest.current.filter((x) => x.id !== f.id));
    setNotice(`${f.name} ${tr("removed")}`);
  };
  const cancel = (f: UploadFile) => { jobs.current.get(f.id)?.abort(); patch(f.id, { status: "error", error: tr("Cancelled") }); };
  const retry = (f: UploadFile) => { const next = { ...f, status: "uploading" as const, progress: 0, error: undefined }; patch(f.id, next); start(next); };

  const onDrop = (e: DragEvent) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files); };
  const full = !!maxFiles && multiple && files.length >= maxFiles;
  const iconBtn = "grid size-7 shrink-0 place-items-center rounded-md text-[var(--ui-text-secondary)] transition hover:bg-[var(--ui-surface-raised)] hover:text-[var(--ui-heading)]";

  const actions = (f: UploadFile) => (
    <>
      {f.status === "uploading" && <button type="button" onClick={() => cancel(f)} aria-label={`${tr("Cancel")} ${f.name}`} className={iconBtn}><Icon name="x" size={14} /></button>}
      {f.status === "error" && f.file && !(maxSize !== undefined && f.size > maxSize) && <button type="button" onClick={() => retry(f)} aria-label={`${tr("Retry")} ${f.name}`} className={iconBtn}><Icon name="refresh" size={14} /></button>}
      {f.status !== "uploading" && <button type="button" onClick={() => remove(f)} aria-label={`${tr("Remove")} ${f.name}`} className={iconBtn}><Icon name="trash" size={14} /></button>}
    </>
  );
  const bar = (f: UploadFile) => f.status === "uploading" && (
    <div role="progressbar" aria-label={`${f.name} ${tr("upload progress")}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={f.progress} className="mt-1.5 h-1 overflow-hidden rounded-full bg-[var(--ui-surface-raised)]">
      <div className="h-full rounded-full bg-primary transition-[width] duration-200" style={{ width: `${f.progress}%` }} />
    </div>
  );
  const status = (f: UploadFile) => f.status === "error" ? <span className="text-red-600 dark:text-red-400">{f.error}</span>
    : f.status === "uploading" ? <span>{f.progress}% · {formatBytes(f.size)}</span>
    : <span className="inline-flex items-center gap-1"><Icon name="checkCircle" size={12} className="text-emerald-600 dark:text-emerald-400" />{formatBytes(f.size)}</span>;

  return (
    <div className={cn("w-full font-sans", className)}>
      <button type="button" disabled={disabled || full} onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); if (!disabled && !full) setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={onDrop}
        className={cn("flex w-full flex-col items-center justify-center gap-2 rounded-[var(--ui-radius-lg,12px)] border-2 border-dashed px-6 py-7 text-center transition disabled:cursor-not-allowed disabled:opacity-50",
          drag ? "border-primary bg-primary/5" : "border-[var(--ui-border)] hover:border-primary/60 hover:bg-[var(--ui-surface-raised)]")}>
        <span aria-hidden className={cn("grid size-11 place-items-center rounded-full transition", drag ? "bg-primary text-white" : "bg-[var(--ui-surface-raised)] text-[var(--ui-text-secondary)]")}><Icon name="upload" size={20} /></span>
        <span className="text-sm font-semibold text-[var(--ui-heading)]">{full ? tr("File limit reached") : label ?? title ?? tr("Drop files here or click to browse")}</span>
        {(hint || maxSize || maxFiles) && <span className="text-xs text-[var(--ui-text-secondary)]">{hint ?? [maxSize && `${tr("Up to")} ${formatBytes(maxSize)}`, maxFiles && `${maxFiles} ${tr("files max")}`].filter(Boolean).join(" · ")}</span>}
      </button>
      <input ref={input} type="file" accept={accept} multiple={multiple} disabled={disabled} className="hidden" aria-hidden tabIndex={-1} onChange={(e) => { take(e.target.files); e.target.value = ""; }} />
      <p role="status" aria-live="polite" className="sr-only">{notice}</p>
      {showList && files.length > 0 && (listType === "picture" ? (
        <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-3">
          {files.map((f) => (
            <li key={f.id} className={cn("group relative overflow-hidden rounded-[var(--ui-radius,8px)] border bg-[var(--ui-surface)]", f.status === "error" ? "border-red-500/60" : "border-[var(--ui-border)]")}>
              <div className="grid aspect-square place-items-center bg-[var(--ui-surface-raised)]">
                {f.url && isImage(f) ? <img src={f.url} alt={f.name} className={cn("size-full object-cover", f.status === "uploading" && "opacity-60")} /> : <Icon name="file" size={26} className="text-[var(--ui-text-secondary)]" />}
              </div>
              <div className="px-2 py-1.5">
                <p className="truncate text-xs font-medium text-[var(--ui-heading)]" title={f.name}>{f.name}</p>
                <p className="truncate text-[11px] text-[var(--ui-text-secondary)]">{status(f)}</p>
                {bar(f)}
              </div>
              <div className="absolute end-1 top-1 flex gap-0.5 rounded-md bg-[var(--ui-surface)]/90 shadow-sm">{actions(f)}</div>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mt-3 space-y-2">
          {files.map((f) => (
            <li key={f.id} className={cn("flex items-center gap-3 rounded-[var(--ui-radius,8px)] border px-3 py-2.5", f.status === "error" ? "border-red-500/50" : "border-[var(--ui-border)]")}>
              <span aria-hidden className={cn("grid size-9 shrink-0 place-items-center overflow-hidden rounded-md", f.status === "error" ? "bg-red-500/10 text-red-600" : "bg-primary/10 text-primary")}>
                {f.url && isImage(f) ? <img src={f.url} alt="" className="size-full object-cover" /> : <Icon name="file" size={17} />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-[var(--ui-heading)]">{f.status === "done" && f.url && !f.url.startsWith("blob:") ? <a href={f.url} target="_blank" rel="noreferrer" className="hover:underline">{f.name}</a> : f.name}</p>
                <p className="text-xs text-[var(--ui-text-secondary)]">{status(f)}</p>
                {bar(f)}
              </div>
              {actions(f)}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
