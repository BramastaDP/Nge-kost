import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n';
import { formatRupiah } from '../../i18n/format';
import { DECOR_ITEMS, FACADES, SIGNS, SIGN_BY_ID } from '../../data/decor';
import { gateOpen, GATES } from '../../data/progress';
import { containsProfanity } from '../../online/profanity';
import { decorCost, facadeCost, hasDecor, hasFacade, hasSign, MAX_DECOR_PRESETS, signCost, renameKostCost } from '../../systems/decor';
import { store, useStore } from '../store';

export function DecorSheet() {
  const s = useStore();
  const g = s.state!;
  const open = gateOpen(g.progress.xp, 'hias');

  const currentKostName = g.properties[0]?.name || 'Kost';
  const [nameInput, setNameInput] = useState(currentKostName);
  useEffect(() => { setNameInput(currentKostName); }, [currentKostName]);
  const [nameMsg, setNameMsg] = useState('');
  const [nameErr, setNameErr] = useState('');

  const activeSign = SIGN_BY_ID[g.decor.sign] ?? SIGN_BY_ID.klasik!;
  const propType = g.properties[0]?.rooms[0]?.type ?? 'campur';
  const renameCost = renameKostCost(g);

  const isProfane = containsProfanity(nameInput.trim());
  const canRename =
    open &&
    nameInput.trim().length >= 3 &&
    nameInput.trim().length <= 30 &&
    !isProfane &&
    nameInput.trim() !== currentKostName &&
    g.finance.cash >= renameCost;

  const handleRename = () => {
    setNameMsg('');
    setNameErr('');
    const res = store.dispatch({ type: 'rename_kost', name: nameInput.trim() });
    if (!res.ok) {
      setNameErr(t(res.error ?? 'err.generic'));
    } else {
      setNameMsg('Papan nama kosan berhasil diperbarui!');
    }
  };

  return (
    <section>
      <p class="hint">{t('decor.intro')}</p>
      {!open && <p class="neg">🔒 {t('level.locked', { n: GATES.hias })}</p>}

      {/* Pratinjau & Kustomisasi Papan Nama Kos */}
      <h3>{t('decor.rename_title')}</h3>
      <p class="hint" style="margin-top:-4px;margin-bottom:8px;">{t('decor.rename_desc')}</p>

      {/* Visual Live Signboard Preview */}
      <div
        style={{
          background: activeSign.bg,
          border: `2px solid ${activeSign.border}`,
          borderRadius: '10px',
          padding: '12px 16px',
          textAlign: 'center',
          boxShadow: activeSign.glow ? `0 0 14px ${activeSign.glow}` : '0 3px 8px rgba(0,0,0,0.12)',
          margin: '8px 0 12px',
          transition: 'all 0.2s ease',
        }}
      >
        <div style={{ fontSize: '1.25rem', fontWeight: 900, color: activeSign.title, letterSpacing: '0.04em' }}>
          {(nameInput.trim() || currentKostName).toUpperCase()}
        </div>
        <div style={{ fontSize: '0.75rem', fontWeight: 700, color: activeSign.sub, marginTop: '2px', letterSpacing: '0.08em' }}>
          {t('scene.sign', { type: t(`roomtype.${propType}`).toUpperCase() })}
        </div>
      </div>

      <div class="row" style="gap:8px;margin-bottom:12px;">
        <input
          type="text"
          value={nameInput}
          maxLength={30}
          placeholder="Nama Kost Baru"
          style="flex:1;"
          onInput={(e) => {
            setNameInput((e.target as HTMLInputElement).value);
            setNameMsg('');
            setNameErr('');
          }}
        />
        <button
          type="button"
          class="primary"
          disabled={!canRename}
          onClick={handleRename}
          title={t('decor.rename_cost', { cost: formatRupiah(renameCost) })}
        >
          {t('decor.rename_btn')} ({formatRupiah(renameCost)})
        </button>
      </div>
      {isProfane && (
        <p class="neg" style="margin-top:-6px;font-size:0.8rem;">
          ⚠️ Nama mengandung kata tidak pantas. Gunakan nama yang santun.
        </p>
      )}
      {nameMsg && <p class="pos" style="margin-top:-6px;font-size:0.82rem;">✓ {nameMsg}</p>}
      {nameErr && <p class="neg" style="margin-top:-6px;font-size:0.82rem;">✕ {nameErr}</p>}

      <h3>{t('decor.sign')}</h3>
      <div class="swatches">
        {SIGNS.map((x) => {
          const owned = hasSign(g, x.id);
          const active = g.decor.sign === x.id;
          const lockedDiamond = !!x.exclusive && !owned;
          return (
            <button
              class={`swatch sign ${active ? 'on' : ''}`}
              style={{
                background: x.bg,
                borderColor: x.border,
                color: x.title,
                boxShadow: x.glow ? `0 0 6px ${x.glow}` : undefined,
              }}
              disabled={!open || active || lockedDiamond || (!owned && g.finance.cash < signCost(g))}
              title={`${t(`sign.${x.id}`)} · ${active ? 'Sedang dipakai' : lockedDiamond ? 'Eksklusif Toko Berlian (💎)' : owned ? 'Sudah dimiliki (gratis ganti)' : formatRupiah(signCost(g))}`}
              onClick={() => store.dispatch({ type: 'set_sign', style: x.id })}
            >
              <b>{lockedDiamond ? '💎 ' : owned ? '✓ ' : ''}{t(`sign.${x.id}`)}</b>
            </button>
          );
        })}
      </div>
      <small class="hint">Buka gaya baru {formatRupiah(signCost(g))} sekali saja — gaya bertanda ✓ gratis gonta-ganti. Bertanda 💎 eksklusif Toko Berlian.</small>

      <h3>{t('decor.facade')}</h3>
      <div class="swatches">
        {FACADES.map((f) => {
          const owned = hasFacade(g, f.id);
          const active = g.decor.facade === f.id;
          const lockedDiamond = !!f.exclusive && !owned;
          return (
            <button
              class={`swatch ${active ? 'on' : ''}`}
              style={{ background: f.wall, borderColor: f.dark, color: f.id === 'cyber' ? '#e2f1ff' : undefined }}
              disabled={!open || active || lockedDiamond || (!owned && g.finance.cash < facadeCost(g))}
              title={`${t(`facade.${f.id}`)} · ${active ? 'Sedang dipakai' : lockedDiamond ? 'Eksklusif Toko Berlian (💎)' : owned ? 'Sudah dimiliki (gratis ganti)' : formatRupiah(facadeCost(g))}`}
              onClick={() => store.dispatch({ type: 'set_facade', color: f.id })}
            >
              <small>{lockedDiamond ? '💎 ' : owned ? '✓ ' : ''}{t(`facade.${f.id}`)}</small>
            </button>
          );
        })}
      </div>
      <small class="hint">Buka warna cat baru {formatRupiah(facadeCost(g))} sekali saja — warna bertanda ✓ gratis gonta-ganti. Bertanda 💎 eksklusif Toko Berlian.</small>

      <h3>🎨 Preset Tema Kost</h3>
      {g.decor.presetsUnlocked ? (
        <div class="stack" style="gap:6px;margin-bottom:10px;">
          {Array.from({ length: MAX_DECOR_PRESETS }, (_, slot) => {
            const p = g.decor.presets?.[slot] ?? null;
            return (
              <div key={slot} class="card" style="padding:8px 10px;">
                <div class="row between" style="gap:6px;align-items:center;">
                  <div>
                    <b>Slot {slot + 1}{p ? ` · ${p.name}` : ' (Kosong)'}</b>
                    <div>
                      <small class="hint">
                        {p
                          ? `${t(`facade.${p.facade}`)} · ${t(`sign.${p.sign}`)}${p.roomTheme ? ` · ${t(`theme.${p.roomTheme}`)}` : ''}`
                          : 'Simpan kombinasi fasad, papan nama & tema kamar saat ini'}
                      </small>
                    </div>
                  </div>
                  <div class="row" style="gap:6px;">
                    <button type="button" onClick={() => store.dispatch({ type: 'save_decor_preset', slot })}>
                      💾 Simpan
                    </button>
                    <button type="button" class="primary" disabled={!p} onClick={() => store.dispatch({ type: 'apply_decor_preset', slot })}>
                      ✨ Pakai
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <p class="hint" style="margin-top:-2px;margin-bottom:10px;">
          🔒 Buka <b>Slot Preset Tema Kost (3 Slot)</b> di <b>💎 Toko Berlian</b> untuk menyimpan &amp; mengganti tampilan seluruh kost dalam 1 klik.
        </p>
      )}

      <ul class="plain">
        {DECOR_ITEMS.map((d) => {
          const has = hasDecor(g, d.id);
          const cost = decorCost(g, d.id);
          return (
            <li class={`card ${has ? 'active' : ''}`}>
              <div class="row between">
                <b>{d.icon} {t(`decoritem.${d.id}`)}</b>
                {has ? <span class="tag">{t('decor.owned')}</span> : d.exclusive ? <span class="tag gold">💎 Eksklusif</span> : null}
              </div>
              <small class="hint">{t(`decordesc.${d.id}`)}</small>
              {!has && !d.exclusive && (
                <button class="primary" disabled={!open || g.finance.cash < cost} onClick={() => store.dispatch({ type: 'buy_decor', id: d.id })}>
                  {t('decor.buy', { cost })}
                </button>
              )}
              {!has && d.exclusive && (
                <small class="hint">🔒 Hanya bisa dibuka melalui <b>💎 Toko Berlian</b>.</small>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
