# PickRoute

PickRoute, depo görevlilerinin örnek siparişler için ürün toplama rotası çıkarmasını sağlayan bir web uygulaması. **12 raflı interaktif SVG haritada** rafları inceleyebilir, koridorları açıp kapatabilir ve iki ziyaret sırasının yürüme mesafesini karşılaştırabilirsin.

- [Canlı demo](https://pickroute-warehouse-planner.vastmarmot128.chatgpt.site)
- [Teknik görev](#teknik-görev)
- [SVG harita tasarımı](src/WarehouseMap.tsx)

**Teknolojiler:** React, TypeScript, Vite, SVG, Firebase Authentication, Cloud Firestore ve Vitest. Arayüz, bu proje için tasarlandı. Newsreader, Source Sans 3 ve IBM Plex Mono yerel olarak sunulur. Demo depoya ait [temsili görsel](public/warehouse-aisle.webp), sade bir yükleme kapısı, galvaniz raflar ve karton kutuların doğal ışıkta görünümü tarif edilerek ImageGen ile oluşturuldu.

## Demoyu dene

1. `PK-1042` siparişini aç. `Nearest first` ve `Order sequence` sonuçlarını karşılaştır.
2. **Block aisles** seçeneğini aç. Girişten sağa giden alt koridor segmentini kapat. En yakın raf stratejisinin mesafesi 366 metreden 410 metreye çıkar.
3. Girişe bağlı ikinci koridoru da kapat. Uyarıda erişilemeyen rafları göreceksin. Her önerinin yanındaki mesafe, o koridoru açtığında yürüyeceğin toplam yolu gösterir. **Preview** ile rotayı haritada incele. Yeşil işaretler açılacak koridorları gösterir.
4. Birden fazla koridor açmak gerekiyorsa uygulama, tüm raflara ulaşmak için gereken en az sayıda koridoru listeler. **Reopen** ile öneriyi uygula. **Undo** ile önceki koridor düzenine dönebilirsin.
5. A2 rafından üç ürünün ikisini aldığında **+** düğmesine iki kez bas. Sayaç **2/3** gösterir. Yanlış saydıysan **−** ile düzeltebilirsin. Kutuyu işaretleyerek raftaki tüm ürünleri tek seferde tamamlayabilirsin. Raf tamamlanınca haritada yeşile döner. Aynı sekmede sayfayı yenilediğinde adetler korunur. **Reset picks** yalnızca seçili siparişin sayaçlarını sıfırlar.
6. **Share route** ile bir bağlantı kopyala. Bağlantıyı başka bir tarayıcıda açtığında seçili sipariş, rota stratejisi ve kapalı koridorlar yüklenir. Önizleme sırasında paylaşılan bağlantı, koridorların o anki durumunu korur. Örnek planları paylaşmak için hesap gerekmez.

### Algoritma

Koridor kesişimleri grafın düğümleri, geçilebilir segmentler ise ağırlıklı kenarlarıdır. Her rafın bir erişim düğümü vardır. A*, iki erişim noktası arasında **Manhattan mesafesini** sezgisel tahmin olarak kullanır. Rota girişte başlar ve girişte biter. Mesafe haritanın örnek ölçeğinden hesaplanır.

`Order sequence` siparişteki sırayı korur. `Nearest first`, her adımda A* ile kalan raflara olan **geçilebilir yol mesafesini** hesaplayıp en yakını seçer. Bu seçim yerel bir sezgiseldir. Arayüz iki toplamı karşılaştırarak hangi stratejinin o siparişte daha kısa olduğunu gösterir.

## Yerel kurulum

Node.js 22+ ve pnpm gereklidir.

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test
pnpm build
```

Misafir modu, örnek siparişleri ve rota hesaplamasını Firebase yapılandırması olmadan çalıştırır.

### Firebase

Üretim için Firebase projesine bir Web App ekle, Authentication altında **Email/Password** sağlayıcısını aç ve Cloud Firestore veritabanı oluştur. `.env.example` dosyasını `.env.local` olarak kopyala ve web uygulamasının `VITE_FIREBASE_*` değerlerini doldur. Ardından kuralları doğru proje kimliğiyle dağıt ve siteyi bu değişkenlerle tekrar derle.

```sh
pnpm dlx firebase-tools deploy --only firestore:rules --project PROJE_KIMLIGI
```

Kullandığın barındırma servisinde derleme komutu `pnpm build`, çıktı klasörü `dist` olmalı. Firebase bağlantısı için web uygulamasının yapılandırması derleme ortamına eklenmeli.

Bulut projesi olmadan hesap ve kayıt akışını denemek için Java 21+ ile yerel Emulator Suite çalıştır.

```sh
pnpm dlx firebase-tools emulators:start --only auth,firestore --project demo-pickroute
```

İkinci bir terminalde `VITE_FIREBASE_EMULATORS=true pnpm dev` çalıştır. **Sign in → Create an account** ile yerel hesap oluştur. Firestore katalog belgesini ilk oturumda başlatır. **Save route**, aynı siparişin önceki kaydını günceller. **Saved routes** sayfasından kaydı açabilir veya silebilirsin. Güvenlik kuralları katalog ve rota belgelerini kullanıcı kimliğine göre sınırlar.

## Teknik görev

- Gerçekçi bir örnek depo için 12 raf, 3 örnek sipariş ve bir SVG kat planı oluştur.
- Sipariş seçimi, raftan ürün bilgisi, raf vurgusu, yakınlaştırma ve koridor açma/kapatma işlemlerini destekle.
- Kapalı koridorları rota hesabından çıkar. Gerekli bir rafa erişilemiyorsa kullanıcıyı bilgilendir.
- Sipariş sırası ve en yakın raf stratejilerini hem haritada hem toplam mesafeyle karşılaştır.
- Giriş, kayıt ve kullanıcının kendi planlarını yeniden açma işlemlerini Firebase ile destekle.
- Masaüstü, tablet ve mobil ekranda kullanılabilen bir arayüz ve web üzerinden erişilebilen bir demo sun.
