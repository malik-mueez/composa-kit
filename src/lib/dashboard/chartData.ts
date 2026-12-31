export type Datum = Record<string, string | number>;

const num = (d: Datum, k: string) => Number(d[k]) || 0;

/** Largest-Triangle-Three-Buckets: keeps the visual shape of 10,000+ points while drawing `threshold` of them. */
export function downsample<T extends Datum>(data: T[], key: string, threshold: number): T[] {
  if (threshold >= data.length || threshold < 3) return data;
  const out: T[] = [data[0]];
  const every = (data.length - 2) / (threshold - 2);
  let a = 0;
  for (let i = 0; i < threshold - 2; i++) {
    const s = Math.floor((i + 1) * every) + 1, e = Math.min(Math.floor((i + 2) * every) + 1, data.length);
    let ax = 0, ay = 0;
    for (let j = s; j < e; j++) { ax += j; ay += num(data[j], key); }
    ax /= e - s; ay /= e - s;
    const rs = Math.floor(i * every) + 1, re = Math.floor((i + 1) * every) + 1, py = num(data[a], key);
    let max = -1, pick = rs;
    for (let j = rs; j < re; j++) {
      const area = Math.abs((a - ax) * (num(data[j], key) - py) - (a - j) * (ay - py));
      if (area > max) { max = area; pick = j; }
    }
    out.push(data[pick]); a = pick;
  }
  out.push(data[data.length - 1]);
  return out;
}

/** CSV text for any rows of data. */
export function toCsv(data: Datum[]) {
  const keys = Object.keys(data[0] ?? {});
  const q = (v: unknown) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return [keys.join(","), ...data.map((d) => keys.map((k) => q(d[k])).join(","))].join("\n");
}

/** Pearson correlation and least-squares fit (exported for tests). */
export function linearFit(pts: [number, number][]) {
  const n = pts.length;
  if (n < 2) return { slope: 0, intercept: pts[0]?.[1] ?? 0, r: 0 };
  const mx = pts.reduce((s, p) => s + p[0], 0) / n, my = pts.reduce((s, p) => s + p[1], 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }
  const slope = sxx ? sxy / sxx : 0;
  return { slope, intercept: my - slope * mx, r: sxx && syy ? sxy / Math.sqrt(sxx * syy) : 0 };
}

/** Arrow keys walk the points; RTL flips left/right so "forward" follows reading order. */
export function chartKeyStep(key: string, n: number, rtl: boolean, cur: number | null) {
  const fwd = rtl ? "ArrowLeft" : "ArrowRight", back = rtl ? "ArrowRight" : "ArrowLeft";
  const c = cur ?? -1;
  return key === fwd ? Math.min(n - 1, c + 1) : key === back ? Math.max(0, c < 0 ? 0 : c - 1) : key === "Home" ? 0 : key === "End" ? n - 1 : key === "Escape" ? null : undefined;
}
