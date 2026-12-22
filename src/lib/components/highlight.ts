// Tiny dependency-free syntax highlighter used by CodeBlock. Pure, so it also runs on the server and in tests.

export type CodeLanguage = "tsx" | "ts" | "jsx" | "js" | "json" | "css" | "html" | "bash" | "text";
export type TokenType = "comment" | "string" | "keyword" | "number" | "tag" | "attr" | "fn" | "punct" | "plain";
export interface Token { type: TokenType; text: string }

const KEYWORDS = new Set("const let var function return if else for while do switch case break continue new class extends import export from default as async await try catch finally throw typeof instanceof in of void null undefined true false this super type interface enum implements public private protected readonly yield static get set".split(" "));
const BASH = new Set("npm npx pnpm yarn bun cd ls echo export sudo git node curl mkdir rm cp mv cat".split(" "));

// One pass, longest-first alternatives. Good enough for docs snippets; not a full parser.
const RULES: Record<string, [TokenType, RegExp][]> = {
  js: [
    ["comment", /\/\/[^\n]*|\/\*[\s\S]*?\*\//y], ["string", /`(?:\\[\s\S]|[^`\\])*`|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/y],
    ["tag", /<\/?[A-Za-z][\w.-]*|\/?>/y], ["number", /\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b/iy], ["fn", /[A-Za-z_$][\w$]*(?=\s*\()/y],
    ["plain", /[A-Za-z_$][\w$]*/y], ["punct", /[{}()[\];,.:=+\-*/%!?&|<>^~]+/y],
  ],
  json: [["string", /"(?:\\.|[^"\\\n])*"(?=\s*:)/y], ["string", /"(?:\\.|[^"\\\n])*"/y], ["number", /-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b/iy], ["keyword", /\b(?:true|false|null)\b/y], ["punct", /[{}[\],:]/y]],
  css: [["comment", /\/\*[\s\S]*?\*\//y], ["string", /"[^"\n]*"|'[^'\n]*'/y], ["attr", /[a-z-]+(?=\s*:)/y], ["number", /-?\d+(?:\.\d+)?(?:px|rem|em|%|vh|vw|s|ms|deg)?/y], ["keyword", /@[a-z-]+|--[\w-]+/y], ["punct", /[{}();:,]/y]],
  html: [["comment", /<!--[\s\S]*?-->/y], ["tag", /<\/?[A-Za-z][\w-]*|\/?>/y], ["attr", /[a-zA-Z-:]+(?==)/y], ["string", /"[^"]*"|'[^']*'/y]],
  bash: [["comment", /#[^\n]*/y], ["string", /"(?:\\.|[^"\\])*"|'[^']*'/y], ["attr", /--?[\w-]+/y], ["plain", /[\w@./:-]+/y]],
};
const RULESET: Record<CodeLanguage, [TokenType, RegExp][]> = { tsx: RULES.js, ts: RULES.js, jsx: RULES.js, js: RULES.js, json: RULES.json, css: RULES.css, html: RULES.html, bash: RULES.bash, text: [] };

/** Split code into typed tokens. Pure and dependency-free, so it also runs on the server. */
export function tokenize(code: string, lang: CodeLanguage = "tsx"): Token[] {
  const rules = RULESET[lang] ?? [];
  const out: Token[] = [];
  let i = 0, plain = "";
  const flush = () => { if (plain) { out.push({ type: "plain", text: plain }); plain = ""; } };
  while (i < code.length) {
    let hit: Token | null = null;
    for (const [type, re] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (m && m[0]) {
        let t: TokenType = type;
        if (type === "plain" && lang !== "bash" && KEYWORDS.has(m[0])) t = "keyword";
        else if (type === "plain" && lang === "bash" && BASH.has(m[0]) && (i === 0 || /[\n;&|]\s*$/.test(code.slice(0, i)))) t = "fn";
        hit = { type: t, text: m[0] };
        break;
      }
    }
    if (hit && hit.type !== "plain") { flush(); out.push(hit); i += hit.text.length; }
    else if (hit) { plain += hit.text; i += hit.text.length; }
    else { plain += code[i]; i++; }
  }
  flush();
  return out;
}
