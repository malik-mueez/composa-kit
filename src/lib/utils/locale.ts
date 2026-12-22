// South Asia & MENA helpers: digits, currency, lakh/crore, phone, CNIC, IBAN, Hijri. Intl-based, no dependencies.

export type DigitStyle = "latn" | "arab" | "arabext"; // 0123 · ٠١٢٣ (Arabic) · ۰۱۲۳ (Persian)
export type Lang = "en" | "ar" | "hi" | "es" | "pt" | "fr" | "de" | "id" | "tr" | "zh";

const ZERO: Record<DigitStyle, number> = { latn: 48, arab: 0x660, arabext: 0x6f0 };

/** Swaps ASCII digits (and separators, for Arabic-script digits) into the chosen style. */
export function toDigits(s: string, style: DigitStyle = "latn"): string {
  if (style === "latn") return s;
  return s.replace(/[0-9]/g, (d) => String.fromCharCode(ZERO[style] + +d)).replace(/,/g, "٬").replace(/\./g, "٫");
}
/** Any digit style back to ASCII, e.g. for parsing what a user typed with an Arabic or Persian keyboard. */
export const fromDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0)).replace(/٬/g, ",").replace(/٫/g, ".");

export interface NumberOptions { digits?: DigitStyle; /** "indian" = 1,00,000 (lakh) · "intl" = 100,000 */ grouping?: "indian" | "intl"; decimals?: number }
export function formatNumber(n: number, { digits = "latn", grouping = "intl", decimals }: NumberOptions = {}): string {
  const s = new Intl.NumberFormat(grouping === "indian" ? "en-IN" : "en-US", decimals === undefined ? { maximumFractionDigits: 2 } : { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(n);
  return toDigits(s, digits);
}

const UNITS: Partial<Record<Lang, { crore: string; lakh: string }>> = { en: { crore: "crore", lakh: "lakh" }, ar: { crore: "كرور", lakh: "لاك" } };
/** 150000 → "1.5 lakh", 20000000 → "2 crore"; below a lakh it's a grouped number. */
export function formatLakh(n: number, { lang = "en", digits = "latn" }: { lang?: Lang; digits?: DigitStyle } = {}): string {
  const abs = Math.abs(n), sign = n < 0 ? "-" : "";
  const fmt = (v: number) => toDigits(String(+v.toFixed(2)), digits);
  if (abs >= 1e7) return `${sign}${fmt(abs / 1e7)} ${(UNITS[lang] ?? UNITS.en!).crore}`;
  if (abs >= 1e5) return `${sign}${fmt(abs / 1e5)} ${(UNITS[lang] ?? UNITS.en!).lakh}`;
  return formatNumber(n, { digits, grouping: "indian" });
}

export type CurrencyCode = "PKR" | "INR" | "AED" | "SAR" | "QAR" | "BDT";
interface CurrencyInfo { en: string; native: string; /** native symbol goes after the number */ nativeAfter: boolean; grouping: "indian" | "intl"; decimals: number }
export const CURRENCIES: Record<CurrencyCode, CurrencyInfo> = {
  PKR: { en: "Rs", native: "Rs", nativeAfter: false, grouping: "indian", decimals: 0 },
  INR: { en: "₹", native: "₹", nativeAfter: false, grouping: "indian", decimals: 0 },
  BDT: { en: "৳", native: "৳", nativeAfter: false, grouping: "indian", decimals: 0 },
  AED: { en: "AED", native: "د.إ", nativeAfter: true, grouping: "intl", decimals: 2 },
  SAR: { en: "SAR", native: "ر.س", nativeAfter: true, grouping: "intl", decimals: 2 },
  QAR: { en: "QAR", native: "ر.ق", nativeAfter: true, grouping: "intl", decimals: 2 },
};
export interface CurrencyOptions extends NumberOptions { lang?: Lang; /** "1.5 lakh" style for PKR/INR/BDT */ compact?: boolean }
/** "Rs 1,50,000" · "₹2 crore" · "AED 1,250.00" · "١٬٢٥٠٫٠٠ د.إ" */
export function formatCurrency(amount: number, code: CurrencyCode, { lang = "en", digits, grouping, decimals, compact }: CurrencyOptions = {}): string {
  const c = CURRENCIES[code], d = digits ?? (lang === "ar" ? "arab" : "latn");
  const num = compact && c.grouping === "indian" && Math.abs(amount) >= 1e5 ? formatLakh(amount, { lang, digits: d }) : formatNumber(amount, { digits: d, grouping: grouping ?? c.grouping, decimals: decimals ?? c.decimals });
  if (lang !== "en" && c.nativeAfter) return `${num} ${c.native}`;
  const sym = lang === "en" ? c.en : c.native;
  return /^[A-Za-z]/.test(sym) ? `${sym} ${num}` : `${sym}${num}`;
}

/** Fills # in `mask` with the digits of `value`; stops when digits run out. */
export function applyMask(value: string, mask: string): string {
  const ds = fromDigits(value).replace(/\D/g, "");
  let out = "", i = 0;
  for (const ch of mask) {
    if (i >= ds.length) break;
    out += ch === "#" ? ds[i++] : ch;
  }
  return out;
}

export type PhoneCountry = "PK" | "IN" | "AE" | "SA";
export const PHONE_COUNTRIES: Record<PhoneCountry, { name: string; dial: string; mask: string; placeholder: string; pattern: RegExp }> = {
  PK: { name: "Pakistan", dial: "+92", mask: "####-#######", placeholder: "03XX-XXXXXXX", pattern: /^03\d{9}$/ },
  IN: { name: "India", dial: "+91", mask: "#####-#####", placeholder: "98765-43210", pattern: /^[6-9]\d{9}$/ },
  AE: { name: "UAE", dial: "+971", mask: "###-###-####", placeholder: "05X-XXX-XXXX", pattern: /^05\d{8}$/ },
  SA: { name: "Saudi Arabia", dial: "+966", mask: "###-###-####", placeholder: "05X-XXX-XXXX", pattern: /^05\d{8}$/ },
};
/** National digits from anything typed: "+92 300 1234567", "0092…", "۰۳۰۰…" → "03001234567". */
export function nationalDigits(input: string, country: PhoneCountry): string {
  let d = fromDigits(input).replace(/[^\d+]/g, "");
  const cc = PHONE_COUNTRIES[country].dial.slice(1);
  if (d.startsWith("+")) d = d.slice(1); else if (d.startsWith("00")) d = d.slice(2); else return d.replace(/\D/g, "");
  if (d.startsWith(cc)) d = d.slice(cc.length);
  d = d.replace(/\D/g, "");
  return country === "IN" ? d : d.startsWith("0") ? d : `0${d}`;
}
export const formatPhone = (input: string, country: PhoneCountry) => applyMask(nationalDigits(input, country), PHONE_COUNTRIES[country].mask);
export const isValidPhone = (input: string, country: PhoneCountry) => PHONE_COUNTRIES[country].pattern.test(nationalDigits(input, country));
/** E.164, e.g. +923001234567, or null when invalid. */
export function toE164(input: string, country: PhoneCountry): string | null {
  const d = nationalDigits(input, country);
  if (!PHONE_COUNTRIES[country].pattern.test(d)) return null;
  return PHONE_COUNTRIES[country].dial + (country === "IN" ? d : d.slice(1));
}

/** Pakistani CNIC: 12345-1234567-1. */
export const formatCnic = (input: string) => applyMask(input, "#####-#######-#");
/**
 * Format check only: 13 digits, first digit is a province code (1–7). NADRA publishes no checksum,
 * so a well-formed number can still be unissued.
 */
export function cnicError(input: string): string | null {
  const d = fromDigits(input).replace(/\D/g, "");
  if (d.length !== 13) return "A CNIC has 13 digits.";
  if (!/^[1-7]/.test(d)) return "The first digit should be 1–7.";
  return null;
}

const ibanMod97 = (iban: string) => {
  const s = iban.slice(4) + iban.slice(0, 4);
  let r = 0;
  for (const ch of s) { const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55); for (const x of v) r = (r * 10 + +x) % 97; }
  return r;
};
export const compactIban = (input: string) => fromDigits(input).replace(/[\s-]/g, "").toUpperCase();
/** "PK36SCBL0000001123456702" → "PK36 SCBL 0000 0011 2345 6702" */
export const formatIban = (input: string) => compactIban(input).replace(/[^A-Z0-9]/g, "").slice(0, 34).replace(/(.{4})(?=.)/g, "$1 ");
/** Pakistani IBAN: PK + 2 check digits + 4-letter bank code + 16 digits, and the mod-97 checksum. */
export function pkIbanError(input: string): string | null {
  const s = compactIban(input);
  if (!s.startsWith("PK")) return "A Pakistani IBAN starts with PK.";
  if (s.length !== 24) return "A Pakistani IBAN has 24 characters.";
  if (!/^PK\d{2}[A-Z]{4}\d{16}$/.test(s)) return "Format: PK, 2 digits, 4-letter bank code, 16 digits.";
  return ibanMod97(s) === 1 ? null : "This IBAN's check digits don't match. Check for a typo.";
}

/* ── Hijri (Umm al-Qura) ──────────────────────────────── */
const HIJRI_LOCALE = (lang: Lang) => lang; // Intl takes every site language as is
export function hijriParts(date: Date): { day: number; month: number; year: number } {
  const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { day: "numeric", month: "numeric", year: "numeric" }).formatToParts(date);
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? "0", 10);
  return { day: get("day"), month: get("month"), year: get("year") };
}
/** "15 Ramadan 1446 AH" · "١٥ رمضان ١٤٤٦ هـ" */
export function formatHijri(date: Date, { lang = "en", digits, month = "long" }: { lang?: Lang; digits?: DigitStyle; month?: "long" | "short" | "numeric" } = {}): string {
  const nu = digits ?? (lang === "ar" ? "arab" : "latn");
  return new Intl.DateTimeFormat(`${HIJRI_LOCALE(lang)}-u-ca-islamic-umalqura-nu-${nu}`, { day: "numeric", month, year: "numeric" }).format(date);
}
export function formatGregorian(date: Date, { lang = "en", digits, month = "long" }: { lang?: Lang; digits?: DigitStyle; month?: "long" | "short" | "numeric" } = {}): string {
  const nu = digits ?? (lang === "ar" ? "arab" : "latn");
  return new Intl.DateTimeFormat(`${lang === "en" ? "en-GB" : HIJRI_LOCALE(lang)}-u-ca-gregory-nu-${nu}`, { day: "numeric", month, year: "numeric" }).format(date);
}

/** 0 = Sunday, 1 = Monday, 6 = Saturday. Pakistan, India and UAE start on Monday; Saudi/Qatar on Sunday; Egypt on Saturday. */
export function weekStartFor(region = "PK"): 0 | 1 | 6 {
  const r = region.toUpperCase();
  if (["SA", "QA", "KW", "BH", "OM", "JO", "IL", "YE"].includes(r)) return 0;
  if (["EG", "DZ", "LY", "SY", "IQ", "SD", "AF", "IR"].includes(r)) return 6;
  return 1;
}
