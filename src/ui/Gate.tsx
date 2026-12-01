import { Component, type ComponentChildren } from 'preact';

interface Props { deps: readonly unknown[]; children?: ComponentChildren }

/**
 * Gerbang render: anak hanya digambar ulang bila salah satu `deps` berubah. Dipakai untuk peta dan ruang dalam, yang berat
 * digambar, agar detak jam (tiap 500 ms) dan kejadian tak berkaitan tidak membangun ulang ratusan elemen SVG.
 */
export class Gate extends Component<Props> {
  shouldComponentUpdate(next: Props): boolean {
    const a = this.props.deps, b = next.deps;
    return a.length !== b.length || b.some((d, i) => !Object.is(d, a[i]));
  }
  render() { return this.props.children; }
}

/** Lama satu hari cahaya di peta (milidetik nyata): siang-malam di peta berjalan sendiri, lebih lambat dari jam permainan. */
export const VISUAL_DAY_MS = 6 * 60_000;

/**
 * Jam cahaya peta (0–24): mulai sama dengan jam permainan saat dibuat, lalu melaju satu hari tiap `VISUAL_DAY_MS` apa pun
 * kecepatan permainan. Pada 1× satu hari permainan cuma semenit, jadi memakai jam permainan membuat siang-malam berkedip.
 */
export function visualHour(startHour: number, startMs: number, nowMs: number): number {
  const h = (startHour + ((nowMs - startMs) / VISUAL_DAY_MS) * 24) % 24;
  return h < 0 ? h + 24 : h;
}

/** Dibulatkan 30 menit cahaya: peta hanya digambar ulang tiap ±7,5 detik nyata. */
export const lightStep = (hour: number): number => Math.floor(hour * 2) / 2;
