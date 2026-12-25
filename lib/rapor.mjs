// 2 sayfalık A4: önde karakterin durumu, arkada yapılacaklar ve sonucu. Dış dosya ve internet istemez.
import { sayiTr } from './ekspertiz.mjs';
import { hucre } from './oneri.mjs';

const k_ = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const RENK = { iyi: '#fff', orta: '#f6c945', degisecek: '#d8412f', ozel: '#8a6fb0', yok: 'url(#tarama)', gerekmez: 'none' };
const DURUM = { iyi: 'İyi', orta: 'Orta', degisecek: 'Değişmeli', ozel: 'Eşsiz', yok: 'Yok', gerekmez: 'Gerekmez' };

// Eşya şeması: her panel bir yuva. [yuva, şekil, etiketin yanı, etiket y, çizginin panele değdiği nokta]
const PANEL = [
  ['Helmet', '<path d="M176 44q0-32 34-32t34 32v14q0 24-34 28-34-4-34-28z"/>', 'sol', 30, [178, 40]],
  ['Amulet', '<path d="M194 90h32l8 14h-48z"/>', 'sag', 62, [232, 98]],
  ['Body Armour', '<path d="M160 108h100l-8 82h-84z"/>', 'sol', 92, [164, 124]],
  ['Weapon 1', '<path d="M112 128l12-4 14 158-10 2z"/>', 'sol', 154, [120, 170]],
  ['Weapon 2', '<path d="M282 172q24-10 34 0v44q-6 24-17 30-13-8-17-30z"/>', 'sag', 186, [316, 200]],
  ['Gloves', '<path d="M136 194l19 4-3 30-18-3z"/><path d="M284 194l-19 4 3 30 18-3z" transform="translate(-6 0)"/>', 'sol', 216, [137, 212]],
  ['Belt', '<path d="M167 194h86l3 18h-92z"/>', 'sag', 124, [254, 200]],
  ['Ring 1', '<circle cx="142" cy="240" r="7"/>', 'sol', 278, [137, 245]],
  ['Ring 2', '<circle cx="270" cy="240" r="7"/>', 'sag', 248, [277, 241]],
  ['Boots', '<path d="M170 320h30v32h-40q-2-14 10-18z"/><path d="M250 320h-30v32h40q2-14-10-18z"/>', 'sag', 310, [254, 336]],
];
const SEKIL = {   // silah tutuşu türüne göre
  Bow: '<path d="M134 108q-42 70 0 172l5-3q-34-94 0-166z"/><path d="M137 111v166" fill="none"/>',
  Quiver: '<path d="M284 150h30l-5 92h-20z"/><path d="M290 150v-16M299 150v-22M308 150v-16" fill="none"/>',
};
const IKINCI = '<path d="M308 128l-12-4-14 158 10 2z"/>';
const GOVDE = '<path d="M158 110l-14 10-10 72 20 5 10-44z"/><path d="M262 110l14 10 4 72-20 5-4-44z"/><path d="M165 214h42l-6 104h-30z"/><path d="M255 214h-42l6 104h30z"/>';
const kisalt = (s, n) => s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;

function manken(parcalar) {
  const d = Object.fromEntries(parcalar.map(p => [p.yuva, p]));
  let c = '', e = '';
  for (const [y, sekil, yan, ey, [px, py]] of PANEL) {
    const p = d[y]; if (p.durum === 'gerekmez') continue;
    c += `<g class="panel" fill="${RENK[p.durum]}">${SEKIL[p.esya?.sinif] ?? (y === 'Weapon 2' && /Sword|Axe|Mace|Claw|Dagger|Spear|Flail|Wand|Sceptre/.test(p.esya?.sinif) ? IKINCI : sekil)}</g>`;
    const sol = yan === 'sol', x = sol ? 0 : 420, a = sol ? 'start' : 'end';
    const yazi = p.esya ? kisalt(p.esya.ad, 20) : 'Takılı değil', gen = Math.max((p.ad.length + (p.puan != null ? 3 : 0)) * 6, yazi.length * 4.9) + 5;
    e += `<path class="cizgi" d="M${sol ? gen : 420 - gen} ${ey + 3}L${px} ${py}"/><text x="${x}" y="${ey}" text-anchor="${a}" class="pad">${p.ad}${p.puan != null ? ` <tspan class="puan">${p.puan}</tspan>` : ''}</text><text x="${x}" y="${ey + 12}" text-anchor="${a}" class="pesya">${k_(yazi)}</text>`;
  }
  return `<svg class="manken" viewBox="0 0 420 360" role="img" aria-label="Parça durumu"><defs><pattern id="tarama" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="5" height="5" fill="#fff"/><path d="M0 0v5" stroke="#d8412f" stroke-width="2"/></pattern></defs><g class="govde">${GOVDE}</g>${c}${e}</svg>`;
}

