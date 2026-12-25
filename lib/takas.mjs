// Trade linki üretir. Siteye istek ATMAZ: arama, linkin içinde sıkıştırılmış olarak durur, oyuncu tıklayınca açılır.
import { gzipSync } from 'node:zlib';
import { cevir, MODLAR, TAKAS } from './esya.mjs';

export const LIG = 'Conquerors of Wraeclast';
export const KATEGORI = { Helmet: 'armour.helmet', 'Body Armour': 'armour.chest', Gloves: 'armour.gloves', Boots: 'armour.boots', Amulet: 'accessory.amulet', 'Ring 1': 'accessory.ring', 'Ring 2': 'accessory.ring', Belt: 'accessory.belt' };
const P = 'pseudo.pseudo_total_';
export const PSEUDO = { ates: P + 'fire_resistance', soguk: P + 'cold_resistance', yildirim: P + 'lightning_resistance', kaos: P + 'chaos_resistance', can: P + 'life', kuvvet: P + 'strength', ceviklik: P + 'dexterity', zeka: P + 'intelligence' };
const TUR = { f: 'fractured', c: 'crafted', d: 'desecrated' };

export const suz = (id, min) => ({ id, value: { min } });
/** Aynı mod trade'de normal / fractured / crafted / desecrated diye ayrı durur; hepsini ara. */
export function hepsi(no, min) {
  const t = TAKAS['explicit.stat_' + no];
  if (!t) throw new Error('Bilinmeyen trade modu: ' + no);
  return [suz('explicit.stat_' + no, min), ...[...t[1]].map(h => suz(`${TUR[h]}.stat_${no}`, min))];
}
export function link(sorgu, lig = LIG) {
  const z = gzipSync(Buffer.from(JSON.stringify(sorgu)), { level: 9 });
  return `https://www.pathofexile.com/trade2/search/poe2/${encodeURIComponent(lig)}/${z.toString('base64url')}`;
}
const fiyat = f => f ? { trade_filters: { filters: { price: { option: f.birim ?? 'divine', max: f.en } } } } : {};

// Takının nitelik şartı olmaz ve site, "en fazla X kuvvet" filtresinde şartı olmayan eşyayı da eler (25.12'de canlı denendi:
// aynı yüzük araması nitelik filtresiyle 0, onsuz 9.271 ilan). O yüzden takıda yalnız seviye aranır.
function gerekSuz(gerek, yuva) {
  const taki = KATEGORI[yuva]?.startsWith('accessory.');
  return { filters: Object.fromEntries(Object.entries(gerek).filter(([a, v]) => Number.isFinite(v) && !(taki && a !== 'lvl')).map(([a, v]) => [a, { max: Math.max(0, Math.round(v)) }])) };
}

/** en: {ates, soguk, yildirim, kaos, can, kuvvet, ceviklik, zeka, hiz, ruh} alt sınırları; savunma: {es|ev|ar: min} */
export function parcaAra({ yuva, en, savunma, gerek, butce }) {
  const stats = [{ type: 'and', filters: Object.entries(PSEUDO).filter(([k]) => en[k] > 0).map(([k, id]) => suz(id, en[k])) }];
  if (en.hiz > 0) stats.push({ type: 'count', filters: hepsi('2250533757', en.hiz), value: { min: 1 } });
  if (en.ruh > 0) stats.push({ type: 'count', filters: hepsi('3981240776', en.ruh), value: { min: 1 } });
  const filters = { type_filters: { filters: { category: { option: KATEGORI[yuva] }, rarity: { option: 'nonunique' } } }, ...fiyat(butce) };
  if (savunma && Object.keys(savunma).length) filters.equipment_filters = { filters: Object.fromEntries(Object.entries(savunma).map(([k, v]) => [k, { min: v }])) };
  if (gerek) filters.req_filters = gerekSuz(gerek, yuva);
  return { status: { option: 'securable' }, stats, filters };
}
export const tasAra = ({ ad, seviye, yuva = 5, butce }) => ({ status: { option: 'securable' }, type: ad, stats: [{ type: 'and', filters: [] }], filters: { misc_filters: { filters: { gem_level: { min: seviye }, gem_sockets: { min: yuva } } }, ...fiyat(butce) } });

/** Eşsiz parça adıyla aranır; fiyat tavanı var, ilan çıkmazsa parça pahalı demektir. */
export const essizAra = ({ ad, taban, butce }) => ({ status: { option: 'securable' }, name: ad, type: taban, stats: [{ type: 'and', filters: [] }], filters: { ...fiyat(butce) } });
/** Nadir mücevher: verilen modların hepsi. mod: [{no, min}] */
export function mucevherAra({ taban, mod, butce }) {
  const stats = mod.filter(m => TAKAS['explicit.stat_' + m.no]).map(m => ({ type: 'count', filters: hepsi(String(m.no), m.min), value: { min: 1 } }));
  return { status: { option: 'securable' }, type: taban, stats: stats.length ? stats : [{ type: 'and', filters: [] }], filters: { type_filters: { filters: { category: { option: 'jewel' }, rarity: { option: 'nonunique' } } }, ...fiyat(butce) } };
}

