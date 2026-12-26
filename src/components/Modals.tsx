import { useEffect, useState } from 'react';
import { Globe, Lock, X } from 'lucide-react';
import {
  ISSUE_LABEL_META,
  LANGUAGES,
  RESOURCE_CATEGORY_META,
  SNIPPET_CATEGORY_META,
  type IssueLabel,
  type RepoVisibility,
  type ResourceCategory,
  type SnippetCategory
} from '../types';
import { detectLanguageFromPath } from '../utils/syntax';

interface CreateRepoModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    name: string;
    description: string;
    language: string;
    tags: string[];
    visibility: RepoVisibility;
    readme: string;
  }) => Promise<void>;
}

export function CreateRepoModal({
  open,
  onClose,
  onSubmit
}: CreateRepoModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState<string>('TypeScript');
  const [tagsText, setTagsText] = useState('mobil, web');
  const [visibility, setVisibility] = useState<RepoVisibility>('public');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = name.trim().replace(/\s+/g, '-');
    if (!/^[a-zA-Z0-9._-]+$/.test(cleaned)) {
      setError('Repo adı sadece harf, rakam, nokta, tire veya alt çizgi içerebilir.');
      return;
    }
    const tags = Array.from(
      new Set(
        tagsText
          .split(',')
          .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9-]/g, ''))
          .filter((t) => t.length > 0 && t.length <= 24)
      )
    ).slice(0, 6);

    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        name: cleaned,
        description: description.trim() || 'Mobilden oluşturulan yeni proje.',
        language,
        tags,
        visibility,
        readme: `# ${cleaned}\n\n${description.trim() || 'Mobilden adım adım geliştirilen proje.'}\n\n## Başlangıç\n\n- **Kod** sekmesinden dosyaları görüntüle veya düzenle\n- Her değişiklik otomatik commit geçmişine işlenir`
      });
      setName('');
      setDescription('');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Repo oluşturulamadı.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-repo-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="modal-panel w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4 max-h-[92vh] overflow-y-auto"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
        <div className="flex items-center justify-between">
          <h2 id="new-repo-title" className="text-base font-semibold text-[var(--fg)]">
            Yeni Repo Oluştur
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--muted)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="repo-name" className="block text-xs font-medium text-[var(--muted)]">
            Repo Adı
          </label>
          <input
            id="repo-name"
            type="text"
            required
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="ornek: mobil-oyun-motoru"
            className="mono w-full min-h-[44px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="repo-desc" className="block text-xs font-medium text-[var(--muted)]">
            Kısa Açıklama
          </label>
          <textarea
            id="repo-desc"
            rows={2}
            maxLength={240}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Bu proje ne yapıyor?"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3.5 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="repo-tags" className="block text-xs font-medium text-[var(--muted)]">
            Etiketler (virgülle ayır, en fazla 6)
          </label>
          <input
            id="repo-tags"
            type="text"
            maxLength={100}
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="react, cli, api, android"
            className="mono w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[var(--muted)]">
            Ana Dil
          </span>
          <div className="flex flex-wrap gap-1.5">
            {LANGUAGES.map((lang) => (
              <button
                key={lang}
                type="button"
                onClick={() => setLanguage(lang)}
                className="btn-spring rounded-lg border px-2.5 py-1.5 text-xs font-medium"
                style={{
                  borderColor:
                    language === lang ? 'var(--accent)' : 'var(--border)',
                  backgroundColor:
                    language === lang
                      ? 'color-mix(in srgb, var(--accent) 16%, transparent)'
                      : 'var(--bg)',
                  color: language === lang ? 'var(--fg)' : 'var(--muted)'
                }}
              >
                {lang}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setVisibility('public')}
            className="btn-spring flex items-center gap-2 rounded-xl border p-3 text-left"
            style={{
              borderColor:
                visibility === 'public' ? 'var(--accent)' : 'var(--border)',
              backgroundColor:
                visibility === 'public' ? 'var(--surface-2)' : 'var(--bg)'
            }}
          >
            <Globe className="h-4 w-4 shrink-0 text-[var(--accent)]" />
            <div>
              <div className="text-xs font-semibold text-[var(--fg)]">Açık</div>
              <div className="text-[11px] text-[var(--muted)]">Herkes görebilir</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setVisibility('private')}
            className="btn-spring flex items-center gap-2 rounded-xl border p-3 text-left"
            style={{
              borderColor:
                visibility === 'private' ? 'var(--accent)' : 'var(--border)',
              backgroundColor:
                visibility === 'private' ? 'var(--surface-2)' : 'var(--bg)'
            }}
          >
            <Lock className="h-4 w-4 shrink-0 text-[var(--star)]" />
            <div>
              <div className="text-xs font-semibold text-[var(--fg)]">Gizli</div>
              <div className="text-[11px] text-[var(--muted)]">Sadece sen</div>
            </div>
          </button>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-spring w-full min-h-[46px] rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-60"
        >
          {saving ? 'Oluşturuluyor...' : 'Repoyu Oluştur'}
        </button>
      </form>
    </div>
  );
}

