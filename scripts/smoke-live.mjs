#!/usr/bin/env node
/**
 * Uji asap versi live: memuat halaman, memastikan tidak ada galat JavaScript, dan memastikan kode fitur terbaru ikut ter-deploy.
 * Pakai:  node scripts/smoke-live.mjs [https://nge-kost.vercel.app]
 * Tidak membuat akun dan tidak menulis data apa pun di produksi.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = (process.argv[2] ?? 'https://nge-kost.vercel.app').replace(/\/$/, '');
const MARKERS = ['Pondok Joglo', 'Reputasi Lingkungan', 'branch_accept', 'claim_city_moment'];
const CHROME = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'OK  ' : 'GAGAL'} ${msg}`); if (!ok) failed++; };

// 1) Halaman dan berkas JS dapat diambil; penanda fitur ada di salah satu chunk.
const html = await (await fetch(`${BASE}/kost`)).text();
const entry = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
check(!!entry, 'halaman /kost memuat skrip utama');
if (entry) {
  const js = await (await fetch(BASE + entry)).text();
  const chunks = [...new Set(js.match(/assets\/[\w.-]+\.js/g) ?? [])];
  const bodies = [js];
  for (const c of chunks) bodies.push(await (await fetch(`${BASE}/${c}`)).text());
  for (const m of MARKERS) check(bodies.some((b) => b.includes(m)), `kode fitur ditemukan: ${m}`);
}

// 2) Muat di Chrome headless dan pantau galat JS.
const port = 9700 + Math.floor(Math.random() * 200);
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'smoke-'))}`, 'about:blank'], { stdio: 'ignore' });
try {
  let list;
  for (let i = 0; i < 40 && !list?.length; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { await sleep(250); } }
  const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  const errors = [];
  let id = 0;
  const send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }));
  ws.addEventListener('message', (m) => {
    const d = JSON.parse(m.data);
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description?.slice(0, 200) ?? d.params.exceptionDetails.text);
  });
  send('Runtime.enable');
  send('Page.navigate', { url: `${BASE}/kost` });
  await sleep(6000);
  check(errors.length === 0, `tanpa galat JavaScript saat memuat${errors.length ? `: ${errors[0]}` : ''}`);
  ws.close();
} finally {
  chrome.kill();
}
process.exit(failed ? 1 : 0);
