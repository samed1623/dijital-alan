import { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Gauge,
  GitBranch,
  Globe,
  LayoutGrid,
  Search,
  Terminal
} from 'lucide-react';
import { playTap } from '../utils/sound';

type SheetCategory = 'git' | 'terminal' | 'http' | 'css' | 'bigo';

interface CheatItem {
  title: string;
  code: string;
  desc: string;
  badge?: string;
  badgeColor?: string;
  barPct?: number;
}

const SHEETS: Record<SheetCategory, CheatItem[]> = {
  git: [
    {
      title: 'Son Commit Mesajını Düzenle',
      code: 'git commit --amend -m "Yeni mesaj"',
      desc: 'Henüz pushlamadığın son commitin mesajını veya dosyalarını günceller.'
    },
    {
      title: 'Değişiklikleri Geçici Sakla (Stash)',
      code: 'git stash push -m "wip" && git stash pop',
      desc: 'Çalışma dizinini temizler, başka dala geçip sonra kaldığın yerden geri alır.'
    },
    {
      title: 'Son Commiti Geri Al (Kod Kalsın)',
      code: 'git reset --soft HEAD~1',
      desc: 'Commiti iptal eder ama yazdığın dosyaları staged halde korur.'
    },
    {
      title: 'Belirli Bir Commiti Bu Dala Al',
      code: 'git cherry-pick <commit-sha>',
      desc: 'Başka bir daldaki tek bir commiti mevcut dalına uygular.'
    },
    {
      title: 'Grafiksel Kısa Geçmiş',
      code: 'git log --oneline --graph --decorate -n 15',
      desc: 'Dalları ve commit özetlerini terminalde görsel ağaç şeklinde listeler.'
    },
    {
      title: 'Hatalı Commiti İkili Aramayla Bul',
      code: 'git bisect start && git bisect bad && git bisect good <eski-sha>',
      desc: 'Hangi commitin bug çıkardığını O(log n) adımda bulur.'
    }
  ],
  terminal: [
    {
      title: 'Portu Kullanan İşlemi Bul',
      code: 'lsof -i :8080',
      desc: '8080 portunu hangi sürecin dinlediğini PID ile gösterir.'
    },
    {
      title: 'Dosyalar İçinde Hızlı Arama',
      code: 'rg -n "arananMetin" src/',
      desc: 'Ripgrep ile tüm alt klasörlerde satır numaralı arama yapar.'
    },
    {
      title: 'JSON API Çıktısını Biçimlendir',
      code: 'curl -s https://api.github.com/users/samed1623 | jq .',
      desc: 'REST yanıtını terminalde renkli ve okunaklı hale getirir.'
    },
    {
      title: 'Klasör Boyutlarını Sırala',
      code: 'du -sh * | sort -hr | head -n 10',
      desc: 'En çok yer kaplayan ilk 10 dosya/klasörü büyükten küçüğe listeler.'
    },
    {
      title: 'Canlı Log Takibi',
      code: 'tail -f app.log | grep --line-buffered ERROR',
      desc: 'Log dosyasındaki yeni hataları anlık olarak filtreler.'
    }
  ],
  http: [
    { title: 'OK', code: '200', desc: 'İstek başarıyla tamamlandı.', badge: '2xx', badgeColor: '#3FB950' },
    { title: 'Created', code: '201', desc: 'Yeni kaynak başarıyla oluşturuldu (POST).', badge: '2xx', badgeColor: '#3FB950' },
    { title: 'No Content', code: '204', desc: 'Başarılı ama gövde dönmüyor (DELETE/PUT).', badge: '2xx', badgeColor: '#3FB950' },
    { title: 'Not Modified', code: '304', desc: 'Önbellekteki sürüm güncel, tekrar indirilmedi.', badge: '3xx', badgeColor: '#58A6FF' },
    { title: 'Bad Request', code: '400', desc: 'İstek gövdesi veya parametreler hatalı.', badge: '4xx', badgeColor: '#E3B341' },
    { title: 'Unauthorized', code: '401', desc: 'Kimlik doğrulama (token/oturum) eksik veya geçersiz.', badge: '4xx', badgeColor: '#E3B341' },
    { title: 'Forbidden', code: '403', desc: 'Oturum var ama bu kaynağa erişim yetkisi yok.', badge: '4xx', badgeColor: '#E3B341' },
    { title: 'Not Found', code: '404', desc: 'İstenen kaynak veya yol bulunamadı.', badge: '4xx', badgeColor: '#E3B341' },
    { title: 'Too Many Requests', code: '429', desc: 'Hız sınırı (rate limit) aşıldı, bekleyip tekrar dene.', badge: '4xx', badgeColor: '#E3B341' },
    { title: 'Internal Server Error', code: '500', desc: 'Sunucu tarafında beklenmeyen çalışma hatası.', badge: '5xx', badgeColor: '#F85149' },
    { title: 'Bad Gateway', code: '502', desc: 'Üst akış (upstream) sunucudan geçersiz yanıt geldi.', badge: '5xx', badgeColor: '#F85149' },
    { title: 'Service Unavailable', code: '503', desc: 'Sunucu geçici olarak aşırı yüklü veya bakımda.', badge: '5xx', badgeColor: '#F85149' }
  ],
  css: [
    {
      title: 'Tam Ortalama (Grid)',
      code: 'display: grid; place-items: center;',
      desc: 'Tek satırla hem yatay hem dikey eksende kusursuz ortalama.'
    },
    {
      title: 'Otomatik Duyarlı Kart Izgarası',
      code: 'display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px;',
      desc: 'Media query yazmadan ekran genişliğine göre sütun sayısını ayarlar.'
    },
    {
      title: 'Metni 2 Satırda Kes',
      code: 'display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;',
      desc: 'Uzun açıklamaları kart tasarımını bozmadan "..." ile kırpar.'
    },
    {
      title: 'Yay Fiziği Geçiş Eğrisi',
      code: 'transition: transform 260ms cubic-bezier(0.34, 1.56, 0.64, 1);',
      desc: 'Buton ve kartlara doğal sıçramalı dokunma hissi verir.'
    },
    {
      title: 'Esnek Yazı Boyutu (Clamp)',
      code: 'font-size: clamp(1.25rem, 3vw, 2.25rem);',
      desc: 'Mobilde küçük, masaüstünde büyük akıcı başlık ölçekleme.'
    }
  ],
  bigo: [
    {
      title: 'Sabit Zaman — Hash Map / Dizi İndeksi',
      code: 'O(1)',
      desc: 'Veri ne kadar büyürse büyüsün işlem süresi değişmez.',
      badge: 'Mükemmel',
      badgeColor: '#3FB950',
      barPct: 12
    },
    {
      title: 'Logaritmik — İkili Arama (Binary Search)',
      code: 'O(log n)',
      desc: 'Her adımda arama alanını yarıya indirir; 1 milyon elemanda ~20 adım.',
      badge: 'Çok Hızlı',
      badgeColor: '#3FB950',
      barPct: 26
    },
    {
      title: 'Doğrusal — Tek Döngü Tarama',
      code: 'O(n)',
      desc: 'Süre, eleman sayısıyla doğru orantılı artar.',
      badge: 'İyi',
      badgeColor: '#58A6FF',
      barPct: 48
    },
    {
      title: 'Log-Doğrusal — Merge / Quick Sort',
      code: 'O(n log n)',
      desc: 'Genel amaçlı sıralama algoritmalarının en verimli sınıfı.',
      badge: 'Makul',
      badgeColor: '#E3B341',
      barPct: 68
    },
    {
      title: 'Karesel — İç İçe Çift Döngü',
      code: 'O(n²)',
      desc: 'Küçük dizilerde sorun olmaz ama n büyüdükçe hızla yavaşlar.',
      badge: 'Dikkat',
      badgeColor: '#F85149',
      barPct: 96
    }
  ]
};

