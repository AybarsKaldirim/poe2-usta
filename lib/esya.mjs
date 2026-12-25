// Eşya okuma: Path of Building metni ve oyunun Ctrl+C metni -> tek biçim. Mod kademesi ve Türkçe çeviri.
import { readFileSync } from 'node:fs';

const veri = ad => JSON.parse(readFileSync(new URL('../veri/' + ad, import.meta.url), 'utf8'));
export const MODLAR = veri('modlar.json');
export const TABANLAR = veri('tabanlar.json');
export const CEVIRI = veri('ceviri.json');
export const TERIMLER = veri('terimler.json');
export const TAKAS = veri('takas.json');
export const ESSIZ = veri('essiz.json');

// ---------------------------------------------------------------- çeviri
const SAYI = /[+-]?\d+(?:\.\d+)?/g;
const virgul = s => s.replace('.', ',');

/** "+31% to Lightning Resistance" -> "+%31 Yıldırım Direnci". Karşılığı yoksa null. */
export function cevir(satir) {
  const yet = satir.match(/^Grants Skill: (?:Level (\d+) )?(.+)$/), dug = satir.match(/^Allocates (.+)$/);
  if (yet) return `Verdiği yetenek: ${yet[2]}${yet[1] ? ` (seviye ${yet[1]})` : ''}`;
  if (dug) return `Açtığı düğüm: ${dug[1]}`;
  const on = satir.startsWith('Bonded: ') ? 'Bonded: ' : '';
  const sayi = [];
  const k = satir.slice(on.length).replace(SAYI, m => (sayi.push(m), '#'));
  const t = CEVIRI[k] ?? CEVIRI[k.replace(/^# /, '+# ')];
  if (!t) return null;
  const metin = t
    .replace(/%\{(\d+)\}/g, (_, i) => { const v = sayi[i] ?? '?'; return /^[+-]/.test(v) ? v[0] + '%' + virgul(v.slice(1)) : '%' + virgul(v); })
    .replace(/\{(\d+)\}/g, (_, i) => virgul(sayi[i] ?? '?'));
  return (on ? 'Bağlı: ' : '') + metin;
}

/** PoB'un elle yapılmış eşya satırı: "(8-15) to X" + range 0,14 -> "9 to X". Range yoksa PoB gibi ortası alınır. */
export function aralikCoz(satir, oran = 0.5) {
  return satir.replace(/([+-]?)\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)/g, (_, isaret, a, b) => {
    const kat = 10 ** Math.max(...[a, b].map(x => (x.split('.')[1] ?? '').length));
    const v = Math.floor((+a + oran * (+b - +a)) * kat + 0.5) / kat;
    return v < 0 ? (isaret === '-' ? String(-v) : String(v)) : isaret + v;
  });
}

// ---------------------------------------------------------------- mod kademeleri
const kalip = s => s.replace(/\(-?\d+(?:\.\d+)?-+\d+(?:\.\d+)?\)/g, '#').replace(/\d+(?:\.\d+)?/g, '#');
const aralik = s => [...s.matchAll(/\((-?\d+(?:\.\d+)?)-(-?\d+(?:\.\d+)?)\)|(\d+(?:\.\d+)?)/g)].map(m => m[3] !== undefined ? [+m[3], +m[3]] : [+m[1], +m[2]]);
const AILE = new Map();   // tip|grup|kalıp -> [mod]
const TEK = new Map();    // tek satırlık kalıp -> [aile anahtarı]
for (const [kim, [tip, metin, lv, grup, ag]] of Object.entries(MODLAR)) {
  const k = metin.map(kalip).join('\n'), a = `${tip}|${grup}|${k}`;
  if (!AILE.has(a)) { AILE.set(a, []); if (metin.length === 1) TEK.set(k, [...(TEK.get(k) ?? []), a]); }
  AILE.get(a).push({ kim, lv, ag, ar: metin.flatMap(aralik) });
}
for (const l of AILE.values()) l.sort((x, y) => x.lv - y.lv || x.ar[0]?.[0] - y.ar[0]?.[0]);

function cikar(ag, etiket) {
  for (const a of ag) {
    if (a === '*') return true;
    if (a[0] === '!') { if (etiket.has(a.slice(1))) return false; } else if (etiket.has(a)) return true;
  }
  return false;
}
/** Mod kimliğinden kademe: {k: kaçıncı, n: toplam}. n = en iyi kademe. */
function kimlikKademe(kim, etiket) {
  const m = MODLAR[kim.replace(/_+$/, '')] ?? MODLAR[kim];
  if (!m) return null;
  const l = AILE.get(`${m[0]}|${m[3]}|${m[1].map(kalip).join('\n')}`).filter(x => cikar(x.ag, etiket));
  const i = l.findIndex(x => x.kim === kim || x.kim === kim.replace(/_+$/, ''));
  return i < 0 ? null : { k: i + 1, n: l.length, tip: m[0] };
}
/** Mod metninden kademe (kimlik yoksa). Değer iki modun toplamıysa en üst kademeye yuvarlanır. */
function metinKademe(satir, etiket) {
  const sayi = [...satir.matchAll(/\d+(?:\.\d+)?/g)].map(m => +m[0]);
  let en = null;
  for (const a of TEK.get(kalip(satir)) ?? []) {
    const l = AILE.get(a).filter(x => cikar(x.ag, etiket));
    if (!l.length) continue;
    let i = -1;
    l.forEach((x, j) => { if (x.ar.every(([mn], q) => (sayi[q] ?? 0) >= mn)) i = j; });
    const r = { k: Math.max(1, i + 1), n: l.length, tip: a[0] };
    if (!en || r.n > en.n) en = r;
  }
  return en;
}

// ---------------------------------------------------------------- ortak
const SINIF_TR = { Helmet: 'Miğfer', 'Body Armour': 'Gövde zırhı', Gloves: 'Eldiven', Boots: 'Çizme', Ring: 'Yüzük', Amulet: 'Kolye', Belt: 'Kemer', Quiver: 'Sadak', Focus: 'Odak', Buckler: 'Küçük kalkan', Shield: 'Kalkan', TowerShield: 'Kalkan', Targe: 'Kalkan', CrestShield: 'Kalkan', Jewel: 'Mücevher', Bow: 'Yay', Crossbow: 'Tatar yayı', Wand: 'Değnek', Staff: 'Asa', Warstaff: 'Savaş sopası', Sceptre: 'Hükümdar asası', Spear: 'Mızrak', Flail: 'Gürz', Claw: 'Pençe', Dagger: 'Hançer', 'One Hand Sword': 'Tek el kılıç', 'Two Hand Sword': 'Çift el kılıç', 'One Hand Axe': 'Tek el balta', 'Two Hand Axe': 'Çift el balta', 'One Hand Mace': 'Tek el topuz', 'Two Hand Mace': 'Çift el topuz', Talisman: 'Tılsım silah', UtilityFlask: 'Muska', LifeFlask: 'Can şişesi', ManaFlask: 'Mana şişesi' };
export const sinifTr = s => SINIF_TR[s] ?? s ?? '';
const tabanBul = ad => TABANLAR[ad] ? ad : Object.keys(TABANLAR).filter(t => ad.includes(t)).sort((a, b) => b.length - a.length)[0] ?? ad;
const enFazlaEk = e => e.sinif === 'Jewel' ? 4 : /Flask/.test(e.sinif ?? '') ? 2 : 6;

function tamamla(e) {
  e.taban = tabanBul(e.taban);
  const t = TABANLAR[e.taban];
  e.sinif = t?.[0] ?? null;
  const etiket = new Set([...(t?.[1] ?? []), 'default']);
  const kimlikli = e.ekKimlik.length > 0;
  e.kesin = kimlikli;
  e.modlar = e.modlar.map(m => ({ ...m, tr: cevir(m.en) }));
  const kademeler = [];
  if (kimlikli) {
    for (const { yer, kim } of e.ekKimlik) {
      if (kim === 'None') { e['bos' + yer]++; continue; }
      const r = kimlikKademe(kim, etiket);
      kademeler.push(r ? r.k / r.n : 0.7);
    }
    // kademeyi satıra da işle (kimlik metniyle eşleşen satır)
    for (const { kim } of e.ekKimlik) {
      const m = MODLAR[kim.replace(/_+$/, '')]; const r = m && kimlikKademe(kim, etiket);
      if (r) for (const s of m[1]) { const h = e.modlar.find(x => x.tur === 'acik' && !x.kademe && kalip(x.en) === kalip(s)); if (h) { h.kademe = `${r.k}/${r.n}`; h.yer = r.tip; } }
    }
    // PoB kutsalsız (desecrated) gibi modların kimliğini yazmaz, yerine "None" der: o yer aslında dolu.
    const bilinen = new Set(e.ekKimlik.flatMap(({ kim }) => (MODLAR[kim.replace(/_+$/, '')] ?? MODLAR[kim])?.[1].map(kalip) ?? []));
    const kimliksiz = e.ekKimlik.filter(({ kim }) => kim !== 'None' && !(MODLAR[kim.replace(/_+$/, '')] ?? MODLAR[kim])).length;
    let gizli = Math.max(0, e.modlar.filter(x => x.tur === 'acik' && !bilinen.has(kalip(x.en))).length - kimliksiz);
    while (gizli-- > 0 && e.bosOn + e.bosSon > 0) { e[e.bosSon ? 'bosSon' : 'bosOn']--; kademeler.push(0.6); }
  } else if (e.nadirlik !== 'UNIQUE' && e.nadirlik !== 'RELIC') {
    for (const m of e.modlar.filter(x => x.tur === 'acik')) {
      const r = metinKademe(m.en, etiket);
      if (r) { m.kademe = `${r.k}/${r.n}`; m.yer = r.tip; }
      kademeler.push(r ? r.k / r.n : 0.6);
    }
  }
  const pay = kimlikli ? enFazlaEk(e) : Math.max(enFazlaEk(e) - 1, kademeler.length);
  e.puan = e.nadirlik === 'RARE' || e.nadirlik === 'MAGIC' ? Math.round(100 * kademeler.reduce((a, b) => a + b, 0) / pay) : null;
  e.bosSoket = Math.max(0, e.soket - e.runler.length);
  delete e.ekKimlik;
  return e;
}
const bos = () => ({ ad: '', taban: '', nadirlik: '', modlar: [], ekKimlik: [], bosOn: 0, bosSon: 0, soket: 0, runler: [], kalite: null, esyaSeviyesi: null, gerekenSeviye: null, bozuk: false, zirh: 0, kacinma: 0, enerjiKalkani: 0 });
// Corrupted, Mirrored ve Sanctified eşya kilitlidir (bozuk): üstüne kalite, soket, mod malzemesi basılmaz
const BAYRAK = /^(Corrupted|Mirrored|Sanctified|Split|Unidentified|Fractured Item|Desecrated Item|Twice Corrupted)$/;

// ---------------------------------------------------------------- Path of Building metni
export function pobEsya(ham) {
  const s = ham.split('\n').map(x => x.trim()).filter(Boolean), e = bos();
  let i = 0;
  if (/^Rarity:/.test(s[i])) e.nadirlik = s[i++].slice(7).trim().toUpperCase();
  e.ad = s[i++] ?? '';
  e.taban = /RARE|UNIQUE|RELIC/.test(e.nadirlik) ? s[i++] ?? '' : e.ad;
  let ic = null;
  for (; i < s.length; i++) {
    const x = s[i];
    if (BAYRAK.test(x)) { if (/Corrupted|Mirrored|Sanctified/.test(x)) { e.bozuk = true; e.kilit = x.replace('Twice ', ''); } continue; }
    const m = ic === null && x.match(/^([A-Z][A-Za-z ]+): ?(.*)$/);
    if (m) {
      const [, a, v] = m;
      if (a === 'Prefix' || a === 'Suffix') e.ekKimlik.push({ yer: a === 'Prefix' ? 'On' : 'Son', kim: v.replace(/\{[^}]*\}/g, '').trim() });
      else if (a === 'Sockets') e.soket = v.split(/\s+/).filter(Boolean).length;
      else if (a === 'Rune') { if (v && v !== 'None') e.runler.push(v); }
      else if (a === 'Quality') e.kalite = +v;
      else if (a === 'Item Level') e.esyaSeviyesi = +v;
      else if (a === 'LevelReq') e.gerekenSeviye = +v;
      else if (a === 'Armour') e.zirh = +v;
      else if (a === 'Evasion' || a === 'Evasion Rating') e.kacinma = +v;
      else if (a === 'Energy Shield') e.enerjiKalkani = +v;
      else if (a === 'Implicits') ic = +v;
      continue;
    }
    const f = x.match(/^((?:\{[^}]*\})*)(.*)$/);
    const tur = /\{rune\}/.test(f[1]) ? 'rün' : /\{enchant\}/.test(f[1]) ? 'büyü' : ic > 0 ? 'taban' : 'acik';
    const ozel = /\{fractured\}/.test(f[1]) ? 'sabit' : /\{desecrated\}/.test(f[1]) ? 'kutsalsız' : /\{crafted\}/.test(f[1]) ? 'işlenmiş' : null;
    if (ic > 0) ic--;
    const oran = f[1].match(/\{range:([\d.]+)\}/);
    e.modlar.push({ en: aralikCoz(f[2], oran ? +oran[1] : 0.5), tur, ...(ozel && { ozel }) });
  }
  return tamamla(e);
}

