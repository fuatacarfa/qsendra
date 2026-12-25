# Qsendra v2.0 • QMS Testnet yol haritası

Önerilen hedef, kullanıcının bir işlemin hangi aşamada olduğunu ve cüzdanından ne çıktığını her zaman görebilmesi. Süreler tahminidir. Bağımsız incelemenin takvimi ayrıca netleştirilmeli.

| Aşama | Öncelik | Teslim ölçütü |
| --- | --- | --- |
| 1. hafta | İzinler ve işlem takibi | Likidite ekleme ve çekmede izin ile asıl işlem ayrı görünür. Ücret, token ve sözleşme her imzada kontrol edilebilir. |
| 2. hafta | Kesinti ve yeniden başlatma | Sayfa yenilenince işlem hash’i ile durum geri yüklenir. Uygulama kendiliğinden yeniden imza istemez ve işlem göndermez. |
| 3. hafta | Ödeme talepleri ve faturalar | Ödeme adayı ağ, alıcı, varlık, tutar ve zaman üzerinden doğrulanır. Aynı ödeme iki faturaya bağlanamaz. Belirsiz eşleşmede kullanıcı seçer. |
| 4. hafta | Portföy ve analiz | Pozisyon başına yatırılan, çekilen, kalan LP, tahmini güncel değer ve ağ maliyeti ayrı gösterilir. Eksik veriyle kâr rakamı üretilmez. |
| 5. hafta | Performans ve mobil kullanım | Düşük hızlı bağlantıda ilk açılış ve sekme geçişleri ölçülür. Hedefler mobilde yüzde 75’lik dilimde LCP ≤ 2,5 sn, INP ≤ 200 ms ve CLS ≤ 0,1. |
| 6. hafta | Sürüm adayı | Yedi dil, iki tema, gerçek iPhone ve Android, harici cüzdan ve Qsendra Wallet ile test. Bağımsız cüzdan güvenlik incelemesi ve kritik bulguların yeniden testi. |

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