interface CheatSheetsProps {
  onNotify: (msg: string) => void;
}

export function CheatSheets({ onNotify }: CheatSheetsProps) {
  const [cat, setCat] = useState<SheetCategory>('git');
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const items = useMemo(() => {
    const list = SHEETS[cat];
    if (!search.trim()) return list;
    const q = search.trim().toLowerCase();
    return list.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.code.toLowerCase().includes(q) ||
        i.desc.toLowerCase().includes(q)
    );
  }, [cat, search]);

  const handleCopy = async (key: string, text: string) => {
    playTap(620);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      onNotify('Kopyalandı');
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      onNotify('Kopyalanamadı');
    }
  };

  return (
    <section className="space-y-3.5 animate-spring">
      {/* Sub-category strip + search */}
      <div className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap pb-0.5">
          {(
            [
              ['git', 'Git', GitBranch],
              ['terminal', 'Terminal', Terminal],
              ['http', 'HTTP Kodları', Globe],
              ['css', 'CSS', LayoutGrid],
              ['bigo', 'Big-O', Gauge]
            ] as const
          ).map(([id, label, Icon]) => {
            const active = cat === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  playTap(520);
                  setCat(id);
                }}
                className="btn-spring inline-flex min-h-[34px] items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold"
                style={{
                  borderColor: active ? 'var(--link)' : 'var(--border)',
                  backgroundColor: active ? 'var(--surface-2)' : 'var(--bg)',
                  color: active ? 'var(--fg)' : 'var(--muted)'
                }}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Komut, kod veya açıklama ara..."
            className="w-full min-h-[38px] rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-9 pr-3 py-1.5 text-xs text-[var(--fg)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--link)]"
          />
        </div>
      </div>

      {/* Cheat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {items.map((item, idx) => {
          const key = `${cat}-${idx}`;
          return (
            <article
              key={key}
              className="repo-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col justify-between gap-2.5 animate-spring"
              style={{ animationDelay: `${idx * 35}ms` }}
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs sm:text-sm font-semibold text-[var(--fg)]">
                    {item.title}
                  </h3>
                  {item.badge && (
                    <span
                      className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold mono"
                      style={{
                        backgroundColor: `${item.badgeColor}24`,
                        color: item.badgeColor
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2">
                  <code className="mono text-xs text-[var(--link)] break-all">
                    {item.code}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopy(key, item.code)}
                    className="btn-spring shrink-0 text-[var(--muted)] hover:text-[var(--fg)] p-1"
                    aria-label="Kopyala"
                  >
                    {copiedKey === key ? (
                      <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {typeof item.barPct === 'number' && (
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg)]">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${item.barPct}%`,
                        backgroundColor: item.badgeColor || 'var(--accent)'
                      }}
                    />
                  </div>
                )}

                <p className="text-xs text-[var(--muted)] leading-relaxed m-0">
                  {item.desc}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
