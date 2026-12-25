// İş emri: arızalardan sıralı tamir planı. Önce bedava/ucuz işler, sonra parça değişimi, en sonda pahalılar.
import { toplam } from './esya.mjs';
import { ELEMENT, YUVA_TR, ZIRHLAR, sokuzOlur, kaliteOlur, kaosBagisik } from './ekspertiz.mjs';
import { KATEGORI, link, parcaAra, tasAra } from './takas.mjs';

const CAN_TABAN = { Helmet: 80, 'Body Armour': 110, Gloves: 80, Boots: 80, Amulet: 70, 'Ring 1': 60, 'Ring 2': 60, Belt: 90 };
const RUN = { ates: 'Desert Rune (ateş)', soguk: 'Glacial Rune (soğuk)', yildirim: 'Storm Rune (yıldırım)' };
const NITELIK = { kuvvet: ['Str', 'Kuvvet'], ceviklik: ['Dex', 'Çeviklik'], zeka: ['Int', 'Zekâ'] };
export const HEDEF_TR = { ates: 'Ateş direnci', soguk: 'Soğuk direnci', yildirim: 'Yıldırım direnci', kaos: 'Kaos direnci', can: 'Can', kuvvet: 'Kuvvet', ceviklik: 'Çeviklik', zeka: 'Zekâ', hiz: 'Hareket Hızı', ruh: 'Ruh' };
const SAYILAN = /to (?:Fire|Cold|Lightning|Chaos|all Elemental|Fire and Chaos|Cold and Chaos|Lightning and Chaos|Fire and Cold|Fire and Lightning|Cold and Lightning) Resistances?$|to maximum (?:Life|Mana|Energy Shield)$|to (?:Strength|Dexterity|Intelligence|all Attributes|Spirit|Armour|Evasion Rating|Stun Threshold)$|increased (?:Movement Speed|Armour|Evasion Rating|Energy Shield|Evasion and Energy Shield|Armour and Evasion|Armour and Energy Shield)$|Thorns|reduced Attribute Requirements|Life Regeneration|Light Radius|Charm Slots?$/;
const liste = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' ve ' + l.at(-1);

/** Ham direnç = görünen + tavanı aşan kısım. Tavan 75'ten yüksekse onu korur. */
function direncler(k) {
  const d = {};
  for (const [e, a] of ELEMENT) { const v = k.stat[e + 'Resist'] ?? 0, u = k.stat[e + 'ResistOverCap'] ?? 0; d[a] = { ham: v + u, tavan: u > 0 ? v : Math.max(75, v) }; }
  d.kaos = { ham: (k.stat.ChaosResist ?? 0) + (k.stat.ChaosResistOverCap ?? 0), tavan: 75 };
  return d;
}

