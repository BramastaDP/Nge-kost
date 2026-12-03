export interface LiveEventConfig {
  active: boolean;
  title: string;
  rentMult: number;
  xpMult: number;
  buildDiscountPct: number;
  expiresAt: string | null;
}

const NEUTRAL: LiveEventConfig = {
  active: false,
  title: '',
  rentMult: 1,
  xpMult: 1,
  buildDiscountPct: 0,
  expiresAt: null,
};

let current: LiveEventConfig = { ...NEUTRAL };

export function setLiveEvent(ev: Partial<LiveEventConfig> | null | undefined): LiveEventConfig {
  if (!ev || !ev.active) {
    current = { ...NEUTRAL };
    return current;
  }
  if (ev.expiresAt && Date.parse(ev.expiresAt) <= Date.now()) {
    current = { ...NEUTRAL };
    return current;
  }
  current = {
    active: true,
    title: String(ev.title ?? '').trim() || 'Event Spesial Admin',
    rentMult: Math.max(1, Math.min(3, Number(ev.rentMult) || 1)),
    xpMult: Math.max(1, Math.min(5, Number(ev.xpMult) || 1)),
    buildDiscountPct: Math.max(0, Math.min(50, Math.round(Number(ev.buildDiscountPct) || 0))),
    expiresAt: ev.expiresAt ? String(ev.expiresAt) : null,
  };
  return current;
}

export function getLiveEvent(): LiveEventConfig {
  if (current.active && current.expiresAt && Date.parse(current.expiresAt) <= Date.now()) {
    current = { ...NEUTRAL };
  }
  return current;
}

/** Diskon biaya bangun/beli kamar & lantai saat Event LiveOps aktif (0% jika tidak ada event). */
export function applyBuildDiscount(cost: number): number {
  const ev = getLiveEvent();
  if (!ev.active || ev.buildDiscountPct <= 0) return cost;
  return Math.max(100_000, Math.round((cost * (100 - ev.buildDiscountPct)) / 100 / 50_000) * 50_000);
}
