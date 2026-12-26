import { useMemo, useState } from 'react';
import {
  BookOpen,
  Code2,
  Eye,
  FileText,
  Pencil,
  Plus,
  Save,
  Trash2,
  X
} from 'lucide-react';
import type { Repo, RepoFile } from '../types';
import { formatRelativeTimeTr } from '../utils/syntax';
import { playTap } from '../utils/sound';
import { MarkdownView } from './MarkdownView';

interface RepoWikiViewProps {
  repo: Repo;
  files: RepoFile[];
  canEdit: boolean;
  onCreateWikiPage: (slug: string, content: string, commitMessage: string) => Promise<void>;
  onSaveWikiPage: (file: RepoFile, content: string, commitMessage: string) => Promise<void>;
  onDeleteWikiPage: (file: RepoFile) => Promise<void>;
}

function pageTitleFromPath(path: string): string {
  const base = path.replace(/^wiki\//i, '').replace(/\.md$/i, '');
  return base.replace(/[-_]+/g, ' ').trim() || 'Home';
}

function slugifyWikiTitle(title: string): string {
  const clean = title
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return clean || 'Home';
}

export function RepoWikiView({
  repo,
  files,
  canEdit,
  onCreateWikiPage,
  onSaveWikiPage,
  onDeleteWikiPage
}: RepoWikiViewProps) {
  const wikiPages = useMemo(() => {
    const pages = files.filter((f) => /^wiki\/.+\.md$/i.test(f.path));
    return pages.sort((a, b) => {
      const aHome = a.path.toLowerCase() === 'wiki/home.md';
      const bHome = b.path.toLowerCase() === 'wiki/home.md';
      if (aHome && !bHome) return -1;
      if (!aHome && bHome) return 1;
      return a.path.localeCompare(b.path);
    });
  }, [files]);

  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [mode, setMode] = useState<'view' | 'edit' | 'new'>('view');
  const [editorTab, setEditorTab] = useState<'write' | 'preview'>('write');
  const [pageTitleDraft, setPageTitleDraft] = useState('Home');
  const [contentDraft, setContentDraft] = useState('');
  const [commitMsg, setCommitMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const activePage = useMemo(() => {
    if (wikiPages.length === 0) return null;
    return wikiPages.find((p) => p.id === activeFileId) || wikiPages[0];
  }, [wikiPages, activeFileId]);

  const startNewPage = (defaultTitle = '') => {
    playTap(560);
    const title = defaultTitle || (wikiPages.length === 0 ? 'Home' : 'Yeni-Sayfa');
    setPageTitleDraft(title);
    setContentDraft(
      `# ${title.replace(/-/g, ' ')}\n\n${repo.name} dokümantasyon sayfası.\n\n## Kurulum\n\n\`\`\`bash\n# Adımları buraya yaz\n\`\`\`\n`
    );
    setCommitMsg(`Create wiki page: ${title}`);
    setEditorTab('write');
    setMode('new');
  };

  const startEditPage = (page: RepoFile) => {
    playTap(560);
    setPageTitleDraft(pageTitleFromPath(page.path));
    setContentDraft(page.content);
    setCommitMsg(`Update wiki/${page.path.replace(/^wiki\//i, '')}`);
    setEditorTab('write');
    setMode('edit');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || !contentDraft.trim()) return;
    setSaving(true);
    try {
      if (mode === 'new') {
        const slug = slugifyWikiTitle(pageTitleDraft);
        await onCreateWikiPage(
          slug,
          contentDraft,
          (commitMsg.trim() || `Create wiki/${slug}.md`).slice(0, 140)
        );
      } else if (mode === 'edit' && activePage) {
        await onSaveWikiPage(
          activePage,
          contentDraft,
          (commitMsg.trim() || `Update ${activePage.path}`).slice(0, 140)
        );
      }
      setMode('view');
    } finally {
      setSaving(false);
    }
  };

  if (mode === 'new' || mode === 'edit') {
    return (
      <form
        onSubmit={handleSubmit}
        className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-2.5">
          <span className="flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
            <BookOpen className="h-4 w-4 text-[var(--muted)]" />
            <span>{mode === 'new' ? 'Create new Wiki page' : `Edit ${activePage?.path}`}</span>
          </span>
          <button
            type="button"
            onClick={() => setMode('view')}
            className="gh-btn h-7 px-2.5"
          >
            <X className="h-3.5 w-3.5" />
            <span>Cancel</span>
          </button>
        </div>

        <div className="p-4 space-y-3">
          {mode === 'new' && (
            <div className="space-y-1">
              <label
                htmlFor="wiki-page-title"
                className="block text-xs font-semibold text-[var(--fg)]"
              >
                Sayfa Başlığı (wiki/&lt;başlık&gt;.md)
              </label>
              <input
                id="wiki-page-title"
                type="text"
                required
                maxLength={60}
                value={pageTitleDraft}
                onChange={(e) => setPageTitleDraft(e.target.value)}
                placeholder="Home, Kurulum, API-Rehberi..."
                className="h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
              />
            </div>
          )}

          {/* GitHub Write | Preview Tab Bar */}
          <div className="rounded-md border border-[var(--border)] overflow-hidden">
            <div className="flex items-center gap-1 border-b border-[var(--border)] bg-[var(--surface-2)] px-2 pt-1.5 text-xs">
              <button
                type="button"
                onClick={() => setEditorTab('write')}
                className="inline-flex items-center gap-1.5 rounded-t-md px-3 py-1.5 font-semibold"
                style={{
                  backgroundColor:
                    editorTab === 'write' ? 'var(--bg)' : 'transparent',
                  color: editorTab === 'write' ? 'var(--fg)' : 'var(--muted)'
                }}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span>Write</span>
              </button>
              <button
                type="button"
                onClick={() => setEditorTab('preview')}
                className="inline-flex items-center gap-1.5 rounded-t-md px-3 py-1.5 font-semibold"
                style={{
                  backgroundColor:
                    editorTab === 'preview' ? 'var(--bg)' : 'transparent',
                  color: editorTab === 'preview' ? 'var(--fg)' : 'var(--muted)'
                }}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Preview</span>
              </button>
            </div>

            {editorTab === 'write' ? (
              <textarea
                rows={14}
                required
                maxLength={200000}
                value={contentDraft}
                onChange={(e) => setContentDraft(e.target.value)}
                spellCheck={false}
                className="mono w-full bg-[var(--bg)] p-3.5 text-xs leading-relaxed text-[var(--fg)] outline-none"
              />
            ) : (
              <div className="min-h-[260px] bg-[var(--bg)] p-5">
                <MarkdownView content={contentDraft} />
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <input
              type="text"
              maxLength={140}
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              placeholder="Edit message (commit mesajı)..."
              className="h-8 flex-1 min-w-[200px] rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
            <button
              type="submit"
              disabled={saving}
              className="gh-btn-green h-8 px-4 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Kaydediliyor...' : 'Save page'}</span>
            </button>
          </div>
        </div>
      </form>
    );
  }

  if (wikiPages.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center space-y-3">
        <BookOpen className="mx-auto h-9 w-9 text-[var(--muted)]" />
        <h2 className="m-0 text-base font-semibold text-[var(--fg)]">
          Welcome to the {repo.name} wiki!
        </h2>
        <p className="m-0 mx-auto max-w-md text-xs text-[var(--muted)] leading-relaxed">
          Proje kurulum rehberleri, katkı kılavuzları ve API dokümanlarını topluluk için Markdown sayfaları halinde burada paylaşabilirsin.
        </p>
        {canEdit && (
          <button
            type="button"
            onClick={() => startNewPage('Home')}
            className="gh-btn-green h-9 px-4"
          >
            <Plus className="h-4 w-4" />
            <span>Create the first page</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_240px] gap-5 items-start">
      {/* Main Wiki Page */}
      {activePage && (
        <article className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-4 py-3">
            <div className="min-w-0">
              <h2 className="m-0 text-lg font-bold text-[var(--fg)] truncate">
                {pageTitleFromPath(activePage.path)}
              </h2>
              <p className="m-0 text-[11px] text-[var(--muted)]">
                {activePage.commitMessage} · {formatRelativeTimeTr(activePage.updatedAt)}
              </p>
            </div>
            {canEdit && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => startEditPage(activePage)}
                  className="gh-btn h-7 px-2.5"
                >
                  <Pencil className="h-3.5 w-3.5 text-[var(--muted)]" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => startNewPage()}
                  className="gh-btn-green h-7 px-2.5"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>New Page</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteWikiPage(activePage)}
                  className="gh-btn h-7 w-7 text-[var(--danger)]"
                  title="Wiki sayfasını sil"
                  aria-label="Wiki sayfasını sil"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="p-5 sm:p-6">
            <MarkdownView content={activePage.content} />
          </div>
        </article>
      )}

      {/* Authentic GitHub Wiki Right Pages Sidebar */}
      <aside className="rounded-md border border-[var(--border)] bg-[var(--surface)] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-xs font-semibold text-[var(--fg)]">
          <span>Pages</span>
          <span className="gh-counter">{wikiPages.length}</span>
        </div>
        <div className="p-1.5 space-y-0.5 text-xs">
          {wikiPages.map((p) => {
            const isCurrent = activePage?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  playTap(500);
                  setActiveFileId(p.id);
                }}
                className="w-full flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors"
                style={{
                  backgroundColor: isCurrent ? 'var(--surface-2)' : 'transparent',
                  color: isCurrent ? 'var(--fg)' : 'var(--link)',
                  fontWeight: isCurrent ? 600 : 500
                }}
              >
                <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
                <span className="truncate">{pageTitleFromPath(p.path)}</span>
              </button>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
