import { useEffect, useState } from 'preact/hooks';
import type { GameState } from '../engine/types';
import { t } from '../i18n';
import { formatRupiah } from '../i18n/format';
import { levelOf } from '../data/progress';
import { containsProfanity } from '../online/profanity';
import { Scene } from './scene/Scene';
import { skyAt } from './scene/palette';
import { store, useStore } from './store';

export interface GuestbookEntry {
  id: string;
  userId: string;
  username: string;
  message: string;
  createdAt: string;
}

interface VisitPayload {
  ok: boolean;
  kostName: string | null;
  kostDays: number;
  netWorth?: number;
  visitState?: GameState | null;
  kudosCount: number;
  praisedToday?: boolean;
  visitsToday?: number;
  maxVisitsPerDay?: number;
  bonusClaimedForTarget?: boolean;
  guestbook?: GuestbookEntry[];
}

export interface VisitKostProps {
  targetUserId: string;
  username: string;
  kostName: string;
  cityId: string;
  rank?: number;
  onClose: () => void;
}

function agoShort(iso: string): string {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 90) return 'baru saja';
  if (s < 3600) return `${Math.round(s / 60)} mnt lalu`;
  if (s < 86400) return `${Math.round(s / 3600)} jam lalu`;
  return `${Math.round(s / 86400)} hari lalu`;
}