interface CreateFileModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    path: string;
    content: string;
    language: string;
    commitMessage: string;
  }) => Promise<void>;
}

export function CreateFileModal({
  open,
  onClose,
  onSubmit
}: CreateFileModalProps) {
  const [path, setPath] = useState('');
  const [content, setContent] = useState('');
  const [commitMessage, setCommitMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = path.trim().replace(/^\/+/, '');
    if (!/^[a-zA-Z0-9._/-]+$/.test(cleaned)) {
      setError('Geçerli bir dosya yolu gir (ör: src/app.ts veya index.html).');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        path: cleaned,
        content,
        language: detectLanguageFromPath(cleaned),
        commitMessage: commitMessage.trim() || `${cleaned} eklendi`
      });
      setPath('');
      setContent('');
      setCommitMessage('');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Dosya kaydedilemedi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-file-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="modal-panel w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-3.5 max-h-[92vh] overflow-y-auto"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
        <div className="flex items-center justify-between">
          <h2 id="new-file-title" className="text-base font-semibold text-[var(--fg)]">
            Yeni Dosya &amp; Commit
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--muted)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]"
          >
            {error}
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor="file-path" className="block text-xs font-medium text-[var(--muted)]">
            Dosya Yolu
          </label>
          <input
            id="file-path"
            type="text"
            required
            maxLength={200}
            value={path}
            onChange={(e) => setPath(e.target.value)}
            placeholder="src/main.ts"
            className="mono w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="file-code" className="block text-xs font-medium text-[var(--muted)]">
            Kod İçeriği
          </label>
          <textarea
            id="file-code"
            rows={8}
            required
            maxLength={440000}
            spellCheck={false}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder={'export function selamla(ad: string) {\n  return `Selam ${ad}!`;\n}'}
            className="mono w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="file-commit" className="block text-xs font-medium text-[var(--muted)]">
            Commit Mesajı
          </label>
          <input
            id="file-commit"
            type="text"
            maxLength={140}
            value={commitMessage}
            onChange={(e) => setCommitMessage(e.target.value)}
            placeholder="İlk kod dosyası eklendi"
            className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-spring w-full min-h-[46px] rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-60"
        >
          {saving ? 'Commit Ediliyor...' : 'Dosyayı Commit Et'}
        </button>
      </form>
    </div>
  );
}

interface CreateIssueModalProps {
  open: boolean;
  initialDraft?: { title: string; body: string } | null;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    body: string;
    label: IssueLabel;
  }) => Promise<void>;
}