const CSS = `
@page{size:A4;margin:0}*{box-sizing:border-box;margin:0}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{font:9.4pt/1.38 "Segoe UI",Arial,sans-serif;color:#17303d;background:#fff}
h1,h2,.kod,.sayi,.no,.puan,.pad{font-family:Bahnschrift,"DIN Alternate","Arial Narrow",Arial,sans-serif}
.sayfa{width:210mm;height:297mm;padding:11mm 13mm 9mm;position:relative;overflow:hidden;break-after:page;display:flex;flex-direction:column}.sayfa:last-of-type{break-after:auto}
header{display:flex;justify-content:space-between;align-items:center;border-bottom:1.1mm solid #0b5570;padding-bottom:4mm}
h1{font-size:23pt;line-height:1;font-weight:700;color:#0b5570}header p{margin-top:1.6mm;color:#4a6572}
h2{font-size:12.5pt;font-weight:700;color:#0b5570;margin-bottom:1.8mm}
.ust{display:grid;grid-template-columns:112mm 1fr;gap:7mm;margin-top:5mm}
.manken{width:112mm;display:block}.govde{fill:#e3ebee;stroke:#17303d;stroke-width:1}.panel{stroke:#17303d;stroke-width:1.5;stroke-linejoin:round}
.cizgi{stroke:#8aa0ab;stroke-width:.7;fill:none}.pad{font-size:10.5px;font-weight:700;fill:#17303d}.puan{fill:#0b5570;font-weight:400}.pesya{font-size:9px;fill:#4a6572}
.aciklama{display:flex;gap:4mm;font-size:8pt;color:#4a6572;margin-top:1mm}.aciklama i{display:inline-block;width:3mm;height:3mm;border:.3mm solid #17303d;margin-right:1.2mm;vertical-align:-.4mm}
.uyari{margin-top:3.5mm;padding:2mm 3mm;background:#fdecc0;color:#17303d}.kutu+.kutu{margin-top:4.5mm}.olcu{display:grid;grid-template-columns:17mm 1fr 12mm;align-items:center;gap:2mm;height:5mm;font-size:8.8pt}.olcu .sayi{text-align:right}
.yol{height:2.6mm;background:#e3ebee;position:relative}.yol b{position:absolute;inset:0 auto 0 0;background:#0b5570}.yol b.az{background:#d8412f}.yol b.orta{background:#f6c945}
.dip{font-size:8pt;color:#4a6572;margin-top:1mm}.motor{font-size:9pt}.motor strong{font-size:11pt}
table{border-collapse:collapse;width:100%}td,th{text-align:left;vertical-align:top;padding:1.15mm 2mm 1.15mm 0;border-bottom:.2mm solid #c6d3d9}th{font-weight:600;font-size:8.4pt;color:#4a6572}
.ariza{margin-top:4mm}.kod{width:13mm;font-weight:700}.kod span{display:inline-block;padding:.3mm 1.6mm;background:#f6c945;color:#17303d}.kod .k{background:#d8412f;color:#fff}.ariza td:nth-child(2){width:88mm}.ariza td:nth-child(3){color:#4a6572;font-size:8.8pt}
.notlar td:first-child{width:30mm;font-weight:600}.notlar td:last-child,.notlar th:last-child{width:20mm;text-align:right}.notlar td:nth-child(2){width:auto}
.durum{text-align:right;max-width:92mm}.durum b{display:block;font:700 15pt/1.1 Bahnschrift,"DIN Alternate",Arial,sans-serif}.durum span{color:#17303d}.r-kirmizi{color:#c5301f}.r-sari{color:#9a6c00}.r-yesil{color:#1f7a4a}
.alt{font-size:7.4pt;color:#5d7682;margin-top:3mm;border-top:.2mm solid #c6d3d9;padding-top:1.6mm}
.grup{margin-top:5mm}.is{display:grid;grid-template-columns:9mm 5mm 1fr 46mm;gap:2.5mm;padding:2mm 0;border-bottom:.2mm solid #c6d3d9;break-inside:avoid}.no{font-size:15pt;line-height:1;font-weight:700;color:#0b5570}.tik{width:4mm;height:4mm;border:.4mm solid #17303d;margin-top:.4mm}
.is strong{display:block;font-size:10.2pt}.is .s{text-align:right;font-size:8.8pt;color:#4a6572}.is a{display:inline-block;background:#0b5570;color:#fff;text-decoration:none;padding:1mm 2.4mm;font-weight:600;font-size:8.8pt;margin-bottom:.8mm}
.is .s b{display:block;font-weight:700}.is .s span{display:block}.arti,.arti i{color:#1f7a4a}.eksi,.eksi i{color:#a32a1b}
.kayip{color:#a32a1b}.tablo td:not(:first-child),.tablo th:not(:first-child){text-align:right;width:42mm;white-space:nowrap}.tablo i{font-style:normal;font-size:8.4pt}.tablo td{font-weight:400}.tablo .ana td{font-weight:700;font-size:10.6pt}
.sonuc{display:flex;gap:8mm;text-align:right}.sonuc span{display:block;font-size:8.8pt;color:#4a6572}.sonuc b{font:700 14.5pt/1.15 Bahnschrift,"DIN Alternate",Arial,sans-serif;color:#1f7a4a;white-space:nowrap}
.sik{font-size:8.7pt;line-height:1.3}.sik header{padding-bottom:2.6mm}.sik .grup{margin-top:3mm}.sik h2{margin-bottom:.6mm;font-size:11.5pt}.sik .is{padding:1.15mm 0}.sik .is strong{font-size:9.4pt}.sik .no{font-size:12.5pt}.sik .is .s{font-size:8.2pt}.sik .is a{padding:.5mm 2mm;font-size:8.2pt;margin-bottom:.3mm}.sik td,.sik th{padding:.6mm 0}.sik .tablo .ana td{font-size:9.6pt}.sik.sayfa{padding-top:9mm;padding-bottom:7mm}.sik h1{font-size:19pt}.sik .alt{margin-top:2mm}.tablo td:first-child{white-space:nowrap}
.cok{font-size:7.7pt;line-height:1.24}.cok header{padding-bottom:1.6mm}.cok h1{font-size:16pt}.cok .grup{margin-top:1.8mm}.cok h2{font-size:10pt;margin-bottom:.2mm}.cok .is{padding:.7mm 0}.cok .is strong{font-size:8.5pt}.cok .no{font-size:10.5pt}.cok .is .s{font-size:7.4pt}.cok .is a{font-size:7.4pt;padding:.2mm 1.6mm}.cok td,.cok th{padding:.3mm 0}.cok .tablo .ana td{font-size:8.4pt}.cok.sayfa{padding-top:7mm;padding-bottom:5mm}`;
// Tarayıcıda koşar: sayfadan taşan kutu, üst üste binen etiket
// Yapılacaklar sayfası, işler sığana kadar kademe kademe sıkışır; sonra taşma ve çakışma aranır
const DENETIM = `document.fonts.ready.then(()=>{const s=[],q=document.querySelector('.isler'),tas=()=>q.scrollHeight>q.clientHeight+1;for(const c of ['sik','cok'])if(tas())q.classList.add(c);for(let z=.97;tas()&&z>=.8;z-=.03)for(const e of q.children)e.style.zoom=z;document.querySelectorAll('.sayfa').forEach((p,i)=>{const r=p.getBoundingClientRect();if(p.scrollHeight>p.clientHeight+1)s.push('sayfa '+(i+1)+' tasti '+(p.scrollHeight-p.clientHeight)+'px');p.querySelectorAll('*').forEach(e=>{const q=e.getBoundingClientRect();if(q.width&&(q.right>r.right-20||q.left<r.left+20)&&!e.closest('defs'))s.push('yandan tasti '+(e.textContent||'').slice(0,30))})});const t=[...document.querySelectorAll('.manken text')].map(e=>[e,e.getBoundingClientRect()]);const pn=[...document.querySelectorAll('.panel')].map(e=>[e,e.getBoundingClientRect()]);t.forEach(([a,x],i)=>{for(const [b,y] of [...t.slice(i+1),...pn])if(x.left<y.right&&y.left<x.right&&x.top+2<y.bottom&&y.top+2<x.bottom)s.push('etiket cakisti '+a.textContent+' / '+(b.textContent.trim()||'panel'))});document.body.dataset.sorun=s.join('|').replace(/"/g,'')})`;

