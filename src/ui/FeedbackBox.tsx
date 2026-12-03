import { useEffect, useState } from 'preact/hooks';
import { APP_VERSION, platformOf, sendReport } from '../online/telemetry';
import { diagnostics } from './errorLog';
import { useStore } from './store';
import { quality } from './world/quality';
import { DEVELOPER_NAME, Watermark } from './Watermark';

export type FeedbackCategory = 'saran' | 'ui' | 'gameplay' | 'bug' | 'umum';

interface CategoryItem {
  id: FeedbackCategory;
  icon: string;
  label: string;
}

const CATEGORIES: CategoryItem[] = [
  { id: 'saran', icon: '💡', label: 'Saran Fitur' },
  { id: 'ui', icon: '🎨', label: 'Tampilan & UI' },
  { id: 'gameplay', icon: '⚖️', label: 'Gameplay' },
  { id: 'bug', icon: '🐞', label: 'Lapor Bug' },
  { id: 'umum', icon: '⭐', label: 'Kesan Umum' },
];

const RATING_LABELS: Record<number, string> = {
  1: 'Perlu banyak perbaikan',
  2: 'Kurang nyaman',
  3: 'Cukup seru',
  4: 'Bagus!',
  5: 'Keren banget!',
};

const LAST_SENT_KEY = 'nge-kost:feedback:last';

interface SentPreview {
  category: string;
  rating: number;
  message: string;
  at: string;
}

