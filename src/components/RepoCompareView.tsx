import { useMemo, useState } from 'react';
import { ArrowLeftRight, GitCompareArrows } from 'lucide-react';
import type { RepoFile } from '../types';
import { computeLineDiff } from '../utils/syntax';
import { playTap } from '../utils/sound';
import { CommitDiffView } from './CommitDiffView';

interface RepoCompareViewProps {
  files: RepoFile[];
}

export function RepoCompareView({ files }: RepoCompareViewProps) {
  const textFiles = useMemo(
    () => files.filter((f) => !f.content.startsWith('data:')),
    [files]
  );

  const [baseId, setBaseId] = useState<string>(textFiles[0]?.id || '');
  const [headMode, setHeadMode] = useState<'file' | 'custom'>(
    textFiles.length > 1 ? 'file' : 'custom'
  );
  const [headId, setHeadId] = useState<string>(
    textFiles[1]?.id || textFiles[0]?.id || ''
  );
  const [customText, setCustomText] = useState<string>('');

  const baseFile =
    textFiles.find((f) => f.id === baseId) || textFiles[0] || null;
  const headFile =
    headMode === 'file'
      ? textFiles.find((f) => f.id === headId) || textFiles[1] || baseFile
      : null;

  const diffResult = useMemo(() => {
    const left = baseFile?.content || '';
    const right = headMode === 'file' ? headFile?.content || '' : customText;
    return computeLineDiff(left, right);
  }, [baseFile, headFile, headMode, customText]);

  if (textFiles.length === 0) {
    return (
      <div className="rounded-md border border-dashed border-[var(--border)] bg-[var(--surface)] p-8 text-center text-xs text-[var(--muted)]">
        Karşılaştırmak için repoda en az bir metin/kod dosyası olmalı.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-md border border-[var(--border)] bg-[var(--surface)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="m-0 flex items-center gap-2 text-sm font-semibold text-[var(--fg)]">
            <GitCompareArrows className="h-4 w-4 text-[var(--muted)]" />
            <span>Compare changes</span>
          </h2>
          <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--bg)] p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setHeadMode('file')}
              className="rounded px-2.5 py-0.5"
              style={{
                backgroundColor:
                  headMode === 'file' ? 'var(--surface-2)' : 'transparent',
                color: headMode === 'file' ? 'var(--fg)' : 'var(--muted)'
              }}
            >
              İki Dosyayı Kıyasla
            </button>
            <button
              type="button"
              onClick={() => setHeadMode('custom')}
              className="rounded px-2.5 py-0.5"
              style={{
                backgroundColor:
                  headMode === 'custom' ? 'var(--surface-2)' : 'transparent',
                color: headMode === 'custom' ? 'var(--fg)' : 'var(--muted)'
              }}
            >
              Özel Kodla Kıyasla
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex-1 min-w-[180px] space-y-1">
            <label className="block text-[11px] text-[var(--muted)]">
              base (kaynak dosya)
            </label>
            <select
              value={baseFile?.id || ''}
              onChange={(e) => setBaseId(e.target.value)}
              className="mono h-8 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            >
              {textFiles.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.path}
                </option>
              ))}
            </select>
          </div>

          {headMode === 'file' && (
            <>
              <button
                type="button"
                onClick={() => {
                  playTap(520);
                  const oldBase = baseFile?.id || '';
                  const oldHead = headFile?.id || '';
                  setBaseId(oldHead);
                  setHeadId(oldBase);
                }}
                className="gh-btn h-8 w-8 mt-4 shrink-0"
                title="Base ve Compare dosyalarını değiştir"
                aria-label="Dosyaları ters çevir"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
              </button>

              <div className="flex-1 min-w-[180px] space-y-1">
                <label className="block text-[11px] text-[var(--muted)]">
                  compare (hedef dosya)
                </label>
                <select
                  value={headFile?.id || ''}
                  onChange={(e) => setHeadId(e.target.value)}
                  className="mono h-8 w-full rounded-md border border-[var(--border)] bg-[var(--bg)] px-2.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
                >
                  {textFiles.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.path}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}
        </div>

        {headMode === 'custom' && (
          <div className="space-y-1">
            <label className="block text-[11px] text-[var(--muted)]">
              Karşılaştırılacak yeni kodu buraya yapıştır:
            </label>
            <textarea
              rows={6}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="Yeni kod sürümünü yapıştırıp canlı diff gör..."
              spellCheck={false}
              className="mono w-full rounded-md border border-[var(--border)] bg-[var(--bg)] p-2.5 text-xs text-[var(--fg)] outline-none focus:border-[var(--link)]"
            />
          </div>
        )}
      </div>

      <CommitDiffView
        patch={diffResult.patch}
        filePath={
          headMode === 'file'
            ? `${baseFile?.path || ''}  ↔  ${headFile?.path || ''}`
            : `${baseFile?.path || ''}  ↔  Özel Kod`
        }
        additions={diffResult.additions}
        deletions={diffResult.deletions}
      />
    </div>
  );
}
