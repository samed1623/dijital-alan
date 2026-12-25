# Dijital Alan

Mobilden adım adım geliştirilen, akışkan animasyonlar, Web Audio ses efektleri, **Lo-Fi Ritim Kutusu** ve **Refleks Arenası** mini oyunu içeren tek sayfalık kişisel web alanı.

## Özellikler

- **Dokunmatik Akışkan Dalga Sahnesi**: Giriş kartında parmak/imleç hareketlerine tepki veren 60fps Canvas dalgaları ve dokunuş halkaları.
- **Lo-Fi Ritim Kutusu**: Hiç harici ses dosyası kullanmadan Web Audio API ile çalışan 4 kanallı (`Kick`, `Snare`, `Hi-Hat`, `Akord`) 8 adımlı beat stüdyosu, BPM ayarı, hazır ritimler ve canlı ekolayzer.
- **Refleks Arenası (Normal & Turbo)**: 20 saniyelik tek elle oynanan mobil refleks oyunu, kombo çarpanı, yükselen pentatonik ses efektleri, yerel rekor kaydı ve konfeti kutlaması.
- **3D Eğimli Vitrin Kartları**: İşaretçi hareketine göre eğilen kartlar, animasyonlu alt çekmece (bottom sheet) detay görünümü ve yeni kart ekleme.
- **Odak Sayacı & Kutu Nefesi**: 25/15/5 dakikalık odak sayacı ve sesli 4-4-4-4 Kutu Nefesi egzersizi.
- **5 Canlı Tema**: Sistem (Açık/Koyu otomatik), Sıcak Kağıt, Gece Kahvesi, Orman ve Gün Batımı + Animasyon Sakin modu.
- **Sıfır Kurulum**: Tek `index.html` dosyası; doğrudan tarayıcıda açılabilir veya GitHub Pages üzerinden yayınlanabilir.

## Yerel Çalıştırma

Herhangi bir derleme adımı gerekmez. `index.html` dosyasını doğrudan tarayıcıda açabilir veya basit bir yerel sunucu ile görüntüleyebilirsin:

```bash
python3 -m http.server 8080
```

## Özelleştirme

Sayfa içindeki **Düzenle** butonundan site adını, başlığını ve açıklamasını doğrudan tarayıcıda değiştirebilir, `+ Kart Ekle` ile kendi projelerini ekleyebilirsin. Tüm değişiklikler tarayıcının `localStorage` alanında saklanır.
