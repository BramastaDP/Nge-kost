import { useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { tierOf } from '../../data/decor';
import type { GameState } from '../../engine/types';
import { detailedAssets } from '../../systems/cashflow';

interface Props {
  g: GameState;
  defaultOpen?: boolean;
  onRank?: () => void;
}

const pct = (part: number, total: number): number => (total > 0 ? Math.round((part / total) * 100) : 0);

/** Kartu rincian Total Aset & Kekayaan Bersih (Kost Utama, Kavling, Cabang, Landmark, Kas, Utang). */
export function AssetBreakdownCard({ g, defaultOpen = false, onRank }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const d = detailedAssets(g);
  const ab = d.summary;
  const gross = Math.max(1, Math.max(0, ab.cash) + ab.totalAssets);
  const segs = [
    { id: 'cash', label: 'Kas Tunai', value: Math.max(0, ab.cash), color: '#2a9d8f' },
    { id: 'kost', label: 'Kost Utama', value: ab.kostProperty, color: '#f4c95d' },
    { id: 'lots', label: 'Kavling', value: ab.lots, color: '#5b7c99' },
    { id: 'branches', label: 'Cabang', value: ab.branches, color: '#8b5cf6' },
    { id: 'landmarks', label: 'Landmark', value: ab.landmarks, color: '#e76f51' },
  ].filter((x) => x.value > 0);

  return (
    <div class="card active">
      <div class="row between">
        <h3>💎 Total Aset &amp; Kekayaan</h3>
        <span class="tag gold">{formatRupiah(ab.netWorth)}</span>
      </div>
      <div class="kv">
        <span>Kas Tunai: <b class={ab.cash < 0 ? 'neg' : 'pos'}>{formatRupiah(ab.cash)}</b></span>
        <span>Total Aset: <b>{formatRupiah(ab.totalAssets)}</b></span>
        {ab.debt > 0 && <span class="neg">Sisa Utang: <b>−{formatRupiah(ab.debt)}</b></span>}
      </div>

      {/* Bar komposisi kekayaan */}
      <div class="asset-bar" aria-label="Komposisi kekayaan">
        {segs.map((seg) => (
          <i
            key={seg.id}
            style={{ width: `${Math.max(2, (seg.value / gross) * 100)}%`, background: seg.color }}
            title={`${seg.label}: ${formatRupiah(seg.value)} (${pct(seg.value, gross)}%)`}
          />
        ))}
      </div>
      <div class="asset-legend">
        {segs.map((seg) => (
          <span key={seg.id}>
            <b style={{ background: seg.color }} />
            {seg.label} {pct(seg.value, gross)}%
          </span>
        ))}
      </div>

      <div class="row wrap between" style="margin-top:2px;">
        <button type="button" onClick={() => setOpen((v) => !v)}>
          {open ? '▲ Sembunyikan Rincian Aset' : '▼ Lihat Rincian Semua Aset'}
        </button>
        {onRank && <button type="button" onClick={onRank}>🏆 Peringkat Paling Kaya</button>}
      </div>

      {open && (
        <div class="asset-detail stack">
          {/* 1. Kost Utama */}
          <div class="asset-group">
            <div class="row between">
              <b>🏠 {d.kost.name}</b>
              <b>{formatRupiah(d.kost.total)}</b>
            </div>
            <small class="hint">
              {d.kost.floors} lantai · {d.kost.occupied}/{d.kost.rooms} kamar terisi · {t(`tier.${tierOf(d.kost.tier).id}`)}
              {d.kost.commonCount > 0 ? ` · ${d.kost.commonCount} fasilitas bersama` : ''}
              {d.kost.warungLevel > 0 ? ` · Warung Lv ${d.kost.warungLevel}` : ''}
            </small>
            <div class="cf-sublist">
              <div class="row between"><span>• Properti dasar &amp; tanah (ikut inflasi &amp; pasar)</span><b>{formatRupiah(d.kost.baseValue)}</b></div>
              {d.kost.capexValue > 0 && (
                <div class="row between">
                  <span>• Nilai buku modal kamar/lantai/fasilitas (75% dari {formatRupiah(d.kost.capexSpent)})</span>
                  <b>{formatRupiah(d.kost.capexValue)}</b>
                </div>
              )}
            </div>
          </div>

          {/* 2. Kavling & Usaha */}
          <div class="asset-group">
            <div class="row between">
              <b>📍 Kavling &amp; Usaha ({d.lots.length})</b>
              <b>{formatRupiah(ab.lots)}</b>
            </div>
            {d.lots.length === 0 ? (
              <small class="hint">Belum memiliki kavling tanah/usaha.</small>
            ) : (
              <div class="cf-sublist">
                {d.lots.map((l) => (
                  <div key={l.lotId} class="cf-subitem">
                    <div class="row between">
                      <span>
                        • {l.name}
                        {l.buildingKind ? ` (${t(`building.${l.buildingKind}`)} Lv ${l.level})` : ' (Tanah kosong)'}
                      </span>
                      <b>{formatRupiah(l.totalValue)}</b>
                    </div>
                    <small class="hint">
                      Tanah {formatRupiah(l.landValue)}
                      {l.buildingValue > 0 ? ` + Bangunan ${formatRupiah(l.buildingValue)}` : ''}
                      {l.estMonthlyNet > 0 ? ` · Est. +${formatRupiah(l.estMonthlyNet)}/bln` : ''}
                    </small>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3. Cabang Kota Lain */}
          <div class="asset-group">
            <div class="row between">
              <b>🏙️ Cabang Kota Lain ({d.branches.length})</b>
              <b>{formatRupiah(ab.branches)}</b>
            </div>
            {d.branches.length === 0 ? (
              <small class="hint">Belum membuka cabang di kota lain.</small>
            ) : (
              <div class="cf-sublist">
                {d.branches.map((b) => (
                  <div key={b.cityId} class="cf-subitem">
                    <div class="row between">
                      <span>• Cabang {b.name} (Lv {b.level}{b.manager ? ' · Manajer' : ''})</span>
                      <b>{formatRupiah(b.bookValue)}</b>
                    </div>
                    <small class="hint">
                      Modal awal {formatRupiah(b.paid)} · Est. bersih {b.estMonthlyNet >= 0 ? '+' : ''}{formatRupiah(b.estMonthlyNet)}/bln
                    </small>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 4. Landmark Kota */}
          {d.landmarks.length > 0 && (
            <div class="asset-group">
              <div class="row between">
                <b>🏛️ Landmark Kota ({d.landmarks.length})</b>
                <b>{formatRupiah(ab.landmarks)}</b>
              </div>
              <div class="cf-sublist">
                {d.landmarks.map((lm) => (
                  <div key={lm.id} class="cf-subitem">
                    <div class="row between">
                      <span>• {lm.name}</span>
                      <b>{formatRupiah(lm.bookValue)}</b>
                    </div>
                    <small class="hint">Nilai buku 75% modal · Pasif ~+{formatRupiah(lm.estMonthlyIncome)}/bln</small>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Ringkasan Rumus */}
          <div class="asset-formula">
            <div class="row between"><span>Kas Tunai</span><b class={ab.cash < 0 ? 'neg' : 'pos'}>{formatRupiah(ab.cash)}</b></div>
            <div class="row between"><span>Total Aset Properti &amp; Usaha</span><b>+ {formatRupiah(ab.totalAssets)}</b></div>
            {ab.debt > 0 && <div class="row between"><span class="neg">Sisa Utang Pinjaman</span><b class="neg">− {formatRupiah(ab.debt)}</b></div>}
            <div class="row between asset-total"><span>Kekayaan Bersih (Skor Peringkat)</span><b>{formatRupiah(ab.netWorth)}</b></div>
          </div>
        </div>
      )}
    </div>
  );
}