export function planla(k, eks, { butce = { en: 1, birim: 'divine' }, pahali = { en: 10, birim: 'divine' }, enCok = 3 } = {}) {
  const s = k.stat, r = direncler(k), once = JSON.parse(JSON.stringify(r)), nit = { kuvvet: s.Str, ceviklik: s.Dex, zeka: s.Int };
  const esli = (s.EnergyShield ?? 0) > (s.Life ?? 0), degisen = [], parca = [], atlanan = [];

  // 1) Parça değişimi: en zayıf parçadan başla; yeni parça hem eskisinin işini görsün hem eksiği kapatsın
  const adaylar = Object.keys(KATEGORI).filter(y => { const e = k.yuvalar[y]; return !e || e.puan !== null || e.nadirlik === 'NORMAL'; })
    .map(y => ({ y, e: k.yuvalar[y], p: k.yuvalar[y] ? k.yuvalar[y].puan ?? 0 : -1 })).sort((a, b) => a.p - b.p);
  for (const { y, e, p } of adaylar) {
    if (parca.length >= enCok) break;
    const acik = ELEMENT.reduce((n, [, a]) => n + Math.max(0, r[a].tavan - r[a].ham), 0);
    if (p >= 60 && acik < (p >= 70 ? 6 : 1)) break;   // birkaç puan için sağlam parçayı attırma, rün yeter
    // Yetenek seviyesi veren parçanın değeri hasarda; onu direnç için attırma
    if (e?.modlar.some(m => /to Level of all/.test(m.en))) { atlanan.push(YUVA_TR[y]); continue; }
    const t = toplam(e), en = {}, ust = k.seviye < 75 ? 30 : 40;
    let pay = Math.max(k.seviye < 75 ? 70 : 90, t.ates + t.soguk + t.yildirim);
    for (const a of ['ates', 'soguk', 'yildirim']) { const g = r[a].tavan - (r[a].ham - t[a]); if (g > 0 && pay > 0) { en[a] = Math.min(g, pay, Math.max(ust, Math.min(t[a], 45))); pay -= en[a]; } }
    if (t.kaos > 0 && !kaosBagisik(k)) en.kaos = t.kaos;
    for (const [a, [n]] of Object.entries(NITELIK)) { const g = (s['Req' + n] ?? 0) - (nit[a] - t[a]); if (t[a] > 0 && g > 0 && g <= 33) en[a] = g; }
    // Bir parçada en çok 3 son ek olur; daha fazlasını istemek boş arama demek
    let son = ['ates', 'soguk', 'yildirim', 'kaos', 'kuvvet', 'ceviklik', 'zeka'].filter(a => en[a] > 0);
    if (son.length > 3) { if (son.length === 4 && en.kaos) { delete en.kaos; son = son.filter(a => a !== 'kaos'); } else continue; }
    if (e && !['ates', 'soguk', 'yildirim'].some(a => (en[a] ?? 0) > t[a]) && p >= 60) continue;
    if (!esli || t.can) en.can = Math.max(t.can, esli ? 0 : Math.round(CAN_TABAN[y] * Math.min(1, k.seviye / 80)));
    if (y === 'Boots') en.hiz = Math.max(t.hiz, k.seviye >= 65 ? 30 : 20);
    if (t.ruh > 0) en.ruh = t.ruh;
    const savunma = {};
    if (ZIRHLAR.includes(y) && e) { const [ad, v] = [['es', t.es], ['ev', t.kacinma], ['ar', t.zirh]].sort((a, b) => b[1] - a[1])[0]; if (v > 0) savunma[ad] = Math.floor(v * 0.9 / 5) * 5; }
    const gerek = { lvl: k.seviye, str: s.Str - t.kuvvet, dex: s.Dex - t.ceviklik, int: s.Int - t.zeka };
    for (const a of ['ates', 'soguk', 'yildirim', 'kaos']) r[a].ham += (en[a] ?? 0) - t[a];
    for (const a of Object.keys(NITELIK)) nit[a] += (en[a] ?? 0) - t[a];
    const kayip = (e?.modlar ?? []).filter(m => m.tur !== 'rün' && !SAYILAN.test(m.en)).map(m => m.tr ?? m.en);
    parca.push({ yuva: y, ad: YUVA_TR[y], eski: e ? e.ad : null, puan: e?.puan ?? null, hedef: en, savunma, kayip, runler: e?.runler ?? [], butce, link: link(parcaAra({ yuva: y, en, savunma, gerek, butce })) });
    degisen.push(y);
  }

  // 2) Bedava ve ucuz işler; değişecek parçaya masraf ettirme
  const ucuz = [], kalan = (tur) => (eks.arizalar.find(a => a.tur === tur)?.yuvalar ?? []).filter(y => !degisen.includes(y));
  const adlar = l => liste(l.map(y => YUVA_TR[y].toLocaleLowerCase('tr')));
  for (const a of eks.arizalar.filter(x => x.tur === 'nitelik')) ucuz.push({ is: `Ağaçta ${Math.ceil(a.eksik / 5)} yol düğümünü ${a.ad} yap`, neden: `${a.eksik} puan eksik, her düğüm 5 puan verir.`, maliyet: 'Biraz Gold' });
  const enEksik = ELEMENT.map(([, a]) => [a, once[a].tavan - once[a].ham]).sort((a, b) => b[1] - a[1])[0];
  const kucuk = ELEMENT.filter(([, a]) => r[a].ham < r[a].tavan);
  if (kucuk.length && !parca.length) { ucuz.push({ is: `Bir zırh rününü değiştir: ${liste(kucuk.map(([, a]) => RUN[a]))}`, neden: `Eksik olan ${liste(kucuk.map(([, a, ad]) => `${r[a].tavan - r[a].ham} puan ${ad.toLocaleLowerCase('tr')} direnci`))}. Parça değiştirmeye değmez.`, maliyet: 'Ucuz' }); for (const [, a] of kucuk) r[a].ham = r[a].tavan; }
  let l = kalan('bosSoket');
  if (l.length) ucuz.push({ is: `Boş soketi doldur: ${adlar(l)}`, neden: enEksik[1] > 0 ? `Zırhsa ${RUN[enEksik[0]]} tak.` : `Dirençler tamam, ${esli ? 'Enerji Kalkanı' : 'can'} rünü tak.`, maliyet: 'Ucuz' });
  if (eks.arizalar.some(a => a.tur === 'ruh')) ucuz.push({ is: `Boştaki ${s.SpiritUnreserved} Ruh ile bir güçlendirme aç`, neden: 'Kullanılmayan Ruh bir işe yaramaz.', maliyet: 'Bedava' });
  if (eks.arizalar.some(a => a.tur === 'destek')) ucuz.push({ is: `${k.ana.ad} için ${5 - k.ana.destekler.length} destek taşı daha tak`, neden: 'Boş destek yuvası boşa giden hasardır.', maliyet: 'Ucuz' });
  if (eks.arizalar.some(a => a.tur === 'tasKalite')) ucuz.push({ is: `${k.ana.ad} kalitesini %20 yap`, neden: `Şu an %${k.ana.kalite}. Gemcutter's Prism kullan.`, maliyet: 'Ucuz' });
  l = kalan('soketsiz'); if (l.length) ucuz.push({ is: `Soket aç: ${adlar(l)}`, neden: "Artificer's Orb, sonra içine rün.", maliyet: 'Ucuz' });
  l = kalan('kalite'); if (l.length) ucuz.push({ is: `Kaliteyi 20 yap: ${adlar(l)}`, neden: "Zırha Armourer's Scrap, silaha Blacksmith's Whetstone, büyücü silahına Arcanist's Etcher.", maliyet: 'Ucuz' });
  l = kalan('bosMod'); if (l.length) ucuz.push({ is: `Boş mod yerini doldur: ${adlar(l)}`, neden: 'Her boş yere bir Exalted Orb.', maliyet: 'Ucuz' });

  // 3) Pahalı
  const pahaliIs = [];
  if (k.ana && !k.ana.esyadan && k.ana.seviye >= 18 && k.ana.seviye < 21 && k.seviye >= 80) pahaliIs.push({ is: `${k.ana.ad} seviye 21, 5 destek yuvalı`, neden: `Şu an seviye ${k.ana.seviye}.`, butce: pahali, link: link(tasAra({ ad: k.ana.ad, seviye: 21, butce: pahali })) });

  const tablo = [...ELEMENT.map(([, a, ad]) => [ad + ' direnci', a]), ...(kaosBagisik(k) ? [] : [['Kaos direnci', 'kaos']])].map(([ad, a]) => ({ ad, once: Math.min(once[a].ham, once[a].tavan), sonra: Math.min(r[a].ham, r[a].tavan) }));
  return { ucuz, parca, pahali: pahaliIs, tablo, atlanan };
}
