#!/usr/bin/env node
// PoE2 Usta MCP sunucusu. Bağımlılık yok, stdio. MCP bilen her yapay zekâ istemcisiyle çalışır.
// Hem 2026-07-28 (el sıkışmasız) hem eski (initialize) protokolü konuşur. stdout'a yalnız protokol mesajı yazılır.
import { createInterface } from 'node:readline';
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { kaynakOku, karakterCoz } from './lib/pob.mjs';
import { oyunEsya, TERIMLER } from './lib/esya.mjs';
import { panoOku } from './lib/pano.mjs';
import { baslik, oner } from './lib/oneri.mjs';
import { KATEGORI, link, parcaAra } from './lib/takas.mjs';
import { raporMetni, esyaMetni } from './lib/metin.mjs';

const KIM = { name: 'poe2-usta', title: 'PoE2 Usta', version: '0.1.0' };
const YENI = ['2026-07-28'], ESKI = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const TALIMAT = 'Path of Exile 2 karakter danışmanı. Oyuncu "karakterime bak" derse karakter_bak aracını çağır; kaynak verilmediyse panodaki PoB kodu okunur, oyuncudan uzun kodu sohbete yapıştırmasını isteme. Oyuncunun dilinde, kısa ve sırayla anlat. Sonucu mutlaka "bunları yaparsan hasarın X’ten Y’ye, dayanımın A’dan B’ye çıkar" diye bitir. Yalnız araçtan gelen sayıları kullan, eşya ya da fiyat uydurma. Trade linklerini olduğu gibi ver, siteye kendin istek atma.';
const KLASOR = process.env.USTA_CIKTI || join(homedir(), 'Documents', 'PoE2 Usta');

// ---------------------------------------------------------------- araçlar (şemalar bilerek sade: her model anlasın)
const KAYNAK = { type: 'string', description: 'pobb.in linki, Path of Building (PoE2) kodu ya da "pano". Boş bırakılırsa son bakılan karakter, o da yoksa pano kullanılır.' };
const AD = { type: 'string', description: 'Karakterin adı (raporda görünür).' };
const OKUR = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
let son = null;
const xmller = new WeakMap();
const YETENEK = { type: 'string', description: 'Hasarı hesaplanacak ana yetenek, İngilizce oyun adıyla (ör. Gas Arrow). Boş bırakılırsa kodda seçili olan kullanılır.' };
const BUTCE = { type: 'number', description: 'Parça başına fiyat sınırı, Divine. Boş bırakılırsa sınır konmaz, ilanlar ucuzdan pahalıya gelir.' };
const danis = async a => { const k = await karakter(a), b = sayi(a.en_fazla_divine, 'en_fazla_divine', 10000); return oner(k, xmller.get(k), { yetenek: a.yetenek || undefined, butce: b ? { en: b, birim: 'divine' } : null }); };
async function karakter({ kaynak, ad }) {
  if (!kaynak && son) { if (ad) son.ad = ad; return son; }
  const { xml } = await kaynakOku(kaynak || 'pano');
  son = karakterCoz(xml, ad); xmller.set(son, xml);
  return son;
}
const sayi = (v, ad, ust) => { if (v === undefined || v === null || v === '') return 0; const n = Number(v); if (!Number.isFinite(n) || n < 0 || n > ust) throw new Error(`${ad} 0 ile ${ust} arasında bir sayı olmalı.`); return n; };
const YUVA_AD = { migfer: 'Helmet', govde: 'Body Armour', eldiven: 'Gloves', cizme: 'Boots', kolye: 'Amulet', yuzuk: 'Ring 1', kemer: 'Belt' };

