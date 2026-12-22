import type { ReactNode } from "react";
import { EmptyState, type EmptyStateProps } from "../dashboard/Widgets";
import type { IconName } from "../dashboard/icons";
import { Button } from "./Button";

export type EmptyPreset = "no-data" | "no-results" | "no-access" | "error" | "offline" | "first-run" | "inbox-zero" | "upload";

/** Default icon, copy and button labels for each preset. Every string can be overridden. */
export const EMPTY_PRESETS: Record<EmptyPreset, { icon: IconName; title: string; description: string; primary?: string; secondary?: string }> = {
  "no-data": { icon: "layers", title: "Nothing here yet", description: "When there's data to show, it will appear here.", primary: "Add item" },
  "no-results": { icon: "search", title: "No results found", description: "Try a different search term or remove some filters.", primary: "Clear filters" },
  "no-access": { icon: "shield", title: "You don't have access", description: "Ask an admin of this workspace to give you permission.", primary: "Request access", secondary: "Go back" },
  error: { icon: "alert", title: "Something went wrong", description: "We couldn't load this. Check your connection and try again.", primary: "Try again" },
  offline: { icon: "globe", title: "You're offline", description: "Reconnect to the internet to see the latest. We'll refresh when you're back.", primary: "Retry" },
  "first-run": { icon: "zap", title: "Let's get you set up", description: "Create your first project to start. It only takes a minute.", primary: "Create project", secondary: "Watch the tour" },
  "inbox-zero": { icon: "checkCircle", title: "You're all caught up", description: "No new messages. Enjoy the quiet." },
  upload: { icon: "upload", title: "No files yet", description: "Upload a file to get started. PDF, PNG or JPG up to 10 MB.", primary: "Upload file" },
};

export interface EmptyStatePresetProps extends Omit<EmptyStateProps, "title" | "icon" | "action"> {
  preset: EmptyPreset;
  title?: ReactNode;
  icon?: EmptyStateProps["icon"];
  /** Primary button. Hidden unless you pass a handler (or `primaryLabel` with an href via `action`). */
  onPrimary?: () => void;
  onSecondary?: () => void;
  primaryLabel?: string;
  secondaryLabel?: string;
  /** Replace the buttons entirely. */
  action?: ReactNode;
}

/** One of eight ready empty states (no data, no results, no access, error, offline, first run, inbox zero, upload). */
export function EmptyStatePreset({ preset, title, description, icon, onPrimary, onSecondary, primaryLabel, secondaryLabel, action, ...rest }: EmptyStatePresetProps) {
  const p = EMPTY_PRESETS[preset];
  const primary = primaryLabel ?? p.primary, secondary = secondaryLabel ?? p.secondary;
  const buttons = action ?? ((onPrimary && primary) || (onSecondary && secondary) ? (
    <>
      {onPrimary && primary && <Button size="sm" onClick={onPrimary}>{primary}</Button>}
      {onSecondary && secondary && <Button size="sm" variant="outline" onClick={onSecondary}>{secondary}</Button>}
    </>
  ) : undefined);
  return <EmptyState icon={icon ?? p.icon} title={title ?? p.title} description={description ?? p.description} action={buttons} {...rest} />;
}
