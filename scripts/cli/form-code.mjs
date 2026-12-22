// Field list -> React form code. Pure (no Node APIs): used by the MCP server and the Form builder page.
export const FIELD_TYPES = ["text", "email", "password", "number", "url", "tel", "textarea", "select", "checkbox", "date"];

export const ident = (s, fallback) => { const w = String(s ?? "").replace(/[^A-Za-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean); const id = w.map((x) => x[0].toUpperCase() + x.slice(1)).join(""); return /^[A-Z]/.test(id) ? id : fallback; };
export const key = (s) => String(s ?? "").replace(/[^A-Za-z0-9_]/g, "_").replace(/^(\d)/, "_$1");
export const str = (s) => JSON.stringify(String(s ?? ""));
export const human = (k) => k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Field list -> one React component using Form + FormItem. Exported for tests. */
export function formCode({ fields = [], validation = "rules", name = "MyForm", submitLabel = "Submit" } = {}, pkg = "composa-kit") {
  const list = (Array.isArray(fields) ? fields : []).slice(0, 40).filter((f) => f && f.name).map((f) => ({ ...f, name: key(f.name), label: f.label ?? human(String(f.name)), type: FIELD_TYPES.includes(f.type) ? f.type : /email/i.test(f.name) ? "email" : "text" }));
  if (!list.length) throw new Error('Give fields, e.g. [{ "name": "email", "type": "email", "required": true }].');
  const zod = validation === "zod";
  const comps = new Set(["Button", "Form", "FormItem"]);
  const num = (n) => (Number.isFinite(Number(n)) ? Number(n) : undefined);

  const zodOf = (f) => {
    const req = f.required, min = num(f.min), max = num(f.max), msg = (m) => `, ${str(m)}`;
    let z;
    if (f.type === "checkbox") return req ? `z.literal(true, { message: ${str("Please tick this box to continue")} })` : "z.boolean().optional()";
    if (f.type === "date") return req ? `z.date({ message: ${str(`${f.label} is required`)} })` : "z.date().nullable().optional()";
    if (f.type === "number") { z = "z.coerce.number()" + (min !== undefined ? `.min(${min})` : "") + (max !== undefined ? `.max(${max})` : ""); return req ? z : `${z}.optional()`; }
    if (f.type === "select" && Array.isArray(f.options) && f.options.length) { z = `z.enum([${f.options.map(str).join(", ")}], { message: ${str(`Choose a ${f.label.toLowerCase()}`)} })`; return req ? z : `${z}.optional()`; }
    z = "z.string()";
    if (req) z += `.min(${Math.max(1, min ?? 1)}${msg(min && min > 1 ? `${f.label} needs at least ${min} characters` : `${f.label} is required`)})`;
    else if (min) z += `.min(${min})`;
    if (max !== undefined) z += `.max(${max})`;
    if (f.type === "email") z += `.email(${str("Enter a valid email address")})`;
    if (f.type === "url") z += `.url(${str("Enter a valid URL")})`;
    return req ? z : `${z}.or(z.literal("")).optional()`;
  };
  const rulesOf = (f) => {
    const r = [];
    if (f.required) r.push(f.type === "checkbox" ? `{ validator: (v) => (v ? undefined : ${str("Please tick this box to continue")}) }` : "{ required: true }");
    if (f.type === "email" || f.type === "url" || f.type === "number") r.push(`{ type: "${f.type}" }`);
    if (num(f.min) !== undefined) r.push(`{ min: ${num(f.min)} }`);
    if (num(f.max) !== undefined) r.push(`{ max: ${num(f.max)} }`);
    return r.length ? ` rules={[${r.join(", ")}]}` : "";
  };
  const control = (f) => {
    const aria = "aria-invalid={f.invalid} aria-describedby={f.describedBy}";
    const ph = f.placeholder ? ` placeholder=${str(f.placeholder)}` : "";
    switch (f.type) {
      case "textarea": comps.add("Textarea"); return `<Textarea id={f.id} value={String(f.value ?? "")} onChange={(v) => f.onChange(v)}${ph} ${aria} />`;
      case "select": comps.add("Select"); return `<Select id={f.id} options={[${(f.options ?? []).map(str).join(", ")}]} value={String(f.value ?? "")} onChange={f.onChange}${ph} invalid={f.invalid} describedBy={f.describedBy} />`;
      case "checkbox": comps.add("Checkbox"); return `<Checkbox id={f.id} label=${str(f.label)} checked={Boolean(f.value)} onChange={f.onChange} invalid={f.invalid} describedBy={f.describedBy} />`;
      case "date": comps.add("DatePicker"); return `<DatePicker id={f.id} value={(f.value as Date | null) || null} onChange={f.onChange} />`;
      default: comps.add("Input"); return `<Input id={f.id} type="${f.type}" value={String(f.value ?? "")} onChange={(e) => f.onChange(e.target.value)}${ph} ${aria} />`;
    }
  };
  const items = list.map((f) => {
    const label = f.type === "checkbox" ? "" : ` label=${str(f.label)}`;
    const req = zod && f.required && f.type !== "checkbox" ? " required" : "";
    return `      <FormItem name="${f.name}"${label}${req}${zod ? "" : rulesOf(f)}>\n        {(f) => ${control(f)}}\n      </FormItem>`;
  });
  const comp = ident(name, "MyForm");
  const imports = [`import { ${[...comps].sort().join(", ")} } from "${pkg}";`, ...(zod ? ['import { z } from "zod";'] : [])].join("\n");
  const schema = zod ? `\n\nconst schema = z.object({\n${list.map((f) => `  ${f.name}: ${zodOf(f)},`).join("\n")}\n});\n\nexport type ${comp}Values = z.infer<typeof schema>;` : "";
  const onFinish = zod ? `(values: ${comp}Values) => console.log(values)` : "(values) => console.log(values)";
  return `${imports}${schema}\n\nexport function ${comp}() {\n  return (\n    <Form${zod ? " schema={schema}" : ""} onFinish={${onFinish}}>\n${items.join("\n")}\n      <Button type="submit">${String(submitLabel).replace(/[<>{}]/g, "")}</Button>\n    </Form>\n  );\n}\n`;
}