export function CreateIssueModal({
  open,
  initialDraft = null,
  onClose,
  onSubmit
}: CreateIssueModalProps) {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [label, setLabel] = useState<IssueLabel>('ozellik');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open && initialDraft) {
      setTitle(initialDraft.title.slice(0, 120));
      setBody(initialDraft.body.slice(0, 4000));
    }
  }, [open, initialDraft]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      await onSubmit({ title: title.trim(), body: body.trim(), label });
      setTitle('');
      setBody('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-issue-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="modal-panel w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-4"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
        <div className="flex items-center justify-between">
          <h2 id="new-issue-title" className="text-base font-semibold text-[var(--fg)]">
            Yeni Issue Aç
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--muted)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Authentic GitHub Issue Templates Quick-Fill */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-[var(--muted)]">Şablon:</span>
          {[
            {
              tag: '🐛 Bug Report',
              label: 'bug' as IssueLabel,
              title: '[Bug] ',
              body: '### Sorun Özeti\n\n### Tekrarlama Adımları\n1. \n2. \n\n### Beklenen Davranış\n'
            },
            {
              tag: '✨ Feature Request',
              label: 'ozellik' as IssueLabel,
              title: '[Feature] ',
              body: '### Önerilen Özellik\n\n### Neden Faydalı?\n\n### Kabul Kriterleri\n- [ ] '
            },
            {
              tag: '📚 Docs / Soru',
              label: 'soru' as IssueLabel,
              title: '[Docs] ',
              body: '### Soru veya Dokümantasyon Önerisi\n'
            }
          ].map((tpl) => (
            <button
              key={tpl.tag}
              type="button"
              onClick={() => {
                setLabel(tpl.label);
                setTitle(tpl.title);
                setBody(tpl.body);
              }}
              className="rounded-md border border-[var(--border)] bg-[var(--bg)] px-2 py-0.5 font-medium text-[var(--fg)] hover:border-[var(--link)] hover:text-[var(--link)]"
            >
              {tpl.tag}
            </button>
          ))}
        </div>

        <div className="space-y-1">
          <label htmlFor="issue-title" className="block text-xs font-medium text-[var(--muted)]">
            Başlık
          </label>
          <input
            id="issue-title"
            type="text"
            required
            maxLength={120}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Örn: Mobil karanlık mod geçişini hızlandır"
            className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-[var(--muted)]">Etiket</span>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(ISSUE_LABEL_META) as IssueLabel[]).map((key) => {
              const meta = ISSUE_LABEL_META[key];
              const active = label === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setLabel(key)}
                  className="btn-spring rounded-full border px-3 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: active ? meta.bg : 'transparent',
                    color: active ? meta.fg : 'var(--muted)',
                    borderColor: active ? meta.fg : 'var(--border)'
                  }}
                >
                  {meta.text}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="issue-body" className="block text-xs font-medium text-[var(--muted)]">
            Detay
          </label>
          <textarea
            id="issue-body"
            rows={4}
            maxLength={4000}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Sorunu veya öneriyi kısaca anlat..."
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="btn-spring w-full min-h-[46px] rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-60"
        >
          {saving ? 'Gönderiliyor...' : 'Issue Oluştur'}
        </button>
      </form>
    </div>
  );
}

interface CreateSnippetModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description: string;
    code: string;
    language: string;
    category: SnippetCategory;
    isPublic: boolean;
  }) => Promise<void>;
}

export function CreateSnippetModal({
  open,
  onClose,
  onSubmit
}: CreateSnippetModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState<string>('TypeScript');
  const [category, setCategory] = useState<SnippetCategory>('hook');
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !code.trim() || saving) return;
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim() || 'Hazır kod parçacığı.',
        code,
        language,
        category,
        isPublic
      });
      setTitle('');
      setDescription('');
      setCode('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-snippet-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="modal-panel w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-3.5 max-h-[92vh] overflow-y-auto"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
        <div className="flex items-center justify-between">
          <h2 id="new-snippet-title" className="text-base font-semibold text-[var(--fg)]">
            Yeni Kod Snippet’i
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--muted)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-1">
          <label htmlFor="snip-title" className="block text-xs font-medium text-[var(--muted)]">
            Başlık
          </label>
          <input
            id="snip-title"
            type="text"
            required
            maxLength={90}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Örn: useDebounce React Hook"
            className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="snip-desc" className="block text-xs font-medium text-[var(--muted)]">
            Kısa Açıklama
          </label>
          <input
            id="snip-desc"
            type="text"
            maxLength={240}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ne işe yarar?"
            className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <label htmlFor="snip-lang" className="block text-xs font-medium text-[var(--muted)]">
              Dil
            </label>
            <select
              id="snip-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs text-[var(--fg)] outline-none"
            >
              {LANGUAGES.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="snip-cat" className="block text-xs font-medium text-[var(--muted)]">
              Kategori
            </label>
            <select
              id="snip-cat"
              value={category}
              onChange={(e) => setCategory(e.target.value as SnippetCategory)}
              className="w-full min-h-[40px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-2.5 py-2 text-xs text-[var(--fg)] outline-none"
            >
              {(Object.keys(SNIPPET_CATEGORY_META) as SnippetCategory[]).map((k) => (
                <option key={k} value={k}>
                  {SNIPPET_CATEGORY_META[k].text}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="snip-code" className="block text-xs font-medium text-[var(--muted)]">
            Kod
          </label>
          <textarea
            id="snip-code"
            rows={7}
            required
            maxLength={15000}
            spellCheck={false}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Kodunu buraya yapıştır..."
            className="mono w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--muted)] cursor-pointer">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span>Herkese açık paylaş (işaretli değilse sadece sen görürsün)</span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="btn-spring w-full min-h-[46px] rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-60"
        >
          {saving ? 'Kaydediliyor...' : 'Snippet Kaydet'}
        </button>
      </form>
    </div>
  );
}

interface CreateResourceModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    url: string;
    note: string;
    category: ResourceCategory;
    isPublic: boolean;
  }) => Promise<void>;
}

