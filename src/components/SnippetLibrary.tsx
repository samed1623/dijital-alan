import { useMemo, useState } from 'react';
import {
  Camera,
  Check,
  Code2,
  Copy,
  ExternalLink,
  GitFork,
  Globe,
  Lock,
  Pencil,
  Play,
  Plus,
  Save,
  Search,
  Sparkles,
  Trash2,
  X
} from 'lucide-react';
import {
  LANGUAGE_COLORS,
  SNIPPET_CATEGORY_META,
  type Snippet,
  type SnippetCategory
} from '../types';
import { formatRelativeTimeTr, tokenizeLine } from '../utils/syntax';
import { playTap } from '../utils/sound';
import type { PlaygroundPayload } from './CodePlayground';
import type { CodeShotPayload } from './CodeShotModal';

const TOKEN_COLORS: Record<string, string> = {
  keyword: '#FF7B72',
  string: '#79C0FF',
  comment: '#8B949E',
  number: '#E3B341',
  func: '#3FB950',
  plain: 'var(--fg)'
};

interface SnippetLibraryProps {
  snippets: Snippet[];
  currentUid: string | null;
  seeding: boolean;
  onOpenNew: () => void;
  onUpdate: (
    snippet: Snippet,
    patch: { title: string; description: string; code: string }
  ) => Promise<void>;
  onDelete: (snippet: Snippet) => Promise<void>;
  onFork?: (snippet: Snippet) => Promise<void>;
  onSeedLibrary: () => Promise<void>;
  onRunInLab: (payload: PlaygroundPayload) => void;
  onCodeShot?: (payload: CodeShotPayload) => void;
  onNotify: (msg: string) => void;
}