export function raporHtml(k, e, p, { tarih = new Date() } = {}) {
  const s = k.stat, ad = k.ad || k.yukselis || k.sinif, EN_COK = 11;
  const olcu = (ad, v, tavan) => `<div class="olcu"><span>${ad}</span><div class="yol"><b class="${v < tavan - 9 ? 'az' : v < tavan ? 'orta' : ''}" style="width:${Math.max(0, Math.min(100, v / 75 * 100))}%"></b></div><span class="sayi">%${v}</span></div>`;
  const enBuyuk = Math.max(...e.dayanim.map(x => x.deger), 1);
  const arizalar = e.arizalar.slice(0, EN_COK), fazla = e.arizalar.length - arizalar.length;
  const renk = { 'Çok eksik var': 'kirmizi', 'Acil iş var': 'kirmizi', 'İyi durumda': 'yesil', 'Eksik yok': 'yesil' }[e.hukum];
  // Arıza azsa kalan yere parça notları: her parçanın en düşük kademeli modu
  const oran = m => { const [a, b] = m.kademe.split('/'); return a / b; };
  const notlar = e.parcalar.filter(x => x.esya && x.puan != null).map(x => ({ x, m: x.esya.modlar.filter(m => m.kademe && m.tur === 'acik').sort((a, b) => oran(a) - oran(b))[0] })).filter(n => n.m).sort((a, b) => oran(a.m) - oran(b.m)).slice(0, Math.max(0, 11 - Math.ceil(arizalar.length * 1.35)));
  let no = 0;
  const is = (baslik, alt, sag) => `<div class="is"><span class="no">${++no}</span><span class="tik"></span><div><strong>${k_(baslik)}</strong>${alt}</div><div class="s">${sag}</div></div>`;
  const isler = g => p.adimlar.filter(a => a.grup === g).map(a => is(a.is, `${k_(a.neden)}${a.kayip ? ` <span class="kayip">${k_(a.kayip)}</span>` : ''}`, `${a.kazanc.map(x => `<b class="${x.includes('−') ? 'eksi' : 'arti'}">${k_(x)}</b>`).join('')}${a.link ? `<a href="${k_(a.link)}">Trade'de aç</a>` : ''}${a.maliyet ? `<span>${k_(a.maliyet)}</span>` : ''}`)).join('');
  const son = p.kolon;
  const tablo = p.tablo.map(t => `<tr class="${t.tur === 'ana' ? 'ana' : ''}"><td>${t.ad}</td>${son.map((_, i) => { const h = hucre(t, i); return `<td${i && h.arti ? ` class="${h.arti > 0 ? 'arti' : 'eksi'}"` : ''}>${h.yazi}${h.degisim ? ` <i>${h.degisim}</i>` : ''}</td>`; }).join('')}</tr>`).join('');
  const sonuc = p.motor ? `<div class="sonuc">${p.hasarYok ? '' : `<div><span>Hasar (saniyede)</span><b>${sayiTr(p.simdi.dps)} → ${sayiTr(p.sonra.dps)}</b></div>`}<div><span>Toplam dayanım</span><b>${sayiTr(p.simdi.TotalEHP)} → ${sayiTr(p.sonra.TotalEHP)}</b></div></div>` : `<div class="durum r-${renk}"><b>${e.hukum}</b><span>${k_(e.not)}</span></div>`;
  const grup = (b, ic) => ic ? `<section class="grup"><h2>${b}</h2>${ic}</section>` : '';
  return `<!doctype html><html lang="tr"><meta charset="utf-8"><title>${k_(ad)} karakter raporu</title><style>${CSS}</style><body>
<div class="sayfa"><header><div><h1>${k_(kisalt(ad, 24))}</h1><p>${k_(k.yukselis ?? k.sinif)}, seviye ${k.seviye}. ${tarih.toLocaleDateString('tr-TR')}</p></div>${sonuc}</header>
${p.uyari ? `<p class="uyari">${k_(p.uyari)}</p>` : ''}
<div class="ust"><div>${manken(e.parcalar)}<div class="aciklama">${['iyi', 'orta', 'degisecek', 'ozel'].map(d => `<span><i style="background:${RENK[d]}"></i>${DURUM[d]}</span>`).join('')}</div><p class="dip">Parça adının yanındaki sayı, modların 100 üzerinden kademe puanı.</p></div>
<div><section class="kutu"><h2>Dirençler</h2>${olcu('Ateş', s.FireResist, 75)}${olcu('Soğuk', s.ColdResist, 75)}${olcu('Yıldırım', s.LightningResist, 75)}${s.Life === 1 ? '' : olcu('Kaos', s.ChaosResist, 40)}</section>
<section class="kutu"><h2>Tek vuruş dayanımı</h2>${e.dayanim.map((x, i) => `<div class="olcu"><span>${x.ad}</span><div class="yol"><b class="${i ? '' : 'orta'}" style="width:${x.deger / enBuyuk * 100}%"></b></div><span class="sayi">${sayiTr(x.deger)}</span></div>`).join('')}<p class="dip">Tek vuruşta ölmeden yiyebileceğin hasar.</p></section>
<section class="kutu motor"><h2>Ana yetenek</h2>${k.ana ? `<strong>${k_(k.ana.ad)}</strong><br>Seviye ${k.ana.seviye}, kalite %${k.ana.kalite}, ${k.ana.destekler.length} destek taşı<br>${s.CombinedDPS > 0 ? `Saniyede ${sayiTr(s.CombinedDPS)} hasar` : ''}` : 'Ana yetenek seçilmemiş.'}<br>Can ${sayiTr(s.Life ?? 0)}, Enerji Kalkanı ${sayiTr(s.EnergyShield ?? 0)}${e.uyari && !p.uyari ? `<p class="dip">${k_(e.uyari)}</p>` : ''}</section></div></div>
<section class="ariza"><h2>Eksikler</h2>${arizalar.length ? `<table>${arizalar.map(a => `<tr><td class="kod"><span class="${a.onem === 'kirmizi' ? 'k' : ''}">${a.onem === 'kirmizi' ? 'Acil' : 'Sonra'}</span></td><td>${k_(a.baslik)}</td><td>${k_(a.cozum)}</td></tr>`).join('')}</table>${fazla ? `<p class="dip">${fazla} küçük eksik daha var.</p>` : ''}` : '<p>Belirgin bir eksik yok.</p>'}</section>
${notlar.length > 1 ? `<section class="ariza notlar"><h2>Parça notları</h2><table><tr><th>Parça</th><th>En zayıf modu</th><th>Kademe</th></tr>${notlar.map(({ x, m }) => `<tr><td>${x.ad}</td><td>${k_(m.tr ?? m.en)}</td><td>${m.kademe.replace('/', ' / ')}</td></tr>`).join('')}</table><p class="dip">Kademede ikinci sayı en iyisi: 7 / 8, tepeye bir basamak kaldı demek.</p></section>` : ''}
<p class="alt" style="margin-top:auto">${p.motor ? 'Sayılar Path of Building hesap motoruyla (v0.28) bulundu.' : 'Sayılar oyuncunun verdiği Path of Building kodundan okundu.'}${p.motor ? ' Yukarıdaki sonuç, arka sayfadaki işlerin hepsi yapılınca çıkan değerdir.' : ''}</p></div>
<div class="sayfa isler"><header><div><h1>Yapılacaklar</h1><p>Yukarıdan aşağı sırayla yap, bitirdiğini işaretle.${p.motor ? ' Sağdaki kazanç, üsttekiler yapıldıktan sonra ölçüldü.' : ''}</p></div></header>
${grup('Önce bunlar: ucuz işler', isler('ucuz'))}${grup(isler('ucuz').length ? 'Sonra parça değişimi' : 'Parça değişimi', isler('parca'))}${grup('Para kalırsa', isler('pahali'))}
${p.secenek?.length ? `<section class="grup"><h2>Tercihine bağlı</h2>${p.secenek.map(a => `<div class="is"><span></span><span class="tik"></span><div><strong>${k_(a.is)}</strong>${k_(a.neden)}${a.kayip ? ` ${k_(a.kayip)}` : ''}</div><div class="s">${a.kazanc.map(x => `<b class="arti">${k_(x)}</b>`).join('')}<span>Sonuca dahil değil</span></div></div>`).join('')}</section>` : ''}
${no ? '' : '<section class="grup"><p>Hasarı ya da dayanımı belirgin artıracak bir değişiklik bulunamadı.</p></section>'}
<section class="grup"><h2>Bunları yaparsan</h2><table class="tablo"><tr><th></th>${son.map(x => `<th>${x}</th>`).join('')}</tr>${tablo}</table></section>
<p class="alt" style="margin-top:auto">${p.notlar.map(k_).join(' ')} ${p.adimlar.some(a => a.link) ? 'Parçalar aranan en düşük değerlerle hesaplandı, fiyatlar bilinmiyor; trade ilanları ucuzdan pahalıya sıralar. İlan çıkmazsa en küçük değeri biraz azalt.' : ''}<br>This product isn't affiliated with or endorsed by Grinding Gear Games in any way.</p></div>
<script>${DENETIM}</script></body></html>`;
}
