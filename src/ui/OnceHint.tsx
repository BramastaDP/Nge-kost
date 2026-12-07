import type { ComponentChildren } from 'preact';
import { useState } from 'preact/hooks';

const KEY = 'nge-kost:hints-seen';

function seenSet(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[]); } catch { return new Set(); }
}

/** Petunjuk sekali-lihat untuk fitur baru: tampil sampai ditutup, lalu diingat di perangkat (tanpa memengaruhi simulasi). */
export function OnceHint({ id, title, children }: { id: string; title: string; children: ComponentChildren }) {
  const [open, setOpen] = useState(() => !seenSet().has(id));
  if (!open) return null;
  const close = (): void => {
    setOpen(false);
    try { const s = seenSet(); s.add(id); localStorage.setItem(KEY, JSON.stringify([...s])); } catch { /* abaikan */ }
  };
  return (
    <div class="once-hint" role="note">
      <div><b>💡 {title}</b><small>{children}</small></div>
      <button type="button" onClick={close} aria-label="Tutup petunjuk">Mengerti</button>
    </div>
  );
}
