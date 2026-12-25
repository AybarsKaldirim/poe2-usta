# PoE2 Usta

Path of Exile 2 karakterine bakar, ne yapman gerektiğini sırayla söyler. Sonunda da gösterir: bunları yaparsan hasarın ve dayanımın kaçtan kaça çıkar.

Kazançlar tahmin değil. Her değişiklik Path of Building'in kendi hesap motorunda tek tek denenir. Raporda şunlar var:

- Sıralı yapılacaklar: destek taşı, ağaç, rün, kalite, mücevher, kolye büyüsü, eşya
- Her işin yanında kazancı ve hazır trade linki
- Önce ve sonra tablosu
- İstersen 2 sayfalık Türkçe PDF

![Örnek rapor: solda karakterin durumu, sağda yapılacaklar ve sonucu](resim/ornek-rapor.png)

Ücretsizdir, hesap bilgisi istemez. Claude, Codex, Gemini gibi yapay zekâlarla da, yapay zekâsız da çalışır.

## Kurulum

Önce iki program lazım: [Node.js](https://nodejs.org) ve [git](https://git-scm.com). Hasar hesabı şimdilik yalnız Windows'ta çalışır.

Sonra komut satırına sırayla yaz:

    git clone https://github.com/AybarsKaldirim/poe2-usta
    cd poe2-usta
    node kur.mjs

Son komut hesap motorunu resmî Path of Building reposundan indirir (yaklaşık 8 MB), çalıştığını dener ve yapay zekân için ayarı ekrana yazar.

**Üşenirsen yapay zekâna yaptır.** Codex ya da Claude Code gibi bilgisayarında komut çalıştırabilen bir yapay zekâya şunu yaz:

> https://github.com/AybarsKaldirim/poe2-usta reposunu kur ve kendine bağla.

## Kullanım

1. Karakterinin Path of Building kodunu kopyala. Path of Building'de **Import/Export** sekmesinde, poe.ninja'da karakter sayfanda bulunur.
2. Yapay zekâna "karakterime bak" yaz. Kodu sohbete yapıştırma, araç panodan okur.

Yapay zekâ kullanmadan PDF almak için:

    node usta.mjs pano --ad Karakterim

Hasar yanlış yetenek için hesaplandıysa sonuna adını ekle: `--yetenek "Gas Arrow"`. `pano` yerine pobb.in linki ya da `.xml` dosyası da olur.

## Hangi yapay zekâda çalışır

`node ayar.mjs` bütün uygulamaların ayarını yazar.

| Uygulama | Nasıl | Denendi mi |
|---|---|---|
| Codex, Claude Code | Doğrudan bağlanır (MCP) | Evet |
| Claude Desktop, Gemini CLI, Cursor, VS Code, LM Studio | Doğrudan bağlanır (MCP) | Henüz değil |
| ChatGPT ve Gemini siteleri | Rapor dosyasını sohbete sürüklersin | Henüz değil |

ChatGPT'nin sitesi bilgisayarındaki araca bağlanamaz. Onun için raporu metin olarak al:

    node usta.mjs pano --ad Karakterim --metin --cikti rapor.txt

## Bilmen gerekenler

- Oyuna ve oyun belleğine dokunmaz. Panoyu yalnız sen isteyince okur.
- Trade sitesine istek atmaz, yalnız link hazırlar. Fiyatı ve kaç ilan çıkacağını bilmez.
- Path of Building'in saymadığı etkileri göremez. Öyle bir taşı söktürmez, "Tercihine bağlı" diye ayrı yazar.
- Rapor 15-45 saniye sürer. Bilgisayar meşgulse uzar.

## Lisans

Kod MIT lisanslıdır. Türkçe çeviri dosyaları ve başkalarından gelen parçalar için: [LISANSLAR.md](LISANSLAR.md).

This product isn't affiliated with or endorsed by Grinding Gear Games in any way.
