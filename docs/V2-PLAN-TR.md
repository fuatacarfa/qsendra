# Qsendra v2.0 · QMS Testnet yol haritası

| Aşama | Kapsam | Kontrol |
| --- | --- | --- |
| Beta 3 · Kullanımda | tQMS, USDT ve USDC talepleri, yedekleme, kısmi ve fazla ödemeler | Yedekten dönen her işlem doğrulanır. Aynı işlem arşivde iki kez sayılmaz. |
| Beta 3 · Önerilen | İsteğe bağlı müşteri bilgileri, kalan tutara özel bağlantı ve hatırlatmalar | Paylaşmadan önce önizleme sunulur. Müşteri bilgileri açık bağlantılara yazılmaz. |
| Beta 4 · Planlanan | Cüzdan bağlantısı, RPC kesintileri, mobil performans ve erişilebilirlik | Kesilen imza, yavaş ağ, depolama hataları ve klavye kullanımı sınanır. İstek sayıları ve yükleme süreleri karşılaştırılır. |
| Sürüm adayı | Yerleşik ve harici cüzdanlar, yedi dil ve iki tema | Gerçek Android ve iOS cihazlarda test, bağımsız güvenlik incelemesi ve kritik bulguların yeniden kontrolü gerekir. |

WalletConnect için Reown yapılandırması ve başarılı bağlantı testi bekleniyor. Kararlı sürüm tarihi inceleme sonuçlarına bağlı.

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
