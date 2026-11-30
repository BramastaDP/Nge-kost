// Filter kata kasar & konten tidak pantas (Bahasa Indonesia & Inggris umum)
// untuk validasi nama juragan dan nama kost di papan peringkat & profil online.

// Daftar kata dasar yang dilarang (akar kata ofensif/vulgar/hina)
const BLOCKED_WORDS = new Set([
  // Kata kasar / umpatan Indonesia
  'anjing', 'ajg', 'anjir', 'anjrit',
  'babi', 'bego', 'tolol', 'goblok', 'idiot', 'bodoh',
  'bangsat', 'bajingan', 'kampret', 'brengsek', 'bejat',
  'kontol', 'kntl', 'peler', 'pepek', 'memek', 'itil', 'jembut', 'tetek', 'toket',
  'ngentot', 'ngewe', 'sange', 'bokep', 'porno', 'mesum',
  'pantek', 'puki', 'jancuk', 'jancok', 'dancok', 'cuk',
  'lonte', 'perek', 'pelacur', 'bencong', 'banci',
  'ngentod', 'entot', 'tempik', 'pukimak', 'kimak', 'keparat', 'jablay', 'pecun', 'sundal', 'kunyuk', 'kimcil', 'bangke', 'brengsek',
  'anjg', 'bgst', 'bngst', 'jnck', 'ngntd', 'mmk', 'kntl',
  'bitchy', 'motherfucker', 'cock', 'penis', 'vagina', 'rape', 'nazi',
  // Bahasa Inggris umum
  'fuck', 'fucking', 'fucker', 'shit', 'bitch', 'bastard', 'asshole', 'cunt',
  'dick', 'pussy', 'whore', 'slut', 'nigger', 'nigga', 'faggot',
]);

// Kata yang hanya cocok jika berdiri sendiri (exact token) agar tidak memicu false positive
// (contoh: "tai" jangan sampai memblokir "pantai", "asu" jangan memblokir "asuh/masuk")
const EXACT_TOKENS = new Set([
  'tai', 'taik', 'tae',
  'asu', 'cok',
  'sex', 'porn',
]);

// Normalisasi leetspeak menjadi karakter huruf standar
function normalizeLeetspeak(input: string): string {
  return input
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[8]/g, 'b')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[7+]/g, 't');
}

// Menghapus huruf kembar berlebihan (misal: "annnjiiing" -> "anjing")
function collapseRepeats(str: string): string {
  return str.replace(/(.)\1{2,}/g, '$1$1');
}

/**
 * Mengecek apakah teks mengandung kata yang tidak pantas/kasar.
 * Menghindari false positive pada kata-kata umum (seperti Pantai, Masuk, Cocok, Pempek).
 */
export function containsProfanity(text: string): boolean {
  if (!text || typeof text !== 'string') return false;

  const raw = text.trim();
  if (raw.length === 0) return false;

  // 1. Cek token per token (normalisasi leetspeak terlebih dahulu)
  const leetText = normalizeLeetspeak(raw);
  const tokens = leetText
    .replace(/[^a-z0-9]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  for (const token of tokens) {
    const collapsed = collapseRepeats(token);

    if (EXACT_TOKENS.has(token) || EXACT_TOKENS.has(collapsed)) {
      return true;
    }

    if (BLOCKED_WORDS.has(token) || BLOCKED_WORDS.has(collapsed)) {
      return true;
    }
  }

  // 2. Cek gabungan tanpa spasi/simbol untuk mendeteksi trik pemisahan huruf (misal "k o n t o l" atau "a.n.j.i.n.g")
  const strippedLeet = collapseRepeats(leetText.replace(/[^a-z0-9]/g, ''));

  for (const word of BLOCKED_WORDS) {
    // Hanya periksa substring jika panjang kata yang dilarang minimal 4 karakter
    // agar tidak memicu false positive di kata lain
    if (word.length >= 4 && strippedLeet.includes(word)) {
      return true;
    }
  }

  return false;
}

export type NameProblem = 'err.name_length' | 'err.profanity';

/** Periksa nama (juragan atau kost): panjang dan kata tidak pantas. Null bila boleh. */
export function nameProblem(text: string, min = 2, max = 30): NameProblem | null {
  const clean = text.trim();
  if (clean.length < min || clean.length > max) return 'err.name_length';
  if (containsProfanity(clean)) return 'err.profanity';
  return null;
}

/**
 * Membersihkan kata kasar dengan tanda bintang untuk tampilan aman jika diperlukan.
 */
export function sanitizeProfanity(text: string): string {
  if (!containsProfanity(text)) return text;
  return 'Juragan Santun';
}
