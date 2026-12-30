/** Read "a.b.0.c" from nested values. */
export function getIn(obj: unknown, path: string): unknown {
  return path.split(".").reduce<unknown>((o, k) => (o == null ? undefined : (o as Record<string, unknown>)[k]), obj);
}

/** Copy of obj with "a.b.0.c" set to value (arrays for numeric keys). */
export function setIn<T>(obj: T, path: string, value: unknown): T {
  const [k, ...rest] = path.split(".");
  const src = obj as unknown as Record<string, unknown> | unknown[] | undefined;
  const base: Record<string, unknown> = Array.isArray(src) ? ([...src] as unknown as Record<string, unknown>) : { ...(src as Record<string, unknown> | undefined) };
  base[k] = rest.length ? setIn(base[k] ?? (/^\d+$/.test(rest[0]) ? [] : {}), rest.join("."), value) : value;
  return base as unknown as T;
}
