// HTML -> PDF. Bilgisayarda zaten olan Edge ya da Chrome'u görünmeden kullanır; ek program istemez.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const ADAYLAR = [process.env.USTA_TARAYICI, ...[process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA].filter(Boolean).flatMap(k => [join(k, 'Google/Chrome/Application/chrome.exe'), join(k, 'Microsoft/Edge/Application/msedge.exe')]),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/microsoft-edge'];
export function tarayici() {
  const t = ADAYLAR.find(y => y && existsSync(y));
  if (!t) throw new Error('PDF için Chrome ya da Edge lazım, ikisini de bulamadım.');
  return t;
}
const bekle = ms => new Promise(r => setTimeout(r, ms));
/** Tek tarayıcı açar; birden çok rapor aynı pencerede sırayla basılır. İş bitince kapat() çağrılmalı. */
export async function tarayiciAc() {
  const k = mkdtempSync(join(tmpdir(), 'poe2-usta-')), kapi = join(k, 'DevToolsActivePort');
  const p = spawn(tarayici(), ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars', '--remote-debugging-port=0', '--user-data-dir=' + k, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  let ws;
  const kapat = async () => {
    if (p.exitCode === null) { const bitti = new Promise(r => p.once('exit', r)); try { await Promise.race([cdp('Browser.close'), bekle(1500)]); } catch { /* zaten kapanıyor */ } await Promise.race([bitti, bekle(3000)]); if (p.exitCode === null) p.kill(); }
    try { ws?.close(); } catch { /* kapalı */ }
    try { rmSync(k, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* geçici klasörü Windows temizler */ }
  };
  let id = 0; const bek = new Map(), olay = new Map();
  const cdp = (method, params = {}) => new Promise((ok, no) => {
    if (!ws) return no(new Error('Tarayıcı bağlantısı yok.'));
    const s = setTimeout(() => { bek.delete(n); no(new Error('Tarayıcı yanıt vermedi: ' + method)); }, 25000), n = ++id;
    if (method === 'Browser.close') s.unref();   // kapanırken süreci bekletme
    bek.set(n, d => { clearTimeout(s); d.error ? no(new Error(d.error.message)) : ok(d.result); });
    ws.send(JSON.stringify({ id: n, method, params }));
  });
  try {
    let port;
    for (let i = 0; i < 200 && !port; i++) { await bekle(100); if (existsSync(kapi)) port = readFileSync(kapi, 'utf8').split('\n')[0].trim(); }
    if (!port) throw new Error('Tarayıcı açılamadı.');
    const h = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
    ws = new WebSocket(h.webSocketDebuggerUrl);
    await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('Tarayıcıya bağlanılamadı.')); });
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) { bek.get(d.id)?.(d); bek.delete(d.id); } else { olay.get(d.method)?.(); olay.delete(d.method); } };
    await cdp('Page.enable');
  } catch (h) { await kapat(); throw h; }

  /** HTML'i PDF yazar; sayfa sayısını ve sayfa içi denetimin (taşma, çakışma) bulduklarını döndürür. */
  const yaz = async (html, pdf, { png } = {}) => {
    const dosya = join(k, 'rapor.html'), hedef = resolve(pdf);
    writeFileSync(dosya, html);
    await cdp('Emulation.setDeviceMetricsOverride', { width: 794, height: 2246, deviceScaleFactor: 1.5, mobile: false });
    const yuklendi = new Promise(r => olay.set('Page.loadEventFired', r));
    await cdp('Page.navigate', { url: pathToFileURL(dosya).href }); await yuklendi;
    const { result } = await cdp('Runtime.evaluate', { returnByValue: true, awaitPromise: true, expression: 'document.fonts.ready.then(()=>new Promise(r=>setTimeout(()=>r(document.body.dataset.sorun??"denetim çalışmadı"),50)))' });
    if (png) writeFileSync(png, Buffer.from((await cdp('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
    const { data } = await cdp('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 });
    const b = Buffer.from(data, 'base64');
    try { writeFileSync(hedef, b); } catch (h) { throw new Error(h.code === 'EBUSY' || h.code === 'EPERM' ? 'PDF başka bir programda açık. Kapatıp tekrar dene.' : h.message); }
    return { pdf: hedef, sayfa: (b.toString('latin1').match(/\/Type\s*\/Page\b/g) ?? []).length, sorun: result.value.split('|').filter(Boolean) };
  };
  return { yaz, kapat };
}
/** Eski Node'da (22 altı) WebSocket yok: denetimsiz, doğrudan yazdır. */
async function yalinYazdir(html, pdf) {
  const k = mkdtempSync(join(tmpdir(), 'poe2-usta-')), h = join(k, 'rapor.html'), hedef = resolve(pdf);
  writeFileSync(h, html); rmSync(hedef, { force: true });
  try {
    await new Promise((ok, no) => {
      const p = spawn(tarayici(), ['--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + join(k, 'p'), '--no-pdf-header-footer', '--print-to-pdf=' + hedef, pathToFileURL(h).href], { windowsHide: true, stdio: 'ignore' });
      const s = setTimeout(() => { p.kill(); no(new Error('Tarayıcı PDF üretemedi.')); }, 45000);
      p.on('error', no).on('close', () => { clearTimeout(s); ok(); });
    });
    if (!existsSync(hedef)) throw new Error('PDF oluşmadı.');
    return { pdf: hedef, sayfa: (readFileSync(hedef, 'latin1').match(/\/Type\s*\/Page\b/g) ?? []).length, sorun: [] };
  } finally { try { rmSync(k, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* geçici klasör */ } }
}
export async function yazdir(html, pdf, secenek) {
  if (typeof WebSocket === 'undefined') return yalinYazdir(html, pdf);
  const t = await tarayiciAc();
  try { return await t.yaz(html, pdf, secenek); } finally { await t.kapat(); }
}
