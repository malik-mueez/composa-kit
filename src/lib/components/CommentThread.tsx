import { useState, type KeyboardEvent } from "react";
import { cn } from "../utils/cn";
import { useLang } from "../utils/i18n";
import { Avatar } from "./Avatar";

export interface Comment { id: string; author: string; avatar?: string; time: string | Date; text: string; likes?: number; liked?: boolean; replies?: Comment[] }
export interface CommentThreadProps {
  comments: Comment[];
  /** Who is writing (for new comments) */
  me?: { name: string; avatar?: string };
  /** Called when someone posts; parentId is set for replies. Return false to reject. */
  onPost?: (text: string, parentId?: string) => void | boolean | Promise<void | boolean>;
  onLike?: (id: string, liked: boolean) => void;
  /** How deep replies nest before they line up */
  maxDepth?: number;
  placeholder?: string;
  className?: string;
}

const ago = (t: string | Date, lang: string) => {
  const s = (new Date(t).getTime() - Date.now()) / 1000, rtf = new Intl.RelativeTimeFormat(lang, { numeric: "auto" });
  for (const [u, n] of [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60]] as const) if (Math.abs(s) >= n) return rtf.format(Math.round(s / n), u);
  return rtf.format(Math.round(s), "second");
};

function Composer({ me, placeholder, onSend, onCancel, autoFocus }: { me?: CommentThreadProps["me"]; placeholder: string; onSend: (t: string) => Promise<boolean>; onCancel?: () => void; autoFocus?: boolean }) {
  const [text, setText] = useState(""), [busy, setBusy] = useState(false);
  const send = async () => { if (!text.trim() || busy) return; setBusy(true); if (await onSend(text.trim())) setText(""); setBusy(false); };
  const keys = (e: KeyboardEvent) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); send(); } if (e.key === "Escape") onCancel?.(); };
  return (
    <div className="flex gap-2.5">
      {me && <Avatar name={me.name} src={me.avatar} size="sm" />}
      <div className="min-w-0 flex-1">
        <textarea value={text} onChange={(e) => setText(e.target.value)} onKeyDown={keys} rows={2} placeholder={placeholder} aria-label={placeholder} autoFocus={autoFocus}
          className="w-full resize-y rounded-[var(--ui-radius)] border border-zinc-300 bg-white px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 dark:border-zinc-700 dark:bg-zinc-900" />
        <div className="mt-1.5 flex items-center justify-end gap-2">
          <span className="me-auto text-[11px] text-zinc-400">Ctrl + Enter</span>
          {onCancel && <button type="button" onClick={onCancel} className="rounded-md px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800">Cancel</button>}
          <button type="button" onClick={send} disabled={!text.trim() || busy} className="rounded-md bg-primary px-3 py-1 text-xs font-semibold text-white disabled:opacity-50">{busy ? "…" : "Post"}</button>
        </div>
      </div>
    </div>
  );
}

/** Discussion with nested replies, likes, relative times in the reader's language and a Ctrl+Enter composer. */
export function CommentThread({ comments, me, onPost, onLike, maxDepth = 2, placeholder = "Write a comment…", className }: CommentThreadProps) {
  const lang = useLang();
  const [list, setList] = useState(comments);
  const [replying, setReplying] = useState<string | null>(null);
  const count = (l: Comment[]): number => l.reduce((s, c) => s + 1 + count(c.replies ?? []), 0);
  const edit = (l: Comment[], id: string, f: (c: Comment) => Comment): Comment[] => l.map((c) => (c.id === id ? f(c) : { ...c, replies: c.replies && edit(c.replies, id, f) }));
  const post = async (text: string, parentId?: string) => {
    if ((await onPost?.(text, parentId)) === false) return false;
    const c: Comment = { id: `c${Date.now()}`, author: me?.name ?? "You", avatar: me?.avatar, time: new Date(), text };
    setList((l) => (parentId ? edit(l, parentId, (p) => ({ ...p, replies: [...(p.replies ?? []), c] })) : [...l, c]));
    setReplying(null);
    return true;
  };
  const like = (c: Comment) => { const on = !c.liked; setList((l) => edit(l, c.id, (x) => ({ ...x, liked: on, likes: (x.likes ?? 0) + (on ? 1 : -1) }))); onLike?.(c.id, on); };
  const item = (c: Comment, depth: number) => (
    <li key={c.id} className="flex gap-2.5">
      <Avatar name={c.author} src={c.avatar} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-sm"><span className="font-semibold text-zinc-900 dark:text-white">{c.author}</span> <time dateTime={new Date(c.time).toISOString()} className="ms-1 text-xs text-zinc-500">{ago(c.time, lang)}</time></p>
        <p className="mt-0.5 text-sm whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">{c.text}</p>
        <div className="mt-1 flex gap-3 text-xs font-medium text-zinc-500">
          <button type="button" onClick={() => like(c)} aria-pressed={!!c.liked} className={cn("hover:text-primary", c.liked && "text-primary")}>♥ {c.likes ?? 0}</button>
          <button type="button" onClick={() => setReplying(replying === c.id ? null : c.id)} className="hover:text-primary">Reply</button>
        </div>
        {replying === c.id && <div className="mt-2"><Composer me={me} placeholder={`Reply to ${c.author}…`} onSend={(t) => post(t, depth < maxDepth ? c.id : undefined)} onCancel={() => setReplying(null)} autoFocus /></div>}
        {!!c.replies?.length && <ul className={cn("mt-3 space-y-3", depth < maxDepth && "border-s-2 border-zinc-100 ps-3 dark:border-zinc-800")}>{c.replies.map((r) => item(r, depth + 1))}</ul>}
      </div>
    </li>
  );
  return (
    <section aria-label={`Comments (${count(list)})`} className={cn("w-full space-y-4", className)}>
      <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">Comments <span className="text-zinc-400 tabular-nums">{count(list)}</span></h3>
      <ul className="space-y-4">{list.map((c) => item(c, 0))}</ul>
      <Composer me={me} placeholder={placeholder} onSend={(t) => post(t)} />
    </section>
  );
}
