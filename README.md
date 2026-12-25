# SamedHub — Kişisel Yazılımcı Kütüphanesi & Repo Platformu

Mobil öncelikli, gerçek zamanlı ve bol animasyonlu kişisel GitHub klonu ve yazılımcı kütüphanesi.

**Canlı Adres:** [https://samedbinay.cloud.run](https://samedbinay.cloud.run)

## Öne Çıkan Özellikler

### Repo & Kod Yönetimi
- **Açık / Gizli Repolar**: Konu etiketleri (`tags`), ana dil çubuğu, README Markdown önizleme, tek tıkla **Fork** ve JSON dışa aktarma.
- **GitHub’dan Tek Tıkla İçe Aktar**: Herhangi bir açık GitHub reposunu (`kullanici/repo` veya URL ile) README ve metin tabanlı kaynak dosyalarıyla doğrudan SamedHub’a çekme.
- **Kod Görüntüleyici & Canlı Düzenleyici**: Sözdizimi renklendirme, tarayıcıdan dosya düzenleyip yeni commit oluşturma, dosya indirme ve doğrudan **Kod Lab**’da çalıştırma.
- **Satır Satır Commit Diff Görüntüleyici**: Her commit’te eklenen (`+` yeşil) ve silinen (`-` kırmızı) satırları açılır diff panelinde inceleme.
- **Sürümler (Releases)**: Semantik sürüm etiketleri (`v1.0.0`, ön sürüm rozeti) ve Markdown değişiklik notları yayınlama.
- **Issue & Zincirli Yorumlar**: Hata / Özellik / Tasarım / Soru etiketli issue takibi, durum değiştirme ve issue altında çoklu yanıt akışı.
- **Geliştirici Profili & Sabitlenmiş Repolar**: Biyografi, konum, web sitesi, GitHub bağlantısı ve ana sayfada en fazla 4 sabitlenmiş repo vitrini + 12 haftalık katkı ısı haritası.

### Yazılımcı Kütüphanesi & Araç Kutusu
- **Kod Parçacıkları (Snippets / Gist)**: Kategori ve dil filtreli kod kütüphanesi, tek tıkla kopyalama, düzenleme ve **Kod Lab**’da anında çalıştırma.
- **Kod Lab (Canlı Sandbox)**: İzole sandbox iframe içinde HTML/CSS/JS canlı önizleme ve dahili JS konsolu.
- **Hızlı Referans (Cheat Sheets)**: Git, Terminal, HTTP durum kodları, CSS Flexbox/Grid ve Big-O kartları.
- **Geliştirici Araçları**: JSON biçimlendirici, canlı Regex test aracı, Base64 / URL / JWT çözücü, UUID / rastgele token / SHA-256 / renk dönüştürücü ve kaynak yer imleri.
- **Komut Paleti (`⌘K` / `Ctrl+K`)**: Repolar, kod parçacıkları ve araçlar arasında anında gezinme, koyu/açık tema ve Web Audio dokunsal geri bildirim sesleri.

## Teknoloji Yığını

- **Frontend**: React 19, TypeScript, Vite 7, Tailwind CSS v4, Lucide Icons
- **Backend / Sunum**: Express 5 (`server.js`)
- **Kimlik Doğrulama & Veritabanı**: Firebase Authentication (Google ile Giriş) & Cloud Firestore (`firestore.rules` + `firebase-blueprint.json`)

## Yerel Geliştirme

```bash
# Bağımlılıkları kur
bun install

# Geliştirme sunucusunu başlat
bun run dev

# Tip kontrolü, derleme ve güvenlik kuralı lint
npx tsc --noEmit
bun run build
npx eslint firestore.rules

# Üretim sunucusunu çalıştır
node server.js
```
