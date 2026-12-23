# Takeoff

Flutter + Node.js ile SaaS uygulamaları için başlangıç kiti. Giriş sistemi, abonelik ödemeleri, push bildirimleri ve admin paneli tek komutla çalışır halde gelir.

```bash
git clone https://github.com/enesbgci81-hub/takeoff-saas-starter.git && cd takeoff-saas-starter && docker compose up --build
```

API dokümanı [localhost:3000/docs](http://localhost:3000/docs), admin paneli [localhost:8080](http://localhost:8080). Sonra `cd app && flutter run` ile uygulamayı aç.

## Neden yaptım

Freelance çalışıyorum ve yaptığım işlerin çoğu Flutter uygulaması + Node.js backend. Her yeni projede aynı şeyleri baştan yazıyordum: giriş akışı, refresh token, Stripe webhook'ları, FCM, müşterinin kullanıcılarını görebileceği bir admin ekranı. Asıl ürüne geçmeden iki hafta gidiyordu.

Sürekli yeniden yazdığım parçaları tek bir repoda topladım. Klonla, tek komut çalıştır, ilk gününü uygulamanı farklı kılan şeye harca.

- **Hiçbir hesap açmadan çalışır.** Stripe anahtarı, Firebase projesi, Google console gerekmez. Ödemeler sahte bir checkout sayfasıyla, push bildirimleri log olarak çalışır. Gerçek servisleri hazır olduğunda bağlarsın.
- **Sade kod.** Özel framework yok. Fastify, Prisma, Riverpod, go_router, React.
- **Sıkıcı ama önemli kısımlar doğru yapılmış.** Refresh token rotasyonu ve tekrar kullanım tespiti, webhook imza kontrolü, hesap silme (iki mağaza da artık istiyor), giriş uçlarında rate limit, gerçek veritabanına giden testler.

## İçinde ne var

- **Sunucu:** e-posta/şifre ve Google girişi, roller, Stripe ve sahte ödeme sağlayıcısı (iyzico eklemek tek bir interface yazmak demek), FCM push, admin API, OpenAPI dokümanı, testler
- **Mobil uygulama:** giriş/kayıt, abonelik ekranı, profil, hesap silme, push, açık/koyu tema, Türkçe ve İngilizce
- **Admin paneli:** istatistikler, MRR, kullanıcılar, abonelikler, push kampanyası gönderme

Kurulum, yapılandırma, Stripe ve Firebase ayarları için ana [README](README.md) dosyasına bak.

## Lisans

[MIT](LICENSE)
