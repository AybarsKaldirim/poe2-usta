// Raporun düz metin hali. MCP cevabı olarak da, MCP'si olmayan bir yapay zekâya yapıştırmak için de kullanılır.
import { sayiTr, YUVA_TR } from './ekspertiz.mjs';
import { baslik, hucre } from './oneri.mjs';

export function esyaMetni(e) {
  const l = [`${e.ad}${e.taban && e.taban !== e.ad ? ` (${e.taban})` : ''}${e.puan != null ? `, mod puanı ${e.puan}/100` : ''}${e.bozuk ? `, ${e.kilit ?? 'Corrupted'}` : ''}`];
  for (const m of e.modlar) l.push(`  - ${m.tr ?? m.en}${m.kademe ? ` [kademe ${m.kademe}]` : ''}${m.tur === 'acik' ? '' : ` (${m.tur})`}`);
  if (e.bosOn + e.bosSon > 0) l.push(`  - ${e.bosOn + e.bosSon} boş mod yeri var`);
  if (e.bosSoket) l.push(`  - ${e.bosSoket} boş rün soketi var`);
  return l.join('\n');
}
export function raporMetni(k, e, p, { esyalar = false } = {}) {
  const s = k.stat, l = [];
  l.push(`# ${k.ad ?? 'Karakter'}: ${k.yukselis ?? k.sinif}, seviye ${k.seviye}`, `Hüküm: ${e.hukum}. ${e.not}`, ...(p.motor ? [`Aşağıdakilerin hepsini yaparsan: ${baslik(p)}.`] : []), '');
  l.push('## Değerler (Path of Building hesabı)', `Direnç: ateş %${s.FireResist}, soğuk %${s.ColdResist}, yıldırım %${s.LightningResist}, kaos %${s.ChaosResist}`, `Can ${sayiTr(s.Life)}, Enerji Kalkanı ${sayiTr(s.EnergyShield ?? 0)}, Mana ${sayiTr(s.Mana ?? 0)}`);
  l.push(`Tek vuruş dayanımı: ${e.dayanim.map(x => `${x.ad} ${sayiTr(x.deger)}`).join(', ')}`);
  if (k.ana) l.push(`Ana yetenek: ${k.ana.ad}, seviye ${k.ana.seviye}, kalite %${k.ana.kalite}, destekler: ${k.ana.destekler.join(', ') || 'yok'}${s.CombinedDPS > 0 ? `. Saniyede ${sayiTr(s.CombinedDPS)} hasar` : ''}`);
  if (p.uyari || e.uyari) l.push('UYARI: ' + (p.uyari || e.uyari));
  l.push('', '## Eksikler', ...(e.arizalar.length ? e.arizalar.map(a => `- [${a.onem === 'kirmizi' ? 'ACİL' : 'sonra'}] ${a.baslik}. ${a.cozum}`) : ['Belirgin bir eksik yok.']));
  l.push('', `## Yapılacaklar (sırayla${p.motor ? '; kazançlar motorla, sırayla ölçüldü' : ''})`);
  const G = { ucuz: '', parca: '', pahali: '(Para kalırsa) ' };
  p.adimlar.forEach((a, i) => l.push(`${i + 1}. ${G[a.grup]}${a.is}.${a.kazanc.length ? ` KAZANÇ: ${a.kazanc.join(', ')}.` : ''}${a.neden ? ' ' + a.neden : ''}${a.kayip ? ' DİKKAT: ' + a.kayip : ''}${a.link ? `\n   Trade${a.maliyet ? ` (${a.maliyet})` : ''}: ${a.link}` : ''}`));
  if (!p.adimlar.length) l.push('Hasarı ya da dayanımı belirgin artıracak bir değişiklik bulunamadı.');
  if (p.secenek?.length) l.push('', '## Tercihine bağlı (aşağıdaki sonuca dahil değil)', ...p.secenek.map(a => `- ${a.is}. ${a.kazanc.join(', ')}. ${a.neden}${a.kayip ? ' ' + a.kayip : ''}`));
  l.push('', '## Bunları yaparsan', p.motor ? `Değer: ${p.kolon.join(' -> ')}` : 'Tahmini; hasar hesaplanmadı');
  for (const t of p.tablo) l.push(`- ${t.ad}: ${t.d.map((_, i) => { const h = hucre(t, i); return h.yazi + (h.degisim ? ` (${h.degisim})` : ''); }).join(' -> ')}`);
  if (p.adimlar.some(a => a.link)) l.push('Parçalar aranan en düşük değerlerle hesaplandı. Fiyatlar bilinmiyor, linkteki ilanlar ucuzdan pahalıya sıralanır.');
  for (const x of p.notlar) l.push('Not: ' + x);
  if (esyalar) { l.push('', '## Takılı eşyalar'); for (const [y, x] of Object.entries(k.yuvalar)) l.push(`${YUVA_TR[y] ?? ({ 'Weapon 1 Swap': 'Öbür setteki silah', 'Weapon 2 Swap': 'Öbür setteki yan el' })[y] ?? y}: ${esyaMetni(x)}`); }
  return l.join('\n');
}
export const YAPISTIR = `Aşağıda Path of Exile 2 karakterimin raporu var. Türkçe ve kısa anlat: önce ne yapayım, ne kazanırım? Raporda olmayan sayı ya da eşya uydurma, trade linklerini olduğu gibi ver.\n\n`;
