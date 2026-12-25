// Tek komutla kurulum: node kur.mjs [uygulama]   Örnek: node kur.mjs codex
// Eksikleri söyler, hesap motorunu indirir, çalıştığını dener, yapay zekân için ayarı yazar. Başka programın dosyasına dokunmaz.
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { motorAc, motorVar } from './lib/motor/motor.mjs';
import { tarayici } from './lib/yazdir.mjs';

const kok = fileURLToPath(new URL('.', import.meta.url)), calis = (dosya, ...a) => spawnSync(process.execPath, [dosya, ...a], { cwd: kok, stdio: 'inherit' }).status === 0;
const var_ = (...a) => { try { execFileSync(...a, { stdio: 'ignore' }); return true; } catch { return false; } };
const dur = m => { console.error('\nDURDU: ' + m); process.exit(1); };

if (+process.versions.node.split('.')[0] < 18) dur(`Node.js ${process.versions.node} eski. https://nodejs.org adresinden yenisini kur, sonra tekrar dene.`);
console.log('1/3 Node.js tamam.');
try { tarayici(); } catch { console.log('    Not: Chrome ya da Edge bulunamadı. Her şey çalışır, yalnız PDF basılamaz.'); }

if (process.platform !== 'win32') console.log('2/3 Hesap motoru yalnız Windows\'ta çalışıyor. Araç açılır ama hasar hesabı olmaz.');
else {
  if (!motorVar()) {
    if (!var_('git', ['--version'])) dur('git bulunamadı. https://git-scm.com adresinden kur, bu pencereyi kapatıp yenisini aç, sonra tekrar dene.');
    if (!calis('araclar/motor_kur.mjs')) dur('Hesap motoru kurulamadı. İnternetini kontrol edip tekrar dene.');
  }
  const m = motorAc();
  try { await m.iste({ op: 'surum' }).catch(h => { if (!/bilinmeyen/i.test(h.message)) throw h; }); } catch (h) { m.kapat(); dur(h.message); }
  m.kapat();
  console.log('2/3 Hesap motoru çalışıyor.');
}
console.log('3/3 Yapay zekâna bağlamak için:\n');
if (!calis('ayar.mjs', ...process.argv.slice(2, 3))) process.exit(1);
console.log('Yapay zekâsız denemek için Path of Building kodunu kopyala ve yaz: node usta.mjs pano --ad Karakterim');
