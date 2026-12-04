import accountDelete from './_lib/h/account-delete.js';
import dailyClaim from './_lib/h/daily-claim.js';
import event from './_lib/h/event.js';
import leaderboardSubmit from './_lib/h/leaderboard-submit.js';
import presencePing from './_lib/h/presence-ping.js';
import pushSend from './_lib/h/push-send.js';
import pushSubscribe from './_lib/h/push-subscribe.js';
import redeem from './_lib/h/redeem.js';
import report from './_lib/h/report.js';
import saweriaWebhook from './_lib/h/saweria-webhook.js';
import socialProfile from './_lib/h/social-profile.js';
import warnetSubmit from './_lib/h/warnet-submit.js';

interface ApiReq { query?: Record<string, string | string[] | undefined> }
interface ApiRes { status(code: number): ApiRes; json(body: unknown): void }

/**
 * Satu fungsi serverless untuk banyak endpoint kecil (paket Hobby Vercel dibatasi 12 fungsi per deploy).
 * Alamat lama tetap sama: `vercel.json` memetakan, mis. `/api/redeem` -> `/api/svc?fn=redeem`.
 */
const HANDLERS: Record<string, (req: never, res: never) => Promise<void>> = {
  'account-delete': accountDelete,
  'daily-claim': dailyClaim,
  event,
  'leaderboard-submit': leaderboardSubmit,
  'presence-ping': presencePing,
  'push-send': pushSend,
  'push-subscribe': pushSubscribe,
  redeem,
  report,
  'saweria-webhook': saweriaWebhook,
  'social-profile': socialProfile,
  'warnet-submit': warnetSubmit,
};

export default async function handler(req: ApiReq, res: ApiRes): Promise<void> {
  const raw = req.query?.fn;
  const fn = String(Array.isArray(raw) ? raw[0] : raw ?? '');
  const h = Object.prototype.hasOwnProperty.call(HANDLERS, fn) ? HANDLERS[fn] : undefined;
  if (!h) { res.status(404).json({ error: 'Endpoint tidak dikenal.' }); return; }
  await h(req as never, res as never);
}