export function VisitKostView({ targetUserId, username, kostName, cityId, rank, onClose }: VisitKostProps) {
  const s = useStore();
  const me = s.online.currentUser();
  const isOwn = Boolean(me && me.id === targetUserId);

  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [data, setData] = useState<VisitPayload | null>(null);
  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(null);
  const [showGuestbook, setShowGuestbook] = useState(false);

  const [kudosCount, setKudosCount] = useState(0);
  const [praised, setPraised] = useState(false);
  const [bonusClaimed, setBonusClaimed] = useState(false);
  const [visitsToday, setVisitsToday] = useState(0);
  const [maxVisits, setMaxVisits] = useState(3);
  const [busyAction, setBusyAction] = useState(false);

  const [guestbook, setGuestbook] = useState<GuestbookEntry[]>([]);
  const [gbInput, setGbInput] = useState('');
  const [gbNote, setGbNote] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showGuestbook) setShowGuestbook(false);
        else if (selectedRoomId) setSelectedRoomId(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showGuestbook, selectedRoomId, onClose]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setErr('');
    void (async () => {
      try {
        const u = (await s.online.ensureValidSession?.()) ?? s.online.currentUser();
        const token = u && !u.isGuest ? u.accessToken : undefined;
        const r = await fetch(`/api/social/profile?userId=${encodeURIComponent(targetUserId)}&full=1`, {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        if (!alive) return;
        if (!r.ok) {
          setErr('Gagal memuat bangunan kost. Coba beberapa saat lagi.');
          setLoading(false);
          return;
        }
        const d = (await r.json()) as VisitPayload;
        setData(d);
        setKudosCount(Number(d.kudosCount ?? 0));
        setPraised(Boolean(d.praisedToday));
        setBonusClaimed(Boolean(d.bonusClaimedForTarget));
        setVisitsToday(Number(d.visitsToday ?? 0));
        setMaxVisits(Number(d.maxVisitsPerDay ?? 3));
        setGuestbook(Array.isArray(d.guestbook) ? d.guestbook : []);
        setLoading(false);
      } catch {
        if (alive) {
          setErr('Koneksi terputus saat mengunjungi kost.');
          setLoading(false);
        }
      }
    })();
    return () => { alive = false; };
  }, [targetUserId]);

  const getToken = async (): Promise<string | null> => {
    const u = (await s.online.ensureValidSession?.()) ?? s.online.currentUser();
    return u && !u.isGuest && u.accessToken ? u.accessToken : null;
  };

  const handleKudos = async () => {
    if (praised || isOwn || busyAction) return;
    const token = await getToken();
    if (!token) { store.pushToast('Silakan masuk akun untuk memberi jempol.', 'bad'); return; }
    setBusyAction(true);
    try {
      const r = await fetch('/api/social/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'kudos', targetUserId }),
      });
      const d = (await r.json().catch(() => ({}))) as { kudosCount?: number };
      setPraised(true);
      if (typeof d.kudosCount === 'number') setKudosCount(d.kudosCount);
      else setKudosCount((c) => c + 1);
      store.audio.play('tingting');
      store.pushToast(`👍 Jempol terkirim untuk ${kostName}!`, 'pos');
    } catch {
      store.pushToast('Gagal mengirim jempol.', 'bad');
    } finally {
      setBusyAction(false);
    }
  };

  const handleVisitBonus = async () => {
    if (bonusClaimed || isOwn || busyAction || !s.state) return;
    const token = await getToken();
    if (!token) { store.pushToast('Silakan masuk akun untuk klaim bonus.', 'bad'); return; }
    setBusyAction(true);
    try {
      const r = await fetch('/api/social/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'visit_bonus', targetUserId }),
      });
      const d = (await r.json().catch(() => ({}))) as { ok?: boolean; reward?: { cash: number; xp: number }; visitsToday?: number; error?: string };
      if (r.ok && d.ok && d.reward) {
        setBonusClaimed(true);
        if (typeof d.visitsToday === 'number') setVisitsToday(d.visitsToday);
        store.grantVisitBonus(d.reward.cash, d.reward.xp, kostName);
      } else {
        if (r.status === 409) setBonusClaimed(true);
        if (typeof d.visitsToday === 'number') setVisitsToday(d.visitsToday);
        store.pushToast(d.error || 'Bonus kunjungan tidak tersedia.', 'info');
      }
    } catch {
      store.pushToast('Gagal menghubungi server.', 'bad');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePostGuestbook = async () => {
    const clean = gbInput.trim();
    if (clean.length < 2 || busyAction) return;
    if (containsProfanity(clean)) {
      setGbNote('Gunakan bahasa yang santun di Buku Tamu ya.');
      return;
    }
    const token = await getToken();
    if (!token) { setGbNote('Silakan masuk akun untuk mengisi Buku Tamu.'); return; }
    setBusyAction(true);
    setGbNote('');
    try {
      const r = await fetch('/api/social/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'guestbook', targetUserId, message: clean }),
      });
      const d = (await r.json().catch(() => ({}))) as { ok?: boolean; guestbook?: GuestbookEntry[]; error?: string };
      if (r.ok && d.ok) {
        setGbInput('');
        if (Array.isArray(d.guestbook)) setGuestbook(d.guestbook);
        setGbNote('✅ Pesanmu tercatat di Buku Tamu!');
        store.audio.play('click');
      } else {
        setGbNote(`⚠️ ${d.error || 'Gagal mengirim komentar.'}`);
      }
    } catch {
      setGbNote('⚠️ Koneksi terputus.');
    } finally {
      setBusyAction(false);
    }
  };

  const vs = data?.visitState ?? null;
  const prop = vs?.properties?.[0];
  const rooms = prop?.rooms ?? [];
  const occupiedCount = rooms.filter((r) => r.tenantId).length;
  const selectedRoom = selectedRoomId ? rooms.find((r) => r.id === selectedRoomId) ?? null : null;
  const selectedTenant = selectedRoom?.tenantId && vs ? vs.tenants[selectedRoom.tenantId] ?? null : null;
  const sky = skyAt(10.5);

  return (
    <div class="visit-overlay" style={{ background: `linear-gradient(180deg, ${sky.top} 0%, ${sky.bot} 100%)` }} onClick={(e) => e.stopPropagation()}>
      {/* Bar Atas Kunjungan */}
      <header class="visit-bar">
        <button type="button" class="visit-back" onClick={onClose}>
          ← Pulang
        </button>
        <div class="visit-who">
          <div class="visit-title-row">
            <b>🏠 {data?.kostName || kostName}</b>
            {rank ? <span class="visit-pill gold">#{rank}</span> : null}
            <span class="visit-pill">Mode Berkunjung</span>
          </div>
          <small>
            Milik <b>{username}</b> · 📍 {t(`city.${cityId}`)}
            {vs ? ` · Lv ${levelOf(vs.progress.xp)} · ⭐ ${Math.round(vs.reputation)} · 🚪 ${occupiedCount}/${rooms.length} terisi` : ''}
          </small>
        </div>
        <div class="visit-actions">
          {!isOwn && (
            <button type="button" class={`visit-act ${praised ? 'done' : ''}`} disabled={praised || busyAction} onClick={() => void handleKudos()}>
              👍 {praised ? 'Dijempol' : 'Jempol'} ({kudosCount})
            </button>
          )}
          {!isOwn && s.state && (
            <button
              type="button"
              class={`visit-act bonus ${bonusClaimed || visitsToday >= maxVisits ? 'done' : ''}`}
              disabled={bonusClaimed || visitsToday >= maxVisits || busyAction}
              onClick={() => void handleVisitBonus()}
              title={`Bonus kunjungan harian +Rp 100.000 & +5 XP (maks ${maxVisits}×/hari)`}
            >
              {bonusClaimed
                ? `✓ Bonus (${visitsToday}/${maxVisits})`
                : visitsToday >= maxVisits
                  ? `🎁 Habis (${visitsToday}/${maxVisits})`
                  : `🎁 Bonus +100rb (${visitsToday}/${maxVisits})`}
            </button>
          )}
          <button type="button" class={`visit-act ${showGuestbook ? 'on' : ''}`} onClick={() => setShowGuestbook((v) => !v)}>
            📖 Buku Tamu ({guestbook.length})
          </button>
        </div>
      </header>

      {/* Isi: Interior Kost Asli atau Loading / Kosong */}
      <div class="visit-stage">
        {loading && (
          <div class="visit-center-card">
            <div style="font-size:2.2rem;">🚌</div>
            <b>Sedang menuju {kostName}...</b>
            <small class="hint">Memuat bangunan, dekorasi, dan kamar milik {username}.</small>
          </div>
        )}
        {!loading && err && (
          <div class="visit-center-card">
            <div style="font-size:2rem;">⚠️</div>
            <b>{err}</b>
            <button type="button" class="primary" onClick={onClose}>Kembali ke Kost Saya</button>
          </div>
        )}
        {!loading && !err && !vs && (
          <div class="visit-center-card">
            <div style="font-size:2.2rem;">🏗️</div>
            <b>Bangunan belum tersedia di Cloud</b>
            <small class="hint">{username} belum menyimpan denah kost terbaru ke server Cloud. Kamu tetap bisa memberi Jempol atau mengisi Buku Tamu!</small>
            <div class="row wrap" style="justify-content:center;margin-top:8px;">
              <button type="button" class="primary" onClick={() => setShowGuestbook(true)}>📖 Buka Buku Tamu</button>
              <button type="button" onClick={onClose}>← Pulang</button>
            </div>
          </div>
        )}
        {!loading && !err && vs && (
          <Scene
            g={vs}
            hour={10.5}
            selectedRoom={selectedRoomId}
            hasSheet={showGuestbook || !!selectedRoom}
            onRoom={(id) => setSelectedRoomId((cur) => (cur === id ? null : id))}
          />
        )}
      </div>

      {/* Petunjuk Interaktif Bawah */}
      {!loading && vs && !selectedRoom && !showGuestbook && (
        <div class="visit-tip">
          👆 Ketuk kamar mana saja untuk melihat perabotan & penghuni · Semua tampilan bersifat <b>hanya-lihat</b> (aman)
        </div>
      )}

      {/* Inspektor Kamar (Hanya-Lihat) */}
      {selectedRoom && (
        <div class="visit-room-card" role="dialog" aria-label={`Detail ${selectedRoom.name}`}>
          <div class="row between" style="align-items:center;">
            <div>
              <b>🚪 {selectedRoom.name} · Lantai {selectedRoom.floor}</b>
              <small class="hint" style="display:block;">
                {selectedRoom.bathroom === 'dalam' ? '🚿 KM Dalam' : '🚿 KM Luar'} · {selectedRoom.sizeM2} m² · Sewa <b>{formatRupiah(selectedRoom.rent)}/bln</b>
              </small>
            </div>
            <button type="button" class="visit-close-sm" onClick={() => setSelectedRoomId(null)} aria-label="Tutup">✕</button>
          </div>
          <div class="visit-room-meta">
            <span>👤 Penghuni: <b>{selectedTenant ? `${selectedTenant.name} (Mood ${Math.round(selectedTenant.satisfaction)}%)` : 'Kamar Kosong'}</b></span>
            <span>🧹 Bersih {selectedRoom.cleanliness}% · 🔧 Kondisi {selectedRoom.condition}%</span>
          </div>
          <div class="tags" style="margin-top:4px;">
            {selectedRoom.facilities.length === 0 ? (
              <span class="tag gray">Kamar Polos</span>
            ) : (
              selectedRoom.facilities.map((f) => (
                <span key={f} class="tag alt">{t(`upg.${f}`)}</span>
              ))
            )}
          </div>
        </div>
      )}

      {/* Drawer Buku Tamu */}
      {showGuestbook && (
        <div class="visit-gb" role="dialog" aria-label="Buku Tamu Kost">
          <div class="row between" style="align-items:center;">
            <div>
              <b>📖 Buku Tamu · {data?.kostName || kostName}</b>
              <small class="hint" style="display:block;">👍 {kudosCount} Jempol · {guestbook.length} pesan pengunjung</small>
            </div>
            <button type="button" class="visit-close-sm" onClick={() => setShowGuestbook(false)} aria-label="Tutup Buku Tamu">✕</button>
          </div>

          <div class="visit-gb-form">
            <input
              type="text"
              maxLength={160}
              value={gbInput}
              placeholder={`Tulis pesan manis untuk ${username}...`}
              onInput={(e) => setGbInput((e.target as HTMLInputElement).value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void handlePostGuestbook(); }}
            />
            <button type="button" class="primary" disabled={busyAction || gbInput.trim().length < 2} onClick={() => void handlePostGuestbook()}>
              📨 Kirim
            </button>
          </div>
          {gbNote && <small class="hint" style="font-weight:700;">{gbNote}</small>}

          <div class="visit-gb-list">
            {guestbook.length === 0 ? (
              <p class="hint" style="text-align:center;margin:14px 0;">Belum ada pesan di Buku Tamu. Jadilah pengunjung pertama yang menyapa!</p>
            ) : (
              guestbook.map((item) => (
                <div key={item.id} class="visit-gb-item">
                  <div class="row between" style="align-items:center;">
                    <b>{item.username}</b>
                    <small class="hint">{agoShort(item.createdAt)}</small>
                  </div>
                  <p>{item.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
