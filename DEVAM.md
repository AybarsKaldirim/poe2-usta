# PoE2 Usta: kaldığımız yer (25.12.2026)

**Ne yapıyoruz:** Türk Path of Exile 2 oyuncuları için, yapay zekâya bağlanan (MCP) karakter danışmanı. Oyuncu karakterini verir; araç eksikleri sıralar, ne lazımsa onu önerir, trade linkini kurar, 2 sayfalık sade Türkçe PDF basar. Ad geçici: PoE2 Usta.

**Evde devam etmek için:** Claude'a "DEVAM.md dosyasını oku ve devam et" de.

## Hazır olanlar

**Çalışan komut (25.12.2026):** `node usta.mjs <pobb.in linki | PoB kodu | dosya.xml | pano> --ad İsim --cikti rapor.pdf`. 2 sayfalık PDF basar.

| Dosya | İş | Denendi mi |
|---|---|---|
| `lib/pob.mjs` | Karakteri okur: PoB kodu, pobb.in linki, PoB'un kayıtlı dosyası, pano | Kod, XML ve pano çalıştı. pobb.in linki denenmedi |
| `lib/esya.mjs` | Eşya, mod kademesi, Türkçe. `{range}` satırları okunuyor | Çeviri kapsamı %97 (646/666). Ctrl+C metni elle yazılmış tek yüzükle denendi, gerçek oyun metniyle denenmedi |
| `lib/ekspertiz.mjs` | Eksik listesi | 6 karakter |
| `lib/plan.mjs` | Motor yokken kullanılan, hasarsız yedek plan | 6 karakter |
| `lib/takas.mjs` | Trade linki | Mod kimlikleri ve biçim denetlendi. Kaç ilan geldiğine bakılmadı |
| `lib/rapor.mjs` | 2 sayfa A4: önde durum, arkada yapılacaklar ve sonucu. Taşma ve etiket çakışmasını kendi denetler | 6 karakter |
| `lib/yazdir.mjs` | Edge ya da Chrome ile PDF, tek tarayıcı | Chrome ile 6 rapor 10 saniyenin altında |
| `sunucu.mjs` | MCP sunucusu, 5 araç, stdio. 2026-07-28 ve eski `initialize` protokolü | Gerçek Codex 0.180 ve Claude Code 2.1.358 ile çalıştı |
| `lib/metin.mjs` | Düz metin rapor (`usta.mjs --metin`), MCP'siz yapay zekâlar için | Metin çıkıyor, sitelerde denenmedi |
| `kur.mjs` | Tek komutla kurulum: eksikleri söyler, motoru kurar, dener, ayarı yazar | Temiz kopyada baştan sona çalıştı (motor yerel kopyadan çekildi) |
| `AGENTS.md` | Repoyu kuran yapay zekâya not | Gerçek bir yapay zekâyla denenmedi |
| `ayar.mjs`, `README.md` | Her istemci için hazır ayar metni | Codex ve Claude dışındakiler denenmedi |
| `araclar/paketle.py` | Claude Desktop paketi (`.mcpb`) | Paketin içinden sunucu çalıştı, Claude Desktop'a kurulmadı |
| `araclar/mcp_kontrol.mjs` | Protokol denetimi, 20 madde | `node araclar/mcp_kontrol.mjs <xml>` |
| `araclar/kontrol.mjs` | Mantık denetimi | `node araclar/kontrol.mjs . <xml klasörü>` |

