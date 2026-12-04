# Ev İlanı Değerlendirici

Sahibinden'deki bir satılık konut ilanını, **senin belirlediğin kriterlere** göre yapay zekâ ile puanlayan bir Chrome eklentisi (Manifest V3, saf JavaScript, derleme adımı yok).

Bir öğrenme projesi olarak yazıldı. Resmi bir ürün değildir ve sahibinden.com ile bir bağlantısı yoktur.

## Ne yapar?

1. Açık ilan sayfasından fiyat, konum, ilan bilgileri, özellikler, yakın çevre ve demografik bilgileri okur.
2. Bunları, ayarlardan belirlediğin kriterlerle (fiyat/değer, deprem riski, ulaşım, sosyal çevre...) Gemini'ye gönderir.
3. Her kriter için 0-10 puan, kısa gerekçe ve **güven düzeyi** döndürür. Genel puanı kriter önemlerine göre kod hesaplar.
4. Sonucu ilan numarasıyla tarayıcında kaydeder. Aynı ilanı tekrar açtığında yapay zekâya gitmeden kayıttan gösterir. Fiyat değişirse, yeni bir kriteri açarsan ya da **Yeniden değerlendir**'e basarsan tekrar sorar. Sadece kriter önemlerini değiştirirsen genel puan yeniden hesaplanır, yapay zekâya gidilmez.

## Kurulum

1. Repoyu indir:
   ```bash
   git clone https://github.com/batuhanunverr/home-listing-evaluator
   ```
2. Chrome'da `chrome://extensions` aç, sağ üstten **Geliştirici modu**nu aç.
3. **Paketlenmemiş öğe yükle** ile klonladığın klasörü seç.
4. [Google AI Studio](https://aistudio.google.com/apikey)'dan bir Gemini API anahtarı al.
5. Eklenti ikonundaki **⚙️** ile ayarları aç, anahtarı yapıştırıp **Kaydet**'e bas.
6. **Modelleri listele** ile bir model seç (adında `flash-lite` geçenler genelde hızlıdır), **Bağlantıyı test et** ile doğrula.
7. Bir Sahibinden ilan sayfası aç, sayfayı yenile, eklenti ikonundan **İlanı değerlendir**'e bas.

Aynı ayar sayfasından her kriterin önemini 0-10 arasında değiştirebilirsin. 0 verdiğin kriter hiç sorulmaz.

## Gizlilik ve güvenlik

- **API anahtarın kodda ya da bu repoda yoktur.** Sadece kendi tarayıcının `chrome.storage.local` alanında, şifrelenmemiş olarak durur. Paylaşılan bir bilgisayarda kullanma.
- Butona bastığında ilan verisi ve kriterlerin **Google'ın Gemini API'sine** gönderilir. Başka bir sunucu yoktur.
- Değerlendirdiğin ilanlar (ilan verisi ve puanlar) sadece bu tarayıcıda saklanır. Ayarlar sayfasından tümünü silebilirsin.
- İlan metni güvenilmeyen bir kaynaktan gelir. Prompt, içindeki talimatları yok saymasını söyler ama bu mutlak bir koruma değildir.

## Sınırlar

- **Puanlar yapay zekâ tahminidir.** Deprem dayanıklılığı ve gerçek piyasa fiyatı bu verilerle bilinemez. Karar vermeden önce zemin etüdü, yapı denetim belgesi ve emlak uzmanı görüşü al. Her kriterdeki *güven* değeri bunu yansıtmaya çalışır.
- **Zemin bilgisi bir tahmindir.** Eklenti ilan koordinatı için USGS'in herkese açık Global Vs30 servisinden bir Vs30 tahmini çeker (topografik eğimden türetilmiş, yaklaşık 1 km çözünürlük, ölçüm değil) ve TBDY 2018 zemin sınıfına (ZA-ZE) kabaca çevirir. Bu, tek bir binanın zeminini göstermez. Gerçek bilgi için parselin zemin etüdü raporu gerekir. Servis cevap vermezse zemin verisi yok sayılır ve yapay zekâ bunu bilir.
- Sahibinden sayfa yapısını değiştirirse veri okuma bozulabilir (`content.js` içindeki seçiciler güncellenmelidir).
- Sitenin kullanım şartlarını kontrol etmek sana aittir. Eklenti yalnızca senin açtığın sayfayı, senin tıklamanla okur.

## Dosyalar

| Dosya | Görevi |
|---|---|
| `manifest.json` | Eklentinin kimliği, izinleri |
| `content.js` | İlan sayfasından veri okur |
| `popup.html` / `popup.css` / `popup.js` | Eklenti penceresi ve sonuç ekranı |
| `options.html` / `options.css` / `options.js` | Kriter ve API anahtarı ayarları |
| `criteria.js` | Kriter listesi ve ağırlıkların kaydı |
| `settings.js` | API anahtarı ve model seçiminin kaydı |
| `cache.js` | Değerlendirilen ilanların kaydı ve yeniden kullanım kuralları |
| `gemini.js` | Gemini ile konuşan tek dosya |
| `ground.js` | USGS'ten tahmini Vs30 çeker, zemin sınıfına çevirir |
| `scoring.js` | Prompt kurma, cevabı doğrulama, genel puan hesabı |

## Lisans

[MIT](LICENSE)
