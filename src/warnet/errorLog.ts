/** Catatan galat lokal (maksimal 20) untuk membantu laporan masalah. Tidak dikirim otomatis. */
const KEY = 'warnet:errors';

export function installErrorLog(): void {
  const add = (text: string) => {
    try {
      const list = JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as { t: number; m: string }[];
      list.push({ t: Date.now(), m: text.slice(0, 300) });
      window.localStorage.setItem(KEY, JSON.stringify(list.slice(-20)));
    } catch { /* abaikan */ }
  };
  window.addEventListener('error', (e) => add(`${e.message} @${e.filename?.split('/').pop() ?? '?'}:${e.lineno ?? 0}`));
  window.addEventListener('unhandledrejection', (e) => add(`promise: ${String((e.reason as Error)?.message ?? e.reason)}`));
}

export function errorLines(): string[] {
  try { return (JSON.parse(window.localStorage.getItem(KEY) ?? '[]') as { t: number; m: string }[]).map((x) => `${new Date(x.t).toISOString()} ${x.m}`); } catch { return []; }
}