Örnek karakter kodları repoda yok; `*.pdf` ve `*.png` de repoya girmez (README'deki `resim/ornek-rapor.png` hariç).

## Sıradaki işler

1. Trade linklerini elle açıp ilan sayısına bakmak. Hedef link başına 5-10 ilan; araç siteye sormadığı için bunu garanti edemiyor. Fiyat sınırı artık konmuyor, ilanlar ucuzdan pahalıya geliyor; aranan kademe `oner.lua` içindeki `aileler` işlevinde.
2. **Asıl hedef (Aybars, 25.12.2026):** Tema ve şaka yok, faydalı araç. Net olarak ne lazımsa onu önersin, sonunda "bunları yaparsan hasarın X'ten Y'ye, savunman A'dan B'ye çıkar" desin. **Yapıldı**, aşağıdaki "Hesap motoru" bölümüne bak. Aybars'ın yorumu bekleniyor.
3. Öneri kalitesi: destek taşları `veri/destekler.json` içindeki elle seçilmiş, şartsız listeden gelir. Şartlı taşlar (Hit and Run gibi) motorda bedava hasar sayıldığı için bilerek dışarıda. 25.12'de eklendi: boş ağaç puanlarının hepsi dağıtılır, mücevher (tek örnek, üç mod), kolye büyüsü (anoint), eşsiz alternatifleri ve "para kalırsa" kademesi (en fazla 3 + 3 parça). Yan yetenekler de bakılıyor: düşük kalmış yan taşın seviyesi ve kalitesi, boş Ruh'a Elemental Conflux ya da Archmage, laneti olmayana lanet (elle atıldığı için sonuca katılmaz). Time-Lost mücevherler de denenmiyor.
4. **Bütün yapay zekâlar (Aybars'ın isteği, 25.12.2026):** Araç Claude'a özel olmayacak. Şemalar sade kalsın (oneOf, $ref, default yok). ChatGPT'nin sitesi yalnız internetteki (HTTPS) MCP sunucusuna bağlanıyor; istenirse barındırılan sürüm gerekir. Orada pano ve Chrome yok, PDF başka yoldan çözülmeli.
5. Gemini CLI, Cursor, VS Code, LM Studio ve Claude Desktop'ta denemek.

## Hesap motoru

`node araclar/motor_kur.mjs` resmî repodan v0.28.0'ın gereken dosyalarını `motor/` klasörüne indirir (Aybars onayladı) ve `lib/motor/Baslat.cs` dosyasını derler. `motor/` repoya girmez. Evdeki bilgisayarda bir kez çalıştırılmalı.

- `lib/motor/Baslat.cs`: Path of Building'in kendi `lua51.dll` dosyasını ekransız çalıştırır.
- `lib/motor/kopru.lua`: satır satır JSON konuşur. Eksik sınıf numarasını, `source="nil"` kalıntısını ve seçilmemiş nitelik düğümlerini onarır.
- `lib/motor/oner.lua`: değişiklikleri dener. Kural: hiçbir öneri hasarı ya da dayanımı belirgin düşürmez, direnç/nitelik/Ruh eksiği doğurmaz. Uygulanan her adımdan sonra karakter baştan hesaplanır.
- `lib/motor/motor.mjs`: üç motoru yan yana koşturur (taş, ağaç, rün ve pahalı kademe; normal eşya; eşsiz, büyü, mücevher), sonra birleştirir. Boş bellek 1,6 GB altındaysa iki motor açar. Karakter başına 13-30 saniye, en ağırında 40'a yakın; sınır 45 + pay.
- Tuzaklar: `within 2m` gibi mesafe şartları motorda hep sağlanmış sayılır, o düğüm ve eşsizler elenir. "Damage taken from Mana before Life" dayanımı gerçekten artırır ama manayı yer, raporda kırmızı not düşülür. `spec:AllocNode` sonrası `pathDist` sıfırlanır, puanı önceden sakla.
- **Trade linkleri canlı denendi (25.12, Aybars tıkladı):** yay 449, mücevher 101, eşsiz 506, taş 109, miğfer 221, pahalı eldiven 13 ilan. Takıda nitelik şartı bütün ilanları siliyordu, kaldırıldı. Site otomatik tarayıcıya bot doğrulaması çıkarıyor; denemeyi insan yapmalı, zorlanmaz.
- Yavaş bilgisayarda arama yarım kesilebilir. Motorlar bunu `kesildi` ile bildirir, rapora not düşer. Aynı karaktere farklı rapor çıkarsa önce buna bak.
- **Çok vuruşlu taş (25.12, Aybars'ın Despair karakteri):** Despair'in kendisi vurmaz, Doedre's Undoing ile Dark Consequences, Imminent Doom ile Doom Blast vurur. Yeteneği adıyla seçmek hasarsız ilk parçaya düşürüyordu ve rapor "hasar yok" diyordu. Artık kodda seçili vuruş korunur, hasarsızsa aynı taşın en çok vuran parçası bulunur (`vuranSec`); öbür vuruşlar not olarak yazılır, toplama katılmaz.
- Alan küçülten taş (Concentrated Area) ana listeye ve toplama girmez, "Tercihine bağlı"da durur: Aybars'ın kararı, 25.12 (`TERCIH`, oner.lua).
- Aynı aileden destek (Heavy Projectiles / Ballistics) ancak kendi yuvasında denenir (`tara`, `yalniz`).
- Sanctified ve Mirrored eşya Corrupted gibi kilitli sayılır.
- **Yan yetenek dersleri:** yan gruplara yeni destek taşı ölçülebilir kazanç vermiyor, önerilmiyor. Mark'lar, Into the Breach, Virtuous Barrier, yük ve öfke isteyenler motorda hep açık sayılıyor (+%77'ye varan sahte kazanç), listeye alma. Taşın nitelik şartı `ProcessSocketGroup` çağrılmadan değişmez.
- PDF (`usta.mjs`) 90 saniye, MCP 45 saniye sınırla arar; yarım sonuç önbelleğe girmez.
- `veri/pahali_essiz.json`: önerilmeyecek pahalı kolye, yüzük ve kemerler. poe.ninja'dan 25.12'de elle bakıldı, zamanla eskir. Zırh ve silah eşsizlerinin fiyatına bakılmadı.
- `lib/oneri.mjs`: ölçülen adımları Türkçe işe, trade linkine ve önce/sonra tablosuna çevirir. Motor yoksa `plan.mjs` ile hasarsız plana düşer.
- Denetim: `node araclar/oneri_kontrol.mjs <xml> [...]`.
- **25.12 gerçek karakter denemesi** (poe.ninja'dan elle 1 iyi, 4 zayıf). Çıkan kurallar: etkin silah seti okunur; motorun göremediği taş ve düğüm söktürülmez, taşlar "Tercihine bağlı" bölümüne gider; yetenek zaten kanatıyorsa (Perforate) Bleed önerilmez; Herald gibi vurmayan yetenek seçiliyse hasar hiç yazılmaz; seviye 80 üstünde hasar 10 binin ya da dayanım 10 binin altındaysa uyarılır. 10 bin sınırları göz kararı, daha çok karakterle ayarlanmalı.
- Koddaki kayıtlı hasar eski sürümden kalabilir (F5'te Eviscerate 40.815 yazıyor, 0.28 630.521 buluyor). O yüzden önce ve sonra hep aynı motordan alınır.

## Kurallar

- Aybars'a sormadan hiçbir şey kurma, indirme, yayınlama. Repo herkese açık: kişisel bilgi, başkasının karakteri ve kodu girmez.
- Yazar adı AybarsKldrm; yeni bilgisayarda `git config user.name AybarsKldrm`.
- GGG belgelenmemiş site adreslerini yasaklıyor: araç trade sitesine istek atmaz, sadece link üretir.
- poe.ninja da izin vermiyor: linkini otomatik okuma, oyuncu PoB kodunu kopyalasın.
- Oyun belleği okunmaz. GGG oyunla etkileşen araçlarda yapanın da kullananın da hesabını kapatacağını yazıyor. Ctrl+C metni yeterli.
- Ücretsiz ve açık kaynak kalsın. README'ye şart: "This product isn't affiliated with or endorsed by Grinding Gear Games in any way."
- `veri/ceviri.json` ve `veri/terimler.json` Poe2DBTR sitesinin çevirileri. Kod MIT, çeviriler MIT dışında tutuldu (`LISANSLAR.md`).
- Başkasının karakteri örnek olarak yayınlanacaksa önce izni alınmalı.

## Veriyi yeniden üretmek

`python araclar/veri_uret.py <pob_veri> <site_veri> <essiz_klasoru> <trade_stats.lua>`. PoB dosyaları PathOfBuilding-PoE2 v0.27.0'dan (`ModItem.lua`, eşsizler, trade stat listesi); site dosyaları `poe2db-tr` reposundan: `tr/mods.json`, `tr/sozluk.json`, `data/repoe/base_items.json`.
