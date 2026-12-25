// Arıza listesi: karakterCoz çıktısına bakar, kusurları önem sırasıyla verir. Ağa çıkmaz, tahmin yürütmez.
import { sinifTr } from './esya.mjs';

export const YUVA_TR = { 'Weapon 1': 'Silah', 'Weapon 2': 'Yan el', Helmet: 'Miğfer', 'Body Armour': 'Gövde zırhı', Gloves: 'Eldiven', Boots: 'Çizme', Amulet: 'Kolye', 'Ring 1': 'Yüzük 1', 'Ring 2': 'Yüzük 2', 'Ring 3': 'Yüzük 3', Belt: 'Kemer', 'Flask 1': 'Can şişesi', 'Flask 2': 'Mana şişesi' };
export const PARCALAR = ['Weapon 1', 'Weapon 2', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Belt'];
export const ELEMENT = [['Fire', 'ates', 'Ateş'], ['Cold', 'soguk', 'Soğuk'], ['Lightning', 'yildirim', 'Yıldırım']];
const CIFT_EL = new Set(['Staff', 'Warstaff', 'Crossbow', 'Two Hand Sword', 'Two Hand Axe', 'Two Hand Mace', 'Talisman']);
export const ZIRHLAR = ['Helmet', 'Body Armour', 'Gloves', 'Boots'];
const SOKETSIZ_SILAH = new Set(['Wand', 'Staff', 'Sceptre', 'Quiver', 'Focus']);
const sayiTr = n => Math.round(n).toLocaleString('tr-TR');
const elemanTr = { Physical: 'Fiziksel', Fire: 'Ateş', Cold: 'Soğuk', Lightning: 'Yıldırım', Chaos: 'Kaos' };

/** Tek vuruşta dayanılan en yüksek hasar, küçükten büyüğe. */
export const dayanim = k => Object.entries(elemanTr).map(([e, ad]) => ({ eleman: e, ad, deger: k.stat[e + 'MaximumHitTaken'] })).filter(x => Number.isFinite(x.deger)).sort((a, b) => a.deger - b.deger);
export const sokuzOlur = (yuva, e) => ZIRHLAR.includes(yuva) || (yuva.startsWith('Weapon') && e.sinif && !SOKETSIZ_SILAH.has(e.sinif) );
export const kaliteOlur = (yuva, e) => ZIRHLAR.includes(yuva) || (yuva.startsWith('Weapon') && e.sinif !== 'Quiver');
export const kaosBagisik = k => k.stat.Life === 1;

export function parcaDurumu(k) {
  return PARCALAR.map(yuva => {
    const e = k.yuvalar[yuva];
    if (!e) {
      const ana = k.yuvalar['Weapon 1'];
      const gerekmez = yuva === 'Weapon 2' && (!ana || CIFT_EL.has(ana.sinif));
      return { yuva, ad: YUVA_TR[yuva], durum: gerekmez ? 'gerekmez' : 'yok' };
    }
    const durum = e.puan === null ? (e.nadirlik === 'NORMAL' ? 'degisecek' : 'ozel') : e.puan >= 70 ? 'iyi' : e.puan >= 40 ? 'orta' : 'degisecek';
    return { yuva, ad: YUVA_TR[yuva], durum, puan: e.puan, esya: e };
  });
}

export function ekspertiz(k) {
  if (!Number.isFinite(k.stat.Life) || !Number.isFinite(k.stat.FireResist)) throw new Error('Bu kodda hesaplanmış değerler yok. Karakteri Path of Building\'de aç, sonra kodu yeniden dışa aktar.');
  const s = k.stat, l = [], parcalar = parcaDurumu(k);
  const ekle = (grup, onem, baslik, cozum, ek = {}) => l.push({ grup, onem, baslik, cozum, ...ek });

  // Savunma
  for (const [e, , ad] of ELEMENT) {
    const v = s[e + 'Resist'];
    if (v < 75) ekle('Savunma', v <= 65 ? 'kirmizi' : 'sari', `${ad} direnci %${v}, ${75 - v} puan eksik`, 'Direnç rünü tak ya da direnci yüksek bir parçaya geç.', { tur: 'direnc' });
  }
  if (!kaosBagisik(k)) {
    if (s.ChaosResist < 0) ekle('Savunma', 'kirmizi', `Kaos direnci eksi: %${s.ChaosResist}`, 'Yüzük, kemer ya da çizmede kaos direnci ara.', { tur: 'kaos' });
    else if (s.ChaosResist < 40) ekle('Savunma', 'sari', `Kaos direnci düşük: %${s.ChaosResist}`, 'Bir sonraki parça değişiminde kaos direnci de iste.', { tur: 'kaos' });
  }
  if (k.seviye >= 80 && s.TotalEHP < 10000) ekle('Savunma', 'kirmizi', `Toplam dayanım ${sayiTr(s.TotalEHP)}, seviye ${k.seviye} için çok düşük`, 'Hasardan önce savunmayı topla: can, Enerji Kalkanı, eksik direnç.', { tur: 'ehp' });
  const d = dayanim(k);
  if (d.length === 5 && d[0].deger < d[2].deger / 2) ekle('Savunma', 'sari', `En zayıf nokta: tek vuruşta ${sayiTr(d[0].deger)} ${d[0].eleman === 'Physical' ? 'fiziksel hasar' : d[0].ad.toLocaleLowerCase('tr') + ' hasarı'}`, 'Can ya da Enerji Kalkanı arttıkça bu sayı da büyür.', { tur: 'dayanim' });

  // Nitelik
  for (const [n, ad] of [['Str', 'Kuvvet'], ['Dex', 'Çeviklik'], ['Int', 'Zekâ']]) {
    const eksik = (s['Req' + n] ?? 0) - (s[n] ?? 0);
    if (eksik > 0) ekle('Nitelik', 'kirmizi', `${ad} yetmiyor: ${s[n]} var, ${s['Req' + n]} lazım`, 'Bir eşya ya da taş çalışmıyor olabilir.', { tur: 'nitelik', nitelik: n, ad, eksik });
  }
  if (s.SpiritUnreserved >= 30) ekle('Nitelik', 'sari', `${s.SpiritUnreserved} Ruh boşta duruyor`, 'Kalıcı bir güçlendirme daha aç.', { tur: 'ruh' });
  if (s.HitChance < 95) ekle('Nitelik', 'sari', `İsabet %${Math.round(s.HitChance)}, vuruşların bir kısmı boşa gidiyor`, 'Eldiven, yüzük ya da ağaçtan İsabet al.', { tur: 'isabet' });

  // Yetenek
  if (k.ana && !k.ana.esyadan) {
    if (k.ana.kalite < 20) ekle('Yetenek', 'sari', `${k.ana.ad} kalitesi %${k.ana.kalite}`, "Gemcutter's Prism ile %20 yap.", { tur: 'tasKalite' });
    if (k.ana.destekler.length < 5) ekle('Yetenek', 'sari', `${k.ana.ad} üstünde ${k.ana.destekler.length} destek taşı var`, 'Boş destek yuvasını doldur, yuva yoksa Jeweller\'s Orb ile aç.', { tur: 'destek' });
  }

  // Eşya: aynı kusur tek satırda toplanır
  const eksik = parcalar.filter(p => p.durum === 'yok');
  if (eksik.length) ekle('Eşya', 'kirmizi', `Boş yuva: ${eksik.map(p => p.ad).join(', ')}`, 'Önce bunu doldur.', { tur: 'bosYuva', yuvalar: eksik.map(p => p.yuva) });
  const topla = (sec, baslik, cozum, tur) => {
    const p = parcalar.filter(x => x.esya && sec(x.esya, x.yuva));
    if (p.length) ekle('Eşya', 'sari', `${baslik}: ${p.map(x => x.ad).join(', ')}`, cozum, { tur, yuvalar: p.map(x => x.yuva) });
  };
  topla(e => e.puan !== null && e.puan < 40, 'Zayıf parça', 'İlk değişecekler bunlar.', 'zayif');
  topla(e => e.bosSoket > 0, 'Boş rün soketi', 'Eksik dirence göre rün tak.', 'bosSoket');
  topla(e => !e.bozuk && e.nadirlik === 'RARE' && e.bosOn + e.bosSon > 0, 'Boş mod yeri', 'Exalted Orb ile doldur.', 'bosMod');
  topla((e, y) => !e.bozuk && sokuzOlur(y, e) && e.soket === 0, 'Rün soketi hiç yok', "Artificer's Orb ile soket aç.", 'soketsiz');
  topla((e, y) => !e.bozuk && kaliteOlur(y, e) && (e.kalite ?? 0) < 20, 'Kalitesi 20 altında', "Zırha Armourer's Scrap, silaha Blacksmith's Whetstone, büyücü silahına Arcanist's Etcher bas.", 'kalite');
  if (!['Charm 1', 'Charm 2', 'Charm 3'].some(y => k.yuvalar[y])) ekle('Eşya', 'sari', 'Hiç muska (Charm) takılı değil', 'En azından donmaya karşı bir Thawing Charm tak.', { tur: 'muska' });

  l.sort((a, b) => (a.onem === 'kirmizi' ? 0 : 1) - (b.onem === 'kirmizi' ? 0 : 1));
  const kirmizi = l.filter(a => a.onem === 'kirmizi').length;
  const hukum = kirmizi >= 4 ? 'Çok eksik var' : kirmizi >= 1 ? 'Acil iş var' : l.length ? 'İyi durumda' : 'Eksik yok';
  return { hukum, kirmizi, sari: l.length - kirmizi, arizalar: l, parcalar, dayanim: d, uyari: k.ana?.esyadan ? `${k.ana.ad} bir taştan değil eşyadan ya da ağaçtan geliyor, hasar sayısı yanıltabilir.` : k.ana && k.ana.seviye < 10 && k.seviye >= 70 ? `Kodda ana yetenek ${k.ana.ad} (seviye ${k.ana.seviye}) seçili, asıl yeteneğin bu olmayabilir. Path of Building'de ana yeteneği seçip kodu yeniden al.` : null, not: ozet(l, kirmizi) };
}

function ozet(l, kirmizi) {
  if (!l.length) return 'Belirgin bir eksik yok.';
  const ilk = l[0].baslik;
  return kirmizi ? `${kirmizi} acil iş var. İlki: ${ilk}.` : `Acil iş yok, ${l.length} iyileştirme var.`;
}
export { sayiTr, sinifTr };