const ARACLAR = [
  { name: 'karakter_bak', title: 'Karakter raporu', description: 'Path of Exile 2 karakterini okur, eksiklerini önem sırasıyla listeler, destek taşı, ağaç, rün, mücevher, kolye büyüsü ve eşya değişikliklerini Path of Building motorunda tek tek dener; en çok kazandıranları sırayla, trade linkiyle ve "hasarın X’ten Y’ye, dayanımın A’dan B’ye çıkar" sonucuyla verir. 15-45 saniye sürer. "Karakterime bak", "hasarımı artır", "neyi düzelteyim", "neden ölüyorum" gibi isteklerde kullan.',
    inputSchema: { type: 'object', properties: { kaynak: KAYNAK, ad: AD, yetenek: YETENEK, en_fazla_divine: BUTCE, esyalar: { type: 'boolean', description: 'true ise takılı eşyaların bütün modlarını da yazar.' } } }, annotations: { ...OKUR, openWorldHint: true },
    kos: async a => { const { k, e, p } = await danis(a); return raporMetni(k, e, p, { esyalar: a.esyalar === true }); } },
  { name: 'rapor_pdf', title: 'PDF rapor', description: 'Karakterin 2 sayfalık Türkçe raporunu PDF olarak oyuncunun Belgeler klasörüne kaydeder ve dosya yolunu verir.',
    inputSchema: { type: 'object', properties: { kaynak: KAYNAK, ad: AD, yetenek: YETENEK, en_fazla_divine: BUTCE } }, annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    kos: async a => {
      const [{ raporHtml }, { yazdir }] = await Promise.all([import('./lib/rapor.mjs'), import('./lib/yazdir.mjs')]);
      const { k, e, p } = await danis(a);
      mkdirSync(KLASOR, { recursive: true });
      const dosya = (k.ad ?? k.yukselis ?? k.sinif).replace(/[^\p{L}\p{N}_-]+/gu, '-').slice(0, 40) || 'karakter';
      const r = await yazdir(raporHtml(k, e, p), join(KLASOR, `${dosya}-rapor.pdf`));
      return `PDF hazır: ${r.pdf}\n${baslik(p) || e.hukum + '. ' + e.not}`;
    } },
  { name: 'esya_bak', title: 'Eşyaya bak', description: 'Oyunda Ctrl+C ile kopyalanan tek bir eşyayı okur: modların Türkçesi, kademesi ve 100 üzerinden puanı. "Bu eşya iyi mi" sorularında kullan. Oyun dili İngilizce olmalı.',
    inputSchema: { type: 'object', properties: { metin: { type: 'string', description: 'Eşyanın Ctrl+C metni. Boş bırakılırsa pano okunur.' } } }, annotations: OKUR,
    kos: async a => esyaMetni(oyunEsya(a.metin || await panoOku())) },
  { name: 'trade_linki', title: 'Trade linki', description: 'İstenen en düşük değerlerle resmî trade sitesi için arama linki üretir. Siteye istek atmaz, kaç ilan çıkacağını bilmez.',
    inputSchema: { type: 'object', properties: {
      parca: { type: 'string', enum: Object.keys(YUVA_AD), description: 'Aranan parça.' },
      ates: { type: 'number', description: 'En az ateş direnci.' }, soguk: { type: 'number', description: 'En az soğuk direnci.' }, yildirim: { type: 'number', description: 'En az yıldırım direnci.' }, kaos: { type: 'number', description: 'En az kaos direnci.' },
      can: { type: 'number', description: 'En az can.' }, hiz: { type: 'number', description: 'En az hareket hızı (çizme).' }, ruh: { type: 'number', description: 'En az Ruh (Spirit).' },
      en_fazla_divine: { type: 'number', description: 'Fiyat sınırı, Divine. Verilmezse 1.' }, seviye: { type: 'number', description: 'Karakter seviyesi; daha yüksek seviye isteyen eşyayı eler.' } }, required: ['parca'] }, annotations: OKUR,
    kos: async a => {
      const yuva = YUVA_AD[a.parca]; if (!yuva || !KATEGORI[yuva]) throw new Error('parca şunlardan biri olmalı: ' + Object.keys(YUVA_AD).join(', '));
      const en = Object.fromEntries(['ates', 'soguk', 'yildirim', 'kaos', 'can', 'hiz', 'ruh'].map(x => [x, sayi(a[x], x, 500)])), lvl = sayi(a.seviye, 'seviye', 100);
      return link(parcaAra({ yuva, en, gerek: lvl ? { lvl } : null, butce: { en: sayi(a.en_fazla_divine, 'en_fazla_divine', 10000) || 1, birim: 'divine' } })) + '\nÇok ilan çıkarsa fiyatı düşür, hiç çıkmazsa en küçük değeri azalt.';
    } },
  { name: 'sozluk', title: 'Oyun sözlüğü', description: 'Path of Exile 2 terimlerinin İngilizce ve Türkçe karşılığını bulur (iki yönlü).',
    inputSchema: { type: 'object', properties: { terim: { type: 'string', description: 'Aranan terim, İngilizce ya da Türkçe.' } }, required: ['terim'] }, annotations: OKUR,
    kos: async a => {
      const kk = x => String(x).toLocaleLowerCase('tr').replace(/ı/g, 'i'), q = kk(a.terim ?? '').trim(); if (!q) throw new Error('Bir terim yaz.');
      const l = Object.entries(TERIMLER).filter(([en, tr]) => kk(en).includes(q) || kk(tr).includes(q)).sort((x, y) => (kk(y[0]) === q || kk(y[1]) === q) - (kk(x[0]) === q || kk(x[1]) === q)).slice(0, 15);
      return l.length ? l.map(([en, tr]) => `${en} = ${tr}`).join('\n') : `"${a.terim}" sözlükte yok.`;
    } },
];
const TANIM = ARACLAR.map(({ kos, ...t }) => t);

