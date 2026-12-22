import { useState } from "react";
import { cn } from "../utils/cn";
import { useTr } from "../utils/i18n";
import { Icon } from "../dashboard/icons";
import { ProgressRing } from "../dashboard/Charts";

export interface OnboardingStep {
  id: string;
  title: string;
  description?: string;
  done?: boolean;
  /** Button shown on the open step, e.g. { label: "Invite", onClick }. */
  action?: { label: string; onClick?: () => void; href?: string };
}
export interface OnboardingChecklistProps {
  steps: OnboardingStep[];
  title?: string;
  /** Called with the ids of finished steps whenever one is ticked or unticked. */
  onChange?: (done: string[]) => void;
  /** Shows a close button; also shown with the "all done" message. */
  onDismiss?: () => void;
  className?: string;
}

/** "Get started" card: steps with ticks, a progress ring, the next step opened with its action, and a
 *  message when everything is done. */
export function OnboardingChecklist({ steps, title = "Get started", onChange, onDismiss, className }: OnboardingChecklistProps) {
  const tr = useTr();
  const [done, setDone] = useState(() => new Set(steps.filter((s) => s.done).map((s) => s.id)));
  const next = steps.find((s) => !done.has(s.id));
  const [open, setOpen] = useState<string | undefined>(next?.id);
  const shown = open ?? next?.id;
  const toggle = (id: string) => {
    const n = new Set(done);
    if (n.has(id)) n.delete(id); else n.add(id);
    setDone(n);
    onChange?.(steps.filter((s) => n.has(s.id)).map((s) => s.id));
    if (!done.has(id) && open === id) setOpen(steps.find((s) => !n.has(s.id))?.id);
  };
  const count = steps.filter((s) => done.has(s.id)).length;
  const all = count === steps.length;

  return (
    <section aria-label={tr(title)} className={cn("rounded-[var(--ui-radius-card)] border border-[var(--ui-border)] bg-[var(--ui-surface)] p-5 font-sans text-[var(--ui-text)]", className)}>
      <header className="mb-4 flex items-center gap-4">
        <ProgressRing value={(count / (steps.length || 1)) * 100} size={56} thickness={6} label={`${count} of ${steps.length} steps done`}><span className="text-xs font-semibold text-[var(--ui-heading)] tabular-nums">{count}/{steps.length}</span></ProgressRing>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-base font-semibold text-[var(--ui-heading)]">{all ? tr("You're all set") : tr(title)}</h3>
          <p className="text-sm text-[var(--ui-text-secondary)]" aria-live="polite">{all ? tr("Every step is done. Nice work.") : `${steps.length - count} ${tr("steps left")}`}</p>
        </div>
        {onDismiss && <button type="button" onClick={onDismiss} aria-label={tr("Hide checklist")} className="rounded-md p-1.5 text-[var(--ui-text-secondary)] hover:bg-[var(--ui-surface-raised)]"><Icon name="x" size={16} /></button>}
      </header>
      <ol className="space-y-1">
        {steps.map((s) => {
          const isDone = done.has(s.id), isOpen = shown === s.id;
          return (
            <li key={s.id} className={cn("rounded-xl transition", isOpen && "bg-[var(--ui-surface-raised)]")}>
              <div className="flex items-center gap-3 p-2">
                <button type="button" role="checkbox" aria-checked={isDone} aria-label={s.title} onClick={() => toggle(s.id)}
                  className={cn("grid size-6 shrink-0 place-items-center rounded-full border-2 transition", isDone ? "border-emerald-500 bg-emerald-500 text-white" : "border-[var(--ui-border)] hover:border-primary")}>
                  {isDone && <Icon name="check" size={13} strokeWidth={3} />}
                </button>
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? "" : s.id)}
                  className={cn("flex-1 text-start text-sm font-medium", isDone ? "text-[var(--ui-text-secondary)] line-through" : "text-[var(--ui-heading)]")}>{s.title}</button>
                <Icon name="chevronDown" size={15} aria-hidden className={cn("text-[var(--ui-text-secondary)] transition", isOpen && "rotate-180")} />
              </div>
              {isOpen && (s.description || s.action) && (
                <div className="ps-11 pe-3 pb-3">
                  {s.description && <p className="text-sm text-[var(--ui-text-secondary)]">{s.description}</p>}
                  {s.action && !isDone && (s.action.href
                    ? <a href={s.action.href} onClick={s.action.onClick} className="mt-2.5 inline-flex h-8 items-center rounded-[var(--ui-radius)] bg-primary px-3 text-sm font-medium text-white hover:bg-[var(--ui-primary-hover)]">{s.action.label}</a>
                    : <button type="button" onClick={() => { s.action?.onClick?.(); toggle(s.id); }} className="mt-2.5 inline-flex h-8 items-center rounded-[var(--ui-radius)] bg-primary px-3 text-sm font-medium text-white hover:bg-[var(--ui-primary-hover)]">{s.action.label}</button>)}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