const SILAH = { Bow: 'bow', Crossbow: 'crossbow', Wand: 'wand', Sceptre: 'sceptre', Staff: 'staff', Warstaff: 'warstaff', Quarterstaff: 'warstaff', Spear: 'spear', Flail: 'flail', Talisman: 'talisman', Claw: 'claw', Dagger: 'dagger', 'One Hand Sword': 'onesword', 'Two Hand Sword': 'twosword', 'One Hand Axe': 'oneaxe', 'Two Hand Axe': 'twoaxe', 'One Hand Mace': 'onemace', 'Two Hand Mace': 'twomace' };
const YANEL = { Shield: 'shield', Buckler: 'buckler', Focus: 'focus', Quiver: 'quiver' };
export const kategori = (yuva, sinif) => KATEGORI[yuva] ?? (SILAH[sinif] ? 'weapon.' + SILAH[sinif] : YANEL[sinif] ? 'armour.' + YANEL[sinif] : null);
const TOPLAM_TR = { ates: 'Ateş direnci', soguk: 'Soğuk direnci', yildirim: 'Yıldırım direnci', kaos: 'Kaos direnci', can: 'Can', kuvvet: 'Kuvvet', ceviklik: 'Çeviklik', zeka: 'Zekâ' };
const SILAH_ICI = /increased Physical Damage$|^Adds .* Damage$|increased Attack Speed$|to Accuracy Rating$|Critical Hit Chance$/;
const ZIRH_ICI = /(?:Armour|Evasion Rating|maximum Energy Shield|increased Energy Shield|Evasion and Energy Shield|Armour and Evasion|Armour and Energy Shield|Evasion)$/;
const tr = n => n.toLocaleString('tr-TR');

/** Motorun önerdiği eşya için arama. Direnç/can toplam olarak, silah hasarı DPS olarak, gerisi modun kendisiyle aranır. */
export function esyaAra({ taban, yuva, sinif, toplam, mod, silah, zirh, gerek, butce }) {
  const istek = [], filtre = [], ayri = [], donanim = {};
  for (const [a, ad] of Object.entries(TOPLAM_TR)) if (toplam[a] > 0) { filtre.push(suz(PSEUDO[a], toplam[a])); istek.push({ tr: `${ad} ${toplam[a]}+` }); }
  const say = /to (?:Fire|Cold|Lightning|Chaos|all Elemental|.* and .*) Resistances?$|to maximum Life$|to (?:Strength|Dexterity|Intelligence|all Attributes)$/;
  for (const m of mod) {
    const kalan = m.satir.filter(x => !say.test(x));
    if (!kalan.length) continue;
    if (silah && kalan.every(x => SILAH_ICI.test(x))) { const fiz = silah.pdps >= silah.dps * 0.9, d = Math.floor((fiz ? silah.pdps : silah.dps) * 0.95 / 5) * 5; if (!donanim[fiz ? 'pdps' : 'dps']) { donanim[fiz ? 'pdps' : 'dps'] = { min: d }; istek.unshift({ tr: `${fiz ? 'Fiziksel DPS' : 'DPS'} ${tr(d)}+` }); } continue; }
    if (zirh && kalan.every(x => ZIRH_ICI.test(x))) { for (const [a, ad] of [['ar', 'Zırh'], ['ev', 'Kaçınma'], ['es', 'Enerji Kalkanı']]) { const v = Math.floor((zirh[a] ?? 0) * 0.95 / 5) * 5; if (v > 0 && !donanim[a]) { donanim[a] = { min: v }; istek.push({ tr: `${ad} ${tr(v)}+` }); } } continue; }
    const no = MODLAR[m.kim]?.[5]?.[0], ham = kalan[0].match(/\d+(?:\.\d+)?/g) ?? [], v = /^Adds /.test(kalan[0]) && ham.length > 1 ? (+ham[0] + +ham[1]) / 2 : +(ham[0] ?? 0);
    istek.push({ tr: kalan.map(x => cevir(x) ?? x).join(' + ') });
    if (no && TAKAS['explicit.stat_' + no]) ayri.push({ type: 'count', filters: hepsi(String(no), v || undefined), value: { min: 1 } });
  }
  const filters = { type_filters: { filters: { category: { option: kategori(yuva, sinif) }, rarity: { option: 'nonunique' } } }, ...fiyat(butce) };
  if (Object.keys(donanim).length) filters.equipment_filters = { filters: donanim };
  if (gerek) filters.req_filters = gerekSuz(gerek, yuva);
  return { istek, link: link({ status: { option: 'securable' }, ...(taban && { type: taban }), stats: [{ type: 'and', filters: filtre }, ...ayri], filters }) };
}