// ---------------------------------------------------------------- protokol
const iptal = new Set(), ucan = new Set();
const yaz = m => process.stdout.write(JSON.stringify(m) + '\n');
class Hata extends Error { constructor(kod, m, veri) { super(m); this.kod = kod; this.veri = veri; } }

async function cevapla(m) {
  const p = m.params ?? {}, meta = p._meta ?? {}, surum = meta['io.modelcontextprotocol/protocolVersion'], yeni = surum !== undefined || m.method === 'server/discover';
  if (yeni) {
    if (typeof surum !== 'string' || typeof meta['io.modelcontextprotocol/clientCapabilities'] !== 'object') throw new Hata(-32602, 'params._meta içinde protocolVersion ve clientCapabilities gerekli');
    if (!YENI.includes(surum)) throw new Hata(-32022, 'Unsupported protocol version', { supported: [...YENI, ...ESKI], requested: surum });
  }
  const sar = (r, onbellek) => yeni ? { resultType: 'complete', ...r, ...(onbellek && { ttlMs: 3600000, cacheScope: 'public' }), _meta: { 'io.modelcontextprotocol/serverInfo': KIM } } : r;
  switch (m.method) {
    case 'server/discover': return sar({ supportedVersions: YENI, capabilities: { tools: {} }, instructions: TALIMAT }, true);
    case 'initialize': return { protocolVersion: ESKI.includes(p.protocolVersion) ? p.protocolVersion : ESKI[0], capabilities: { tools: {} }, serverInfo: KIM, instructions: TALIMAT };
    case 'ping': return sar({});
    case 'tools/list': return sar({ tools: TANIM }, true);
    case 'tools/call': {
      const t = ARACLAR.find(x => x.name === p.name);
      if (!t) throw new Hata(-32602, 'Unknown tool: ' + String(p.name).slice(0, 80));
      try { return sar({ content: [{ type: 'text', text: await t.kos(p.arguments && typeof p.arguments === 'object' ? p.arguments : {}) }], isError: false }); }
      catch (h) { return sar({ content: [{ type: 'text', text: h.message }], isError: true }); }
    }
    default: throw new Hata(-32601, 'Method not found: ' + String(m.method).slice(0, 80));
  }
}
async function isle(m) {
  if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0' || typeof m.method !== 'string') return m && (m.result !== undefined || m.error) ? null : { jsonrpc: '2.0', id: m?.id ?? null, error: { code: -32600, message: 'Invalid Request' } };
  if (m.id === undefined || m.id === null) { if (m.method === 'notifications/cancelled' && ucan.has(m.params?.requestId)) iptal.add(m.params.requestId); return null; }
  ucan.add(m.id);
  let c;
  try { c = { jsonrpc: '2.0', id: m.id, result: await cevapla(m) }; }
  catch (h) { c = { jsonrpc: '2.0', id: m.id, error: { code: h.kod ?? -32603, message: h.message, ...(h.veri && { data: h.veri }) } }; }
  ucan.delete(m.id);
  return iptal.delete(m.id) ? null : c;
}
const oku = createInterface({ input: process.stdin, crlfDelay: Infinity }), isler = new Set();
oku.on('line', satir => {
  if (!satir.trim()) return;
  let m; try { m = JSON.parse(satir); } catch { return yaz({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }); }
  const is = (Array.isArray(m) ? Promise.all(m.map(isle)).then(l => l.filter(Boolean)).then(l => l.length ? l : null) : isle(m)).then(c => { if (c) yaz(c); }).finally(() => isler.delete(is));
  isler.add(is);
});
oku.on('close', async () => { await Promise.allSettled(isler); process.exitCode = 0; setTimeout(() => process.exit(0), 1000).unref(); });
