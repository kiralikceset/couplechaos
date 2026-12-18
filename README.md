# Couple Chaos · Çilek ve Limon

İki kişilik çizim oyununda bir oyuncu gizli kelimeyi görüp yazılı ipuçları verir. Diğeri ipuçlarından yola çıkarak çizer ve dört seçenekten tahminini seçer. Diva çizimi puanlar ve yorumlar.

[Android test APK’sını indir](./apk/CoupleChaos-1.4.3-debug.apk?raw=true) · [Claude için başlangıç](./CLAUDE.md) · [22 ekranın kaynakları ve kod eşlemesi](./design/cilek-ve-limon/README.md)

## Bu dalda neler var?

| İçerik | Nerede? |
| --- | --- |
| Çalışan oyun | [React istemcisi](./client/src/), [Node sunucusu](./server/), [paylaşılan kod](./shared/) |
| Mobil projeler | [Android](./android/), [iOS](./ios/), [Capacitor yapılandırması](./capacitor.config.ts) |
| Test paketi | [CoupleChaos-1.4.3-debug.apk](./apk/CoupleChaos-1.4.3-debug.apk) · [SHA-256](./apk/SHA256SUMS) |
| Son tasarım çalışması | [Bağlantılı PDF](./design/cilek-ve-limon/out/CoupleChaos-Ekranlar.pdf) · [25 saniyelik video](./design/cilek-ve-limon/out/CoupleChaos-Akis.mp4) · [22 PNG](./design/cilek-ve-limon/proof/) |

**APK bilgisi.** Uygulama kaynakları [7da861f](https://github.com/kiralikceset/couplechaos/commit/7da861fd2564b548cb89ee840bc70d7a8a308880) sürümünden derlendi. Android 7.0 ve üstü, paket kimliği `com.couplechaos.app`, sürüm kodu 24. Bu pakette Android test imzası kullanıldı. Mağaza dağıtımı için yayın imzası gerekir. Telefonda farklı anahtarla imzalanmış bir kopya varsa Android üzerine kuruluma izin vermeyebilir. Kaldırmak cihazdaki yerel verileri silebilir.

**Tasarım kapsamı.** Aşağıdaki görseller ayrı bir tasarım prototipine ait. APK dalın çalışan arayüzünü içeriyor. Bu 22 ekranın tamamı oyuna aktarılmadı.

![Ana ekran, çizim ve sonuç tasarımı](./design/cilek-ve-limon/out/CoupleChaos-Onizleme.jpg)

## Yerel geliştirme

Node.js 22 ve projenin belirttiği pnpm 10.4.1 sürümünü kullan. Depo kökünde çalıştır.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

[Önizleme](http://localhost:3000/?preview=home&lang=tr) örnek veriler kullanır. İki cihazlı gerçek oyun için istemcinin erişebildiği bir oyun sunucusu gerekir. Yapılandırma örnekleri [burada](./.env.example). Gizli değerleri depoya ekleme.

## Kontroller ve Android derlemesi

JDK 21, Android SDK 36 ve SDK Build Tools kurulu olmalı. `ANDROID_HOME` SDK dizinini göstermeli.

```sh
pnpm -s check
pnpm -s test
pnpm -s run build
pnpm exec cap sync android
(cd android && ./gradlew :app:assembleDebug)
```

Windows için son adımda `android` dizininde `gradlew.bat :app:assembleDebug` çalıştır. Çıktı `android/app/build/outputs/apk/debug/app-debug.apk` yolunda oluşur. Yeni derleme yerel test anahtarını kullanır. Depodaki APK’nın bütünlüğünü kontrol etmek için `(cd apk && sha256sum -c SHA256SUMS)` çalıştır.

Bu teslimde tip kontrolü, 188 test, web derlemesi, Android derlemesi, APK v2 imzası ve ZIP hizalaması geçti. Paketin 95 web dosyası derlemeyle eşleşti. İlk ekran paket içeriğinden Chromium’da Türkçe ve İngilizce açıldı. Fiziksel cihazda kurulum, canlı eşleşme ve ödeme denenmedi.
