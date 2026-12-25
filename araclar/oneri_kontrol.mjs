// Öneri denetimi: motorun verdiği sonucu bozuk/çelişkili mi diye sınar. Kullanım: node araclar/oneri_kontrol.mjs <PoB xml> [...]
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { karakterCoz } from '../lib/pob.mjs';
import { oner } from '../lib/oneri.mjs';
import { raporMetni } from '../lib/metin.mjs';
import { hesapla } from '../lib/motor/motor.mjs';
import { TAKAS } from '../lib/esya.mjs';
let hata = 0; const ol = (k, n) => { if (!k) hata++; console.log(k ? 'ok  ' : 'HATA', n); };
for (const f of process.argv.slice(2)) {
  const ad = f.split(/[\\/]/).pop(), xml = readFileSync(f, 'utf8'), k = karakterCoz(xml, ad), t = Date.now(), { k: k2, e, p } = await oner(k, xml, { sureSn: 90 });
  const m = await hesapla(xml, { sureSn: 90, yetenek: k.ana?.ad, nitelik: { Str: k.stat.Str, Dex: k.stat.Dex, Int: k.stat.Int } });
  console.log(`--- ${ad}, ${p.adimlar.length} iş, ${Date.now() - t} ms`);
  console.log(`     hasar ${Math.round(m.simdi.dps)} -> ${Math.round(m.sonra.dps)}, dayanım ${Math.round(m.simdi.TotalEHP)} -> ${Math.round(m.sonra.TotalEHP)} | ${m.adimlar.map(a => a.tur + (a.kat ? ':' + a.kat : '')).join(' ')}`);
  if (m.kesildi) console.log('     NOT: süre yetmedi, arama yarım kesildi');
  ol(!m.kesildi || p.notlar.some(x => /yarım kesildi/.test(x)), 'yarım kesilen arama oyuncuya söyleniyor');
  ol(p.motor && !m.hatalar.length, 'motor hatasız ' + m.hatalar.join(' | ').slice(0, 300));
  ol(m.yetenekBulundu, 'yetenek: ' + m.yetenek + (m.hasarYok ? ' (vurmuyor, hasar hesaplanmadı)' : ''));
  ol(!m.hasarYok || !/Hasar/.test(p.adimlar.flatMap(a => a.kazanc).join() + p.tablo.map(t => t.ad).join()), 'hasar yoksa hasar sözü verilmiyor');
  ol(k.seviye < 80 || m.simdi.TotalEHP >= 10000 || e.kirmizi > 0, 'dayanımı düşük karaktere iyi durumda denmiyor');
  ol(!m.hasarYok || !m.adimlar.some(a => a.cikan?.length), 'hasar bilinmiyorsa ağaçtan düğüm söktürülmüyor');
  if (/Perforate/.test(m.yetenek)) ol(!m.adimlar.some(a => /^Bleed/.test(a.yeni ?? '')), 'zaten kanatan yeteneğe Bleed önerilmiyor');
  for (const x of ['Life', 'EnergyShield', 'FireResist', 'ColdResist', 'LightningResist', 'ChaosResist']) if (Math.abs(m.simdi[x] - (k.stat[x] ?? 0)) > Math.max(1, 0.12 * Math.abs(k.stat[x] ?? 0))) ol(false, `${x}: kodda ${k.stat[x]}, motorda ${m.simdi[x]}`);
  let o = m.simdi, zincir = true, zarar = [];
  for (const a of m.adimlar) {
    if (Math.abs(a.once.dps - o.dps) > 1e-6 * Math.max(1, o.dps) || a.once.TotalEHP !== o.TotalEHP) zincir = false;
    if (!m.hasarYok && a.sonra.dps < a.once.dps * 0.965 || a.sonra.TotalEHP < a.once.TotalEHP * 0.93 || ['FireResist', 'ColdResist', 'LightningResist'].some(r => a.sonra[r] < 75 && a.sonra[r] < a.once[r])) zarar.push(a.tur + ' ' + (a.yeni ?? a.yuva));
    for (const n of ['Str', 'Dex', 'Int']) if (a.sonra['Req' + n] > a.sonra[n] && a.sonra['Req' + n] - a.sonra[n] > Math.max(0, a.once['Req' + n] - a.once[n])) zarar.push(`${a.tur}: ${n} yetmiyor`);
    o = a.sonra;
  }
  ol(zincir && o.dps === m.sonra.dps, 'adımlar birbirine ekleniyor, son satır son adımla aynı');
  ol(p.tablo.every(t => t.d.length === p.kolon.length) && p.adimlar.every((a, i, l) => !i || ['ucuz', 'parca', 'pahali'].indexOf(a.grup) >= ['ucuz', 'parca', 'pahali'].indexOf(l[i - 1].grup)), 'sütunlar ve iş sırası tutarlı: ' + p.kolon.join(', '));
  ol(!m.adimlar.some(a => (a.satirlar ?? []).some(x => /within \d/.test(x))), 'mesafe şartlı düğüm önerilmiyor');
  ol(m.adimlar.filter(a => a.tur === 'esya' || a.tur === 'essiz').length <= 6, 'en fazla 6 parça');
  ol(!!m.adimlar && !p.adimlar.some(a => /Mageblood|Headhunter/.test(a.is)), 'fahiş fiyatlı eşsiz önerilmiyor');
  ol(p.adimlar.filter(a => /Ruh ile/.test(a.is)).length < 2, 'boş Ruh bir kez öneriliyor');
  const sokulen = p.adimlar.map(a => /^(.+) çıkar, .+ tak$/.exec(a.is)?.[1]).filter(Boolean);
  ol(!(p.secenek ?? []).some(s => sokulen.some(x => s.is.endsWith('yerine ' + x))), 'sökülen taş tercihlerde geri önerilmiyor');
  ol(!p.adimlar.some(a => /Concentrated Area.* tak$/.test(a.is)), 'alan küçülten taş ana listede değil');
  ol(!zarar.length, 'hiçbir adım bir şeyi bozmuyor ' + zarar.join(', '));
  const kotu = p.adimlar.filter(a => a.link).flatMap(a => { const q = JSON.parse(gunzipSync(Buffer.from(a.link.split('/').pop(), 'base64url'))); return [...(q.filters.type_filters && !q.filters.type_filters.filters.category.option ? ['kategori yok: ' + a.is] : []), ...q.stats.flatMap(s => s.filters).filter(s => !(s.id in TAKAS) && !TAKAS['explicit.' + s.id.split('.')[1]]).map(s => s.id)]; });
  ol(!p.adimlar.filter(a => a.link).some(a => { const q = JSON.parse(gunzipSync(Buffer.from(a.link.split('/').pop(), 'base64url'))).filters, r = q.req_filters?.filters ?? {}; return /^accessory/.test(q.type_filters?.filters.category.option ?? '') && (r.str || r.dex || r.int); }), 'takı aramasında nitelik şartı yok');
  ol(!kotu.length, 'trade linkleri geçerli ' + kotu.join(', '));
  const taki = k.gruplar.flatMap(g => g.taslar).map(x => x.ad);
  if (taki.some(x => /^(Herald of (Ice|Thunder)|Freezing Mark)$/.test(x))) ol(!m.adimlar.some(x => /^Elemental Focus/.test(x.yeni ?? '')), 'donma/şok kullanan karaktere Elemental Focus önerilmiyor');
  if (k.silahSeti === 2) ol(!e.arizalar.some(x => /Boş yuva/.test(x.ad ?? x.baslik ?? '') && k.yuvalar['Weapon 2']), 'ikinci silah seti doğru okunuyor: ' + k.yuvalar['Weapon 1']?.ad);
  const metin = raporMetni(k2, e, p, { esyalar: true });
  if (process.env.METIN) { writeFileSync(`${process.env.METIN}/${ad}.txt`, metin); writeFileSync(`${process.env.METIN}/${ad.replace('.xml', '')}.json`, JSON.stringify({ k: k2, e, p })); }   // okumak ve çizmek için
  ol(!/undefined|NaN|\[object|null/.test(metin), 'metin temiz');
}
console.log(hata ? hata + ' HATA' : 'hepsi geçti'); process.exit(hata ? 1 : 0);
