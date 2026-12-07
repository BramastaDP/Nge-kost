#!/usr/bin/env node
/**
 * Uji alur nyata di server dev: buka peta Yogyakarta, ketuk joglo, kelola pondok (sewa, tab, lamaran), pindah kota di peta.
 * Pakai (server dev harus berjalan):  node scripts/e2e-local.mjs http://localhost:5390
 * Keluar dengan kode 1 bila ada langkah yang gagal atau ada galat JavaScript.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = (process.argv[2] ?? 'http://localhost:5390').replace(/\/$/, '');
const CHROME = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'OK   ' : 'GAGAL'} ${msg}`); if (!ok) failed++; };

const port = 9800 + Math.floor(Math.random() * 90);
const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'e2e-'))}`, 'about:blank'], { stdio: 'ignore' });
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
  const clickText = (sel, text) => ev(`(()=>{const el=[...document.querySelectorAll(${JSON.stringify(sel)})].find(x=>x.textContent.includes(${JSON.stringify(text)}));if(!el)return false;el.click();return true})()`);
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 820, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `${BASE}/kost?mulai=1&hari=60&seed=ABC&jam=10&view=dunia&zoom=0.9&cabang=yogyakarta&peta=yogyakarta&usaha=angkringan,burjo` });
  await sleep(3000);
  await ev("localStorage.setItem('nge-kost:seen-version','1.19'); location.reload()");
  await sleep(5000);

  check(await ev("document.querySelectorAll('.city-switch button').length") >= 2, 'tombol pindah kota tampil (Jakarta/Yogyakarta)');
  const sign = await ev("(()=>{const t=[...document.querySelectorAll('svg text')].find(x=>x.textContent.includes('Terisi'));if(!t)return false;let n=t;while(n&&!(n.classList&&n.classList.contains('tap')))n=n.parentNode;['pointerdown','pointerup','click'].forEach(e=>n.dispatchEvent(new MouseEvent(e,{bubbles:true})));return true})()");
  check(sign, 'papan nama joglo menampilkan hunian dan bisa diketuk');
  await sleep(1200);
  check(await ev("!!document.querySelector('.pdk')"), 'sheet Pondok terbuka');
  check((await ev("document.querySelectorAll('.pdk-room').length")) === 8, 'ada 8 bilik');
  const before = await ev("document.querySelector('.pdk-rent b')?.textContent");
  await ev("document.querySelector('.pdk-rent button:last-child').click()");
  await sleep(500);
  const after = await ev("document.querySelector('.pdk-rent b')?.textContent");
  check(before && after && before !== after, `sewa bilik berubah lewat tombol + (${before} → ${after})`);
  check(await clickText('.tabs button, [role=tab], button', 'Lamaran'), 'tab Lamaran bisa dibuka');
  await sleep(500);
  const letters = await ev("document.querySelectorAll('.pdk-letter').length");
  console.log(`INFO  lamaran tersedia: ${letters}`);
  check(await clickText('button', 'Kegiatan'), 'tab Kegiatan bisa dibuka');
  await sleep(400);
  check((await ev("document.querySelectorAll('.pdk-activity').length")) === 3, 'ada 3 kegiatan pondok');
  check(await clickText('button', 'Buku Kas'), 'tab Buku Kas bisa dibuka');
  await sleep(400);
  check(await ev("document.body.innerText.includes('manajer')"), 'Buku Kas menampilkan pengaturan manajer');
  check(errors.length === 0, `tanpa galat JavaScript${errors.length ? `: ${errors[0]}` : ''}`);
  ws.close();
} finally {
  chrome.kill();
}
process.exit(failed ? 1 : 0);
