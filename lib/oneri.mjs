// Öneriler: motorun ölçtüğü adımları oyuncunun yapacağı işe çevirir. Motor yoksa eski, hasarsız plana düşer.
import { cevir, toplam, MODLAR, TABANLAR } from './esya.mjs';
import { ekspertiz, sayiTr, YUVA_TR, kaosBagisik } from './ekspertiz.mjs';
import { planla, HEDEF_TR } from './plan.mjs';
import { esyaAra, essizAra, link, mucevherAra, tasAra } from './takas.mjs';
import { readFileSync } from 'node:fs';
import { DESTEKLER, hesapla, motorVar } from './motor/motor.mjs';

const ISI = JSON.parse(readFileSync(new URL('../veri/destek_isi.json', import.meta.url), 'utf8')), aileAdi = s => s.replace(/ [IV]+$/, '');

const VURUS = [['Physical', 'fiziksel'], ['Fire', 'ateş'], ['Cold', 'soğuk'], ['Lightning', 'yıldırım'], ['Chaos', 'kaos']];
const DIRENC = [['FireResist', 'Ateş'], ['ColdResist', 'Soğuk'], ['LightningResist', 'Yıldırım'], ['ChaosResist', 'Kaos']];
const RUN_TR = { Desert: 'ateş direnci', Glacial: 'soğuk direnci', Storm: 'yıldırım direnci' };
const UCUZ = new Set(['tasKes', 'destek', 'tasKalite', 'agac', 'kalite', 'run', 'runDegis', 'yanTas', 'ruhTas']);
const kucuk = s => s.toLocaleLowerCase('tr');
const liste = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' ve ' + l.at(-1);
const yuzde = (a, b) => a > 0 && Number.isFinite(b) ? Math.round((b / a - 1) * 100) : 0;
const isaretli = n => (n > 0 ? '+' : '−') + '%' + Math.abs(n);
const trMod = s => cevir(s) ?? s;
const enZayif = o => VURUS.map(([e, ad]) => ({ ad, v: o[e + 'MaximumHitTaken'] })).filter(x => Number.isFinite(x.v)).sort((a, b) => a.v - b.v)[0];

function kazanc(a) {
  const { once: o, sonra: s } = a, l = [];
  const d = yuzde(o.dps, s.dps), e = yuzde(o.TotalEHP, s.TotalEHP);
  if (d) l.push('Hasar ' + isaretli(d));
  if (e) l.push('Dayanım ' + isaretli(e));
  const r = DIRENC.filter(([k]) => s[k] - o[k] >= 1 && o[k] < 75).map(([k, ad], i) => `${i ? kucuk(ad) : ad} ${o[k]}→${s[k]}`);
  if (r.length) l.push(r.join(', '));
  return l;
}
// Eskisiyle giden ama hasar/dayanım sayısında görünmeyen modlar
const HASAR_MODU = /Damage|Attack Speed|Cast Speed|Skill Speed|Critical|Level of|Penetrat|Accuracy|Projectile/i;
const GORUNMEZ = /Rarity|Mana|Regenerat|Leech|Flask|Charm|Light Radius|per enemy killed|^Trigger |Thorns|Ailment|Stun|Freeze|Presence/i;

