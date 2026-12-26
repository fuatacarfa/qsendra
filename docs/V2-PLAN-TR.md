# Qsendra · 90 günlük yol haritası

QMS Testnet · Test sonuçlarına göre süreler değişebilir.

## 1–30. gün · Fatura takibi

Kalan tutara özel ödeme bağlantısı ve paylaşmadan önce önizlenebilen hatırlatmalar eklemeyi planlıyoruz. Yedekten dönen kısmi ödemeleri farklı senaryolarda sınayacağız.

## 31–60. gün · Makbuzlara kolay erişim

Eşleştirilen ödemelerin yanında fatura numarasını göstermeyi planlıyoruz. Böylece işlem geçmişinde fatura numarasıyla arama yaparak makbuza ulaşabileceksiniz.

## 61–90. gün · Demo ve topluluk geri bildirimleri

Ödeme talebi oluşturmayı ve makbuzu kontrol etmeyi gösteren kısa bir demo paylaşmayı planlıyoruz. QMS topluluğunun geri bildirimlerine göre anlaşılmayan adımları sadeleştireceğiz.

WalletConnect için Reown yapılandırması ve bağlantı testi gerekiyor. Ana ağ veya kararlı sürüm için tarih belirlenmedi.

[Qsendra](https://qsendra.vercel.app/roadmap) · [TR](V2-PLAN-TR.md)

## İmza kuralları

- tQMS ile takasta tek imza. Harcama izni yeterli olan token için de tek imza.
- İzni yetersiz token için yalnızca gereken tutar kadar izin. Takas için kullanıcı ayrıca onay verir.
- Likidite çekiminde LP izni gerekiyorsa önce izin, ardından ayrı çekim imzası. İzin yeterliyse doğrudan çekim.
- İki farklı token yatırıldığında her ikisinin de izni yetersizse iki izin ve bir yatırma imzası gerekebilir.
- Fiyat, miktar, hesap veya ağ değiştiğinde önceki onaya dayanarak ilerleme. Yeni inceleme iste.
- İkinci imza reddedilirse izin açık kalabilir. Cüzdandaki izin yönetimine bağlantı göster.

## Sürüm öncesi geçiş koşulları

1. Özellikle izin başarılıyken asıl işlemin reddedildiği, beklediği veya başarısız olduğu durumlarda yanlış başarı bildirimi çıkmamalı.
2. Kayıp ağ yanıtı başarısız işlem sayılmamalı. Aynı işlem iki kez gönderilmemeli.
3. Demo aynı ekranları kullanmalı, gerçek sağlayıcıya veya RPC’ye istek göndermemeli.
4. Geçmiş, PDF ve analizde aynı işlem için tutar ve para birimi tutarlı olmalı. Harcama izinleri hacme eklenmemeli.
5. Önceki kararlı sürüme dönüş provası yapılmalı. Açık kritik güvenlik bulgusu kalmamalı.

Ana ağ, yeni zincirler ve otomatik imzalama bu planın dışında.
