import type { CSSProperties, ReactNode } from "react";
import { cn } from "../utils/cn";

export interface ThemeTokens {
  /** Brand colour used by buttons, links, focus rings and selected states */
  primary?: string;
  /** Text colour on top of primary */
  primaryForeground?: string;
  /** Corner radius, e.g. "0.5rem" */
  radius?: string;
  /** Font for headings */
  fontDisplay?: string;
}

export interface ConfigProviderProps {
  theme?: ThemeTokens;
  className?: string;
  children: ReactNode;
}

/**
 * Themes every component inside it through CSS variables. Nest it to theme one section differently.
 * To theme the whole app, you can instead set the variables on :root in your CSS.
 */
export function ConfigProvider({ theme = {}, className, children }: ConfigProviderProps) {
  const vars: Record<string, string> = {};
  if (theme.primary) vars["--ui-primary"] = theme.primary;
  if (theme.primaryForeground) vars["--ui-primary-foreground"] = theme.primaryForeground;
  if (theme.radius) vars["--ui-radius"] = theme.radius;
  if (theme.fontDisplay) vars["--ui-font-display"] = theme.fontDisplay;
  return <div className={cn("contents", className)} style={vars as CSSProperties}>{children}</div>;
}