function esyaIsi(a, k, butce, hasarYok) {
  const t = toplam({ modlar: a.mod.flatMap(m => m.satir.map(en => ({ en }))) }), eski = k.yuvalar[a.yuva];
  const eskiSatir = (eski?.modlar ?? []).filter(m => m.tur === 'acik').map(m => m.en).filter(x => (GORUNMEZ.test(x) || hasarYok && HASAR_MODU.test(x)) && !a.mod.some(m => m.satir.some(y => y.replace(/[\d.]+/g, '#') === x.replace(/[\d.]+/g, '#'))));
  const te = toplam(eski), s = k.stat, sinif = TABANLAR[a.taban]?.[0] ?? a.tip;
  // Asa, değnek gibi silahın tabanı yetenek verir. Oyuncu o yeteneğe destek taşı taktıysa kullanıyordur: yenisi aynı tabandan aranır
  const tabanYetenek = k.gruplar.find(g => g.taslar.length > 1 && !g.taslar[0].destek && /^Item/.test(g.kaynak ?? '') && eski?.modlar.some(m => m.tur === 'taban' && m.en.includes('Grants Skill') && m.en.includes(g.taslar[0].ad)))?.taslar[0].ad;
  const ara = esyaAra({ taban: tabanYetenek && a.taban === eski.taban ? a.taban : null, yuva: a.yuva, sinif, toplam: t, mod: a.mod, silah: a.silah, zirh: a.zirh, butce, gerek: { lvl: k.seviye, str: s.Str - te.kuvvet, dex: s.Dex - te.ceviklik, int: s.Int - te.zeka } });
  return { grup: a.kat === 'iyi' ? 'pahali' : 'parca', is: `${YUVA_TR[a.yuva]} değiştir (şimdiki: ${a.eski})`, neden: `Yenisinde ara: ${ara.istek.map(x => x.tr).join(', ')}.${tabanYetenek && a.taban === eski.taban ? ` Tabanı yine ${a.taban} olsun, ${tabanYetenek} ondan geliyor.` : ''}`, kayip: [tabanYetenek && a.taban !== eski.taban ? `${tabanYetenek} eskisinin tabanından geliyordu, o da gider.` : '', eskiSatir.length ? `Eskisiyle gidecek: ${eskiSatir.map(trMod).join(', ')}.` : '', manaNotu(a.mod.flatMap(m => m.satir), k)].filter(Boolean).join(' '), link: ara.link, sinif, maliyet: butce ? `en fazla ${butce.en} ${{ divine: 'Divine', exalted: 'Exalted' }[butce.birim] ?? butce.birim}` : '' };
}
// Hasarı manadan yiyen modlar dayanımı artırır ama yeteneklerin manasını da harcar
const MANADAN = /taken from Mana before Life/i;
const manaNotu = (l, k) => l.some(x => MANADAN.test(x)) ? `Hasar yedikçe manan da gider (manan ${sayiTr(k.stat.Mana ?? 0)}); mana sıkıntın varsa bunu atla.` : '';
function isle(a, k, butce, hasarYok) {
  const bedel = ad => DESTEKLER[ad?.replace(/ [IV]+$/, '')] ?? '';
  switch (a.tur) {
    case 'tasKes': return { grup: 'ucuz', is: `${a.yeni} taşını seviye ${a.yeniDeger} yap`, neden: `Şu an seviye ${a.eskiDeger}. Daha yüksek Uncut Skill Gem ile yükselt.`, maliyet: 'Taş' };
    case 'destek': return { grup: 'ucuz', is: a.eski ? `${a.eski} çıkar, ${a.yeni} tak` : `Boş desteğe ${a.yeni} tak`,
      neden: bedel(a.yeni) && `Bedeli: ${kucuk(bedel(a.yeni)[0]) + bedel(a.yeni).slice(1)}`, kayip: '', maliyet: 'Destek taşı' };
    case 'tasKalite': return { grup: 'ucuz', is: `${a.yeni} kalitesini %20 yap`, neden: `Şu an %${a.eskiDeger}. Gemcutter's Prism kullan.`, maliyet: 'Ucuz' };
    case 'yanTas': return { grup: 'ucuz', is: `Yan taşları yükselt: ${liste(a.taslar.map(t => t.ad))}`, neden: a.taslar.map(t => `${t.ad}: ${[t.seviye && `seviye ${t.eskiSeviye} yerine ${t.seviye}`, t.kalite && 'kalite %20'].filter(Boolean).join(', ')}.`).join(' '), maliyet: 'Ucuz' };
    case 'ruhTas': return { grup: 'ucuz', is: `Boştaki Ruh ile ${a.yeni} aç`, neden: `${a.ruh} Ruh ister, boşta ${a.bos} var. Seviye ${a.seviye} taşla hesaplandı.${a.yeni === 'Archmage' ? ' Bedeli: büyülerin manası artar.' : ''}`, maliyet: 'Taş' };
    case 'agac': { const c = {}; for (const x of a.cikan ?? []) c[x] = (c[x] ?? 0) + 1;
      return { grup: 'ucuz', is: `Ağaçta ${a.yeni} al (${a.puan} puan)`, neden: `${a.satirlar.map(trMod).join(', ')}.${a.cikan ? ` Yerine şunları sök: ${Object.entries(c).map(([x, n]) => n > 1 ? `${n} × ${x}` : x).join(', ')}.` : ' Boşta puanın var, bir şey sökme.'}`, maliyet: a.cikan ? 'Gold' : 'Bedava' }; }
    case 'kalite': return { grup: 'ucuz', is: `Kaliteyi 20 yap: ${liste(a.yuvalar.map(y => kucuk(YUVA_TR[y])))}`, neden: "Zırha Armourer's Scrap, silaha Blacksmith's Whetstone, büyücü silahına Arcanist's Etcher.", maliyet: 'Ucuz' };
    case 'run': return { grup: 'ucuz', is: `${YUVA_TR[a.yuva]}: ${a.adet > 1 ? a.adet + ' boş sokete' : 'boş sokete'} ${a.yeni} tak`, neden: '', maliyet: 'Rün' };
    case 'runDegis': return { grup: 'ucuz', is: `${YUVA_TR[a.yuva]}: ${a.eski} yerine ${a.yeni} tak`, neden: `Eksik ${RUN_TR[a.yeni.replace('Greater ', '').split(' ')[0]] ?? 'direnç'} için. Eski rün yok olur.`, maliyet: 'Rün' };
    case 'agaclar': {
      const bos = a.hepsi.filter(x => !x.cikan), deg = a.hepsi.filter(x => x.cikan);
      const say = l => Object.entries(l.reduce((c, x) => (c[x] = (c[x] ?? 0) + 1, c), {})).map(([x, n]) => n > 1 ? `${n} × ${x}` : x).join(', ');
      return deg.length ? { grup: 'ucuz', is: `Ağaçta ${deg.length} yeri değiştir`, neden: deg.map(x => `${x.yeni} al (${x.puan} puan), yerine sök: ${say(x.cikan)}.`).join(' '), maliyet: 'Gold' }
        : { grup: 'ucuz', is: `Boştaki ${bos.reduce((t, x) => t + x.puan, 0)} ağaç puanını dağıt`, neden: `Sırayla al: ${bos.map(x => `${x.yeni} (${x.puan} puan)`).join(', ')}.`, maliyet: 'Bedava' }; }
    case 'runler': return { grup: 'ucuz', is: `${a.hepsi.length} rünü değiştir`, neden: a.hepsi.map(x => `${YUVA_TR[x.yuva]}: ${x.eski} yerine ${x.yeni}.`).join(' ') + ' Eksik direnç için, eski rünler yok olur.', maliyet: 'Rün' };
    case 'buyu': return { grup: 'parca', is: a.eski ? `Kolyedeki büyüyü değiştir: ${a.eski} yerine ${a.yeni}` : `Kolyene büyü yaptır (Anoint): ${a.yeni}`, neden: `${a.satirlar.map(trMod).join(', ')}. Malzemesi: ${a.recete.join(' + ')}.`, kayip: manaNotu(a.satirlar, k), maliyet: 'Distilled Emotion' };
    case 'mucevher': {
      const mod = a.mod.map(m => { const h = m.satir[0].match(/\d+(?:\.\d+)?/g) ?? []; return { no: m.no, min: h.length ? +h[0] : undefined }; });
      return { grup: 'parca', is: a.adet > 1 ? `Aynı mücevherden ${a.adet} tane al (${a.taban})` : a.puan ? `Ağaçta yeni mücevher yuvası aç (${a.puan} puan), ${a.taban} tak` : a.eski ? `Mücevheri değiştir (şimdiki: ${a.eski}), ${a.taban} tak` : `Boş mücevher yuvasına ${a.taban} tak`,
        neden: `${a.adet > 1 ? `Takılacak yer: ${a.eskiler.map(x => x ? `${x} yerine` : 'boş yuva').join(', ')}. ` : ''}Üstünde ara: ${a.mod.map(m => m.satir.map(trMod).join(' + ')).join(', ')}.${a.cikan ? ` Yer açmak için sök: ${[...new Set(a.cikan)].join(', ')}.` : ''}`, kayip: manaNotu(a.mod.flatMap(m => m.satir), k), link: link(mucevherAra({ taban: a.taban, mod, butce })), maliyet: '' }; }
    case 'essiz': {
      const e = k.yuvalar[a.yuva], b = butce ?? { en: 5, birim: 'divine' }, l = a.satirlar.map(trMod);
      const gider = (e?.modlar ?? []).filter(m => m.tur === 'acik').map(m => m.en).filter(x => GORUNMEZ.test(x) || hasarYok && HASAR_MODU.test(x));
      return { grup: 'parca', is: `${YUVA_TR[a.yuva]}: ${a.eski} yerine eşsiz ${a.yeni} tak`, neden: `${l.slice(0, 4).join(', ')}${l.length > 4 ? ` ve ${l.length - 4} satır daha` : ''}.`, kayip: gider.length ? `Eskisiyle gidecek: ${gider.map(trMod).join(', ')}.` : '', link: link(essizAra({ ad: a.yeni, taban: a.taban, butce: b })), maliyet: `en fazla ${b.en} Divine` }; }
    case 'esya': return esyaIsi(a, k, butce, hasarYok);
    case 'tasSeviye': return { grup: 'pahali', is: `${a.yeni} seviye 21 al`, neden: `Şu an seviye ${a.eskiDeger}.`, link: link(tasAra({ ad: a.yeni, seviye: 21, yuva: 5 })), maliyet: '' };
  }
}

