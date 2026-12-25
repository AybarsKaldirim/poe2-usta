// Panoyu yalnız oyuncu isteyince, bir kez okur. Dinlemez, izlemez, oyuna dokunmaz.
import { execFile } from 'node:child_process';

const KOMUT = {
  win32: ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '[Console]::OutputEncoding=[Text.Encoding]::UTF8; Get-Clipboard -Raw']],
  darwin: ['pbpaste', []],
  linux: ['sh', ['-c', 'wl-paste -n 2>/dev/null || xclip -selection clipboard -o']],
};
export function panoOku() {
  const [k, a] = KOMUT[process.platform] ?? KOMUT.linux;
  return new Promise((ok, no) => execFile(k, a, { encoding: 'utf8', timeout: 10000, maxBuffer: 5e6, windowsHide: true }, (h, c) => h ? no(new Error('Pano okunamadı: ' + h.message)) : ok(c.replace(/^\uFEFF/, ''))));
}
