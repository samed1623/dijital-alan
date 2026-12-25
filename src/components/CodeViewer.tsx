import { useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Copy,
  Download,
  FileCode2,
  Pencil,
  Play,
  Save,
  Trash2,
  X
} from 'lucide-react';
import type { RepoFile } from '../types';
import { formatRelativeTimeTr, tokenizeLine } from '../utils/syntax';
import { playTap } from '../utils/sound';
import type { PlaygroundPayload } from './CodePlayground';
import type { CodeShotPayload } from './CodeShotModal';

interface CodeViewerProps {
  file: RepoFile;
  canEdit: boolean;
  onBack: () => void;
  onSaveEdit: (
    file: RepoFile,
    newContent: string,
    commitMessage: string
  ) => Promise<void>;
  onDeleteFile: (file: RepoFile) => Promise<void>;
  onRunInLab?: (payload: PlaygroundPayload) => void;
  onCodeShot?: (payload: CodeShotPayload) => void;
}

const TOKEN_COLORS: Record<string, string> = {
  keyword: '#FF7B72',
  string: '#79C0FF',
  comment: '#8B949E',
  number: '#E3B341',
  func: '#3FB950',
  plain: 'var(--fg)'
};

export function CodeViewer({
  file,
  canEdit,
  onBack,
  onSaveEdit,
  onDeleteFile,
  onRunInLab,
  onCodeShot
}: CodeViewerProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(file.content);
  const [commitMsg, setCommitMsg] = useState(`${file.path} güncellendi`);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const dataUriMatch = file.content.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
  const isBinaryAsset = Boolean(dataUriMatch);
  const isImageAsset = Boolean(dataUriMatch && dataUriMatch[1].startsWith('image/'));
  const lines = isBinaryAsset ? [] : file.content.split('\n');
  const isHugeText = lines.length > 1200;
  const approxKb = Math.max(
    1,
    Math.round(
      isBinaryAsset && dataUriMatch
        ? (dataUriMatch[2].length * 0.75) / 1024
        : file.content.length / 1024
    )
  );
  const canRun =
    !isBinaryAsset &&
    (file.language === 'JavaScript' ||
      file.language === 'TypeScript' ||
      file.language === 'Python' ||
      file.language === 'HTML/CSS' ||
      file.language === 'Markdown');

  const handleCopy = async () => {
    playTap(600);
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleDownload = () => {
    playTap(580);
    let blob: Blob;
    if (dataUriMatch) {
      const bin = atob(dataUriMatch[2]);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      blob = new Blob([bytes], { type: dataUriMatch[1] });
    } else {
      blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.path.split('/').pop() || 'dosya.txt';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCommit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commitMsg.trim() || saving) return;
    setSaving(true);
    try {
      await onSaveEdit(file, draft, commitMsg.trim());
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] overflow-hidden animate-spring">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => {
              playTap(440);
              onBack();
            }}
            className="btn-spring inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]"
            aria-label="Dosyalara dön"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <FileCode2 className="h-4 w-4 shrink-0 text-[var(--link)]" />
          <div className="min-w-0">
            <div className="mono text-xs sm:text-sm font-semibold text-[var(--fg)] truncate">
              {file.path}
            </div>
            <div className="text-[11px] text-[var(--muted)] truncate">
              {isBinaryAsset
                ? `${approxKb} KB · ${dataUriMatch?.[1] || file.language}`
                : `${lines.length} satır · ${approxKb} KB · ${file.language}`}{' '}
              · {formatRelativeTimeTr(file.updatedAt)}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {canRun && onRunInLab && !editing && (
            <button
              type="button"
              onClick={() => {
                playTap(640);
                onRunInLab({
                  mode:
                    file.language === 'HTML/CSS'
                      ? 'web'
                      : file.language === 'Python'
                        ? 'py'
                        : file.language === 'Markdown'
                          ? 'md'
                          : 'js',
                  tsMode: file.language === 'TypeScript',
                  code: file.content,
                  title: file.path
                });
              }}
              className="btn-spring inline-flex min-h-[36px] items-center gap-1 rounded-xl bg-[var(--accent)]/15 border border-[var(--accent)]/40 px-2.5 py-1.5 text-xs font-semibold text-[var(--accent)]"
            >
              <Play className="h-3.5 w-3.5" fill="currentColor" />
              <span>Çalıştır</span>
            </button>
          )}

          {!isBinaryAsset && (
            <button
              type="button"
              onClick={handleCopy}
              className="btn-spring inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--fg)]"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--accent)]" />
                  <span>Kopyalandı</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5 text-[var(--muted)]" />
                  <span>Kopyala</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleDownload}
            className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg)]"
            aria-label="Dosyayı indir"
            title="Dosyayı indir"
          >
            <Download className="h-3.5 w-3.5" />
          </button>

          {onCodeShot && !editing && !isBinaryAsset && !isHugeText && (
            <button
              type="button"
              onClick={() => {
                playTap(600);
                onCodeShot({
                  title: file.path,
                  language: file.language,
                  code: file.content
                });
              }}
              className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--link)]"
              aria-label="Kod kartı PNG oluştur"
              title="Kod kartı PNG oluştur"
            >
              <Camera className="h-3.5 w-3.5" />
            </button>
          )}

          {canEdit && !editing && (
            <>
              {!isBinaryAsset && (
                <button
                  type="button"
                  onClick={() => {
                    playTap(560);
                    setDraft(file.content);
                    setCommitMsg(`${file.path} güncellendi`);
                    setEditing(true);
                  }}
                  className="btn-spring inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-fg)]"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Düzenle</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  playTap(320);
                  onDeleteFile(file);
                }}
                className="btn-spring inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--danger)]"
                aria-label="Dosyayı sil"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] px-4 py-2 text-xs text-[var(--muted)]">
        <span className="truncate">Son commit: {file.commitMessage}</span>
      </div>

      {isBinaryAsset ? (
        <div className="flex flex-col items-center justify-center gap-3 bg-[var(--bg)] p-6 text-center">
          {isImageAsset ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-2)]/60 p-3 max-w-full">
              <img
                src={file.content}
                alt={file.path}
                className="max-h-[380px] max-w-full rounded-lg object-contain mx-auto"
              />
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-4 text-xs text-[var(--muted)]">
              İkili dosya ({dataUriMatch?.[1] || file.language}) · {approxKb} KB
            </div>
          )}
          <button
            type="button"
            onClick={handleDownload}
            className="btn-spring inline-flex items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Dosyayı İndir ({approxKb} KB)</span>
          </button>
        </div>
      ) : editing ? (
        <form onSubmit={handleCommit} className="p-4 space-y-3">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={14}
            maxLength={440000}
            spellCheck={false}
            className="mono w-full rounded-xl border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--link)]"
          />

          <div className="space-y-1.5">
            <label
              htmlFor="edit-commit-msg"
              className="block text-xs font-medium text-[var(--muted)]"
            >
              Commit Mesajı
            </label>
            <input
              id="edit-commit-msg"
              type="text"
              required
              maxLength={140}
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              className="w-full min-h-[42px] rounded-xl border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-sm text-[var(--fg)] outline-none focus:border-[var(--accent)]"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="btn-spring inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-[var(--border)] px-3.5 py-2 text-xs font-medium text-[var(--muted)]"
            >
              <X className="h-3.5 w-3.5" />
              <span>Vazgeç</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="btn-spring inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Kaydediliyor...' : 'Commit Et'}</span>
            </button>
          </div>
        </form>
      ) : isHugeText ? (
        <div className="code-scroll max-h-[540px] overflow-auto bg-[var(--bg)] p-4">
          <pre className="m-0 mono text-xs leading-5 whitespace-pre text-[var(--fg)]">
            {file.content}
          </pre>
        </div>
      ) : (
        <div className="code-scroll overflow-x-auto bg-[var(--bg)] py-3">
          <table className="w-full border-collapse mono text-xs leading-6">
            <tbody>
              {lines.map((line, idx) => (
                <tr
                  key={idx}
                  className="hover:bg-[var(--surface)]/70 transition-colors"
                >
                  <td className="select-none px-3 text-right text-[var(--muted)]/70 w-10 align-top">
                    {idx + 1}
                  </td>
                  <td className="pr-4 whitespace-pre text-[var(--fg)]">
                    {tokenizeLine(line).map((tok, tIdx) => (
                      <span
                        key={tIdx}
                        style={{ color: TOKEN_COLORS[tok.type] }}
                      >
                        {tok.text}
                      </span>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
