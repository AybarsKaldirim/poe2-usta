// Mantık denetimi. Kullanım: node araclar/kontrol.mjs . <PoB xml klasörü> [link]   (3. değer verilirse trade linklerini de yazar)
import {readFileSync,readdirSync} from 'node:fs';import {join} from 'node:path';import {pathToFileURL} from 'node:url';import {gunzipSync,deflateSync} from 'node:zlib';
const [kok,t]=process.argv.slice(2);const al=f=>import(pathToFileURL(join(kok,'lib',f)));
const {karakterCoz,kaynakOku}=await al('pob.mjs'),{ekspertiz}=await al('ekspertiz.mjs'),{planla}=await al('plan.mjs'),{TAKAS,aralikCoz,oyunEsya,toplam}=await al('esya.mjs'),{raporHtml}=await al('rapor.mjs');
let hata=0;const ol=(a,b,n)=>{const i=JSON.stringify(a)===JSON.stringify(b);if(!i)hata++;console.log(i?'ok  ':'HATA',n,i?'':JSON.stringify(a)+' != '+JSON.stringify(b))};
ol(aralikCoz('+(8-15) to X',1/7),'+9 to X','aralık tam sayı');ol(aralikCoz('(0.37-0.42) charges',1),'0.42 charges','aralık ondalık');ol(aralikCoz('+(-10-10)% to R',0),'-10% to R','aralık eksi');ol(aralikCoz('(2-3)%'),'3%','aralık orta');
let link=0,kotu=[];
for(const f of readdirSync(t).filter(f=>f.endsWith('.xml'))){const x=readFileSync(join(t,f),'utf8'),k=karakterCoz(x,f);
 const kod=deflateSync(Buffer.from(x)).toString('base64').replace(/\+/g,'-').replace(/\//g,'_');const k2=karakterCoz((await kaynakOku(kod)).xml,f);ol(k2.stat.Life,k.stat.Life,'PoB kodu '+f);
 const p=planla(k,ekspertiz(k));for(const u of [...p.parca,...p.pahali]){link++;if(process.argv[4])console.log(f,u.ad??u.is,u.link);const q=JSON.parse(gunzipSync(Buffer.from(u.link.split('/').pop(),'base64url')));for(const g of q.stats)for(const s of g.filters){const m=s.id.match(/^(\w+)\.stat_(.+)$/),v=m&&TAKAS['explicit.stat_'+m[2]];if(!(TAKAS[s.id]||(v&&v[1].includes({fractured:'f',crafted:'c',desecrated:'d'}[m[1]]))))kotu.push(s.id)}}}
ol(kotu,[],link+' linkin mod kimlikleri');
const o=oyunEsya(`Item Class: Rings\nRarity: Rare\nDoom Coil\nGold Ring\n--------\nRequires: Level 60\n--------\nItem Level: 80\n--------\n12% increased Rarity of Items found (implicit)\n--------\n+35% to Fire Resistance\n+20% to Chaos Resistance (desecrated)\n+80 to maximum Life\n--------\nCorrupted`);
const z=toplam(o);ol([z.ates,z.kaos,z.can,o.bozuk,o.sinif],[35,20,80,true,'Ring'],'Ctrl+C eşya');
const bos=karakterCoz('<PathOfBuilding2><Build level="5" className="Monk" ascendClassName="None" mainSocketGroup="1"/><Items/><Skills/><Tree/></PathOfBuilding2>');let bh='';try{ekspertiz(bos)}catch(h){bh=h.message}ol(/hesaplanmış değerler yok/.test(bh),true,'hesapsız kod açıklamalı hata verir');
const kt=karakterCoz(readFileSync(join(t,readdirSync(t).find(f=>f.endsWith('.xml'))),'utf8'),'<img src=x>');const ke=ekspertiz(kt);ol(raporHtml(kt,ke,{motor:false,adimlar:[{grup:'ucuz',is:'<img x>',neden:'',kazanc:[]}],tablo:[],kolon:['Şimdi','Sonra'],notlar:['<img y>']}).includes('<img'),false,'ad içindeki HTML etkisiz');
for(const y of ['abc','https://poe.ninja/x','https://a.b/c'])await kaynakOku(y).then(()=>ol(1,0,y),h=>console.log('ok   hata mesajı:',h.message.slice(0,90)));
console.log(hata?hata+' HATA':'hepsi geçti');
