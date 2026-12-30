# Tempo

Telefonda ana ekrandan açılan, internetsiz çalışan spor uygulaması (PWA). Beş bölümü var: **Bugün**, **Antrenman** (program, takvim, gelişim, hareketler), **Beslenme** (günlük, shake, menü, alışveriş), **Karakter** ve **Ayarlar**. Bütün kayıtlar telefonda, `localStorage` içindeki `tempo.v1` anahtarında durur.

- Test: `npm test`
- Derleme: `npm run build` (çıktı `dist/`)
- Yayın: `main` dalına gönderilince GitHub Actions testleri çalıştırır, derler ve GitHub Pages'e koyar.

## Kod nasıl bölünmüş

- `src/main.js` açılış ve çerçeve, `src/app.js` kayıt, gezinme, alttan açılan pencereler ve bildirimler.
- `src/views/` ekranlar. Yalnızca kayıttan HTML üretirler. Düğmeler `data-act` ile `actions` tablosundaki işleve bağlanır.
- `src/training.js`, `comeback.js`, `progress.js`, `hunter.js`, `nutrition.js`, `recipes.js`, `recommendations.js`, `catalog.js` hesaplar. Ekrandan bağımsızdır, testler bunları dener.
- `src/store.js` kaydı doğrular ve eski kayıtları yeni sürüme taşır. Yeni alan eklerken isteğe bağlı yap, yoksa eski kayıtlar açılmaz.
- `src/sw.template.js` ve `build.mjs` internetsiz çalışmayı sağlar. Güncellemede yalnızca değişen dosyalar iner.
- İkon eklemek için adını `scripts/icons.mjs` içine yaz, `npm run icons` çalıştır.

## Görsellerin kaynağı

Videolar wger'dan (CC BY-SA 4.0, `media-provenance.json`). Fotoğraflı gösterimler free-exercise-db'den; veri setinin kendisi bu fotoğrafların kullanım hakkının belirsiz olduğunu söylüyor, mağazaya çıkmadan önce değiştirilmeli. Karakterlerin özgün PNG dosyaları `art-source/` içinde, uygulamaya küçültülmüş WebP halleri girer.