function loadLastSent(): SentPreview | null {
  try {
    const raw = window.localStorage.getItem(LAST_SENT_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as SentPreview;
    return p && typeof p.message === 'string' ? p : null;
  } catch {
    return null;
  }
}

function saveLastSent(item: SentPreview): void {
  try {
    window.localStorage.setItem(LAST_SENT_KEY, JSON.stringify(item));
  } catch {
    // abaikan jika storage tidak tersedia
  }
}

interface FeedbackBoxProps {
  compact?: boolean;
  onSent?: () => void;
}

export function FeedbackBox({ compact = false, onSent }: FeedbackBoxProps) {
  const s = useStore();
  const user = s.online.currentUser();
  const loggedName = user && !user.isGuest ? user.username : '';

  const [category, setCategory] = useState<FeedbackCategory>('saran');
  const [rating, setRating] = useState<number>(5);
  const [sender, setSender] = useState<string>(loggedName);
  const [message, setMessage] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [lastSent, setLastSent] = useState<SentPreview | null>(() => loadLastSent());

  useEffect(() => {
    if (loggedName && !sender) setSender(loggedName);
  }, [loggedName]);

  const trimmed = message.trim();
  const catMeta = CATEGORIES.find((c) => c.id === category) ?? CATEGORIES[0]!;

  const submit = async () => {
    if (trimmed.length < 3) {
      setStatus({ ok: false, text: 'Tulis minimal 3 huruf masukan agar mudah dipahami pengembang.' });
      return;
    }
    setBusy(true);
    setStatus(null);

    let diag = `Versi: v${APP_VERSION}\nPerangkat: ${platformOf() || 'web'}\nKategori: ${catMeta.label}\nRating: ${rating}/5`;
    if (s.state) {
      let ls: Storage | null = null;
      try { ls = window.localStorage; } catch { ls = null; }
      diag = diagnostics(ls, s.state, {
        Kategori: catMeta.label,
        Rating: `${rating}/5`,
        Kecepatan: `${s.speed}×`,
        'Kualitas grafis': `${quality.setting}${quality.low ? ' (hemat aktif)' : ''}`,
      });
    }

    const formatted = `[MASUKAN · ${catMeta.label} · ${'★'.repeat(rating)}${'☆'.repeat(5 - rating)} (${rating}/5)] ${trimmed}`;
    const token = user && !user.isGuest ? (user.accessToken ?? null) : null;
    const senderName = (loggedName || sender.trim()).slice(0, 40);

    const ok = await sendReport(token, formatted, diag, senderName || undefined);
    setBusy(false);

    if (ok) {
      const preview: SentPreview = {
        category: `${catMeta.icon} ${catMeta.label}`,
        rating,
        message: trimmed,
        at: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };
      saveLastSent(preview);
      setLastSent(preview);
      setMessage('');
      setStatus({
        ok: true,
        text: `Terima kasih! Masukanmu sudah terkirim ke ${DEVELOPER_NAME}.`,
      });
      onSent?.();
    } else {
      setStatus({
        ok: false,
        text: 'Gagal mengirim masukan saat ini (koneksi offline atau batas kirim tercapai). Coba lagi sebentar lagi.',
      });
    }
  };

  const copyDiag = async () => {
    if (!s.state) return;
    let ls: Storage | null = null;
    try { ls = window.localStorage; } catch { ls = null; }
    const text = diagnostics(ls, s.state, {
      Kecepatan: `${s.speed}×`,
      'Kualitas grafis': `${quality.setting}${quality.low ? ' (hemat aktif)' : ''}`,
    });
    try {
      await navigator.clipboard.writeText(text);
      setStatus({ ok: true, text: 'Info perangkat & log tersalin ke clipboard.' });
    } catch {
      setStatus({ ok: false, text: 'Tidak bisa menyalin otomatis di browser ini.' });
    }
  };

  return (
    <div class={`fb-box ${compact ? 'fb-compact' : ''}`}>
      <div class="fb-head">
        <div>
          <h3 class="fb-title">💬 Kotak Masukan Game</h3>
          <p class="fb-sub">
            Punya ide fitur baru, saran tampilan, atau menemukan bug? Tulis masukanmu di sini agar <b>Nge-Kost</b> makin seru!
          </p>
        </div>
      </div>

      <div class="fb-cats" role="radiogroup" aria-label="Kategori masukan">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={category === c.id}
            class={`fb-cat ${category === c.id ? 'on' : ''}`}
            onClick={() => setCategory(c.id)}
          >
            <span aria-hidden="true">{c.icon}</span> {c.label}
          </button>
        ))}
      </div>

      <div class="fb-rating-row">
        <span class="fb-label">Nilai game ini</span>
        <div class="fb-stars" role="radiogroup" aria-label="Rating bintang">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              role="radio"
              aria-checked={rating === n}
              aria-label={`${n} bintang`}
              class={`fb-star ${n <= rating ? 'on' : ''}`}
              onClick={() => setRating(n)}
            >
              ★
            </button>
          ))}
        </div>
        <small class="fb-rating-txt">{RATING_LABELS[rating]}</small>
      </div>

      {!loggedName && (
        <label class="fb-field">
          <span class="fb-label">Nama panggilan (opsional)</span>
          <input
            type="text"
            class="fb-input"
            maxLength={32}
            value={sender}
            placeholder="Mis. Juragan Andi"
            onInput={(e) => setSender((e.target as HTMLInputElement).value)}
          />
        </label>
      )}

      <label class="fb-field">
        <div class="fb-field-head">
          <span class="fb-label">Tulis masukanmu</span>
          <small class="fb-count">{message.length}/1000</small>
        </div>
        <textarea
          class="fb-textarea"
          rows={compact ? 3 : 4}
          maxLength={1000}
          value={message}
          placeholder="Contoh: Tambah fitur dekorasi taman, perbaiki tampilan HP, atau ceritakan bagian yang paling kamu suka..."
          onInput={(e) => {
            setMessage((e.target as HTMLTextAreaElement).value);
            if (status && !status.ok) setStatus(null);
          }}
        />
      </label>

      {status && (
        <div class={`fb-status ${status.ok ? 'ok' : 'err'}`} role="status">
          {status.ok ? '✅ ' : '⚠️ '}
          {status.text}
        </div>
      )}

      <div class="fb-actions">
        <button
          type="button"
          class="primary fb-submit"
          disabled={busy || trimmed.length < 3}
          onClick={() => void submit()}
        >
          {busy ? '⏳ Mengirim...' : '📨 Kirim Masukan'}
        </button>
        {s.state && category === 'bug' && (
          <button type="button" class="fb-diag-btn" disabled={busy} onClick={() => void copyDiag()}>
            🛟 Salin Info Bug
          </button>
        )}
      </div>

      {lastSent && (
        <div class="fb-last">
          <small>
            Masukan terakhirmu ({lastSent.at} · {lastSent.category} · {'★'.repeat(lastSent.rating)}):
          </small>
          <p>“{lastSent.message}”</p>
        </div>
      )}

      {!compact && <Watermark variant="compact" />}
    </div>
  );
}

export function FeedbackModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div class="fb-modal-backdrop" onClick={onClose}>
      <div class="fb-modal-card" role="dialog" aria-modal="true" aria-label="Kotak Masukan Game" onClick={(e) => e.stopPropagation()}>
        <button type="button" class="fb-modal-close" onClick={onClose} aria-label="Tutup kotak masukan">✕</button>
        <FeedbackBox />
      </div>
    </div>
  );
}
