# Couple Chaos · Çilek ve Limon

İki kişilik çizim oyununda bir oyuncu gizli kelimeyi görüp yazılı ipuçları verir. Diğeri ipuçlarından yola çıkarak çizer ve dört seçenekten tahminini seçer. Diva çizimi puanlar ve yorumlar.

[Claude için başlangıç](./CLAUDE.md) · [22 ekranın kaynakları ve kod eşlemesi](./design/cilek-ve-limon/README.md)

## Bu dalda neler var?

| İçerik | Nerede? |
| --- | --- |
| Çalışan oyun | [React istemcisi](./client/src/), [Node sunucusu](./server/), [paylaşılan kod](./shared/) |
| Mobil projeler | [Android](./android/), [iOS](./ios/), [Capacitor yapılandırması](./capacitor.config.ts) |
| Son tasarım çalışması | [22 PNG](./design/cilek-ve-limon/proof/) (PDF ve video depoda tutulmaz, `design/cilek-ve-limon` içinde yeniden üretilir) |

**APK.** Test APK’sı depoda tutulmaz (depo herkese açık). Aşağıdaki adımlarla derlenir.

**Tasarım kapsamı.** Aşağıdaki görseller ayrı bir tasarım prototipine ait. APK dalın çalışan arayüzünü içeriyor. Bu 22 ekranın tamamı oyuna aktarılmadı.

![Ana ekran tasarımı](./design/cilek-ve-limon/proof/home.png)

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

Windows için son adımda `android` dizininde `gradlew.bat :app:assembleDebug` çalıştır. Çıktı `android/app/build/outputs/apk/debug/app-debug.apk` yolunda oluşur. Yeni derleme yerel test anahtarını kullanır.

Bu teslimde tip kontrolü, 188 test, web derlemesi, Android derlemesi, APK v2 imzası ve ZIP hizalaması geçti. Paketin 95 web dosyası derlemeyle eşleşti. İlk ekran paket içeriğinden Chromium’da Türkçe ve İngilizce açıldı. Fiziksel cihazda kurulum, canlı eşleşme ve ödeme denenmedi.