export function SnippetLibrary({
  snippets,
  currentUid,
  seeding,
  onOpenNew,
  onUpdate,
  onDelete,
  onFork,
  onSeedLibrary,
  onRunInLab,
  onCodeShot,
  onNotify
}: SnippetLibraryProps) {
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<SnippetCategory | 'all'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Inline editing state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editCode, setEditCode] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const filtered = useMemo(() => {
    return snippets.filter((s) => {
      if (catFilter !== 'all' && s.category !== catFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          s.title.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.language.toLowerCase().includes(q) ||
          s.code.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [snippets, catFilter, search]);

  const handleCopy = async (snippet: Snippet) => {
    playTap(640);
    try {
      await navigator.clipboard.writeText(snippet.code);
      setCopiedId(snippet.id);
      onNotify(`${snippet.title} kopyalandı`);
      setTimeout(
        () => setCopiedId((prev) => (prev === snippet.id ? null : prev)),
        1700
      );
    } catch {
      onNotify('Kopyalama desteklenmedi');
    }
  };

  const canRunInLab = (lang: string) =>
    lang === 'JavaScript' ||
    lang === 'TypeScript' ||
    lang === 'Python' ||
    lang === 'HTML/CSS' ||
    lang === 'Markdown';

  return (
    <div className="space-y-4 animate-spring">
      <section className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 space-y-3.5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="mono text-xs text-[var(--accent)]">Kod Parçacıkları · Gist</p>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--fg)]">
              Snippet Kütüphanesi
            </h1>
            <p className="text-xs sm:text-sm text-[var(--muted)] max-w-lg">
              Sık kullandığın hook, API yardımcısı, CSS animasyonu, SQL ve shell
              komutlarını tek tıkla kopyala, düzenle veya Kod Lab’da çalıştır.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              playTap(580);
              onOpenNew();
            }}
            className="btn-spring inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
          >
            <Plus className="h-4 w-4" />
            <span>Yeni Snippet</span>
          </button>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Snippet başlığı, dil veya kod içinde ara..."
            className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] pl-10 pr-3.5 py-2 text-sm text-[var(--fg)] placeholder:text-[var(--muted)] outline-none focus:border-[var(--link)]"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 whitespace-nowrap">
          <button
            type="button"
            onClick={() => {
              playTap(480);
              setCatFilter('all');
            }}
            className="btn-spring min-h-[32px] rounded-full border px-3 py-1 text-xs font-medium"
            style={{
              borderColor: catFilter === 'all' ? 'var(--accent)' : 'var(--border)',
              backgroundColor: catFilter === 'all' ? 'var(--surface-2)' : 'var(--bg)',
              color: catFilter === 'all' ? 'var(--fg)' : 'var(--muted)'
            }}
          >
            Tümü ({snippets.length})
          </button>
          {(Object.keys(SNIPPET_CATEGORY_META) as SnippetCategory[]).map((cat) => {
            const meta = SNIPPET_CATEGORY_META[cat];
            const active = catFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  playTap(500);
                  setCatFilter(cat);
                }}
                className="btn-spring min-h-[32px] rounded-full border px-3 py-1 text-xs font-medium"
                style={{
                  borderColor: active ? meta.fg : 'var(--border)',
                  backgroundColor: active ? meta.bg : 'var(--bg)',
                  color: active ? meta.fg : 'var(--muted)'
                }}
              >
                {meta.text}
              </button>
            );
          })}
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[var(--border-strong)] bg-[var(--surface)]/60 p-8 text-center space-y-3">
          <Code2 className="mx-auto h-8 w-8 text-[var(--muted)]" />
          <h2 className="text-base font-semibold text-[var(--fg)]">
            {snippets.length === 0
              ? 'Snippet kütüphanesi henüz boş'
              : 'Bu filtrede snippet yok'}
          </h2>
          <p className="mx-auto max-w-sm text-xs text-[var(--muted)]">
            {snippets.length === 0
              ? 'İlk kod parçacığını ekle veya tek tıkla hazır yazılımcı kütüphanesini hesabına kur.'
              : 'Aramayı temizleyerek tüm parçacıkları görebilirsin.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={onOpenNew}
              className="btn-spring min-h-[40px] rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
            >
              + Yeni Snippet
            </button>
            {snippets.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={onSeedLibrary}
                className="btn-spring inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-2 text-xs font-semibold text-[var(--fg)]"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--star)]" />
                <span>{seeding ? 'Kuruluyor...' : 'Hazır Kütüphaneyi Kur'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {filtered.map((snip, idx) => {
            const catMeta =
              SNIPPET_CATEGORY_META[snip.category] || SNIPPET_CATEGORY_META.hook;
            const lines = snip.code.split('\n');
            const expanded = expandedId === snip.id || lines.length <= 8;
            const visibleLines = expanded ? lines : lines.slice(0, 7);
            const isOwner = Boolean(currentUid && snip.ownerId === currentUid);
            const isEditing = editingId === snip.id;

            return (
              <article
                key={snip.id}
                className="repo-card animate-spring rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden"
                style={{ animationDelay: `${idx * 45}ms` }}
              >
                {isEditing ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!editTitle.trim() || !editCode.trim() || savingEdit) return;
                      setSavingEdit(true);
                      try {
                        await onUpdate(snip, {
                          title: editTitle.trim(),
                          description: editDesc.trim(),
                          code: editCode
                        });
                        setEditingId(null);
                      } finally {
                        setSavingEdit(false);
                      }
                    }}
                    className="p-4 space-y-3"
                  >
                    <input
                      type="text"
                      required
                      maxLength={90}
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm font-semibold text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                    />
                    <input
                      type="text"
                      maxLength={240}
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full min-h-[38px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-1.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
                    />
                    <textarea
                      rows={8}
                      required
                      maxLength={15000}
                      spellCheck={false}
                      value={editCode}
                      onChange={(e) => setEditCode(e.target.value)}
                      className="mono w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--link)]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="btn-spring inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-1.5 text-xs text-[var(--muted)]"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Vazgeç</span>
                      </button>
                      <button
                        type="submit"
                        disabled={savingEdit}
                        className="btn-spring inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[var(--accent)] px-4 py-1.5 text-xs font-semibold text-[var(--accent-fg)]"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{savingEdit ? 'Kaydediliyor...' : 'Kaydet'}</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="flex flex-wrap items-start justify-between gap-2 p-4 pb-3">
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm sm:text-base font-semibold text-[var(--fg)]">
                            {snip.title}
                          </h3>
                          <span
                            className="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                            style={{
                              backgroundColor: catMeta.bg,
                              color: catMeta.fg
                            }}
                          >
                            {catMeta.text}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[11px] text-[var(--muted)]">
                            {snip.isPublic ? (
                              <Globe className="h-3 w-3 text-[var(--accent)]" />
                            ) : (
                              <Lock className="h-3 w-3 text-[var(--star)]" />
                            )}
                          </span>
                        </div>
                        <p className="text-xs text-[var(--muted)]">
                          {snip.description}
                        </p>
                        <div className="flex items-center gap-2.5 text-[11px] text-[var(--muted)] pt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{
                                backgroundColor:
                                  LANGUAGE_COLORS[snip.language] || 'var(--accent)'
                              }}
                            />
                            {snip.language}
                          </span>
                          <span>·</span>
                          <span>{snip.authorName}</span>
                          <span>·</span>
                          <span>{formatRelativeTimeTr(snip.updatedAt)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {canRunInLab(snip.language) && (
                          <button
                            type="button"
                            onClick={() => {
                              playTap(640);
                              onRunInLab({
                                mode:
                                  snip.language === 'HTML/CSS'
                                    ? 'web'
                                    : snip.language === 'Python'
                                      ? 'py'
                                      : snip.language === 'Markdown'
                                        ? 'md'
                                        : 'js',
                                tsMode: snip.language === 'TypeScript',
                                code: snip.code,
                                title: snip.title
                              });
                            }}
                            className="btn-spring inline-flex min-h-[34px] items-center gap-1 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/40 px-2.5 py-1 text-xs font-semibold text-[var(--accent)]"
                          >
                            <Play className="h-3 w-3" fill="currentColor" />
                            <span>Çalıştır</span>
                          </button>
                        )}
                        {onCodeShot && (
                          <button
                            type="button"
                            onClick={() => {
                              playTap(600);
                              onCodeShot({
                                title: snip.title,
                                language: snip.language,
                                code: snip.code
                              });
                            }}
                            className="btn-spring inline-flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--link)]"
                            aria-label="Kod kartı PNG oluştur"
                            title="Kod kartı PNG oluştur"
                          >
                            <Camera className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            playTap(560);
                            const blob = new Blob([snip.code], {
                              type: 'text/plain;charset=utf-8'
                            });
                            const url = URL.createObjectURL(blob);
                            window.open(url, '_blank', 'noopener,noreferrer');
                            setTimeout(() => URL.revokeObjectURL(url), 15000);
                          }}
                          className="gh-btn h-8 px-2 text-[11px]"
                          title="Raw olarak aç"
                        >
                          <ExternalLink className="h-3 w-3 text-[var(--muted)]" />
                          <span>Raw</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            playTap(580);
                            const langTag = snip.language
                              .toLowerCase()
                              .replace(/[^a-z0-9]/g, '');
                            const md = `### ${snip.title}\n\`\`\`${langTag}\n${snip.code}\n\`\`\``;
                            try {
                              await navigator.clipboard.writeText(md);
                              onNotify('Markdown Embed kodu kopyalandı');
                            } catch {
                              onNotify('Kopyalanamadı');
                            }
                          }}
                          className="gh-btn h-8 px-2 text-[11px]"
                          title="Markdown Embed kopyala"
                        >
                          <Code2 className="h-3 w-3 text-[var(--muted)]" />
                          <span className="hidden sm:inline">Embed</span>
                        </button>
                        {onFork && snip.isPublic && (
                          <button
                            type="button"
                            onClick={() => {
                              playTap(600);
                              void onFork(snip);
                            }}
                            className="gh-btn h-8 px-2 text-[11px]"
                            title="Bu Gist'i kendi hesabına Fork et"
                          >
                            <GitFork className="h-3 w-3 text-[var(--muted)]" />
                            <span>Fork</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(snip)}
                          className="gh-btn h-8 px-2.5 text-[11px]"
                        >
                          {copiedId === snip.id ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#3FB950]" />
                              <span>Kopyalandı</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5 text-[var(--muted)]" />
                              <span>Kopyala</span>
                            </>
                          )}
                        </button>
                        {isOwner && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                playTap(540);
                                setEditTitle(snip.title);
                                setEditDesc(snip.description);
                                setEditCode(snip.code);
                                setEditingId(snip.id);
                              }}
                              className="btn-spring inline-flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--fg)]"
                              aria-label="Snippet düzenle"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                playTap(340);
                                onDelete(snip);
                              }}
                              className="btn-spring inline-flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--bg)] text-[var(--danger)]"
                              aria-label="Snippet sil"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="code-scroll border-t border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 overflow-x-auto">
                      <pre className="m-0 mono text-xs leading-5">
                        {visibleLines.map((line, lIdx) => (
                          <div key={lIdx}>
                            {tokenizeLine(line).map((tok, tIdx) => (
                              <span
                                key={tIdx}
                                style={{ color: TOKEN_COLORS[tok.type] }}
                              >
                                {tok.text}
                              </span>
                            ))}
                          </div>
                        ))}
                      </pre>
                      {lines.length > 8 && (
                        <button
                          type="button"
                          onClick={() => {
                            playTap(500);
                            setExpandedId((prev) =>
                              prev === snip.id ? null : snip.id
                            );
                          }}
                          className="mt-2 text-xs font-semibold text-[var(--link)] hover:underline"
                        >
                          {expanded
                            ? 'Daha az göster'
                            : `Tümünü göster (${lines.length} satır)`}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
