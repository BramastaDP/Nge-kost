#!/usr/bin/env node
/**
 * Ukur kelancaran peta (fps) dengan CPU diperlambat untuk meniru HP kelas bawah.
 * Pakai (server dev harus berjalan):  node scripts/perf-map.mjs http://localhost:5390 [laju=4]
 * Membandingkan peta Jakarta dan Yogyakarta pada siang dan malam hari.
 */
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = (process.argv[2] ?? 'http://localhost:5390').replace(/\/$/, '');
const RATE = Number(process.argv[3] ?? 4);
const CHROME = process.env.CHROME_BIN ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SCENES = [
  ['Jakarta siang', 'hari=40&jam=11&zoom=0.7'],
  ['Jakarta malam', 'hari=40&jam=21&zoom=0.7'],
  ['Yogyakarta siang', 'hari=40&jam=11&zoom=0.7&cabang=yogyakarta&peta=yogyakarta&usaha=angkringan,burjo,fotokopi,rental_motor,homestay'],
  ['Yogyakarta malam', 'hari=40&jam=21&zoom=0.7&cabang=yogyakarta&peta=yogyakarta&usaha=angkringan,burjo,fotokopi,rental_motor,homestay'],
];

async function measure(query) {
  const port = 9900 + Math.floor(Math.random() * 90);
  const chrome = spawn(CHROME, ['--headless=new', '--disable-gpu', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'perf-'))}`, '--window-size=390,844', 'about:blank'], { stdio: 'ignore' });
  try {
    let list;
    for (let i = 0; i < 40 && !list?.length; i++) { try { list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { await sleep(250); } }
    const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
    await new Promise((r) => ws.addEventListener('open', r));
    const pend = new Map();
    let id = 0;
    ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); pend.get(d.id)?.(d); });
    const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await send('Page.navigate', { url: `${BASE}/kost?mulai=1&seed=ABC&view=dunia&${query}` });
    await sleep(2500);
    await send('Runtime.evaluate', { expression: "localStorage.setItem('nge-kost:seen-version','1.18'); location.reload()" });
    await sleep(5000);
    await send('Emulation.setCPUThrottlingRate', { rate: RATE });
    const r = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: "new Promise(res=>{let n=0,worst=0,last=performance.now();const t0=last;(function f(now){n++;worst=Math.max(worst,now-last);last=now;if(now-t0>4000)res({fps:n/((now-t0)/1000),worstFrameMs:worst});else requestAnimationFrame(f)})(performance.now())})" });
    ws.close();
    return r.result.result.value;
  } finally { chrome.kill(); }
}

console.log(`CPU diperlambat ${RATE}×, layar 390×844`);
for (const [name, q] of SCENES) {
  const v = await measure(q);
  console.log(`${name.padEnd(18)} ${v.fps.toFixed(1).padStart(5)} fps · frame terburuk ${Math.round(v.worstFrameMs)} ms`);
}
process.exit(0);