// ---------------------------------------------------------------- oyundaki Ctrl+C metni
const EKLER = [[' (implicit)', 'taban'], [' (rune)', 'rün'], [' (enchant)', 'büyü'], [' (desecrated)', 'acik', 'kutsalsız'], [' (fractured)', 'acik', 'sabit'], [' (crafted)', 'acik', 'işlenmiş']];
export function oyunEsya(metin) {
  const t = metin.replace(/\r/g, '').trim();
  if (!/^Item Class:/.test(t)) throw new Error('Bu metin oyundan kopyalanmış bir eşya değil. Oyunda eşyanın üstüne gelip Ctrl+C yap (oyun dili İngilizce olmalı).');
  const bol = t.split(/\n-{4,}\n/).map(b => b.split('\n').map(x => x.trim()).filter(Boolean)), e = bos();
  const bas = bol.shift();
  e.nadirlik = (bas[1] ?? '').replace('Rarity:', '').trim().toUpperCase();
  e.ad = bas[2] ?? ''; e.taban = bas[3] ?? bas[2] ?? '';
  let seviyeGecti = false;
  for (const b of bol) for (const x of b) {
    const m = x.match(/^([A-Z][A-Za-z ]+): ?(.*)$/), v = m?.[2].replace(' (augmented)', '');
    if (BAYRAK.test(x)) { if (/Corrupted|Mirrored|Sanctified/.test(x)) { e.bozuk = true; e.kilit = x.replace('Twice ', ''); } continue; }
    if (m && !seviyeGecti) {
      if (m[1] === 'Item Level') { e.esyaSeviyesi = +v; seviyeGecti = true; }
      else if (m[1] === 'Quality') e.kalite = parseInt(v.replace('+', ''));
      else if (m[1] === 'Sockets') e.soket = v.split(/\s+/).filter(Boolean).length;
      else if (m[1] === 'Requires') e.gerekenSeviye = +(v.match(/Level (\d+)/)?.[1] ?? 0) || null;
      else if (m[1] === 'Armour') e.zirh = +v; else if (/^Evasion/.test(m[1])) e.kacinma = +v; else if (m[1] === 'Energy Shield') e.enerjiKalkani = +v;
      continue;
    }
    if (!seviyeGecti || /^\{.*\}$/.test(x) || /^(Note|Place into|Right click|Can only be|Instilling|"|')/.test(x)) continue;
    let en = x.replace(/ \(augmented\)/g, '').replace(/(\d)\([\d.]+-[\d.]+\)/g, '$1'), tur = 'acik', ozel;
    for (const [ek, tr, oz] of EKLER) if (en.endsWith(ek)) { en = en.slice(0, -ek.length); tur = tr; ozel = oz; }
    if (tur === 'rün' && !/^Bonded/.test(en)) e.runler.push(en);
    e.modlar.push({ en, tur, ...(ozel && { ozel }) });
  }
  e.runler = e.runler.slice(0, e.soket);
  return tamamla(e);
}

/** Bir eşyanın verdiği toplam direnç, can ve nitelikler (karşılaştırma için). */
export function toplam(e) {
  const t = { ates: 0, soguk: 0, yildirim: 0, kaos: 0, can: 0, mana: 0, es: e?.enerjiKalkani ?? 0, kacinma: e?.kacinma ?? 0, zirh: e?.zirh ?? 0, kuvvet: 0, ceviklik: 0, zeka: 0, hiz: 0, ruh: 0 };
  for (const { en } of e?.modlar ?? []) {
    let m;
    if (/^Bonded:/.test(en)) continue;
    if ((m = en.match(/^([+-]\d+)% to (.+?) Resistances?$/))) {
      const v = +m[1], n = m[2];
      if (/all Elemental|Fire/.test(n)) t.ates += v; if (/all Elemental|Cold/.test(n)) t.soguk += v; if (/all Elemental|Lightning/.test(n)) t.yildirim += v; if (/Chaos/.test(n)) t.kaos += v;
    } else if ((m = en.match(/^([+-]\d+) to maximum Life$/))) t.can += +m[1];
    else if ((m = en.match(/^([+-]\d+) to maximum Mana$/))) t.mana += +m[1];
    else if ((m = en.match(/^([+-]\d+) to Spirit$/))) t.ruh += +m[1];
    else if ((m = en.match(/^(\d+)% increased Movement Speed$/))) t.hiz += +m[1];
    else if ((m = en.match(/^([+-]\d+) to (Strength|Dexterity|Intelligence|all Attributes)$/))) for (const [k, a] of [['kuvvet', 'Strength'], ['ceviklik', 'Dexterity'], ['zeka', 'Intelligence']]) if (m[2] === a || m[2] === 'all Attributes') t[k] += +m[1];
  }
  return t;
}
