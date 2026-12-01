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

/** Jam untuk gambar peta: dibulatkan ke langkah tertentu (menit permainan) agar langit dan bayangan tak berubah tiap detik. */
export function mapHour(hour: number, speed: number): number {
  const stepMin = speed >= 24 ? 360 : speed >= 8 ? 120 : speed >= 2 ? 60 : 30;
  return Math.floor((hour * 60) / stepMin) * stepMin / 60;
}
