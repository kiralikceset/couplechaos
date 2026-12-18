# Çilek ve Limon · 22 ekran

Bu klasördeki örnekler tasarım ve hareket referansıdır. Oyunun çalışan sürümü [istemcide](../../client/src/) ve [sunucuda](../../server/). Örnek isimleri, puanları, fiyatları, deneme tekliflerini ve süreleri gerçek oyun verisi olarak kullanma. Gerçek akışta ipucu veren kelimeyi bilir. Çizen kişi ipuçlarını okur, çizer ve dört seçenekten birini işaretler.

[PDF’de ekranlar arasında gez](out/CoupleChaos-Ekranlar.pdf) · [Animasyonu izle](out/CoupleChaos-Akis.mp4) · [Önizleme](out/CoupleChaos-Onizleme.jpg) · [Çalışan oyunun APK’sı](../../apk/CoupleChaos-1.4.3-debug.apk?raw=true)

## Claude için ekran eşlemesi

Kök dizinde `pnpm dev` çalıştır. Son sütundaki bağlantılar web geliştirme sunucusunun örnek verilerini açar. Dil için `lang=tr`, `en`, `de` veya `es` kullan. Ekran bileşenleri [components/screens](../../client/src/components/screens/) altında. Jüri ve jeton mağazası diğer bileşen dizinlerinde.

