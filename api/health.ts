interface ApiReq {
  method?: string;
}

interface ApiRes {
  status(code: number): ApiRes;
  json(body: unknown): void;
}

export default function handler(req: ApiReq, res: ApiRes): void {
  if (req.method && req.method !== 'GET') {
    res.status(405).json({ ok: false, error: 'Method not allowed' });
    return;
  }
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  res.status(200).json({
    ok: true,
    service: 'nge-kost-api',
    version: '1.3.0',
    supabaseConfigured: Boolean(url && serviceKey),
  });
}
