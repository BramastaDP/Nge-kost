// Membuat sepasang kunci VAPID untuk Web Push. Jalankan: npm run vapid
// Salin hasilnya ke Vercel → Environment Variables (Production), lalu Redeploy. JANGAN dimasukkan ke repo.
import webpush from 'web-push';
const k = webpush.generateVAPIDKeys();
console.log('VAPID_PUBLIC_KEY=' + k.publicKey);
console.log('VAPID_PRIVATE_KEY=' + k.privateKey);
console.log('VAPID_SUBJECT=mailto:email-kamu@contoh.com   (ganti dengan email kontakmu)');
console.log('CRON_SECRET=' + Buffer.from(webpush.generateVAPIDKeys().privateKey).toString('hex').slice(0, 40) + '   (rahasia acak untuk pemicu harian)');
