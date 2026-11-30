import { describe, expect, it } from 'vitest';
import { LocalOnlineAdapter } from '../src/online/localAdapter';
import { deviceId, isCloudConflict } from '../src/online/device';
import { createNewGame } from '../src/engine/newGame';

const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
const game = () => createNewGame({ seed: 'CC', playerName: 'Bu Sri', playerGender: 'ibu', kostName: 'K', kostType: 'campur', difficulty: 'normal', mode: 'cerita', cityId: 'jakarta' });
const wait = (ms = 3) => new Promise((r) => setTimeout(r, ms));

describe('deteksi bentrok simpanan Cloud', () => {
  it('aturan murni: hanya bentrok bila dari perangkat lain dan sudah berubah sejak dibaca', () => {
    expect(isCloudConflict(null, 'A', null)).toBe(false);
    expect(isCloudConflict({ savedBy: 'A', updatedAt: 't1' }, 'A', null)).toBe(false); // perangkat sendiri
    expect(isCloudConflict({ savedBy: 'B', updatedAt: 't1' }, 'A', 't1')).toBe(false); // sudah dibaca
    expect(isCloudConflict({ savedBy: 'B', updatedAt: 't2' }, 'A', 't1')).toBe(true); // berubah sejak dibaca
    expect(isCloudConflict({ savedBy: 'B', updatedAt: 't1' }, 'A', null)).toBe(true); // belum pernah dibaca
    expect(isCloudConflict({ savedBy: null, updatedAt: 't1' }, 'A', null)).toBe(false); // simpanan lama tanpa penanda
  });

  it('id perangkat dibuat sekali dan stabil', () => {
    const st = mem();
    const a = deviceId(st);
    expect(a).toMatch(/^dev_/);
    expect(deviceId(st)).toBe(a);
    expect(deviceId({ getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); }, removeItem() {} })).toBe('dev_tanpa_penyimpanan');
  });

  it('dua perangkat: tidak saling menimpa tanpa sengaja, dan bisa dipaksa atau dimuat dulu', async () => {
    const st = mem();
    const ad = new LocalOnlineAdapter(st);
    const reg = await ad.signUp('a@b.id', 'rahasia1', 'JuraganA', 'jakarta');
    expect(reg.ok).toBe(true);
    const g = game();

    st.setItem('nge-kost:device', 'perangkat_A');
    const a1 = await ad.uploadCloudSave('auto', g);
    expect(a1.ok).toBe(true);
    await wait();

    // Perangkat B belum pernah membaca slot ini: bentrok (tak menimpa kemajuan A)
    st.setItem('nge-kost:device', 'perangkat_B');
    const b0 = await ad.uploadCloudSave('auto', g, { base: null });
    expect(b0).toMatchObject({ ok: false, error: 'err.cloud_conflict' });
    expect(b0.data!.savedBy).toBe('perangkat_A');

    // B memuat dulu (base = updatedAt yang dibaca) lalu boleh menyimpan
    const b1 = await ad.uploadCloudSave('auto', g, { base: a1.data!.updatedAt });
    expect(b1.ok).toBe(true);
    await wait();

    // A masih memegang base lama: simpanan sudah diubah B -> bentrok; force menimpa
    st.setItem('nge-kost:device', 'perangkat_A');
    const a2 = await ad.uploadCloudSave('auto', g, { base: a1.data!.updatedAt });
    expect(a2).toMatchObject({ ok: false, error: 'err.cloud_conflict' });
    expect(a2.data!.savedBy).toBe('perangkat_B');
    const a3 = await ad.uploadCloudSave('auto', g, { base: a1.data!.updatedAt, force: true });
    expect(a3.ok).toBe(true);
    // perangkat yang sama selalu boleh menyimpan ulang
    const a4 = await ad.uploadCloudSave('auto', g, { base: null });
    expect(a4.ok).toBe(true);
  });

  it('slot berbeda tidak saling mengganggu (multi-slot)', async () => {
    const st = mem();
    const ad = new LocalOnlineAdapter(st);
    await ad.signUp('c@d.id', 'rahasia1', 'JuraganC', 'jakarta');
    const g = game();
    st.setItem('nge-kost:device', 'A');
    await ad.uploadCloudSave('auto', g);
    st.setItem('nge-kost:device', 'B');
    expect((await ad.uploadCloudSave('1', g, { base: null })).ok).toBe(true); // slot lain: tak ada bentrok
    const list = await ad.listCloudSaves();
    expect(list.data!.map((x) => x.slot).sort()).toEqual(['1', 'auto']);
  });
});