function tabloYap(asama) {
  const simdi = asama[0], son = asama.at(-1), z = asama.map(enZayif), satir = (ad, f, tur = '') => ({ ad, tur, d: asama.map(f) }), l = [satir('Hasar (saniyede)', o => o.dps, 'ana')];
  if (simdi.Life > 1) l.push(satir('Can', o => o.Life));
  if (simdi.EnergyShield > 0 || son.EnergyShield > 0) l.push(satir('Enerji Kalkanı', o => o.EnergyShield ?? 0));
  l.push(satir('Toplam dayanım (EHP)', o => o.TotalEHP, 'ana'));
  if (z[0]) l.push({ ad: 'En zayıf olduğun tek vuruş', tur: '', d: z.map(x => x.v), ek: z.map(x => x.ad) });
  for (const [k, ad] of DIRENC) if (!(k === 'ChaosResist' && simdi.Life === 1)) l.push(satir(`${ad} direnci`, o => o[k], 'yuzde'));
  return l;
}

/** k: karakterCoz çıktısı, xml: aynı karakterin PoB metni. Dönen: {k, e, p}; p.adimlar sıralı iş listesi, p.tablo önce/sonra. */
const YAN_YANA = { agac: 'agaclar', runDegis: 'runler' };
// Aynı türden ardışık küçük işler tek satırda toplanır: boş puanlar bir satır, düğüm değişimleri bir satır, rünler bir satır
function topla(l) {
  const r = [];
  for (const a of l) {
    const s = r.at(-1), tur = YAN_YANA[a.tur];
    if (tur && s && s.anahtar === tur + !!a.cikan) { s.hepsi.push(a); s.sonra = a.sonra; } else r.push(tur ? { tur, anahtar: tur + !!a.cikan, hepsi: [a], once: a.once, sonra: a.sonra } : a);
  }
  // Aynı mücevherden birden çok lazımsa tek satır, tek arama linki
  const t = [];
  for (const a of r.map(x => x.hepsi?.length === 1 ? x.hepsi[0] : x)) {
    const s = t.at(-1), anahtar = a.tur === 'mucevher' && !a.puan ? a.taban + a.mod.map(m => m.satir.join()).join('|') : null;
    if (anahtar && s?.anahtar === anahtar) { s.adet++; s.eskiler.push(a.eski); s.sonra = a.sonra; } else t.push(anahtar ? { ...a, anahtar, adet: 1, eskiler: [a.eski] } : a);
  }
  return t;
}
export async function oner(k, xml, { yetenek, butce = null, sureSn } = {}) {
  ekspertiz(k);   // bozuk kod motoru açmadan anlaşılsın
  if (!motorVar()) return eskiPlan(k, 'Hasar hesabı için motor kurulu değil. Kurmak için: node araclar/motor_kur.mjs');
  let m;
  try { m = await hesapla(xml, { yetenek: yetenek || k.ana?.ad, elle: !!yetenek, sureSn, nitelik: { Str: k.stat.Str, Dex: k.stat.Dex, Int: k.stat.Int } }); } catch (h) { return eskiPlan(k, h.message + ' Hasar hesaplanamadı.'); }
  if (!Number.isFinite(m.simdi.Life)) return eskiPlan(k, 'Motor bu karakteri okuyamadı, hasar hesaplanamadı.');
  if (yetenek && !m.yetenekBulundu) throw new Error(`"${yetenek}" adlı yetenek bu karakterde yok. Olanlar: ${[...new Set(m.yetenekler.map(y => y.ad))].join(', ')}.`);

  const [kod, bizim] = k.stat.CombinedDPS > 0 ? [k.stat.CombinedDPS, m.simdi.dps] : [k.stat.TotalDPS, m.simdi.TotalDPS], stat = { ...k.stat, ...m.simdi, CombinedDPS: m.hasarYok ? 0 : m.simdi.dps }, k2 = { ...k, stat, ana: anaTas(k, m.yetenek) }, e = ekspertiz(k2), notlar = [];
  const elle = planla(k2, e).ucuz.filter(u => /^Ağaçta \d+ yol|Ruh ile/.test(u.is) && !(/Ruh ile/.test(u.is) && m.adimlar.some(a => a.tur === 'ruhTas'))).map(u => ({ grup: 'ucuz', ...u, kazanc: [] }));
  const adimlar = [...elle.filter(u => /^Ağaçta/.test(u.is)), ...topla(m.adimlar).map(a => ({ ...isle(a, k2, butce, m.hasarYok), kazanc: kazanc(a).filter(x => !m.hasarYok || !/^Hasar/.test(x)) })), ...elle.filter(u => !/^Ağaçta/.test(u.is))];
  const sira = { ucuz: 0, parca: 1, pahali: 2 };
  adimlar.sort((a, b) => sira[a.grup] - sira[b.grup]);
  // Sonuç üç hedefe ayrılır: ucuz işler, normal parçalar, para harcanırsa. İşi olmayan hedefin sütunu yok.
  const hedef = a => UCUZ.has(a.tur) ? 0 : a.kat === 'iyi' || a.tur === 'tasSeviye' ? 2 : 1, kolon = ['Şimdi'], asama = [m.simdi];
  ['Ucuz işlerle', 'Parçalar da değişince', 'Para harcarsan'].forEach((ad, i) => { const s = m.adimlar.filter(a => hedef(a) === i).at(-1)?.sonra; if (s) { kolon.push(ad); asama.push(s); } });
  if (asama.length === 1) { kolon.push('Sonra'); asama.push(m.sonra); }
  if (!m.hasarYok && kod > 0 && m.yetenek === k.ana?.ad && Math.abs(yuzde(kod, bizim)) >= 10) notlar.push(`Kodunda hasar ${sayiTr(kod)} yazıyor, bizim motor ${sayiTr(bizim)} buluyor (sürüm ya da ayar farkı). Şimdi ve sonra aynı motorla ölçüldü, kıyas geçerli.`);
  if (m.vuran && !m.hasarYok) notlar.push(`Hasar, ${m.yetenek} taşının ${m.vuran} vuruşundan hesaplandı.${m.obur?.length ? ` ${m.obur.map(o => `${o.ad} (${sayiTr(o.dps)})`).join(' ve ')} bunun üstüne ayrıca vurur, toplama katılmadı.` : ''}`);
  if (m.kesildi) notlar.push('Bilgisayar yavaş kaldığı için arama yarım kesildi, eksik öneri olabilir. Başka programları kapatıp raporu yeniden al.');
  if (k.ikiSet) notlar.push(`İki silah setin var. Hesap ${k.silahSeti}. sete göre: ${k.yuvalar['Weapon 1']?.ad ?? 'silahsız'}.`);
  const guclu = m.yetenekler.filter(y => !y.esyadan && y.tas >= 3 && y.dps > m.simdi.dps * 1.5).sort((a, b) => b.dps - a.dps)[0];
  let uyari = '';
  if (m.hasarYok) uyari = `Kodda hasar veren bir ana yetenek yok${m.yetenek ? ` (seçili olan ${m.yetenek}, o kendi başına vurmaz)` : ''}. Hasar hesaplanmadı, öneriler yalnız dayanım için. Asıl saldırı yeteneğin takılıyken kodu yeniden al.`;
  else if (m.gorunmeyen) uyari = `${m.yetenek} ${{ Bleed: 'kanatıyor', Poison: 'zehirliyor', Ignit: 'tutuşturuyor' }[m.gorunmeyen]} ama motor bunu saymıyor. Gerçek hasarın yazandan yüksek, sayılar yalnız vuruş hasarı. Bu yüzden destek taşı değişikliği önerilmedi.`;
  else if (guclu && guclu.ad !== m.yetenek) uyari = `Hesap ${m.yetenek} üzerinden yapıldı ama ${guclu.ad} daha çok vuruyor (${sayiTr(guclu.dps)}). Asıl yeteneğin oysa raporu onunla yeniden al.`;
  else if (k.seviye >= 80 && m.simdi.dps < 10000) uyari = `Hasar seviye ${k.seviye} için çok düşük görünüyor (${sayiTr(m.simdi.dps)}). Ya asıl yeteneğin ${m.yetenek} değil ya da motor onu tam hesaplayamıyor. Hasar sayılarına temkinli bak.`;
  const LANET_ISI = { 'Elemental Weakness': 'Düşmanın element dirençlerini düşürür', Vulnerability: 'Vuruşların düşman zırhının bir kısmını yok sayar', Despair: 'Düşmanın kaos direncini düşürür', Enfeeble: 'Düşman daha az hasar verir', 'Temporal Chains': 'Düşmanı yavaşlatır' };
  const secenek = (m.secenek ?? []).map(x => x.tur === 'lanet' ? { is: x.eski ? `Lanetini değiştir: ${x.eski} yerine ${x.yeni}` : `Lanet ekle: ${x.yeni}`,
    neden: `${LANET_ISI[x.yeni]}. ${x.eski ? `${LANET_ISI[x.eski] ? `Eskisi: ${kucuk(LANET_ISI[x.eski][0]) + LANET_ISI[x.eski].slice(1)}.` : ''}` : `Seviye ${x.seviye} taşla hesaplandı. Düşmana elle atman gerekir, atmadığında kazancı yok.`}`, kayip: '',
    kazanc: [x.oran ? `Hasar +%${Math.round((x.oran - 1) * 100)}` : `Dayanım +%${Math.round((x.dayanim - 1) * 100)}`] } : ({ is: `${x.eski} yerine ${x.yeni}`, neden: x.tercih ? 'Tek hedefe daha çok vurur, kalabalıkta daha az düşmana değer.' : ISI[aileAdi(x.eski)] ? `${x.eski}: ${ISI[aileAdi(x.eski)]}` : `${x.eski} hasar sayısında görünmüyor, başka bir işi var.`, kayip: DESTEKLER[aileAdi(x.yeni)] ? `Bedeli: ${kucuk(DESTEKLER[aileAdi(x.yeni)][0]) + DESTEKLER[aileAdi(x.yeni)].slice(1)}` : '', kazanc: [`Hasar +%${Math.round((x.oran - 1) * 100)}`] }));
  if (m.adimlar.some(a => a.tur === 'esya' && a.runler?.some(r => r && r !== 'None'))) notlar.push('Yeni parçaya eskisindeki rünlerin aynısını takacağın varsayıldı.');
  return { k: k2, e, p: { motor: true, hasarYok: !!m.hasarYok, uyari, secenek, yetenek: m.yetenek, adimlar, kolon, tablo: tabloYap(asama).filter(t => !m.hasarYok || !/^Hasar/.test(t.ad)), simdi: m.simdi, sonra: m.sonra, notlar } };
}