| Sayfa | Tasarım | Uygulamadaki dosya | Önizleme |
| --- | --- | --- | --- |
| 01 | [Karşılama](proof/welcome.png) | [OnboardingScreen.tsx](../../client/src/components/screens/OnboardingScreen.tsx) | [Aç](http://localhost:3000/?preview=onboarding&lang=tr) |
| 02 | [Nasıl oynanır](proof/how.png) | [HowItWorksScreen.tsx](../../client/src/components/screens/HowItWorksScreen.tsx) | [Aç](http://localhost:3000/?preview=how&lang=tr) |
| 03 | [Ana ekran](proof/home.png) | [HomeScreen.tsx](../../client/src/components/screens/HomeScreen.tsx) | [Aç](http://localhost:3000/?preview=home&lang=tr) |
| 04 | [Konu seçimi](proof/host.png) | [ConnectScreen.tsx](../../client/src/components/screens/ConnectScreen.tsx) | [Aç](http://localhost:3000/?preview=connect&lang=tr) |
| 05 | [İddia](proof/bet.png) | [ConnectScreen.tsx](../../client/src/components/screens/ConnectScreen.tsx) | [Aç](http://localhost:3000/?preview=connect&panel=bet&lang=tr) |
| 06 | [Oda daveti](proof/waiting.png) | [WaitingScreen.tsx](../../client/src/components/screens/WaitingScreen.tsx) | [Aç](http://localhost:3000/?preview=waiting&lang=tr) |
| 07 | [İpucu ver](proof/clue.png) | [GameScreen.tsx](../../client/src/components/screens/GameScreen.tsx) | [Aç](http://localhost:3000/?preview=game&variant=describing&lang=tr) |
| 08 | [İpuçlarını oku](proof/read.png) | [GameScreen.tsx](../../client/src/components/screens/GameScreen.tsx) | [Aç](http://localhost:3000/?preview=game&variant=describing&role=drawer&lang=tr) |
| 09 | [Çiz ve tahmin et](proof/draw.png) | [GameScreen.tsx](../../client/src/components/screens/GameScreen.tsx) | [Aç](http://localhost:3000/?preview=game&lang=tr) |
| 10 | [Canlı izle](proof/watch.png) | [GameScreen.tsx](../../client/src/components/screens/GameScreen.tsx) | [Aç](http://localhost:3000/?preview=game&variant=watch_drawing&lang=tr) |
| 11 | [Diva jüri](proof/judge.png) | [JudgingView.tsx](../../client/src/components/game/JudgingView.tsx) | [Aç](http://localhost:3000/?preview=judging&lang=tr) |
| 12 | [Doğru tahmin](proof/result.png) | [ResultScreen.tsx](../../client/src/components/screens/ResultScreen.tsx) | [Aç](http://localhost:3000/?preview=result&variant=high&lang=tr) |
| 13 | [İddia sonucu](proof/miss.png) | [ResultScreen.tsx](../../client/src/components/screens/ResultScreen.tsx) | [Aç](http://localhost:3000/?preview=result&variant=full&lang=tr) |
| 14 | [Yapay zekâ ile oyna](proof/solo.png) | [ConnectScreen.tsx](../../client/src/components/screens/ConnectScreen.tsx) | [Aç](http://localhost:3000/?preview=connect&variant=solo&lang=tr) |
| 15 | [Ortak tuval](proof/together.png) | [CoDrawScreen.tsx](../../client/src/components/screens/CoDrawScreen.tsx) | [Aç](http://localhost:3000/?preview=codraw&lang=tr) |
| 16 | [Günün kelimesi](proof/daily.png) | [ConnectScreen.tsx](../../client/src/components/screens/ConnectScreen.tsx) | [Aç](http://localhost:3000/?preview=connect&variant=daily&lang=tr) |
| 17 | [Sıralama](proof/ranking.png) | [LeaderboardScreen.tsx](../../client/src/components/screens/LeaderboardScreen.tsx) | [Aç](http://localhost:3000/?preview=leaderboard&lang=tr) |
| 18 | [Anı albümü](proof/album.png) | [AlbumScreen.tsx](../../client/src/components/screens/AlbumScreen.tsx) | [Aç](http://localhost:3000/?preview=album&lang=tr) |
| 19 | [Başarılar](proof/badges.png) | [AchievementsScreen.tsx](../../client/src/components/screens/AchievementsScreen.tsx) | [Aç](http://localhost:3000/?preview=achievements&lang=tr) |
| 20 | [Profil](proof/profile.png) | [ProfileScreen.tsx](../../client/src/components/screens/ProfileScreen.tsx) | [Aç](http://localhost:3000/?preview=profile&lang=tr) |
| 21 | [Jeton mağazası](proof/store.png) | [TokenShop.tsx](../../client/src/components/TokenShop.tsx) | [Aç](http://localhost:3000/?preview=shop&lang=tr) |
| 22 | [Premium](proof/premium.png) | [PremiumScreen.tsx](../../client/src/components/screens/PremiumScreen.tsx) | [Aç](http://localhost:3000/?preview=premium&lang=tr) |

## Uygulamaya aktarırken

1. Önce ilgili PNG’yi ve önizlemeyi karşılaştır. Uygulama akışını [GameApp.tsx](../../client/src/pages/GameApp.tsx), gerçek oyun durumunu [socket.ts](../../client/src/lib/socket.ts) yönetir. Çizim ve tahmin kuralları için çalışan oyun ile testler esas alınır.
2. Renkler [theme.ts](../../client/src/theme.ts), yüzeyler [surfaces.css](../../client/src/surfaces.css), yerleşim kuralları [DESIGN.md](../../client/src/components/ui/DESIGN.md) içinde. [Diva](../../client/public/muse/) çizimi kapatmamalı. Uygulama metinlerini [i18n.ts](../../client/src/lib/i18n.ts) içinde dört dilde tut.
3. Sesli yorumun yolu [judgeVoice.ts](../../client/src/lib/judgeVoice.ts) ve `GameApp.tsx` içindeki `playJudgeVoice` çağrısından geçer. Sesin gelmesi sunucunun yanıtına bağlı. Üyelik ve jeton davranışları [premium.ts](../../client/src/lib/premium.ts) ve [tokenStore.ts](../../client/src/lib/tokenStore.ts) içinde.
4. 360×740 ve 390×844 boyutlarında taşma, güvenli alanlar ve azaltılmış hareket ayarını kontrol et. Kök dizindeki [kontrolleri](../../README.md) çalıştır.

## Tasarım kaynakları

- [Lobby.jsx](Lobby.jsx), [Round.jsx](Round.jsx) ve [Extras.jsx](Extras.jsx) görünüm gruplarını içerir. [elements.jsx](elements.jsx) ortak parçaları, [items.png](items.png) 4×4 ikon sayfasını, [sketches.js](sketches.js) ve [wobble.js](wobble.js) örnek çizimleri sağlar.
- [main.jsx](main.jsx) ekran sırasını kurar. [pages.json](pages.json) sayfa sırasını, [nav.json](nav.json) PDF bağlantı alanlarını kaydeder. [index.html](index.html) statik çıktıdır. Tıklanabilir geçişler PDF’dedir.
- [motion.js](motion.js) tanıtım videosunun hareketlerini, [sound.py](sound.py) videonun müzik ve efektlerini üretir. Uygulamanın gerçek ses kodu [sounds.ts](../../client/src/lib/sounds.ts) dosyasındadır.

## Yeniden üretim

Depo kökünde `pnpm install --frozen-lockfile` çalıştırdıktan sonra `node design/cilek-ve-limon/build.cjs` komutu HTML’yi üretir. `index.html` dosyasını depo yapısını koruyarak aç. Fontlar, maskot ve tema istemci dizininden gelir.

PNG, PDF ve MP4 çıktıları için aşağıdaki isteğe bağlı kurulum bu klasörde çalışır. Python 3.12, FFmpeg, ffprobe ve Bash gerekir. Çıktıları yenilemek ilgili klasördeki referans dosyalarının üzerine yazar.

```sh
cd design/cilek-ve-limon
npm ci
npx playwright install chromium
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
npm run screens
npm run pdf
npm run video
```

`npm run screens` 22 PNG ile önizleme görselini, `npm run pdf` 22 sayfa ve 73 iç bağlantıyı, `npm run video` 25 saniyelik H.264/AAC videoyu üretir. Tek bir tasarımı yenilemek için HTML’yi oluşturduktan sonra örneğin `node qa.cjs draw` çalıştır.
