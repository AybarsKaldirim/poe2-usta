// Komut satırı: node usta.mjs <pobb.in linki | PoB kodu | dosya.xml | pano> [--ad İsim] [--yetenek "Gas Arrow"] [--cikti rapor.pdf]
// --metin: PDF yerine, ChatGPT gibi MCP'siz bir yapay zekâya yapıştırılacak metni yazar
import { writeFileSync } from 'node:fs';
import { kaynakOku, karakterCoz } from './lib/pob.mjs';
import { baslik, oner } from './lib/oneri.mjs';
import { raporHtml } from './lib/rapor.mjs';
import { yazdir } from './lib/yazdir.mjs';
import { raporMetni, YAPISTIR } from './lib/metin.mjs';

const a = process.argv.slice(2), al = ad => { const i = a.indexOf('--' + ad); return i < 0 ? null : a.splice(i, 2)[1]; };
const metin = a.includes('--metin') && a.splice(a.indexOf('--metin'), 1);
const ad = al('ad'), yer = al('cikti'), cikti = yer ?? `${ad ?? 'karakter'}-rapor.pdf`, html = al('html'), yetenek = al('yetenek');
if (!a[0]) { console.log('Kullanım: node usta.mjs <pobb.in linki | PoB kodu | dosya.xml | pano> [--ad İsim] [--yetenek "Gas Arrow"] [--cikti rapor.pdf]'); process.exit(1); }
try {
  const { xml } = await kaynakOku(a[0]), { k, e, p } = await oner(karakterCoz(xml, ad), xml, { yetenek, sureSn: 90 }), h = raporHtml(k, e, p);
  if (metin) { const m = YAPISTIR + raporMetni(k, e, p, { esyalar: true }) + '\n'; if (yer) { writeFileSync(yer, m); console.log('Yazıldı: ' + yer); } else await new Promise(r => process.stdout.write(m, r)); process.exit(0); }
  if (html) writeFileSync(html, h);
  const r = await yazdir(h, cikti);
  console.log(`${baslik(p) || e.hukum + '. ' + e.not} ${r.sayfa} sayfa: ${r.pdf}`);
  if (r.sayfa !== 2 || r.sorun.length) { console.log('Yerleşim sorunu: ' + r.sorun.join(' ; ')); process.exitCode = 2; }
} catch (h) { console.error(h.message); process.exitCode = 1; }
