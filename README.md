# SamedHub — Kişisel Yazılımcı Kütüphanesi & Repo Platformu (v5)

Mobil öncelikli, gerçek zamanlı, PWA destekli ve bol animasyonlu kişisel GitHub klonu ve yazılımcı kütüphanesi.

**Canlı Adres:** [https://samedbinay.cloud.run](https://samedbinay.cloud.run)

## Öne Çıkan Özellikler

### Repo, PR & Kod Yönetimi
- **Pull Request & Tek Tıkla Merge**: Açık repolarda dosya değişikliği veya yeni dosya öneren PR’lar aç, canlı satır diff’ini incele ve repo sahibi olarak tek tıkla Merge edip commit oluştur.
- **Klasörlü Dosya Ağacı & Repo İçi Kod Arama**: Klasör hiyerarşisini aç/kapat, repo içindeki tüm dosya adlarında ve kod satırlarında anlık arama yap.
- **Gerçek ZIP İndir & Telefondan Çoklu Dosya Yükle**: Tüm repoyu klasör yapısıyla `.zip` olarak indir veya telefonundan doğrudan kod dosyalarını seçip commit et.
- **Carbon Tarzı Kod Kartı (PNG Paylaş)**: Herhangi bir repo dosyasını veya snippet’i özelleştirilebilir arka planlı yüksek çözünürlüklü PNG kod kartına dönüştürüp mobilden paylaş.
- **GitHub’dan Tek Tıkla İçe Aktar**: Herhangi bir açık GitHub reposunu (`kullanici/repo` veya URL ile) README ve metin tabanlı kaynak dosyalarıyla doğrudan SamedHub’a çek.
- **Canlı README Editörü**: Yaz/Önizle sekmeleri ve hızlı Markdown araç çubuğu ile README düzenleyip diff’li commit oluştur.
- **Sürümler (Releases), Issue + Zincirli Yorumlar & Satır Satır Commit Diff**: Semantik sürüm notları, çoklu issue yorumları ve yeşil (`+`) / kırmızı (`-`) commit fark görünümü.
- **Geliştirici Profili, Sabitlenmiş Repolar & Canlı Aktivite Akışı**: Ana sayfada profil kartı, en fazla 4 sabitlenmiş repo, 12 haftalık katkı ısı haritası ve canlı hareket akışı.

### Yazılımcı Kütüphanesi & Araç Kutusu
- **Mini Postman (API İstek Test Aracı)**: GET/POST/PUT/DELETE istekleri, özel başlıklar, JSON gövde, yanıt süresi (`ms`), durum rozeti, yerel geçmiş ve tek tıkla `cURL` kopyalama.
- **Kod Lab (Canlı Sandbox)**: İzole sandbox iframe içinde HTML/CSS/JS canlı önizleme, JS konsolu, canlı Markdown önizleme, geniş görünüm ve dosya dışa aktarma.
- **Snippet Kütüphanesi (Gist)** & **Hızlı Referans (Cheat Sheets)**: Kategori ve dil filtreli kod parçacıkları, Git/Terminal/HTTP/CSS/Big-O referans kartları.
- **Geliştirici Araçları**: JSON biçimlendirici, canlı Regex test aracı, Base64 / URL / JWT çözücü, UUID / token / SHA-256 / renk dönüştürücü ve kaynak yer imleri.
- **PWA + 4 Renk Teması + Komut Paleti (`⌘K`)**: Telefona uygulama gibi kurulum (`manifest.webmanifest` + Service Worker), koyu/açık mod + 4 vurgu renk teması (Zümrüt, Okyanus, Kehribar, Mercan) ve Web Audio ses efektleri.

## Yerel Geliştirme

```bash
bun install
bun run dev
npx tsc --noEmit && bun run build && npx eslint firestore.rules
node server.js
```
