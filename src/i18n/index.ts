import { id } from './id';

const dictionaries: Record<string, Record<string, string>> = { id };
let locale = 'id';

/** Tambah kamus (mis. teks kejadian dari berkas data). Kunci yang sama ditimpa. */
export function addMessages(locale: string, messages: Record<string, string>): void {
  dictionaries[locale] = { ...(dictionaries[locale] ?? {}), ...messages };
}

export function setLocale(l: string): void {
  if (dictionaries[l]) locale = l;
}

export function hasKey(key: string): boolean {
  return key in (dictionaries[locale] ?? {});
}

type Params = Record<string, string | number>;
type Formatter = (v: string | number) => string;

// Formatter diisi oleh format.ts supaya tidak ada impor melingkar.
const formatters: Record<string, Formatter> = {};
export function registerFormatter(name: string, fn: Formatter): void {
  formatters[name] = fn;
}

/**
 * Ambil teks berdasarkan kunci.
 * `{nama}` diganti dari params; `{amount|rp}` memakai formatter; `{x|t}` menerjemahkan nilai sebagai kunci.
 */
export function t(key: string, params: Params = {}): string {
  const raw = dictionaries[locale]?.[key];
  if (raw === undefined) return key;
  return raw.replace(/\{(\w+)(?:\|(\w+))?\}/g, (_, k: string, f?: string) => {
    const v = params[k];
    if (v === undefined) return `{${k}}`;
    if (f && formatters[f]) return formatters[f](v);
    return String(v);
  });
}
