/** Palet warna scene: tosca cat dinding, kuning lampu, biru seng, oranye senja. */
export const C = {
  tosca: '#5fbfae', toscaD: '#3b9585', toscaL: '#a8e0d4',
  lampu: '#f6d36b', seng: '#5b7c99', sengD: '#415d78', senja: '#e8794f',
  bata: '#b5654a', beton: '#cfc7b8', betonD: '#a89f8e', aspal: '#4a4e57', kayu: '#8a5a3c',
  kulit: ['#f1c9a0', '#e0a97a', '#c68a5c', '#a56b43', '#7d4d2f'],
  baju: ['#e8794f', '#5b7c99', '#f6d36b', '#8e6bbf', '#d9534f', '#3b9585', '#f08fb0', '#4a4e57'],
} as const;

type RGB = [number, number, number];
const hex = (c: string): RGB => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) as RGB;
const mix = (a: RGB, b: RGB, t: number): string =>
  `rgb(${a.map((v, i) => Math.round(v + (b[i]! - v) * t)).join(',')})`;

const SKY: { h: number; top: string; bot: string; dark: number }[] = [
  { h: 0, top: '#0f1b33', bot: '#1d2f55', dark: 0.5 },
  { h: 5, top: '#1d2f55', bot: '#e8794f', dark: 0.35 },
  { h: 7, top: '#6fb7e8', bot: '#fbe3b0', dark: 0.05 },
  { h: 12, top: '#4da3e6', bot: '#cfeaf7', dark: 0 },
  { h: 16.5, top: '#6fb0e0', bot: '#fbd9a0', dark: 0.05 },
  { h: 18.2, top: '#7a5fa8', bot: '#f08a4f', dark: 0.22 },
  { h: 19.5, top: '#1d2f55', bot: '#5a4a7a', dark: 0.42 },
  { h: 24, top: '#0f1b33', bot: '#1d2f55', dark: 0.5 },
];

/** Warna langit dan tingkat gelap pada jam tertentu. */
export function skyAt(hour: number): { top: string; bot: string; dark: number } {
  for (let i = 0; i < SKY.length - 1; i++) {
    const a = SKY[i]!;
    const b = SKY[i + 1]!;
    if (hour >= a.h && hour <= b.h) {
      const t = (hour - a.h) / (b.h - a.h);
      return { top: mix(hex(a.top), hex(b.top), t), bot: mix(hex(a.bot), hex(b.bot), t), dark: a.dark + (b.dark - a.dark) * t };
    }
  }
  return { top: SKY[0]!.top, bot: SKY[0]!.bot, dark: 0.5 };
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatClock(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${pad2(h)}.${pad2(m)}`;
}
