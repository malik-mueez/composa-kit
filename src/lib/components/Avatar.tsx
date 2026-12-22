import { useState, type HTMLAttributes } from "react";
import { cn } from "../utils/cn";

export interface AvatarProps extends HTMLAttributes<HTMLSpanElement> {
  src?: string;
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  status?: "online" | "offline" | "busy" | "none";
}

const sizes = { sm: "size-8 text-xs", md: "size-10 text-sm", lg: "size-14 text-base", xl: "size-20 text-xl" };
const dots = { online: "bg-emerald-500", offline: "bg-zinc-400", busy: "bg-red-500", none: "" };

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

export function Avatar({ src, name, size = "md", status = "none", className, ...props }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  return (
    <span className={cn("relative inline-flex shrink-0", sizes[size], className)} {...props}>
      {src && !failed ? (
        <img src={src} alt={name} onError={() => setFailed(true)} className="size-full rounded-full object-cover" />
      ) : (
        <span aria-label={name} className="flex size-full items-center justify-center rounded-full bg-primary/15 font-semibold text-primary">
          {initials(name)}
        </span>
      )}
      {status !== "none" && (
        <span className={cn("absolute end-0 bottom-0 size-[28%] rounded-full ring-2 ring-white dark:ring-zinc-950", dots[status])} />
      )}
    </span>
  );
}
