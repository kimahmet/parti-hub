# Parti hub

Tek telefonla oynanan parti oyunları: Imposter, Dans (kamera, YouTube dansları), Kim Bu? (telefon alında, eğerek), Ben Kimim?, 20 Dolar (açık artırma) ve Escape from the X (kamera). Rage mode beş oyunu arka arkaya oynatır, puanlar birikir.

- Konular: `pack.js` (haftalık düzenlenir).
- Telefonda: sayfayı aç, Paylaş → Ana Ekrana Ekle.
- Testler: `node --test test/`
- Önizleme kopyası (DEV atla tuşlarıyla): `./stage-dev.sh <klasör>`

## Lisans

GPL-3.0-or-later (bkz. `LICENSE`). `dans/` klasörü Bianco's Labs'in [DanceFever](https://github.com/fbianco/DanceFever) oyunudur (GPL-3.0); Türkçe metinler ve hub'a puan gönderen bir satır eklendi. MediaPipe Apache-2.0 lisanslıdır (`dans/THIRD_PARTY_NOTICES.md`).

## Yerel (internetsiz) çalışma

`node build.mjs` uygulamanın tamamını `www/` içine küçültülmüş ve kendi kendine yeten bir paket olarak çıkarır. YouTube videoları hariç hiçbir şey internete ihtiyaç duymaz.

- **Bilgisayarda:** `www/index.html` dosyasına çift tıklayın. `file://` ES modüllerine ve `fetch()`'e izin vermediği için kamera kodu klasik betik olarak paketlenir; wasm ve model de base64 betik olarak gelir.
- **Android/iOS uygulaması:** `npm run app` (Android APK için ardından `cd android && ./gradlew assembleRelease`). Uygulama artık siteyi yüklemiyor, `www/` paketini cihazdan sunuyor. base64 kopyaları APK'ya konmaz (~19 MB daha az).
- **Geliştirme:** kaynak dosyalar paketlenmeden de çalışır (GitHub Pages bunları sunar).

MediaPipe ve poz modeli `mp/` klasöründe; hub ve Dans aynı yükleyiciyi (`mp.js`) kullanır.
