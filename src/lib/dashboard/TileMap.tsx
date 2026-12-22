import { useState } from "react";
import { cn } from "../utils/cn";

export interface MapTile { id: string; label: string; x: number; y: number }
/** Pakistan's provinces and territories, placed roughly where they are */
export const PK_TILES: MapTile[] = [
  { id: "GB", label: "Gilgit-Baltistan", x: 2, y: 0 }, { id: "KP", label: "Khyber Pakhtunkhwa", x: 1, y: 1 }, { id: "ICT", label: "Islamabad", x: 2, y: 1 },
  { id: "AJK", label: "Azad Kashmir", x: 3, y: 1 }, { id: "BA", label: "Balochistan", x: 1, y: 2 }, { id: "PB", label: "Punjab", x: 2, y: 2 }, { id: "SD", label: "Sindh", x: 2, y: 3 },
];
/** 40 large economies on a tile grid (ISO codes), continents in their usual places */
export const WORLD_TILES: MapTile[] = (
  "CA,Canada,1,0|US,United States,1,1|MX,Mexico,1,2|CO,Colombia,2,3|PE,Peru,2,4|BR,Brazil,3,4|CL,Chile,2,5|AR,Argentina,3,5|" +
  "GB,United Kingdom,5,0|NO,Norway,6,0|SE,Sweden,7,0|RU,Russia,9,0|FR,France,5,1|DE,Germany,6,1|PL,Poland,7,1|UA,Ukraine,8,1|KZ,Kazakhstan,10,1|" +
  "ES,Spain,5,2|IT,Italy,6,2|TR,Türkiye,8,2|IR,Iran,10,2|PK,Pakistan,11,2|CN,China,12,2|KR,South Korea,13,2|JP,Japan,14,2|" +
  "MA,Morocco,5,3|EG,Egypt,7,3|SA,Saudi Arabia,9,3|AE,UAE,10,3|IN,India,11,3|BD,Bangladesh,12,3|VN,Vietnam,13,3|" +
  "NG,Nigeria,6,4|ET,Ethiopia,8,4|KE,Kenya,8,5|TH,Thailand,12,4|MY,Malaysia,12,5|ID,Indonesia,13,5|ZA,South Africa,7,6|AU,Australia,14,6"
).split("|").map((t) => { const [id, label, x, y] = t.split(","); return { id, label, x: Number(x), y: Number(y) }; });

export interface TileMapProps {
  /** Value per tile id, e.g. { PB: 120, SD: 80 } */
  data: Record<string, number>;
  /** "pk", "world", or your own tiles */
  tiles?: "pk" | "world" | MapTile[];
  color?: string;
  valueFormat?: (v: number) => string;
  /** Show the tile id instead of the full name when tiles are small */
  shortLabels?: boolean;
  title?: string;
  className?: string;
}

/** Choropleth on a tile grid: every region gets the same size, so small places are as easy to see and tap as big ones. */
export function TileMap({ data, tiles = "pk", color = "var(--ui-primary)", valueFormat = (v) => v.toLocaleString(), shortLabels, title, className }: TileMapProps) {
  const list = tiles === "pk" ? PK_TILES : tiles === "world" ? WORLD_TILES : tiles;
  const short = shortLabels ?? tiles === "world";
  const vals = list.map((t) => data[t.id]).filter((v): v is number => typeof v === "number");
  const min = Math.min(...vals), max = Math.max(...vals);
  const pct = (v: number) => (max === min ? 70 : 12 + (88 * (v - min)) / (max - min));
  const x0 = Math.min(...list.map((t) => t.x)), y0 = Math.min(...list.map((t) => t.y));
  const cols = Math.max(...list.map((t) => t.x)) - x0 + 1, rows = Math.max(...list.map((t) => t.y)) - y0 + 1;
  const [cur, setCur] = useState<MapTile | null>(null);
  const read = (t: MapTile) => `${t.label}: ${t.id in data ? valueFormat(data[t.id]) : "no data"}`;
  return (
    <figure className={cn("w-full", className)}>
      {title && <figcaption className="mb-3 text-sm font-semibold text-zinc-900 dark:text-white">{title}</figcaption>}
      <div role="list" aria-label={title ?? "Map"} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, auto)`, maxWidth: tiles === "pk" ? 360 : undefined }}>
        {list.map((t) => {
          const v = data[t.id], has = typeof v === "number", p = has ? pct(v) : 0;
          return (
            <div key={t.id} role="listitem" tabIndex={0} aria-label={read(t)} title={read(t)} onPointerEnter={() => setCur(t)} onFocus={() => setCur(t)} onPointerLeave={() => setCur(null)} onBlur={() => setCur(null)}
              className={cn("flex aspect-square min-w-0 flex-col items-center justify-center overflow-hidden rounded-md p-0.5 text-center leading-tight outline-none transition focus-visible:ring-2 focus-visible:ring-zinc-900 dark:focus-visible:ring-white",
                has ? (p > 55 ? "text-white" : "text-zinc-900") : "border border-dashed border-zinc-300 text-zinc-400 dark:border-zinc-700", cur?.id === t.id && "ring-2 ring-zinc-900 dark:ring-white")}
              style={{ gridColumnStart: t.x - x0 + 1, gridRowStart: t.y - y0 + 1, background: has ? `color-mix(in oklab, ${color} ${p}%, #f4f4f5)` : undefined }}>
              <span className="w-full truncate text-[10px] font-semibold sm:text-[11px]">{short ? t.id : t.label}</span>
              {has && !short && <span className="text-[10px] tabular-nums opacity-85">{valueFormat(v)}</span>}
            </div>
          );
        })}
      </div>
      <div className="mt-3 flex items-center gap-2 text-[11px] text-zinc-500 tabular-nums" aria-hidden>
        <span>{vals.length ? valueFormat(min) : ""}</span>
        <span className="h-2 w-28 rounded-full" style={{ background: `linear-gradient(to right, color-mix(in oklab, ${color} 12%, #f4f4f5), ${color})` }} />
        <span>{vals.length ? valueFormat(max) : ""}</span>
        <span className="ms-auto truncate text-zinc-700 dark:text-zinc-300">{cur ? read(cur) : ""}</span>
      </div>
    </figure>
  );
}
