// Deklarasi minimal untuk paket `web-push` (tanpa @types/web-push agar build fungsi Vercel tidak butuh @types/node).
declare module 'web-push' {
  export interface PushSubscription { endpoint: string; keys: { p256dh: string; auth: string } }
  export function setVapidDetails(subject: string, publicKey: string, privateKey: string): void;
  export function sendNotification(sub: PushSubscription, payload?: string, options?: { TTL?: number }): Promise<unknown>;
  const webpush: { setVapidDetails: typeof setVapidDetails; sendNotification: typeof sendNotification };
  export default webpush;
}