// Motor başka bir yeteneğe geçtiyse raporda onun taşları görünsün
function anaTas(k, ad) {
  if (!ad || k.ana?.ad === ad) return k.ana;
  const g = k.gruplar.filter(g => g.taslar.some(t => t.ad === ad && !t.destek)).sort((a, b) => b.taslar.length - a.taslar.length)[0], t = g?.taslar.find(t => t.ad === ad);
  return t ? { ad, seviye: t.seviye, kalite: t.kalite, destekler: g.taslar.filter(x => x.destek && x.acik).map(x => x.ad), esyadan: /^(Item|Tree|Default|Thorns)/.test(g.kaynak ?? '') } : k.ana;
}

function eskiPlan(k, not) {
  const e = ekspertiz(k), p = planla(k, e), SAV = { es: 'Enerji Kalkanı', ev: 'Kaçınma', ar: 'Zırh' };
  const istek = u => [...Object.entries(u.hedef).filter(([, v]) => v > 0).map(([a, v]) => `${HEDEF_TR[a]} ${v}+`), ...Object.entries(u.savunma).map(([a, v]) => `${SAV[a]} ${v}+`)].join(', ');
  return { k, e, p: { motor: false, notlar: [not], adimlar: [
    ...p.ucuz.map(u => ({ grup: 'ucuz', ...u, kazanc: [] })),
    ...p.parca.map(u => ({ grup: 'parca', is: u.eski ? `${u.ad} değiştir (şimdiki: ${u.eski})` : `${u.ad} al`, neden: `Yenisinde ara: ${istek(u)}.`, kayip: u.kayip.length ? `Eskisiyle gidecek: ${u.kayip.join(', ')}.` : '', link: u.link, maliyet: `en fazla ${u.butce.en} Divine`, kazanc: [] })),
    ...p.pahali.map(u => ({ grup: 'pahali', ...u, maliyet: `en fazla ${u.butce.en} Divine`, kazanc: [] }))],
    tablo: p.tablo.map(t => ({ ad: t.ad, tur: 'yuzde', d: [t.once, t.sonra] })), kolon: ['Şimdi', 'Sonra (tahmini)'] } };
}

/** Tablo hücresi: sayı + değişim. */
export function hucre(t, i) {
  const v = t.d[i], ek = t.ek ? ` (${t.ek[i]})` : '';
  if (t.tur === 'yuzde') return { yazi: `%${Math.round(v)}`, arti: Math.sign(Math.round(v) - Math.round(t.d[0])) };
  const y = i ? yuzde(t.d[0], v) : 0;
  return { yazi: sayiTr(v) + ek, degisim: y ? isaretli(y) : '', arti: Math.sign(y) };
}
export const baslik = p => p.motor ? `${p.hasarYok ? '' : `Hasar ${sayiTr(p.simdi.dps)} → ${sayiTr(p.sonra.dps)}, `}dayanım ${sayiTr(p.simdi.TotalEHP)} → ${sayiTr(p.sonra.TotalEHP)}` : '';
