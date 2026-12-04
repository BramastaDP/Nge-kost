import { useState } from 'preact/hooks';
import { formatRupiah } from '../../i18n/format';
import { DAILY_REWARDS, type DailyRewardItem } from '../../data/dailyRewards';
import {
  claimDailyReward,
  getDailyRewardState,
  getNextRewardDay,
  isDailyRewardClaimable,
  saveDailyRewardState,
} from '../../systems/dailyReward';
import { track } from '../../online/analytics';
import { store, useStore } from '../store';
import { triggerHaptic } from '../audio';

export function DailyRewardModal({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const g = s.state;
  const [rewardState, setRewardState] = useState(() => getDailyRewardState());
  const [claimedReward, setClaimedReward] = useState<DailyRewardItem | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [errMsg, setErrMsg] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoStatus, setPromoStatus] = useState<{ ok: boolean; text: string } | null>(null);

  const handleRedeem = async () => {
    const clean = promoCode.trim().toUpperCase();
    if (clean.length < 3 || promoBusy) return;
    setPromoBusy(true);
    setPromoStatus(null);
    const r = await store.claimRedeemCode(clean);
    setPromoBusy(false);
    if (r.ok && r.reward) {
      const items: string[] = [];
      if (r.reward.cash > 0) items.push(formatRupiah(r.reward.cash));
      if (r.reward.xp > 0) items.push(`+${r.reward.xp} XP`);
      if (r.reward.bless) items.push('✨ Berkah 100%');
      setPromoCode('');
      setPromoStatus({ ok: true, text: `Berhasil tukar ${r.reward.code}! Hadiah: ${items.join(' · ')}` });
    } else {
      setPromoStatus({ ok: false, text: r.error || 'Kode voucher tidak valid.' });
    }
  };

  if (!g) return null;

  /** Hadiah absen sebagai perintah `grant` (ikut direkam dan dicocokkan server) + simpan penanda klaim. */
  const grantDaily = (day: number, dateStr: string, total: number): DailyRewardItem => {
    const reward = DAILY_REWARDS.find((x) => x.day === day) ?? DAILY_REWARDS[0]!;
    store.grantReward({ source: 'daily', ref: String(total), cash: reward.cash, xp: reward.xp, rep: reward.rep ?? 0 });
    saveDailyRewardState({ lastClaimDate: dateStr, streak: reward.day, totalClaimed: total });
    return reward;
  };

  const claimable = isDailyRewardClaimable();
  const nextDay = getNextRewardDay(rewardState);

  const handleClaim = async () => {
    if (!claimable || claiming) return;
    setErrMsg('');
    setClaiming(true);

    let granted: DailyRewardItem | null = null;
    if (s.online.claimServerDailyReward) {
      const r = await s.online.claimServerDailyReward();
      if (!r.ok) {
        if (r.error === 'err.already_has') {
          if (r.data?.state) saveDailyRewardState(r.data.state);
          setRewardState(getDailyRewardState());
          setErrMsg('Kamu sudah klaim absen harian hari ini.');
        } else {
          setErrMsg('Gagal menghubungi server. Periksa koneksi internetmu.');
        }
        setClaiming(false);
        return;
      }

      if (r.data?.fallback) {
        if (rewardState.lastClaimDate === r.data.serverDate) {
          setErrMsg('Kamu sudah klaim absen harian hari ini.');
          setClaiming(false);
          return;
        }
        granted = grantDaily(nextDay, r.data.serverDate, rewardState.totalClaimed + 1);
        void s.online.savePlayerMeta?.({ dailyReward: getDailyRewardState() });
      } else if (r.data?.day && r.data?.state) {
        granted = grantDaily(r.data.day, r.data.serverDate, r.data.state.totalClaimed);
      }
    } else {
      const res = claimDailyReward(g);
      if (res.result.ok && res.reward) {
        granted = res.reward;
      }
    }

    setClaiming(false);
    if (granted) {
      if (!s.online.claimServerDailyReward) store.invalidateReplay(); // jalur lokal tanpa server tak bisa dibuktikan
      setClaimedReward(granted);
      setRewardState(getDailyRewardState());
      track('daily_claim', { streak: rewardState.streak }, { day: g.clock.elapsedDays });
      store.audio.play('tingting');
      triggerHaptic('coin');
      store.pushToast(`🎁 Klaim Berhasil! +${formatRupiah(granted.cash)} & +${granted.xp} XP`, 'pos');
      void store.syncCloud('auto');
    }
  };

  return (
    <div class="online-modal-backdrop" onClick={onClose}>
      <div
        class="online-welcome-card"
        style="max-width:520px;padding:24px;width:92%;max-height:90vh;overflow-y:auto;"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          class="online-modal-close"
          onClick={onClose}
          aria-label="Tutup"
        >
          ✕
        </button>

        {/* Header Hadiah Harian */}
        <div style="text-align:center;margin-bottom:1.2rem;">
          <div style="font-size:2.8rem;line-height:1;margin-bottom:0.3rem;">🎁</div>
          <h2 style="font-size:1.4rem;font-weight:900;color:#0f172a;margin:0 0 0.3rem;letter-spacing:-0.02em;">
            Absen Harian Juragan
          </h2>
          <p style="font-size:0.88rem;color:#64748b;margin:0;line-height:1.4;">
            Kembali bermain tiap hari untuk klaim modal usaha, bonus XP, dan paket Sultan Nusantara!
          </p>

          <div style="display:inline-flex;align-items:center;gap:6px;background:#fef3c7;border:1px solid #fde68a;border-radius:99px;padding:4px 14px;margin-top:10px;">
            <span style="font-size:0.9rem;">🔥</span>
            <span style="font-size:0.84rem;font-weight:700;color:#92400e;">
              {rewardState.streak > 0
                ? `Streak Absen: Hari ke-${rewardState.streak} dari 7`
                : 'Mulai Absen Hari Ini!'}
            </span>
          </div>
        </div>

        {/* Feedback Sukses / Error Klaim */}
        {errMsg && (
          <div class="online-alert neg" style="margin-bottom:1rem;text-align:center;">
            {errMsg}
          </div>
        )}
        {claimedReward && (
          <div
            class="online-alert pos"
            style="animation:fadeIn 0.2s ease;margin-bottom:1rem;text-align:center;"
          >
            🎉 <b>Selamat!</b> Anda mendapatkan <b>{formatRupiah(claimedReward.cash)}</b> + <b>{claimedReward.xp} XP</b>
            {claimedReward.rep ? ` + ⭐ ${claimedReward.rep} Reputasi!` : ''}
          </div>
        )}

        {/* Grid 7 Hari Kalender Hadiah */}
        <div
          style="display:grid;grid-template-columns:repeat(3, 1fr);gap:10px;margin-bottom:1.2rem;"
        >
          {DAILY_REWARDS.map((item) => {
            const isDay7 = item.day === 7;
            const isClaimed =
              item.day <= rewardState.streak &&
              (!claimable || item.day < nextDay);
            const isToday = claimable && item.day === nextDay;
            const isFuture = item.day > nextDay;

            return (
              <div
                key={item.day}
                style={{
                  gridColumn: isDay7 ? 'span 3' : 'span 1',
                  background: isClaimed
                    ? '#f0fdf4'
                    : isToday
                    ? '#fffbeb'
                    : '#f8fafc',
                  border: isClaimed
                    ? '1.5px solid #86efac'
                    : isToday
                    ? '2px solid #f59e0b'
                    : '1px solid #e2e8f0',
                  borderRadius: '12px',
                  padding: isDay7 ? '12px 16px' : '10px 8px',
                  textAlign: 'center',
                  position: 'relative',
                  boxShadow: isToday ? '0 0 12px rgba(245,158,11,0.25)' : 'none',
                  transition: 'all 0.2s ease',
                  opacity: isFuture ? 0.72 : 1,
                }}
              >
                {/* Badge Status */}
                <div style="font-size:0.72rem;font-weight:800;color:#64748b;margin-bottom:2px;text-transform:uppercase;">
                  Hari {item.day}
                </div>

                <div style="font-size:1.8rem;line-height:1.2;margin:2px 0;">
                  {item.icon}
                </div>

                <div style="font-size:0.86rem;font-weight:800;color:#0f172a;">
                  {formatRupiah(item.cash)}
                </div>

                <div style="font-size:0.75rem;color:#059669;font-weight:700;">
                  +{item.xp} XP {item.rep ? `· +${item.rep} Rep` : ''}
                </div>

                <div style="font-size:0.7rem;color:#64748b;margin-top:2px;">
                  {item.title}
                </div>

                {isClaimed && (
                  <div style="position:absolute;top:6px;right:6px;background:#22c55e;color:#fff;border-radius:99px;width:18px;height:18px;font-size:0.7rem;display:flex;align-items:center;justify-content:center;font-weight:bold;">
                    ✓
                  </div>
                )}
                {isFuture && (
                  <div style="position:absolute;top:6px;right:6px;font-size:0.75rem;">
                    🔒
                  </div>
                )}
                {isToday && (
                  <div style="position:absolute;top:6px;right:6px;background:#f59e0b;color:#fff;border-radius:99px;padding:1px 6px;font-size:0.65rem;font-weight:bold;">
                    KLAIM
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Tombol Aksi */}
        {claimable ? (
          <button
            type="button"
            class="primary"
            disabled={claiming}
            style={claiming
              ? 'width:100%;min-height:50px;font-size:1.05rem;font-weight:800;'
              : 'width:100%;min-height:50px;font-size:1.05rem;font-weight:800;background:linear-gradient(135deg, #059669 0%, #0d9488 100%);border:none;box-shadow:0 4px 14px rgba(5,150,105,0.35);'}
            onClick={() => void handleClaim()}
          >
            {claiming ? '⏳ Memverifikasi server...' : `🎁 KLAIM HADIAH HARI KE-${nextDay}`}
          </button>
        ) : (
          <div style="text-align:center;">
            <button
              type="button"
              class="auth-btn-code"
              style="width:100%;min-height:46px;background:#f1f5f9;color:#64748b;"
              disabled
            >
              ✓ Hadiah Hari Ini Sudah Diambil (Kembali Besok)
            </button>
            <small style="display:block;margin-top:6px;color:#94a3b8;font-size:0.78rem;">
              Absen harian akan reset setiap pergantian tanggal jam 00:00 WIB.
            </small>
          </div>
        )}

        {/* Kotak Tukar Kode Redeem / Voucher Event */}
        <div style="margin-top:16px;padding-top:14px;border-top:1px solid #e2e8f0;display:grid;gap:8px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;">
            <b style="font-size:0.9rem;color:#0f172a;">🎟️ Punya Kode Redeem / Voucher?</b>
            <small style="color:#64748b;font-size:0.74rem;">Event & Giveaway</small>
          </div>
          <div style="display:flex;gap:8px;">
            <input
              type="text"
              maxLength={24}
              value={promoCode}
              placeholder="Ketik kode (mis. NGEKOST2026)"
              onInput={(e) => setPromoCode((e.target as HTMLInputElement).value.toUpperCase())}
              onKeyDown={(e) => { if (e.key === 'Enter') void handleRedeem(); }}
              style="flex:1;padding:8px 12px;border-radius:10px;border:1.5px solid #cbd5e1;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;font-size:0.86rem;"
            />
            <button
              type="button"
              class="primary"
              disabled={promoBusy || promoCode.trim().length < 3}
              onClick={() => void handleRedeem()}
              style="min-height:40px;padding:0 16px;font-weight:800;white-space:nowrap;"
            >
              {promoBusy ? '⏳...' : 'Tukar'}
            </button>
          </div>
          {promoStatus && (
            <div class={`online-alert ${promoStatus.ok ? 'pos' : 'neg'}`} style="font-size:0.8rem;">
              {promoStatus.ok ? '🎉 ' : '⚠️ '}{promoStatus.text}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
