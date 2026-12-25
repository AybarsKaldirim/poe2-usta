// Path of Building (PoE2) hesap motorunu motor/ klasörüne kurar: resmî GitHub reposundan yalnız gereken dosyalar (~8 MB indirme, ~70 MB disk).
// Windows ister; git ve Windows'la gelen .NET derleyicisi (csc) yeter. Kullanım: node araclar/motor_kur.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
const SURUM = 'v0.28.0', REPO = 'https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2.git';
const kok = fileURLToPath(new URL('..', import.meta.url)), M = process.env.USTA_MOTOR || join(kok, 'motor');
if (process.platform !== 'win32') { console.error('Hesap motoru şimdilik yalnız Windows\'ta çalışıyor. Araç motorsuz da açılır, hasar hesabı olmaz.'); process.exit(1); }
const git = (...a) => { try { execFileSync('git', a, { cwd: M, stdio: ['ignore', 'inherit', 'inherit'] }); } catch (h) { console.error(h.code === 'ENOENT' ? 'git bulunamadı. https://git-scm.com adresinden kur, yeni bir pencere açıp tekrar dene.' : `git ${a[0]} başarısız oldu. İnterneti kontrol edip tekrar dene, kaldığı yerden sürer.`); process.exit(1); } };
if (!existsSync(join(M, 'src', 'HeadlessWrapper.lua'))) {
  if (existsSync(M) && readdirSync(M).length && !existsSync(join(M, '.git'))) {   // yarıda kalan kurulum kaldığı yerden sürer
    console.error(`${M} boş değil ama motor da yok. Klasöre bakıp boşalt, sonra yeniden çalıştır.`); process.exit(1); }
  mkdirSync(M, { recursive: true });
  git('init', '-q', '.');
  for (const [a, b] of [['core.autocrlf', 'false'], ['core.longpaths', 'true'], ['remote.origin.url', REPO], ['remote.origin.promisor', 'true'], ['remote.origin.partialclonefilter', 'blob:none'], ['core.sparseCheckout', 'true'], ['advice.detachedHead', 'false']]) git('config', a, b);
  const eski = ['0_1', '0_2', '0_3', '0_4', '0_5'].map(x => `!/src/TreeData/${x}/`);
  mkdirSync(join(M, '.git', 'info'), { recursive: true });
  writeFileSync(join(M, '.git', 'info', 'sparse-checkout'), ['/src/**/*.lua', '/src/*.lua', '/src/**/*.txt', '/src/**/*.json', '/src/**/*.zip', '/src/**/*.part*', '!/src/Export/', '!/src/Assets/', ...eski, '/runtime/lua/', '/runtime/lua51.dll', '/runtime/lua-utf8.dll', '/LICENSE.md', '/manifest.xml', '/changelog.txt', ''].join('\n'));
  console.log('Path of Building ' + SURUM + ' hesap dosyaları indiriliyor...');
  git('fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', 'tag', SURUM);
  git('checkout', '-q', SURUM);
}
const net = join(process.env.WINDIR ?? 'C:/Windows', 'Microsoft.NET', 'Framework64'), csc = readdirSync(net).filter(x => x.startsWith('v4')).map(x => join(net, x, 'csc.exe')).find(existsSync);
if (!csc) { console.error('.NET derleyicisi (csc.exe) bulunamadı.'); process.exit(1); }
execFileSync(csc, ['-nologo', '-optimize', '-platform:x64', '-out:' + join(M, 'usta-motor.exe'), join(kok, 'lib', 'motor', 'Baslat.cs')], { stdio: 'inherit' });
console.log('Motor hazır: ' + M);
