import { useState } from 'react';
import {
  Camera,
  Check,
  Code2,
  Copy,
  Download,
  Eye,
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
import { MarkdownView } from './MarkdownView';
import type { PlaygroundPayload } from './CodePlayground';
import type { CodeShotPayload } from './CodeShotModal';

interface CodeViewerProps {
  repoName?: string;
  file: RepoFile;
  canEdit: boolean;
  onBack: () => void;
  onNavigateDir?: (dir: string) => void;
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
  string: '#A5D6FF',
  comment: '#8B949E',
  number: '#79C0FF',
  func: '#D2A8FF',
  plain: 'var(--fg)'
};

export function CodeViewer({
  repoName,
  file,
  canEdit,
  onBack,
  onNavigateDir,
  onSaveEdit,
  onDeleteFile,
  onRunInLab,
  onCodeShot
}: CodeViewerProps) {
  const isMarkdownFile =
    file.language === 'Markdown' || file.path.toLowerCase().endsWith('.md');

  const [editing, setEditing] = useState(false);
  const [viewMode, setViewMode] = useState<'preview' | 'code'>(
    isMarkdownFile ? 'preview' : 'code'
  );
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [draft, setDraft] = useState(file.content);
  const [commitMsg, setCommitMsg] = useState(`Update ${file.path}`);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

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

  const pathParts = file.path.split('/').filter(Boolean);
  const fileName = pathParts[pathParts.length - 1] || file.path;

  const handleCopy = async () => {
    playTap(600);
    try {
      await navigator.clipboard.writeText(file.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handleCopyPath = async () => {
    playTap(560);
    try {
      await navigator.clipboard.writeText(file.path);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 1500);
    } catch {
      // ignore
    }
  };

  const handleOpenRaw = () => {
    playTap(560);
    const blob = new Blob([file.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 15000);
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
    a.download = fileName || 'dosya.txt';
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
    <div className="space-y-3">
      {/* Authentic GitHub Blob Breadcrumb Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <nav
          aria-label="Dosya yolu"
          className="flex flex-wrap items-center gap-1 text-sm min-w-0"
        >
          <button
            type="button"
            onClick={() => {
              playTap(460);
              onNavigateDir?.('');
              onBack();
            }}
            className="font-semibold text-[var(--link)] hover:underline"
          >
            {repoName || 'repo'}
          </button>
          {pathParts.map((seg, idx) => {
            const isLast = idx === pathParts.length - 1;
            const dirPath = pathParts.slice(0, idx + 1).join('/');
            return (
              <span key={dirPath} className="inline-flex items-center gap-1">
                <span className="text-[var(--muted)]">/</span>
                {isLast ? (
                  <span className="font-semibold text-[var(--fg)]">{seg}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      playTap(480);
                      onNavigateDir?.(dirPath);
                      onBack();
                    }}
                    className="text-[var(--link)] hover:underline"
                  >
                    {seg}
                  </button>
                )}
              </span>
            );
          })}
          <button
            type="button"
            onClick={handleCopyPath}
            className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--muted)] hover:bg-[var(--surface-2)] hover:text-[var(--fg)]"
            title="Dosya yolunu kopyala"
            aria-label="Dosya yolunu kopyala"
          >
            {copiedPath ? (
              <Check className="h-3.5 w-3.5 text-[#3FB950]" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </nav>

        <button
          type="button"
          onClick={() => {
            playTap(440);
            onBack();
          }}
          className="gh-btn h-7 px-2.5"
        >
          Dosyalara dön
        </button>
      </div>

      {/* Latest Commit Info Bar (GitHub Blob Banner) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--border)] bg-[var(--surface-2)] px-3.5 py-2 text-xs text-[var(--muted)]">
        <span className="flex items-center gap-2 min-w-0 truncate">
          <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[var(--muted)]" />
          <span className="truncate text-[var(--fg)]/90">{file.commitMessage}</span>
        </span>
        <span className="mono text-[11px] shrink-0">
          {formatRelativeTimeTr(file.updatedAt)}
        </span>
      </div>

      {/* Authentic GitHub Blob Card */}
      <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
        {/* Blob Sticky Action Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-2)] px-3 py-2">
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-[var(--muted)]">
            {isMarkdownFile && !isBinaryAsset && !editing && (
              <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    playTap(520);
                    setViewMode('preview');
                  }}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor:
                      viewMode === 'preview' ? 'var(--surface-2)' : 'transparent',
                    color: viewMode === 'preview' ? 'var(--fg)' : 'var(--muted)'
                  }}
                >
                  <Eye className="h-3 w-3" />
                  <span>Preview</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    playTap(520);
                    setViewMode('code');
                  }}
                  className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold"
                  style={{
                    backgroundColor:
                      viewMode === 'code' ? 'var(--surface-2)' : 'transparent',
                    color: viewMode === 'code' ? 'var(--fg)' : 'var(--muted)'
                  }}
                >
                  <Code2 className="h-3 w-3" />
                  <span>Code</span>
                </button>
              </div>
            )}

            <span className="mono text-[11px]">
              {isBinaryAsset
                ? `${approxKb} KB · ${dataUriMatch?.[1] || file.language}`
                : `${lines.length} lines · ${approxKb} KB · ${file.language}`}
            </span>

            {selectedLine !== null && (
              <span className="mono rounded bg-[#bb8009]/20 border border-[#d29922]/40 px-1.5 py-0.5 text-[10px] font-semibold text-[#e3b341]">
                #L{selectedLine}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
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
                className="gh-btn-green h-7 px-2.5"
              >
                <Play className="h-3 w-3" fill="currentColor" />
                <span>Kod Lab’da Aç</span>
              </button>
            )}

            {/* GitHub Segmented Action Group: Raw | Copy | Download */}
            <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--gh-btn-bg)] divide-x divide-[var(--border)] overflow-hidden">
              {!isBinaryAsset && (
                <>
                  <button
                    type="button"
                    onClick={handleOpenRaw}
                    className="h-7 px-2.5 text-[11px] font-semibold text-[var(--fg)] hover:bg-[var(--gh-btn-hover)]"
                  >
                    Raw
                  </button>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex h-7 w-7 items-center justify-center text-[var(--muted)] hover:bg-[var(--gh-btn-hover)] hover:text-[var(--fg)]"
                    aria-label="Kodu kopyala"
                    title="Kodu kopyala"
                  >
                    {copied ? (
                      <Check className="h-3.5 w-3.5 text-[#3FB950]" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex h-7 w-7 items-center justify-center text-[var(--muted)] hover:bg-[var(--gh-btn-hover)] hover:text-[var(--fg)]"
                aria-label="Dosyayı indir"
                title="Dosyayı indir"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            </div>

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
                className="gh-btn h-7 w-7"
                aria-label="Kod kartı PNG oluştur"
                title="Kod kartı PNG"
              >
                <Camera className="h-3.5 w-3.5 text-[var(--muted)]" />
              </button>
            )}

            {canEdit && !editing && (
              <div className="inline-flex items-center rounded-md border border-[var(--border)] bg-[var(--gh-btn-bg)] divide-x divide-[var(--border)] overflow-hidden">
                {!isBinaryAsset && (
                  <button
                    type="button"
                    onClick={() => {
                      playTap(560);
                      setDraft(file.content);
                      setCommitMsg(`Update ${file.path}`);
                      setEditing(true);
                    }}
                    className="inline-flex h-7 w-7 items-center justify-center text-[var(--muted)] hover:bg-[var(--gh-btn-hover)] hover:text-[var(--fg)]"
                    aria-label="Dosyayı düzenle"
                    title="Bu dosyayı düzenle"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    playTap(320);
                    onDeleteFile(file);
                  }}
                  className="inline-flex h-7 w-7 items-center justify-center text-[var(--muted)] hover:bg-[var(--gh-btn-hover)] hover:text-[var(--danger)]"
                  aria-label="Dosyayı sil"
                  title="Dosyayı sil"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Blob Body */}
        {isBinaryAsset ? (
          <div className="flex flex-col items-center justify-center gap-3 bg-[var(--bg)] p-6 text-center">
            {isImageAsset ? (
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface-2)]/60 p-3 max-w-full">
                <img
                  src={file.content}
                  alt={file.path}
                  className="max-h-[420px] max-w-full rounded object-contain mx-auto"
                />
              </div>
            ) : (
              <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-5 py-4 text-xs text-[var(--muted)]">
                İkili dosya ({dataUriMatch?.[1] || file.language}) · {approxKb} KB
              </div>
            )}
            <button
              type="button"
              onClick={handleDownload}
              className="gh-btn-green h-8 px-3.5"
            >
              <Download className="h-3.5 w-3.5" />
              <span>View / Download ({approxKb} KB)</span>
            </button>
          </div>
        ) : editing ? (
          <form onSubmit={handleCommit} className="p-4 space-y-3 bg-[var(--surface)]">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={16}
              maxLength={440000}
              spellCheck={false}
              className="mono w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-3 text-xs leading-relaxed text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />

            <div className="rounded-md border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-2.5">
              <label
                htmlFor="edit-commit-msg"
                className="block text-xs font-semibold text-[var(--fg)]"
              >
                Commit changes
              </label>
              <input
                id="edit-commit-msg"
                type="text"
                required
                maxLength={140}
                value={commitMsg}
                onChange={(e) => setCommitMsg(e.target.value)}
                className="w-full h-9 rounded-md border border-[var(--border)] bg-[var(--surface)] px-3 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
              />
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="gh-btn h-8 px-3"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Cancel</span>
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="gh-btn-green h-8 px-3.5 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  <span>{saving ? 'Kaydediliyor...' : 'Commit changes'}</span>
                </button>
              </div>
            </div>
          </form>
        ) : isMarkdownFile && viewMode === 'preview' ? (
          <div className="p-5 sm:p-8 bg-[var(--bg)]">
            <MarkdownView content={file.content} />
          </div>
        ) : isHugeText ? (
          <div className="code-scroll max-h-[580px] overflow-auto bg-[var(--bg)] p-4">
            <pre className="m-0 mono text-xs leading-5 whitespace-pre text-[var(--fg)]">
              {file.content}
            </pre>
          </div>
        ) : (
          <div className="code-scroll overflow-x-auto bg-[var(--bg)] py-2">
            <table className="w-full border-collapse mono text-xs leading-5">
              <tbody>
                {lines.map((line, idx) => {
                  const lineNo = idx + 1;
                  const isHighlighted = selectedLine === lineNo;
                  return (
                    <tr
                      key={idx}
                      className="transition-colors"
                      style={{
                        backgroundColor: isHighlighted
                          ? 'rgba(187, 128, 9, 0.16)'
                          : undefined
                      }}
                    >
                      <td
                        onClick={() => {
                          playTap(500);
                          setSelectedLine((prev) =>
                            prev === lineNo ? null : lineNo
                          );
                        }}
                        className="select-none px-3 text-right text-[var(--muted)]/70 hover:text-[var(--fg)] w-12 align-top cursor-pointer"
                        style={{
                          borderLeft: isHighlighted
                            ? '2px solid #d29922'
                            : '2px solid transparent'
                        }}
                        title={`Satır ${lineNo} işaretle`}
                      >
                        {lineNo}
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
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
