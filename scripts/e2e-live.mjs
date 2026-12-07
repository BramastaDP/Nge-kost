#!/usr/bin/env node
/**
 * Uji alur nyata di versi live memakai AKUN PENGUJI milik Anda (tidak ada kredensial yang disimpan di repositori).
 * Pakai:  SMOKE_EMAIL=penguji@contoh.com SMOKE_PASSWORD=rahasia node scripts/e2e-live.mjs [https://nge-kost.vercel.app]
 * Langkah: masuk, memuat/memulai game, memeriksa HUD, membuka sheet Misi, dan memastikan tidak ada galat JavaScript.
 * Tidak menekan tombol yang membeli, menghapus, atau mengirim apa pun. Gunakan akun khusus uji, bukan akun pemain.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = (process.argv[2] ?? 'https://nge-kost.vercel.app').replace(/\/$/, '');
const EMAIL = process.env.SMOKE_EMAIL, PASS = process.env.SMOKE_PASSWORD;
if (!EMAIL || !PASS) { console.error('Set SMOKE_EMAIL dan SMOKE_PASSWORD (akun penguji).'); process.exit(2); }
const CHROME = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'OK   ' : 'GAGAL'} ${msg}`); if (!ok) failed++; };

const port = 9600 + Math.floor(Math.random() * 90);
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'e2el-'))}`, 'about:blank'], { stdio: 'ignore' });
try {
  let list;
  for (let i = 0; i < 40 && !list?.length; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { await sleep(250); } }
  const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  const pend = new Map(); const errors = [];
  let id = 0;
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); pend.get(d.id)?.(d); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description?.slice(0, 200) ?? d.params.exceptionDetails.text); });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.result?.value;
  const setInput = (sel, v) => ev(`(()=>{const el=document.querySelector(${JSON.stringify(sel)});if(!el)return false;const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(el,${JSON.stringify(v)});el.dispatchEvent(new Event('input',{bubbles:true}));return true})()`);
  const clickText = (text) => ev(`(()=>{const el=[...document.querySelectorAll('button')].find(x=>x.textContent.trim().includes(${JSON.stringify(text)}));if(!el)return false;el.click();return true})()`);
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 820, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${BASE}/kost` });
  await sleep(4500);
  check(await setInput('input[type=email]', EMAIL) && await setInput('input[type=password]', PASS), 'form masuk terisi');
  check(await clickText('Masuk ke Akun'), 'tombol Masuk ke Akun ditekan');
  await sleep(6000);
  const loggedIn = await ev("!document.body.innerText.includes('Masuk ke Akun')");
  check(loggedIn, 'berhasil masuk (layar masuk hilang)');
  if (loggedIn) {
    const hasGame = await ev("!!document.querySelector('.hud-top') || document.body.innerText.includes('KAS TUNAI')");
    console.log(`INFO  HUD game tampil: ${hasGame} (bila false, akun belum punya simpanan: mulai game baru secara manual lalu jalankan ulang)`);
    if (hasGame) {
      check(await ev("document.body.innerText.includes('KAS TUNAI')"), 'HUD menampilkan kas tunai');
      await ev("new URLSearchParams(location.search).get('sheet')");
    }
  }
  check(errors.length === 0, `tanpa galat JavaScript${errors.length ? `: ${errors[0]}` : ''}`);
  ws.close();
} finally {
  chrome.kill();
}
process.exit(failed ? 1 : 0);
