// Path of Building'in hesap motorunu ekransız çalıştırır. Kurulum: node araclar/motor_kur.mjs
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { freemem } from 'node:os';

const yol = p => fileURLToPath(new URL(p, import.meta.url));
const MOTOR = process.env.USTA_MOTOR || yol('../../motor');
const EXE = `${MOTOR}/usta-motor.exe`;
export const DESTEKLER = JSON.parse(readFileSync(new URL('../../veri/destekler.json', import.meta.url), 'utf8'));
const PAHALI = JSON.parse(readFileSync(new URL('../../veri/pahali_essiz.json', import.meta.url), 'utf8')).adlar;
export const motorVar = () => process.platform === 'win32' && existsSync(EXE) && existsSync(`${MOTOR}/src/HeadlessWrapper.lua`);

/** Bir motor açar. iste({op, ...}) -> sonuç. kapat() ile kapanır. */
export function motorAc() {
  const p = spawn(EXE, [`${MOTOR}/runtime`, yol('kopru.lua')], { cwd: `${MOTOR}/src`, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true, env: { ...process.env, USTA_ONER: yol('oner.lua'), CI: '' } });
  let gunluk = '', bitti = false, no = 0;
  const bekleyen = [];
  const dus = h => { bitti = true; for (const b of bekleyen.splice(0)) b.red(h); };
  p.stderr.on('data', d => { gunluk = (gunluk + d).slice(-2000); });
  p.stdin.on('error', () => {});
  p.on('error', e => dus(new Error('Hesap motoru açılamadı: ' + e.message)));
  p.on('exit', k => dus(new Error(`Hesap motoru kapandı (kod ${k}). ${gunluk.split('\n').filter(x => /hata|error/i.test(x)).slice(-2).join(' ')}`)));
  createInterface({ input: p.stdout }).on('line', s => {
    let c; try { c = JSON.parse(s); } catch { return; }
    const b = bekleyen.shift(); if (!b) return;
    c.hata ? b.red(new Error('Hesap motoru: ' + String(c.hata).split('\n')[0])) : b.tamam(c.sonuc ?? c);
  });
  const bekle = () => new Promise((tamam, red) => bitti ? red(new Error('Hesap motoru kapalı.')) : bekleyen.push({ tamam, red }));
  const hazir = bekle();
  hazir.catch(() => {});
  return {
    iste: async o => { await hazir; const s = bekle(); p.stdin.write(JSON.stringify({ id: ++no, ...o }) + '\n'); return s; },
    kapat: () => { bitti = true; p.kill(); },
  };
}

const saklanan = new Map();
/** Karakteri iki motorda birden çalışır, ölçülmüş adımları döner. sureSn: üst sınır. */
export function hesapla(xml, { yetenek, elle = false, nitelik, esya = 3, sureSn = 45 } = {}) {
  const anahtar = JSON.stringify([yetenek, elle, esya]) + xml;
  if (!saklanan.has(anahtar)) {
    if (saklanan.size > 8) saklanan.delete(saklanan.keys().next().value);
    const is = calis(xml, { yetenek, elle, nitelik, esya, sureSn });
    is.then(m => { if (m.kesildi) saklanan.delete(anahtar); }, () => saklanan.delete(anahtar));   // yarım sonuç saklanmaz, yeniden istenince baştan aranır
    saklanan.set(anahtar, is);
  }
  return saklanan.get(anahtar);
}
async function calis(xml, { yetenek, elle, nitelik, esya, sureSn }) {
  // Üç arama yan yana koşar; bellek azsa eşsiz/büyü/mücevher araması ikinci motorun arkasına eklenir
  const ucuncu = freemem() > 1.6e9, a = motorAc(), b = motorAc(), c = ucuncu ? motorAc() : b;
  const hatalar = [], kapat = () => { a.kapat(); b.kapat(); c.kapat(); };
  const zil = setTimeout(kapat, (sureSn + 25) * 1000);
  try {
    const sure = Math.round(sureSn * 0.6), yukle = m => m.iste({ op: 'yukle', xml, nitelik }), ortak = { op: 'oner', yetenek, elle, sure };
    const guvenli = (ad, bos, is) => is.catch(h => { hatalar.push(`${ad}: ${h.message}`); return bos; });
    const ikinci = guvenli('eşya araması', [], yukle(b).then(() => b.iste({ ...ortak, asama: 'ara' })));
    let iyi = [];
    const [r, nadir, diger] = await Promise.all([
      yukle(a).then(async () => {
        const t = Date.now(), x = await a.iste({ ...ortak, asama: 'ilk', destekler: DESTEKLER });
        if (elle && !x.yetenekBulundu) throw Object.assign(new Error('yetenek yok'), { erken: x });   // öbür aramaları bekleme
        iyi = await guvenli('pahalı parça araması', [], a.iste({ op: 'oner', asama: 'araIyi', sure: Math.max(14, sure - Math.round((Date.now() - t) / 1000)) }));
        return x;
      }), ikinci,
      guvenli('mücevher ve eşsiz araması', {}, (ucuncu ? yukle(c) : ikinci).then(() => c.iste({ ...ortak, asama: 'ara2', pahali: PAHALI }))),
    ]);
    const durum = m => m.iste({ op: 'oner', asama: 'durum' }).then(d => !!d.kesildi, () => true);
    const yarim = await Promise.all([durum(b), ucuncu ? durum(c) : false]);
    b.kapat(); c.kapat();
    const liste = x => Array.isArray(x) ? x : [];
    const s = await a.iste({ op: 'oner', asama: 'son', adaylar: [...liste(nadir), ...liste(iyi), ...liste(diger.essiz)], buyu: liste(diger.buyu), mucevher: liste(diger.mucevher), destekler: DESTEKLER, sure: Math.round(sureSn * 0.4) });
    const duz = y => y?.replace(/^(Weapon [12]) .*/, '$1');   // etkin set hangisiyse "Silah / Yan el" odur
    return { ...r, adimlar: [...liste(r.adimlar), ...liste(s.adimlar)].map(x => ({ ...x, ...(x.yuva && { yuva: duz(x.yuva) }), ...(x.yuvalar && { yuvalar: x.yuvalar.map(duz) }) })), sonra: s.sonra, kesildi: yarim.some(Boolean) || await durum(a), secenek: liste(s.secenek), sure: { ...r.sure, ...s.sure, arama: diger.sure }, hatalar: [...hatalar, ...liste(r.hatalar), ...liste(s.hatalar)] };
  } catch (h) { if (h.erken) return h.erken; throw h; } finally { clearTimeout(zil); kapat(); }
}