export function CreateResourceModal({
  open,
  onClose,
  onSubmit
}: CreateResourceModalProps) {
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState<ResourceCategory>('dokuman');
  const [isPublic, setIsPublic] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUrl = url.trim();
    if (!/^https?:\/\/.+/.test(trimmedUrl)) {
      setError('Adres https:// veya http:// ile başlamalı.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        title: title.trim(),
        url: trimmedUrl,
        note: note.trim() || 'Faydalı yazılımcı kaynağı.',
        category,
        isPublic
      });
      setTitle('');
      setUrl('');
      setNote('');
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 p-0 sm:p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-resource-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="modal-panel w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6 space-y-3.5"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-[var(--border-strong)] sm:hidden" />
        <div className="flex items-center justify-between">
          <h2 id="new-resource-title" className="text-base font-semibold text-[var(--fg)]">
            Kaynak / Doküman Ekle
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] text-[var(--muted)]"
            aria-label="Kapat"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-[var(--danger)]/40 bg-[var(--danger)]/10 px-3 py-2 text-xs text-[var(--danger)]">
            {error}
          </div>
        )}

        <div className="space-y-1">
          <label htmlFor="res-title" className="block text-xs font-medium text-[var(--muted)]">
            Başlık
          </label>
          <input
            id="res-title"
            type="text"
            required
            maxLength={90}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Örn: MDN Web Docs"
            className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="res-url" className="block text-xs font-medium text-[var(--muted)]">
            Link
          </label>
          <input
            id="res-url"
            type="url"
            required
            maxLength={512}
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://developer.mozilla.org"
            className="mono w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />
        </div>

        <div className="space-y-1">
          <label htmlFor="res-cat" className="block text-xs font-medium text-[var(--muted)]">
            Kategori
          </label>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(RESOURCE_CATEGORY_META) as ResourceCategory[]).map((k) => {
              const meta = RESOURCE_CATEGORY_META[k];
              const active = category === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setCategory(k)}
                  className="btn-spring rounded-full border px-3 py-1 text-xs font-semibold"
                  style={{
                    backgroundColor: active ? meta.bg : 'transparent',
                    color: active ? meta.fg : 'var(--muted)',
                    borderColor: active ? meta.fg : 'var(--border)'
                  }}
                >
                  {meta.text}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="res-note" className="block text-xs font-medium text-[var(--muted)]">
            Kısa Not
          </label>
          <textarea
            id="res-note"
            rows={2}
            maxLength={260}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Neden önemli?"
            className="w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--accent)]"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-[var(--muted)] cursor-pointer">
          <input
            type="checkbox"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent)]"
          />
          <span>Herkese açık paylaş</span>
        </label>

        <button
          type="submit"
          disabled={saving}
          className="btn-spring w-full min-h-[46px] rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--accent-fg)] disabled:opacity-60"
        >
          {saving ? 'Kaydediliyor...' : 'Kaynağı Kaydet'}
        </button>
      </form>
    </div>
  );
}
