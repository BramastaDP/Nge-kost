import { describe, expect, it } from 'vitest';
import { TRAFFIC, type Route } from '../src/data/world';
import { BUS_STOPS, CROSSINGS, LENGTH, SIGNAL_CYCLE, TrafficSim, signalAt } from '../src/ui/world/traffic';

const run = (sim: TrafficSim, seconds: number, crowd = 1, slow = 1, t0 = 0, onStep?: (t: number) => void): number => {
  const dt = 0.05;
  let t = t0;
  for (let i = 0; i < seconds / dt; i++) { sim.step(dt, { t, crowd, slow }); t += dt; onStep?.(t); }
  return t;
};

describe('lampu lalu lintas', () => {
  it('tak pernah hijau bersamaan di dua arah dan tiap fase mengalami hijau, kuning, merah', () => {
    const seen = { a: new Set<string>(), b: new Set<string>() };
    for (let t = 0; t < SIGNAL_CYCLE; t += 0.25) {
      const s = signalAt(t);
      expect(s.a === 'green' && s.b === 'green', `t=${t}`).toBe(false);
      expect((s.a !== 'red' && s.b === 'green') || (s.b !== 'red' && s.a === 'green'), `t=${t}`).toBe(false); // jeda kuning aman
      seen.a.add(s.a); seen.b.add(s.b);
    }
    expect([...seen.a].sort()).toEqual(['green', 'red', 'yellow']);
    expect([...seen.b].sort()).toEqual(['green', 'red', 'yellow']);
    expect(signalAt(3)).toEqual(signalAt(3 + SIGNAL_CYCLE));
  });
});

describe('simulasi lalu lintas', () => {
  const lone = (over: Partial<Route> = {}): TrafficSim => new TrafficSim([{ id: 'x', kind: 'sedan', axis: 'x', lane: 16.6, from: 0, to: 40, dur: 40, delay: 0, color: '#fff', ...over }]);

  it('berhenti di garis saat lampu merah, dan jalan lagi saat hijau (tidak menerobos)', () => {
    const sim = lone();
    const v = sim.vehicles[0]!;
    v.p = 14; v.v = v.vmax;
    // fase A merah mulai t=12 s; mulai simulasi di t=12.5 supaya merah selama ±13 s
    let enteredWhileRed = false;
    const lineFront = 20 - 0.12;
    let t = 12.5;
    for (let i = 0; i < 160; i++) { // 8 detik
      sim.step(0.05, { t, crowd: 1, slow: 1 }); t += 0.05;
      const front = v.p + v.len / 2;
      if (signalAt(t).a === 'red' && front > lineFront + 0.05 && front < 22) enteredWhileRed = true;
    }
    expect(enteredWhileRed).toBe(false);
    expect(v.v).toBeLessThan(0.05); // berhenti menunggu
    expect(v.p + v.len / 2).toBeLessThanOrEqual(lineFront + 0.05);
    // saat hijau berikutnya (t=26) kendaraan melaju melewati persimpangan
    run(sim, 14, 1, 1, t);
    expect(v.p).toBeGreaterThan(22);
  });

  it('kendaraan yang sudah di persimpangan saat lampu berubah tidak berhenti di tengahnya', () => {
    const sim = lone();
    const v = sim.vehicles[0]!;
    v.p = 20.4; v.v = v.vmax; // sudah di dalam persimpangan
    run(sim, 3, 1, 1, 12.5); // merah
    expect(v.p).toBeGreaterThan(22);
  });

  it('antrean: kendaraan di belakang tidak menabrak yang berhenti di depannya', () => {
    const sim = new TrafficSim([
      { id: 'a', kind: 'sedan', axis: 'x', lane: 16.6, from: 0, to: 40, dur: 40, delay: 0, color: '#fff' },
      { id: 'b', kind: 'mpv', axis: 'x', lane: 16.6, from: 0, to: 40, dur: 40, delay: 0, color: '#fff' },
    ]);
    const [a, b] = sim.vehicles as [typeof sim.vehicles[0], typeof sim.vehicles[0]];
    a.p = 16; b.p = 10; a.v = a.vmax; b.v = b.vmax;
    let minGap = Infinity;
    run(sim, 14, 1, 1, 12.5, () => { minGap = Math.min(minGap, a.p - b.p - (a.len + b.len) / 2); });
    expect(minGap).toBeGreaterThan(-0.02);
  });

  it('dalam simulasi panjang seluruh lalu lintas tidak pernah saling menembus di satu lajur', () => {
    const sim = new TrafficSim();
    let worst = Infinity;
    run(sim, 180, 1, 1, 0, () => {
      for (const a of sim.vehicles) for (const b of sim.vehicles) {
        if (a === b || !a.active || !b.active || a.route.axis !== b.route.axis || Math.abs(a.route.lane - b.route.lane) > 0.45 || a.dir !== b.dir) continue;
        if (b.p <= a.p) continue;
        // abaikan pasangan yang salah satunya sedang di luar peta (baru muncul/berputar)
        const inMap = (v: typeof a): boolean => v.p > v.route.from && v.p < v.route.to;
        if (!inMap(a) || !inMap(b)) continue;
        worst = Math.min(worst, b.p - a.p - (a.len + b.len) / 2);
      }
    });
    expect(worst).toBeGreaterThan(-0.05);
  });

  it('bus berhenti beberapa detik di halte', () => {
    const sim = new TrafficSim([{ id: 'bus', kind: 'bus', axis: 'x', lane: 15.3, from: 0, to: 40, dur: 40, delay: 0, color: '#2d6fb3' }]);
    const v = sim.vehicles[0]!;
    v.p = 11; v.v = v.vmax; v.served.clear();
    let stopped = 0, t = 8;
    for (let i = 0; i < 400; i++) { // 20 detik, hijau pada fase A di 0..10 s dan lagi 26+
      sim.step(0.05, { t, crowd: 1, slow: 1 }); t += 0.05;
      if (Math.abs(v.p - BUS_STOPS[0]!) < 1 && v.v < 0.03) stopped += 0.05;
    }
    expect(stopped).toBeGreaterThan(2);
  });

  it('jam malam: kendaraan aktif jauh lebih sedikit daripada jam sibuk, dan semuanya kembali saat ramai', () => {
    const sim = new TrafficSim();
    const t1 = run(sim, 60, 0.1);
    const night = sim.vehicles.filter((v) => v.active && v.p > v.route.from && v.p < v.route.to).length;
    run(sim, 60, 1, 1, t1);
    const rush = sim.vehicles.filter((v) => v.active && v.p > v.route.from && v.p < v.route.to).length;
    expect(rush).toBeGreaterThan(night);
    expect(rush).toBeGreaterThanOrEqual(TRAFFIC.length - 4);
  });

  it('banjir memperlambat laju kendaraan', () => {
    const fast = lone({ lane: 16.6 }), slow = lone({ lane: 16.6 });
    fast.vehicles[0]!.p = 1; slow.vehicles[0]!.p = 1;
    run(fast, 4, 1, 1, 0);
    run(slow, 4, 1, 0.5, 0);
    expect(slow.vehicles[0]!.p).toBeLessThan(fast.vehicles[0]!.p);
  });

  it('semua rute terdefinisi: persimpangan, panjang kendaraan, dan lajur masuk akal', () => {
    for (const r of TRAFFIC) {
      expect(LENGTH[r.kind]).toBeGreaterThan(0);
      expect(r.to).toBeGreaterThan(r.from);
      expect(CROSSINGS[r.axis].length).toBeGreaterThan(0);
    }
    expect(BUS_STOPS.length).toBeGreaterThanOrEqual(3);
  });
});
