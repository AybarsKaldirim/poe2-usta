// Karakteri okur: pobb.in linki, PoB kodu, PoB'un kayıtlı dosyası ya da pano. Hesap bilgisi ve çerez istemez.
import { inflateSync, gunzipSync } from 'node:zlib';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, basename } from 'node:path';
import { panoOku } from './pano.mjs';
import { pobEsya } from './esya.mjs';

// ---------------------------------------------------------------- küçük XML okuyucu
const VARLIK = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
const coz = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (a, h, d, n) => h ? String.fromCodePoint(parseInt(h, 16)) : d ? String.fromCodePoint(+d) : VARLIK[n] ?? a);
export function xmlOku(x) {
  const kok = { ad: '', oz: {}, ic: [], metin: '' }, yigin = [kok];
  for (const m of x.matchAll(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<(\/?)([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g)) {
    const ust = yigin[yigin.length - 1];
    if (m[5] !== undefined) { ust.metin += coz(m[5]); continue; }
    if (!m[2]) continue;
    if (m[1]) { if (yigin.length > 1) yigin.pop(); continue; }
    const d = { ad: m[2], oz: {}, ic: [], metin: '' };
    for (const o of m[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) d.oz[o[1]] = coz(o[2] ?? o[3]);
    ust.ic.push(d);
    if (!m[4]) yigin.push(d);
  }
  return kok;
}
const cocuk = (d, ad) => d?.ic.find(c => c.ad === ad);
const cocuklar = (d, ad) => d?.ic.filter(c => c.ad === ad) ?? [];

// ---------------------------------------------------------------- kaynak
export function kodCoz(kod) {
  const b = Buffer.from(kod.trim().replace(/-/g, '+').replace(/_/g, '/'), 'base64');
  const sinir = { maxOutputLength: 20e6 };
  for (const f of [inflateSync, gunzipSync]) try { const x = f(b, sinir).toString('utf8'); if (x.includes('<PathOfBuilding')) return x; } catch { /* sıradaki */ }
  throw new Error('Bu kod Path of Building kodu olarak açılamadı. Kod eksik kopyalanmış olabilir; tamamını kopyala ya da pobb.in linki ver.');
}
const yapiKlasorleri = () => [process.env.USTA_POB_KLASOR, join(homedir(), 'Documents', 'Path of Building (PoE2)', 'Builds'), join(homedir(), 'OneDrive', 'Documents', 'Path of Building (PoE2)', 'Builds'), join(homedir(), 'OneDrive', 'Belgeler', 'Path of Building (PoE2)', 'Builds')].filter(k => k && existsSync(k));
export function yerelYapilar() {
  const l = [];
  const gez = (k, d) => { for (const f of readdirSync(k, { withFileTypes: true })) { const y = join(k, f.name); if (f.isDirectory()) { if (d < 3) gez(y, d + 1); } else if (/\.xml$/i.test(f.name)) l.push({ ad: basename(f.name, '.xml'), yol: y, tarih: statSync(y).mtime.toISOString().slice(0, 10) }); } };
  for (const k of yapiKlasorleri()) gez(k, 0);
  return l.sort((a, b) => b.tarih.localeCompare(a.tarih));
}

export async function kaynakOku(kaynak) {
  let k = String(kaynak ?? '').trim(), nereden = 'kod';
  if (/^(pano|clipboard)$/i.test(k)) { k = (await panoOku()).trim(); nereden = 'pano'; if (!k) throw new Error('Pano boş. Önce PoB kodunu kopyala, sonra tekrar dene.');
    // Panoda şifre gibi başka bir şey olabilir: PoB verisi değilse içeriğini hiçbir yere yazma
    if (!/^(?:https?:\/\/)?pobb\.in\//i.test(k) && !k.startsWith('<PathOfBuilding') && !k.startsWith('<?xml') && !/^[\w+/=-]{200,}$/.test(k)) throw new Error('Panoda Path of Building kodu yok. PoB\'de Import/Export > Generate > Copy yap ya da pobb.in linkini kopyala, sonra tekrar dene.'); }
  if (/poe\.ninja\//i.test(k)) throw new Error('poe.ninja başka araçların veri çekmesine izin vermiyor, o yüzden linki kendim açamam. Karakter sayfasında PoB kodunu kopyala, sonra kaynak olarak "pano" ver.');
  const p = k.match(/^(?:https?:\/\/)?pobb\.in\/(?:u\/[\w-]+\/)?([\w-]+)/i);
  if (p) {
    const y = await fetch(`https://pobb.in/${p[1]}/raw`, { headers: { 'user-agent': 'poe2-usta' }, signal: AbortSignal.timeout(15000) }).catch(h => { throw new Error('pobb.in adresine ulaşılamadı: ' + h.message); });
    if (!y.ok) throw new Error(`pobb.in bu linki açmadı (hata ${y.status}). Linki kontrol et.`);
    return { xml: kodCoz(await y.text()), nereden: 'pobb.in' };
  }
  if (/^https?:/i.test(k)) throw new Error('Bu linki okuyamıyorum. pobb.in linki, PoB kodu ya da "pano" kabul ediyorum.');
  if (k.startsWith('<')) return { xml: k, nereden };
  if (/\.xml$/i.test(k) || k.length < 200) {
    const y = /\.xml$/i.test(k) && existsSync(k) ? k : yerelYapilar().find(b => b.ad.toLocaleLowerCase('tr') === k.toLocaleLowerCase('tr'))?.yol;
    if (!y) throw new Error(`"${k.slice(0, 60)}" diye bir kayıtlı build bulamadım. Bulduklarım: ${yerelYapilar().slice(0, 12).map(b => b.ad).join(', ') || 'yok'}.`);
    return { xml: readFileSync(y, 'utf8'), nereden: 'PoB dosyası' };
  }
  return { xml: kodCoz(k), nereden };
}

// ---------------------------------------------------------------- karakter
const YUVALAR = ['Weapon 1', 'Weapon 2', 'Weapon 1 Swap', 'Weapon 2 Swap', 'Helmet', 'Body Armour', 'Gloves', 'Boots', 'Amulet', 'Ring 1', 'Ring 2', 'Ring 3', 'Belt', 'Flask 1', 'Flask 2', 'Charm 1', 'Charm 2', 'Charm 3'];
export function karakterCoz(xml, ad) {
  const kok = cocuk(xmlOku(xml), 'PathOfBuilding2') ?? cocuk(xmlOku(xml), 'PathOfBuilding');
  if (!kok) throw new Error('Dosyada Path of Building verisi yok.');
  const b = cocuk(kok, 'Build');
  if (!b || kok.ad === 'PathOfBuilding') throw new Error('Bu bir PoE 1 build kodu. PoE2 Usta sadece Path of Exile 2 karakterlerine bakar.');
  const stat = {};
  for (const s of cocuklar(b, 'PlayerStat')) { const v = +s.oz.value; if (Number.isFinite(v)) stat[s.oz.stat] = v; }

  const it = cocuk(kok, 'Items'), esya = new Map();
  for (const e of cocuklar(it, 'Item')) esya.set(e.oz.id, e.metin);
  const takim = cocuklar(it, 'ItemSet').find(t => t.oz.id === it.oz.activeItemSet) ?? cocuk(it, 'ItemSet') ?? it;
  const yuvalar = {};
  for (const s of cocuklar(takim, 'Slot')) if (YUVALAR.includes(s.oz.name) && esya.get(s.oz.itemId)) yuvalar[s.oz.name] = pobEsya(esya.get(s.oz.itemId));

  const ag = cocuk(kok, 'Tree'), sp = cocuklar(ag, 'Spec')[(+ag?.oz.activeSpec || 1) - 1];
  const mucevher = [];
  for (const s of cocuklar(cocuk(sp, 'Sockets'), 'Socket')) if (esya.get(s.oz.itemId)) mucevher.push({ dugum: s.oz.nodeId, ...pobEsya(esya.get(s.oz.itemId)) });
  const say = s => (s ?? '').split(',').filter(Boolean).length;

  const sk = cocuk(kok, 'Skills'), st = cocuklar(sk, 'SkillSet').find(t => t.oz.id === sk.oz.activeSkillSet) ?? cocuk(sk, 'SkillSet') ?? sk;
  const gruplar = cocuklar(st, 'Skill').map(g => ({
    acik: g.oz.enabled !== 'false', sira: +g.oz.mainActiveSkill || 1, yuva: g.oz.slot, kaynak: g.oz.source,
    taslar: cocuklar(g, 'Gem').map(t => ({ ad: t.oz.nameSpec, seviye: +t.oz.level || 0, kalite: +t.oz.quality || 0, destek: /SupportGem|^Support/.test((t.oz.gemId ?? '') + '|') || /^Support/.test(t.oz.skillId ?? ''), acik: t.oz.enabled !== 'false' })),
  }));
  const ana = gruplar[(+b.oz.mainSocketGroup || 1) - 1];
  const etkin = ana?.taslar.filter(t => !t.destek) ?? [];
  // İki silah seti olanlarda ana yeteneğin kullandığı set "Silah / Yan el" sayılır, öbürü "Swap" olur
  const etkinSet = +(takim.oz.weaponSet ?? it.oz.weaponSet) || (takim.oz.useSecondWeaponSet === 'true' ? 2 : 1), anaSk = cocuklar(st, 'Skill')[(+b.oz.mainSocketGroup || 1) - 1];
  const set = anaSk?.oz['set' + etkinSet] !== 'false' ? etkinSet : [1, 2].find(n => anaSk.oz['set' + n] !== 'false') ?? etkinSet;
  if (set === 2) for (const y of ['Weapon 1', 'Weapon 2']) { const a = yuvalar[y], c = yuvalar[y + ' Swap']; delete yuvalar[y]; delete yuvalar[y + ' Swap']; if (c) yuvalar[y] = c; if (a) yuvalar[y + ' Swap'] = a; }
  return {
    silahSeti: set, ikiSet: !!(yuvalar['Weapon 1 Swap'] || yuvalar['Weapon 2 Swap']),
    ad: ad || null, sinif: b.oz.className, yukselis: b.oz.ascendClassName && b.oz.ascendClassName !== 'None' ? b.oz.ascendClassName : null, seviye: +b.oz.level,
    stat, yuvalar, mucevher, gruplar: gruplar.filter(g => g.taslar.length && g.acik),
    ana: ana && etkin.length ? { ...((t => ({ ad: t.ad, seviye: t.seviye, kalite: t.kalite }))(etkin[ana.sira - 1] ?? etkin[0])), destekler: ana.taslar.filter(t => t.destek && t.acik).map(t => t.ad), esyadan: /^(Item|Tree|Default|Thorns)/.test(ana.kaynak ?? '') } : null,
    agac: { surum: sp?.oz.treeVersion, dugum: say(sp?.oz.nodes), set1: say(cocuk(sp, 'WeaponSet1')?.oz.nodes), set2: say(cocuk(sp, 'WeaponSet2')?.oz.nodes) },
  };
}
